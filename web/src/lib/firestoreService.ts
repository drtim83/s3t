import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  writeBatch,
  arrayUnion,
  arrayRemove,
  limit,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';
import { useAuthStore } from '../store';
import { useEngagementStore } from '../store/engagementStore';
import {
  demoAddMemberByEmail,
  demoCloneProjectDoc,
  demoCreateDiscussionDoc,
  demoCreateProjectDoc,
  demoCreateWBSElementDoc,
  demoDeleteDiscussionDoc,
  demoDeleteProjectDoc,
  demoDeleteWBSElementDoc,
  demoEnsureProfile,
  demoFetchDiscussions,
  demoFetchMyProjects,
  demoFetchProject,
  demoFetchProjectMembers,
  demoFetchProjectsByOrg,
  demoFetchSharedProject,
  demoFetchWBSElement,
  demoFetchWBSElements,
  demoGetProfile,
  demoRemoveMember,
  demoUpdateMemberRole,
  demoUpdateProjectDoc,
  demoUpdateWBSElementDoc,
  demoUpsertProfile,
} from './demoSandbox';
import type {
  Profile,
  Project,
  WBSElement,
  Discussion,
  ProjectRole,
  SharedProject,
  SharedWBSElement
} from './database.types';

function isDemoMode(): boolean {
  return useAuthStore.getState().isDemoMode;
}

function assertFirestoreConfigured(): void {
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'Cloud Firestore is not configured. Sign in with Demo / demo for Sandbox Mode or configure VITE_FIREBASE_* environment variables.'
    );
  }
}

export function personalOrgId(userId: string): string {
  return `org-${userId}`;
}

function deriveWorkspaceName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  const base = trimmed ? `${trimmed}'s Workspace` : 'My S3T Workspace';
  return base.slice(0, 120);
}

// ─── User Profile Services ────────────────────────────────────────────────────

export async function getProfile(userId: string): Promise<Profile | null> {
  if (isDemoMode()) return demoGetProfile(userId);
  assertFirestoreConfigured();
  const ref = doc(db, 'users', userId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Profile;
}

export async function ensureProfile(profile: Partial<Profile> & { id: string }): Promise<Profile> {
  if (isDemoMode()) return demoEnsureProfile(profile);
  assertFirestoreConfigured();
  const userRef = doc(db, 'users', profile.id);
  const existingSnap = await getDoc(userRef);
  if (existingSnap.exists()) {
    const existing = { id: existingSnap.id, ...existingSnap.data() } as Profile;
    // Best-effort backfill of personal org doc for existing accounts lacking one
    if (existing.org_id === personalOrgId(profile.id)) {
      try {
        const orgRef = doc(db, 'organizations', existing.org_id);
        const orgSnap = await getDoc(orgRef);
        if (!orgSnap.exists()) {
          const now = new Date().toISOString();
          const b = writeBatch(db);
          b.set(orgRef, {
            id: existing.org_id,
            name: deriveWorkspaceName(existing.full_name),
            slug: `org-${profile.id.slice(0, 12).toLowerCase()}`,
            logo_url: null,
            created_at: now,
            updated_at: now,
          });
          b.set(doc(db, 'organizations', existing.org_id, 'members', profile.id), {
            org_id: existing.org_id,
            user_id: profile.id,
            role: 'Admin',
            joined_at: now,
          });
          await b.commit();
        }
      } catch {
        // Non-fatal if org doc already exists or caller lacks permission
      }
    }
    return existing;
  }

  // Atomic multi-tenant bootstrap: isolated personal org + Admin membership + user profile
  const now = new Date().toISOString();
  const orgId = personalOrgId(profile.id);
  const data: Profile = {
    id: profile.id,
    org_id: orgId,
    email: profile.email?.toLowerCase() ?? null,
    full_name: profile.full_name ?? null,
    avatar_url: profile.avatar_url ?? null,
    job_title: profile.job_title ?? null,
    created_at: now,
    updated_at: now,
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'organizations', orgId), {
    id: orgId,
    name: deriveWorkspaceName(profile.full_name),
    slug: `org-${profile.id.slice(0, 12).toLowerCase()}`,
    logo_url: null,
    created_at: now,
    updated_at: now,
  });
  batch.set(doc(db, 'organizations', orgId, 'members', profile.id), {
    org_id: orgId,
    user_id: profile.id,
    role: 'Admin',
    joined_at: now,
  });
  batch.set(userRef, data);
  await batch.commit();
  return data;
}

