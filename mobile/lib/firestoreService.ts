import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Profile, Project } from './database.types';

export function personalOrgId(userId: string): string {
  return `org-${userId}`;
}

function deriveWorkspaceName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  const base = trimmed ? `${trimmed}'s Workspace` : 'My S3T Workspace';
  return base.slice(0, 120);
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const ref = doc(db, 'users', userId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Profile;
}

export async function ensureProfile(
  profile: Partial<Profile> & { id: string }
): Promise<Profile> {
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

export async function upsertProfile(
  profile: Partial<Profile> & { id: string }
): Promise<Profile> {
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

export async function fetchProjects(userId?: string): Promise<Project[]> {
  const uid = userId || auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const q = query(
      collection(db, 'projects'),
      where('member_ids', 'array-contains', uid),
      orderBy('updated_at', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
  } catch {
    const fallbackQ = query(
      collection(db, 'projects'),
      where('member_ids', 'array-contains', uid)
    );
    const snap = await getDocs(fallbackQ);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
    return items.sort((a, b) =>
      (b.updated_at ?? '').localeCompare(a.updated_at ?? '')
    );
  }
}
