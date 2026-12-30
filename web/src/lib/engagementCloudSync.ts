// S3T — Cloud Firestore Sync for Per-Project Commercial Engagement Modules & User Preferences
// Keeps localStorage as an instant local cache & Demo Sandbox store while syncing
// signed-in users' commercial sizing data across devices and team members.
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase';
import { useAuthStore } from '../store';
import type {
  ApprovalAuditEntry,
  ComplianceRow,
  EngagementResource,
  ExpenseItem,
  ForexRate,
  MarginGovernancePolicy,
  PaymentMilestone,
  PricingSnapshot,
  ProjectAttachment,
  ProjectDocument,
  ProjectEngagementConfig,
  RaidItem,
  RateCardItem,
} from './calculations';
import type { ArchitectureDiagram } from './architecture';
import { INLINE_TEXT_LIMIT, TEXT_PREVIEW_LIMIT } from './fileBlobStore';

export const ENGAGEMENT_MODULE_IDS = [
  'config',
  'rateCard',
  'resources',
  'expenses',
  'attachments',
  'milestones',
  'raidItems',
  'snapshots',
  'documents',
  'complianceRows',
  'architecture',
  'approvalLogs',
] as const;

export type EngagementModuleId = (typeof ENGAGEMENT_MODULE_IDS)[number];

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface ProjectEngagementSnapshot {
  config?: ProjectEngagementConfig;
  rateCard?: RateCardItem[];
  resources?: EngagementResource[];
  expenses?: ExpenseItem[];
  attachments?: ProjectAttachment[];
  milestones?: PaymentMilestone[];
  raidItems?: RaidItem[];
  snapshots?: PricingSnapshot[];
  documents?: ProjectDocument[];
  complianceRows?: ComplianceRow[];
  architecture?: ArchitectureDiagram | null;
  approvalLogs?: ApprovalAuditEntry[];
}

export interface UserCommercialPreferences {
  governancePolicy: MarginGovernancePolicy;
  forex: ForexRate[];
  secondaryCurrency: string;
}

export interface SyncStoreAdapter {
  setCloudSyncStatus: (status: CloudSyncStatus, syncedAt?: string | null) => void;
  getProjectSnapshot: (projectId: string) => ProjectEngagementSnapshot;
  applyProjectSnapshot: (projectId: string, snapshot: ProjectEngagementSnapshot) => void;
  getUserPreferences: () => UserCommercialPreferences;
  applyUserPreferences: (prefs: UserCommercialPreferences) => void;
}

const MAX_FIRESTORE_PAYLOAD_CHARS = 900_000; // safely below Firestore 1 MiB document cap
const DEBOUNCE_MS = 600;

let adapter: SyncStoreAdapter | null = null;
const hydratedProjects = new Set<string>();
const hydratingProjects = new Set<string>();
let prefsHydratedForUid: string | null = null;
let suppressCloudWrites = 0;
const pendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function registerCloudSyncAdapter(nextAdapter: SyncStoreAdapter): void {
  adapter = nextAdapter;
}

function canCloudSync(): boolean {
  return Boolean(
    adapter &&
      !useAuthStore.getState().isDemoMode &&
      isFirebaseConfigured &&
      db &&
      auth?.currentUser?.uid
  );
}

function withoutCloudWrite<T>(fn: () => T): T {
  suppressCloudWrites++;
  try {
    return fn();
  } finally {
    suppressCloudWrites--;
  }
}

function stripUndefined<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sanitizeModulePayload(module: EngagementModuleId, rawPayload: unknown): unknown {
  if (rawPayload === undefined || rawPayload === null) return null;

  let cleaned: unknown = rawPayload;

  if (module === 'attachments' && Array.isArray(rawPayload)) {
    cleaned = (rawPayload as ProjectAttachment[]).map((att) => {
      if (att.data && att.data.length > 32 * 1024) {
        const { data: _drop, ...rest } = att;
        void _drop;
        return rest;
      }
      return att;
    });
  } else if (module === 'documents' && Array.isArray(rawPayload)) {
    cleaned = (rawPayload as ProjectDocument[]).map((d) => {
      const { data_url: _dropUrl, ...rest } = d;
      void _dropUrl;
      if (rest.extracted_text && rest.extracted_text.length > INLINE_TEXT_LIMIT) {
        return {
          ...rest,
          text_length: rest.text_length ?? rest.extracted_text.length,
          extracted_text: rest.extracted_text.slice(0, TEXT_PREVIEW_LIMIT),
        };
      }
      return rest;
    });
  }

  return stripUndefined(cleaned);
}

function hasMeaningfulData(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  return Boolean(value);
}

export function resetCloudSyncState(): void {
  for (const timer of pendingTimers.values()) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
  hydratedProjects.clear();
  hydratingProjects.clear();
  prefsHydratedForUid = null;
  adapter?.setCloudSyncStatus('idle', null);
}

export function scheduleEngagementSync(
  projectId: string,
  module: EngagementModuleId,
  payload: unknown
): void {
  if (!projectId || suppressCloudWrites > 0 || !canCloudSync()) return;

  const key = `${projectId}:${module}`;
  const existing = pendingTimers.get(key);
  if (existing) clearTimeout(existing);

  adapter?.setCloudSyncStatus('syncing');

  const timer = setTimeout(() => {
    pendingTimers.delete(key);
    void flushEngagementModule(projectId, module, payload);
  }, DEBOUNCE_MS);
  pendingTimers.set(key, timer);
}