export async function upsertProfile(profile: Partial<Profile> & { id: string }): Promise<Profile> {
  if (isDemoMode()) return demoUpsertProfile(profile);
  assertFirestoreConfigured();
  const existing = await getProfile(profile.id);
  if (!existing) {
    return ensureProfile(profile);
  }
  const ref = doc(db, 'users', profile.id);
  const now = new Date().toISOString();
  const data: Profile = {
    id: profile.id,
    org_id: existing.org_id || personalOrgId(profile.id),
    email: existing.email ?? profile.email?.toLowerCase() ?? null,
    full_name: profile.full_name ?? existing.full_name ?? null,
    avatar_url: profile.avatar_url ?? existing.avatar_url ?? null,
    job_title: profile.job_title ?? existing.job_title ?? null,
    created_at: existing.created_at ?? now,
    updated_at: now,
  };
  await setDoc(ref, data, { merge: true });
  return data;
}

// ─── Helper: Resolve Authenticated UID ────────────────────────────────────────

function resolveCurrentUid(explicit?: string): string | null {
  return explicit || auth?.currentUser?.uid || useAuthStore.getState().user?.id || null;
}

// ─── Helper: Sync Public Client Portal Snapshot ───────────────────────────────

async function syncSharedProjectSnapshot(projectId: string, project?: Project): Promise<void> {
  const proj = project ?? (await fetchProject(projectId));
  if (!proj.is_shared || !proj.share_token || proj.share_token.length < 16) return;

  const wbsItems = await fetchWBSElements(projectId);
  const wbs: SharedWBSElement[] = wbsItems.map((item) => ({
    id: item.id,
    parent_id: item.parent_id,
    wbs_code: item.wbs_code,
    level: item.level,
    name: item.name,
    description: item.description,
    status: item.status,
    phase: item.phase,
    effort_hours: item.effort_hours,
    start_date: item.start_date,
    end_date: item.end_date,
    sort_order: item.sort_order,
  }));

  await setDoc(doc(db, 'shared_projects', proj.share_token), {
    project_id: projectId,
    name: proj.name,
    description: proj.description ?? null,
    status: proj.status,
    start_date: proj.start_date ?? null,
    end_date: proj.end_date ?? null,
    wbs,
    updated_at: new Date().toISOString(),
  });
}

// ─── Project Services ────────────────────────────────────────────────────────

export async function fetchMyProjects(userId?: string): Promise<Project[]> {
  if (isDemoMode()) return demoFetchMyProjects();
  assertFirestoreConfigured();
  const uid = resolveCurrentUid(userId);
  if (!uid) return [];
  const q = query(
    collection(db, 'projects'),
    where('member_ids', 'array-contains', uid),
    orderBy('created_at', 'desc')
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
  } catch {
    const fallbackQ = query(
      collection(db, 'projects'),
      where('member_ids', 'array-contains', uid)
    );
    const snap = await getDocs(fallbackQ);
    const results = snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
    return results.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
}

export async function fetchProjectsByOrg(orgId: string, userId?: string): Promise<Project[]> {
  if (isDemoMode()) return demoFetchProjectsByOrg(orgId);
  assertFirestoreConfigured();
  const uid = resolveCurrentUid(userId);
  if (!uid) return [];
  const q = query(
    collection(db, 'projects'),
    where('org_id', '==', orgId),
    where('member_ids', 'array-contains', uid),
    orderBy('created_at', 'desc')
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
  } catch {
    const fallbackQ = query(
      collection(db, 'projects'),
      where('org_id', '==', orgId),
      where('member_ids', 'array-contains', uid)
    );
    const snap = await getDocs(fallbackQ);
    const results = snap.docs.map(d => ({ id: d.id, ...d.data() } as Project));
    return results.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
}

export async function fetchProject(projectId: string): Promise<Project> {
  if (isDemoMode()) return demoFetchProject(projectId);
  assertFirestoreConfigured();
  const ref = doc(db, 'projects', projectId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Project not found');
  return { id: snap.id, ...snap.data() } as Project;
}

export async function createProjectDoc(payload: Partial<Project>, currentUserId?: string): Promise<Project> {
  if (isDemoMode()) return demoCreateProjectDoc(payload, currentUserId);
  assertFirestoreConfigured();
  const creatorId = resolveCurrentUid(currentUserId);
  if (!creatorId) {
    throw new Error('You must be signed in to create a project.');
  }
  const now = new Date().toISOString();
  const orgId = payload.org_id || useAuthStore.getState().user?.org_id || personalOrgId(creatorId);
  const projectData: Omit<Project, 'id'> = {
    org_id: orgId,
    name: payload.name || 'Untitled Engagement',
    description: payload.description ?? '',
    status: payload.status || 'draft',
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    budget_hours: payload.budget_hours ?? 0,
    created_by: creatorId,
    created_at: now,
    updated_at: now,
    is_template: payload.is_template ?? false,
    is_shared: payload.is_shared ?? false,
    share_token: payload.share_token ?? null,
    member_ids: [creatorId],
  };

  // Atomic batch write satisfies Firestore rule cross-checks on project + initial Admin member.
  const projectRef = doc(collection(db, 'projects'));
  const memberRef = doc(db, 'projects', projectRef.id, 'members', creatorId);
  const batch = writeBatch(db);
  batch.set(projectRef, projectData);
  batch.set(memberRef, {
    project_id: projectRef.id,
    user_id: creatorId,
    role: 'Admin',
    joined_at: now,
  });
  await batch.commit();

  return { id: projectRef.id, ...projectData } as Project;
}

export async function updateProjectDoc(id: string, payload: Partial<Project>): Promise<Project> {
  if (isDemoMode()) return demoUpdateProjectDoc(id, payload);
  assertFirestoreConfigured();
  const ref = doc(db, 'projects', id);
  const now = new Date().toISOString();

  let previousToken: string | null = null;
  if (payload.is_shared !== undefined || payload.share_token !== undefined) {
    try {
      const existing = await fetchProject(id);
      previousToken = existing.share_token ?? null;
    } catch {
      previousToken = null;
    }
  }

  // Strip immutable or non-schema fields before updating Firestore.
  const updateData: Record<string, unknown> = {
    ...payload,
    updated_at: now,
  };
  delete updateData.id;
  delete updateData.org_id;
  delete updateData.created_by;
  delete updateData.created_at;

  await updateDoc(ref, updateData);

  if (payload.is_shared !== undefined) {
    const wbsSnap = await getDocs(
      query(collection(db, 'wbs_elements'), where('project_id', '==', id))
    );
    if (!wbsSnap.empty) {
      const isShared = Boolean(payload.is_shared);
      for (let i = 0; i < wbsSnap.docs.length; i += 450) {
        const batch = writeBatch(db);
        for (const wbsDoc of wbsSnap.docs.slice(i, i + 450)) {
          batch.update(wbsDoc.ref, {
            is_shared: isShared,
            updated_at: now,
          });
        }
        await batch.commit();
      }
    }
  }

  const updated = await fetchProject(id);

  if (payload.is_shared !== undefined || payload.share_token !== undefined) {
    if (previousToken && (!updated.is_shared || updated.share_token !== previousToken)) {
      try {
        await deleteDoc(doc(db, 'shared_projects', previousToken));
      } catch {
        // Ignore missing snapshot docs during revocation/rotation.
      }
    }
    if (updated.is_shared && updated.share_token) {
      await syncSharedProjectSnapshot(id, updated);
    }
  }

  return updated;
}

export async function deleteProjectDoc(id: string): Promise<string> {
  if (isDemoMode()) return demoDeleteProjectDoc(id);
  assertFirestoreConfigured();
  // Remove public snapshot & engagement subcollection docs first while caller is still a project Admin.
  try {
    const existing = await fetchProject(id);
    if (existing.share_token) {
      await deleteDoc(doc(db, 'shared_projects', existing.share_token));
    }
  } catch {
    // Best-effort cleanup if project or snapshot is already absent.
  }
  try {
    const engSnap = await getDocs(collection(db, 'projects', id, 'engagement'));
    if (!engSnap.empty) {
      const batch = writeBatch(db);
      engSnap.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
  } catch {
    // Best-effort cleanup of synced engagement modules.
  }
  const ref = doc(db, 'projects', id);
  await deleteDoc(ref);
  useEngagementStore.getState().pruneProject(id);
  return id;
}

export async function cloneProjectDoc(
  sourceId: string,
  newName: string,
  isTemplate: boolean,
  currentUserId?: string
): Promise<string> {
  if (isDemoMode()) return demoCloneProjectDoc(sourceId, newName, isTemplate, currentUserId);
  assertFirestoreConfigured();
  const creatorId = resolveCurrentUid(currentUserId);
  const sourceProject = await fetchProject(sourceId);
  const newProject = await createProjectDoc(
    {
      org_id: sourceProject.org_id,
      name: newName,
      description: sourceProject.description,
      start_date: sourceProject.start_date,
      end_date: sourceProject.end_date,
      budget_hours: sourceProject.budget_hours,
      is_template: isTemplate,
      is_shared: false,
      share_token: null,
      status: 'draft',
    },
    creatorId ?? undefined
  );

  const sourceWBS = await fetchWBSElements(sourceId);
  if (sourceWBS.length > 0) {
    const now = new Date().toISOString();
    const idMap = new Map<string, string>();
    for (const item of sourceWBS) {
      idMap.set(item.id, doc(collection(db, 'wbs_elements')).id);
    }
    for (let i = 0; i < sourceWBS.length; i += 450) {
      const batch = writeBatch(db);
      for (const item of sourceWBS.slice(i, i + 450)) {
        const newWBSRef = doc(db, 'wbs_elements', idMap.get(item.id)!);
        batch.set(newWBSRef, {
          project_id: newProject.id,
          parent_id: item.parent_id ? (idMap.get(item.parent_id) ?? null) : null,
          wbs_code: item.wbs_code,
          level: item.level,
          name: item.name,
          description: item.description ?? null,
          status: item.status,
          phase: item.phase ?? null,
          effort_hours: item.effort_hours ?? 0,
          effort_days: item.effort_days ?? 0,
          start_date: item.start_date ?? null,
          end_date: item.end_date ?? null,
          assigned_to: item.assigned_to ?? null,
          sort_order: item.sort_order ?? 0,
          is_shared: false,
          created_by: creatorId ?? null,
          created_at: now,
          updated_at: now,
        });
      }
      await batch.commit();
    }
  }

  return newProject.id;
}

// ─── WBS Services ─────────────────────────────────────────────────────────────

export async function fetchWBSElements(projectId: string): Promise<WBSElement[]> {
  if (isDemoMode()) return demoFetchWBSElements(projectId);
  assertFirestoreConfigured();
  const q = query(
    collection(db, 'wbs_elements'),
    where('project_id', '==', projectId),
    orderBy('sort_order', 'asc')
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as WBSElement));
  } catch {
    const fallbackQ = query(collection(db, 'wbs_elements'), where('project_id', '==', projectId));
    const snap = await getDocs(fallbackQ);
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() } as WBSElement));
    return items.sort((a, b) => a.sort_order - b.sort_order);
  }
}