async function flushEngagementModule(
  projectId: string,
  module: EngagementModuleId,
  rawPayload: unknown
): Promise<void> {
  if (!canCloudSync() || !db || !auth?.currentUser?.uid) return;

  const sanitized = sanitizeModulePayload(module, rawPayload);
  let serializedLen: number;
  try {
    serializedLen = JSON.stringify(sanitized).length;
  } catch {
    adapter?.setCloudSyncStatus('error');
    return;
  }

  if (serializedLen > MAX_FIRESTORE_PAYLOAD_CHARS) {
    console.warn(`[S3T Cloud Sync] Skipping ${projectId}/${module}: payload ${serializedLen} chars exceeds safe 900 KB limit.`);
    adapter?.setCloudSyncStatus('error');
    return;
  }

  const now = new Date().toISOString();
  try {
    await setDoc(doc(db, 'projects', projectId, 'engagement', module), {
      module,
      payload: sanitized,
      updated_at: now,
      updated_by: auth.currentUser.uid,
    });
    if (pendingTimers.size === 0) {
      adapter?.setCloudSyncStatus('synced', now);
    }
  } catch (err) {
    console.warn(`[S3T Cloud Sync] Failed to save ${projectId}/${module}:`, err);
    adapter?.setCloudSyncStatus('error');
  }
}

export function schedulePreferencesSync(): void {
  if (suppressCloudWrites > 0 || !canCloudSync() || !adapter) return;
  const key = '__user_prefs__';
  const existing = pendingTimers.get(key);
  if (existing) clearTimeout(existing);

  adapter.setCloudSyncStatus('syncing');

  const timer = setTimeout(() => {
    pendingTimers.delete(key);
    void flushPreferences();
  }, DEBOUNCE_MS);
  pendingTimers.set(key, timer);
}

async function flushPreferences(): Promise<void> {
  if (!canCloudSync() || !db || !auth?.currentUser?.uid || !adapter) return;
  const prefs = adapter.getUserPreferences();
  const now = new Date().toISOString();
  try {
    await setDoc(doc(db, 'users', auth.currentUser.uid, 'preferences', 'commercial'), {
      governancePolicy: stripUndefined(prefs.governancePolicy),
      forex: stripUndefined(prefs.forex.slice(0, 50)),
      secondaryCurrency: prefs.secondaryCurrency || 'USD',
      updated_at: now,
    });
    if (pendingTimers.size === 0) {
      adapter.setCloudSyncStatus('synced', now);
    }
  } catch (err) {
    console.warn('[S3T Cloud Sync] Failed to save user commercial preferences:', err);
    adapter.setCloudSyncStatus('error');
  }
}

export async function hydrateProjectEngagement(projectId: string): Promise<void> {
  if (!projectId || !canCloudSync() || !db || !adapter) return;
  if (hydratedProjects.has(projectId) || hydratingProjects.has(projectId)) return;

  hydratingProjects.add(projectId);
  try {
    const snap = await getDocs(collection(db, 'projects', projectId, 'engagement'));
    if (!canCloudSync()) return;

    if (!snap.empty) {
      const remote: ProjectEngagementSnapshot = {};
      for (const d of snap.docs) {
        const data = d.data() as { module?: string; payload?: unknown };
        const mod = (data.module ?? d.id) as EngagementModuleId;
        if (ENGAGEMENT_MODULE_IDS.includes(mod)) {
          (remote as Record<string, unknown>)[mod] = data.payload;
        }
      }
      withoutCloudWrite(() => {
        adapter?.applyProjectSnapshot(projectId, remote);
      });
    } else {
      // Back up any pre-existing local browser data to Firestore on first sync.
      const local = adapter.getProjectSnapshot(projectId);
      for (const mod of ENGAGEMENT_MODULE_IDS) {
        const val = local[mod];
        if (hasMeaningfulData(val)) {
          scheduleEngagementSync(projectId, mod, val);
        }
      }
    }

    hydratedProjects.add(projectId);
    if (pendingTimers.size === 0) {
      adapter.setCloudSyncStatus('synced', new Date().toISOString());
    }
  } catch (err) {
    console.warn(`[S3T Cloud Sync] Failed to hydrate project ${projectId}:`, err);
    adapter.setCloudSyncStatus('error');
  } finally {
    hydratingProjects.delete(projectId);
  }
}

export async function hydrateUserPreferences(): Promise<void> {
  if (!canCloudSync() || !db || !auth?.currentUser?.uid || !adapter) return;
  const uid = auth.currentUser.uid;
  if (prefsHydratedForUid === uid) return;

  prefsHydratedForUid = uid;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'commercial'));
    if (!snap.exists()) return;
    const data = snap.data() as Partial<UserCommercialPreferences>;
    withoutCloudWrite(() => {
      const cur = adapter!.getUserPreferences();
      adapter!.applyUserPreferences({
        governancePolicy: data.governancePolicy ?? cur.governancePolicy,
        forex: Array.isArray(data.forex) && data.forex.length > 0 ? data.forex : cur.forex,
        secondaryCurrency:
          typeof data.secondaryCurrency === 'string' && data.secondaryCurrency.trim()
            ? data.secondaryCurrency
            : cur.secondaryCurrency,
      });
    });
  } catch (err) {
    console.warn('[S3T Cloud Sync] Failed to hydrate user preferences:', err);
    prefsHydratedForUid = null;
  }
}