export async function fetchWBSElement(wbsId: string): Promise<WBSElement> {
  if (isDemoMode()) return demoFetchWBSElement(wbsId);
  assertFirestoreConfigured();
  const ref = doc(db, 'wbs_elements', wbsId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('WBS element not found');
  return { id: snap.id, ...snap.data() } as WBSElement;
}

export async function createWBSElementDoc(
  payload: Partial<WBSElement>
): Promise<WBSElement> {
  if (isDemoMode()) return demoCreateWBSElementDoc(payload);
  assertFirestoreConfigured();
  const now = new Date().toISOString();
  let parentProject: Project | null = null;
  let isShared = false;
  if (payload.project_id) {
    try {
      parentProject = await fetchProject(payload.project_id);
      isShared = payload.is_shared !== undefined ? Boolean(payload.is_shared) : Boolean(parentProject.is_shared);
    } catch {
      isShared = payload.is_shared !== undefined ? Boolean(payload.is_shared) : false;
    }
  } else if (payload.is_shared !== undefined) {
    isShared = Boolean(payload.is_shared);
  }

  const data: Omit<WBSElement, 'id'> = {
    project_id: payload.project_id || '',
    parent_id: payload.parent_id || null,
    wbs_code: payload.wbs_code || '1.0',
    level: payload.level || 1,
    name: payload.name || 'New Task',
    description: payload.description || null,
    status: payload.status || 'not_started',
    phase: payload.phase || null,
    effort_hours: payload.effort_hours || 0,
    effort_days: payload.effort_days || 0,
    start_date: payload.start_date || null,
    end_date: payload.end_date || null,
    assigned_to: payload.assigned_to || null,
    sort_order: payload.sort_order ?? 0,
    is_shared: isShared,
    created_by: payload.created_by || resolveCurrentUid() || null,
    created_at: now,
    updated_at: now,
  };

  const docRef = await addDoc(collection(db, 'wbs_elements'), data);
  if (parentProject?.is_shared && parentProject.share_token) {
    try {
      await syncSharedProjectSnapshot(parentProject.id, parentProject);
    } catch {
      // Best-effort refresh (e.g. Contributor cannot update shared_projects snapshot).
    }
  }
  return { id: docRef.id, ...data } as WBSElement;
}

export async function updateWBSElementDoc(
  wbsId: string,
  payload: Partial<WBSElement>
): Promise<WBSElement> {
  if (isDemoMode()) return demoUpdateWBSElementDoc(wbsId, payload);
  assertFirestoreConfigured();
  const ref = doc(db, 'wbs_elements', wbsId);
  const updateData: Record<string, unknown> = {
    ...payload,
    updated_at: new Date().toISOString(),
  };
  delete updateData.id;
  delete updateData.project_id;
  delete updateData.created_by;
  delete updateData.created_at;
  delete updateData.assignee;
  delete updateData.children;

  await updateDoc(ref, updateData);
  const updated = await fetchWBSElement(wbsId);
  if (updated.project_id) {
    try {
      const parentProject = await fetchProject(updated.project_id);
      if (parentProject.is_shared && parentProject.share_token) {
        await syncSharedProjectSnapshot(parentProject.id, parentProject);
      }
    } catch {
      // Best-effort snapshot sync.
    }
  }
  return updated;
}

export async function deleteWBSElementDoc(wbsId: string, projectId?: string): Promise<{ id: string; projectId: string }> {
  if (isDemoMode()) return demoDeleteWBSElementDoc(wbsId, projectId);
  assertFirestoreConfigured();
  let resolvedProjectId = projectId || '';
  if (!resolvedProjectId) {
    try {
      resolvedProjectId = (await fetchWBSElement(wbsId)).project_id;
    } catch {
      resolvedProjectId = '';
    }
  }
  // Recursively collect wbsId and all descendants so deleting a parent never orphans grandchildren
  const toDelete = new Set<string>([wbsId]);
  if (resolvedProjectId) {
    try {
      const all = await fetchWBSElements(resolvedProjectId);
      let added = true;
      while (added) {
        added = false;
        for (const el of all) {
          if (el.parent_id && toDelete.has(el.parent_id) && !toDelete.has(el.id)) {
            toDelete.add(el.id);
            added = true;
          }
        }
      }
    } catch {
      // Fallback to deleting the requested element only if listing fails
    }
  }
  const ids = Array.from(toDelete);
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const delId of ids.slice(i, i + 450)) {
      batch.delete(doc(db, 'wbs_elements', delId));
    }
    await batch.commit();
  }
  if (resolvedProjectId) {
    try {
      const parentProject = await fetchProject(resolvedProjectId);
      if (parentProject.is_shared && parentProject.share_token) {
        await syncSharedProjectSnapshot(parentProject.id, parentProject);
      }
    } catch {
      // Best-effort snapshot sync.
    }
  }
  return { id: wbsId, projectId: resolvedProjectId };
}

// ─── Discussion Services ──────────────────────────────────────────────────────

export async function fetchDiscussions(wbsElementId: string, projectId?: string): Promise<Discussion[]> {
  if (isDemoMode()) return demoFetchDiscussions(wbsElementId, projectId);
  assertFirestoreConfigured();
  const pid = projectId || (await fetchWBSElement(wbsElementId)).project_id;
  const q = query(
    collection(db, 'discussions'),
    where('project_id', '==', pid),
    where('wbs_element_id', '==', wbsElementId),
    orderBy('created_at', 'asc')
  );
  try {
    const snap = await getDocs(q);
    const all = snap.docs.map(d => ({ id: d.id, ...d.data() } as Discussion));
    const root = all.filter(c => !c.parent_comment_id);
    return root.map(parent => ({
      ...parent,
      replies: all.filter(c => c.parent_comment_id === parent.id),
    }));
  } catch {
    const fallbackQ = query(
      collection(db, 'discussions'),
      where('project_id', '==', pid),
      where('wbs_element_id', '==', wbsElementId)
    );
    const snap = await getDocs(fallbackQ);
    const all = snap.docs
      .map(d => ({ id: d.id, ...d.data() } as Discussion))
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
    const root = all.filter(c => !c.parent_comment_id);
    return root.map(parent => ({
      ...parent,
      replies: all.filter(c => c.parent_comment_id === parent.id),
    }));
  }
}

export async function createDiscussionDoc(payload: Partial<Discussion>): Promise<Discussion> {
  if (isDemoMode()) return demoCreateDiscussionDoc(payload);
  assertFirestoreConfigured();
  const now = new Date().toISOString();
  const wbsElementId = payload.wbs_element_id || '';
  const pid = payload.project_id || (await fetchWBSElement(wbsElementId)).project_id;
  const authorId = payload.author_id || auth?.currentUser?.uid || '';
  const data: Omit<Discussion, 'id'> = {
    project_id: pid,
    wbs_element_id: wbsElementId,
    parent_comment_id: payload.parent_comment_id || null,
    author_id: authorId,
    body: payload.body || '',
    is_edited: false,
    created_at: now,
    updated_at: now,
  };
  const docRef = await addDoc(collection(db, 'discussions'), data);
  return { id: docRef.id, ...data } as Discussion;
}

export async function deleteDiscussionDoc(id: string): Promise<string> {
  if (isDemoMode()) return demoDeleteDiscussionDoc(id);
  assertFirestoreConfigured();
  const repliesSnap = await getDocs(
    query(collection(db, 'discussions'), where('parent_comment_id', '==', id))
  );
  const batch = writeBatch(db);
  repliesSnap.docs.forEach(d => batch.delete(d.ref));
  batch.delete(doc(db, 'discussions', id));
  await batch.commit();
  return id;
}

// ─── Shared Project (Client Portal) ───────────────────────────────────────────

export async function fetchSharedProject(token: string): Promise<SharedProject> {
  if (isDemoMode() || token.startsWith('demo-')) {
    const demoShared = await demoFetchSharedProject(token);
    if (demoShared) return demoShared;
  }
  if (!token || token.length < 16) {
    throw new Error('Shared proposal not found or link has expired.');
  }
  if (!isFirebaseConfigured || !db) {
    throw new Error(
      'This shared proposal link is unavailable. Demo Mode share links only work in the browser where they were created.'
    );
  }
  const snap = await getDoc(doc(db, 'shared_projects', token));
  if (!snap.exists()) {
    throw new Error('Shared proposal not found or link has expired');
  }
  const d = snap.data() as {
    project_id: string;
    name: string;
    description?: string | null;
    status: SharedProject['status'];
    start_date?: string | null;
    end_date?: string | null;
    wbs?: SharedWBSElement[];
  };
  return {
    id: d.project_id,
    name: d.name,
    description: d.description ?? null,
    status: d.status,
    start_date: d.start_date ?? null,
    end_date: d.end_date ?? null,
    wbs: d.wbs ?? [],
  };
}

// ─── Project Members ──────────────────────────────────────────────────────────

export interface FirestoreProjectMember {
  user_id: string;
  role: ProjectRole;
  profiles: {
    full_name: string | null;
    job_title: string | null;
    avatar_url: string | null;
  } | null;
  auth_email?: string;
}

export async function fetchProjectMembers(projectId: string): Promise<FirestoreProjectMember[]> {
  if (isDemoMode()) return demoFetchProjectMembers(projectId);
  assertFirestoreConfigured();
  const snap = await getDocs(collection(db, 'projects', projectId, 'members'));
  const members = snap.docs.map(d => ({ user_id: d.id, ...d.data() } as { user_id: string; role: ProjectRole }));

  const enriched: FirestoreProjectMember[] = [];
  for (const m of members) {
    const profile = await getProfile(m.user_id);
    enriched.push({
      user_id: m.user_id,
      role: m.role,
      profiles: profile ? {
        full_name: profile.full_name,
        job_title: profile.job_title,
        avatar_url: profile.avatar_url,
      } : null,
    });
  }
  return enriched;
}

export async function updateMemberRole(projectId: string, userId: string, role: ProjectRole): Promise<void> {
  if (isDemoMode()) return demoUpdateMemberRole(projectId, userId, role);
  assertFirestoreConfigured();
  const ref = doc(db, 'projects', projectId, 'members', userId);
  await updateDoc(ref, { role });
}

export async function removeMember(projectId: string, userId: string): Promise<void> {
  if (isDemoMode()) return demoRemoveMember(projectId, userId);
  assertFirestoreConfigured();
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'projects', projectId, 'members', userId));
  batch.update(doc(db, 'projects', projectId), {
    member_ids: arrayRemove(userId),
    updated_at: now,
  });
  await batch.commit();
}

export async function addMemberByEmail(projectId: string, email: string, role: ProjectRole): Promise<void> {
  if (isDemoMode()) return demoAddMemberByEmail(projectId, email, role);
  assertFirestoreConfigured();
  const uid = resolveCurrentUid() || '';
  const callerOrgId = useAuthStore.getState().user?.org_id || (uid ? personalOrgId(uid) : '');
  if (!callerOrgId) {
    throw new Error('Unable to resolve your workspace organisation.');
  }
  const q = query(
    collection(db, 'users'),
    where('org_id', '==', callerOrgId),
    where('email', '==', email.toLowerCase()),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) {
    throw new Error(`No user registered with email: ${email}`);
  }
  const userId = snap.docs[0].id;
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  batch.set(doc(db, 'projects', projectId, 'members', userId), {
    project_id: projectId,
    user_id: userId,
    role,
    joined_at: now,
  });
  batch.update(doc(db, 'projects', projectId), {
    member_ids: arrayUnion(userId),
    updated_at: now,
  });
  await batch.commit();
}
