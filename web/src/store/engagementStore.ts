// S3T — Zustand store for engagement-level state (per-project financial data)
// Persists to localStorage keyed by project ID
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type {
  RateCardItem, EngagementResource, ProjectEngagementConfig,
  ExpenseItem, ForexRate, ProjectAttachment,
  PaymentMilestone, RaidItem, PricingSnapshot, ProjectDocument,
  MarginGovernancePolicy, ApprovalAuditEntry, ComplianceRow,
} from '../lib/calculations';
import {
  DEFAULT_RATE_CARD, DEFAULT_FOREX, DEFAULT_ENGAGEMENT_CONFIG, DEFAULT_GOVERNANCE_POLICY,
} from '../lib/calculations';
import type { ArchitectureDiagram } from '../lib/architecture';
import {
  clearAllFileBlobs,
  dataUrlToBlob,
  deleteProjectFileBlobs,
  INLINE_TEXT_LIMIT,
  saveFileBlob,
  TEXT_PREVIEW_LIMIT,
} from '../lib/fileBlobStore';

let lastStorageErrorAt = 0;

function emitStorageError(message: string): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastStorageErrorAt < 4000) return;
  lastStorageErrorAt = now;
  window.dispatchEvent(new CustomEvent('s3t-storage-error', { detail: { message } }));
}

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(name) : null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(name, value);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'QuotaExceededError'
          ? 'Browser localStorage is full. Large files belong in IndexedDB — try removing old unused projects or resetting demo data.'
          : 'Could not persist workspace changes to browser storage.';
      emitStorageError(msg);
    }
  },
  removeItem: (name) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(name);
      }
    } catch {
      // Ignore removal errors
    }
  },
};

let legacyMigrationStarted = false;

async function migrateLegacyInlineBlobs(): Promise<void> {
  if (legacyMigrationStarted || typeof indexedDB === 'undefined') return;
  legacyMigrationStarted = true;

  const state = useEngagementStore.getState();
  const nextAttachments: Record<string, ProjectAttachment[]> = { ...state.attachments };
  let attChanged = false;

  for (const [pid, list] of Object.entries(state.attachments)) {
    let rowChanged = false;
    const updated = await Promise.all(
      list.map(async (att) => {
        if (!att.blob_id && att.data && att.data.length > 32 * 1024) {
          const blob = dataUrlToBlob(att.data);
          if (blob) {
            const blobId = `att-${att.id || crypto.randomUUID().slice(0, 8)}`;
            const saved = await saveFileBlob({
              id: blobId,
              projectId: pid,
              name: att.name,
              mimeType: att.type || blob.type || 'application/octet-stream',
              size: att.size || blob.size,
              blob,
            });
            if (saved) {
              rowChanged = true;
              const { data: _drop, ...rest } = att;
              void _drop;
              return { ...rest, blob_id: blobId };
            }
          }
        }
        return att;
      })
    );
    if (rowChanged) {
      nextAttachments[pid] = updated;
      attChanged = true;
    }
  }

  const nextDocuments: Record<string, ProjectDocument[]> = { ...state.documents };
  let docChanged = false;

  for (const [pid, list] of Object.entries(state.documents)) {
    let rowChanged = false;
    const updated = await Promise.all(
      list.map(async (doc) => {
        let cur: ProjectDocument = doc;
        if (!cur.blob_id && cur.data_url) {
          const blob = dataUrlToBlob(cur.data_url);
          if (blob) {
            const blobId = `doc-${cur.id}`;
            const saved = await saveFileBlob({
              id: blobId,
              projectId: pid,
              name: cur.name,
              mimeType: cur.mime_type || blob.type || 'application/octet-stream',
              size: cur.size || blob.size,
              blob,
            });
            if (saved) {
              rowChanged = true;
              const { data_url: _drop, ...rest } = cur;
              void _drop;
              cur = { ...rest, blob_id: blobId };
            }
          }
        }
        if (!cur.text_blob_id && cur.extracted_text && cur.extracted_text.length > INLINE_TEXT_LIMIT) {
          const textBlobId = `txt-${cur.id}`;
          const saved = await saveFileBlob({
            id: textBlobId,
            projectId: pid,
            name: `${cur.name}.extracted.txt`,
            mimeType: 'text/plain;charset=utf-8',
            size: cur.extracted_text.length,
            text: cur.extracted_text,
          });
          if (saved) {
            rowChanged = true;
            cur = {
              ...cur,
              text_blob_id: textBlobId,
              text_length: cur.extracted_text.length,
              extracted_text: cur.extracted_text.slice(0, TEXT_PREVIEW_LIMIT),
            };
          }
        }
        return cur;
      })
    );
    if (rowChanged) {
      nextDocuments[pid] = updated;
      docChanged = true;
    }
  }

  if (attChanged || docChanged) {
    useEngagementStore.setState({
      ...(attChanged ? { attachments: nextAttachments } : {}),
      ...(docChanged ? { documents: nextDocuments } : {}),
    });
  }
}

interface EngagementState {
  // Per-project data (keyed by projectId)
  rateCards: Record<string, RateCardItem[]>;
  resources: Record<string, EngagementResource[]>;
  configs: Record<string, ProjectEngagementConfig>;
  expenses: Record<string, ExpenseItem[]>;
  attachments: Record<string, ProjectAttachment[]>;
  milestones: Record<string, PaymentMilestone[]>;
  raidItems: Record<string, RaidItem[]>;
  snapshots: Record<string, PricingSnapshot[]>;
  documents: Record<string, ProjectDocument[]>;
  complianceRows: Record<string, ComplianceRow[]>;
  architectures: Record<string, ArchitectureDiagram>;
  approvalLogs: Record<string, ApprovalAuditEntry[]>;
  governancePolicy: MarginGovernancePolicy;
  forex: ForexRate[];
  secondaryCurrency: string;
  isForexLoading: boolean;

  // Actions
  getRateCard: (projectId: string) => RateCardItem[];
  setRateCard: (projectId: string, rc: RateCardItem[]) => void;
  getResources: (projectId: string) => EngagementResource[];
  setResources: (projectId: string, res: EngagementResource[]) => void;
  getConfig: (projectId: string) => ProjectEngagementConfig;
  setConfig: (projectId: string, cfg: ProjectEngagementConfig) => void;
  updateConfig: (projectId: string, updates: Partial<ProjectEngagementConfig>) => void;
  getExpenses: (projectId: string) => ExpenseItem[];
  setExpenses: (projectId: string, exp: ExpenseItem[]) => void;
  getAttachments: (projectId: string) => ProjectAttachment[];
  setAttachments: (projectId: string, att: ProjectAttachment[]) => void;
  getMilestones: (projectId: string) => PaymentMilestone[];
  setMilestones: (projectId: string, items: PaymentMilestone[]) => void;
  getRaidItems: (projectId: string) => RaidItem[];
  setRaidItems: (projectId: string, items: RaidItem[]) => void;
  getSnapshots: (projectId: string) => PricingSnapshot[];
  setSnapshots: (projectId: string, items: PricingSnapshot[]) => void;
  getDocuments: (projectId: string) => ProjectDocument[];
  setDocuments: (projectId: string, items: ProjectDocument[]) => void;
  getComplianceRows: (projectId: string) => ComplianceRow[];
  setComplianceRows: (projectId: string, items: ComplianceRow[]) => void;
  getArchitecture: (projectId: string) => ArchitectureDiagram | null;
  setArchitecture: (projectId: string, arch: ArchitectureDiagram | null) => void;
  getApprovalLogs: (projectId: string) => ApprovalAuditEntry[];
  setApprovalLogs: (projectId: string, items: ApprovalAuditEntry[]) => void;
  appendApprovalLog: (projectId: string, entry: ApprovalAuditEntry) => void;
  setGovernancePolicy: (policy: MarginGovernancePolicy) => void;
  setForex: (forex: ForexRate[]) => void;
  setForexLoading: (v: boolean) => void;
  setSecondaryCurrency: (code: string) => void;
  pruneProject: (projectId: string) => void;
  resetAll: () => void;
}

export const useEngagementStore = create<EngagementState>()(
  persist(
    (set, get) => ({
      rateCards: {},
      resources: {},
      configs: {},
      expenses: {},
      attachments: {},
      milestones: {},
      raidItems: {},
      snapshots: {},
      documents: {},
      complianceRows: {},
      architectures: {},
      approvalLogs: {},
      governancePolicy: { ...DEFAULT_GOVERNANCE_POLICY },
      forex: DEFAULT_FOREX,
      secondaryCurrency: 'USD',
      isForexLoading: false,

      getRateCard: (pid) => get().rateCards[pid] ?? DEFAULT_RATE_CARD.map(r => ({ ...r, project_id: pid })),
      setRateCard: (pid, rc) => set(s => ({ rateCards: { ...s.rateCards, [pid]: rc } })),

      getResources: (pid) => get().resources[pid] ?? [],
      setResources: (pid, res) => set(s => ({ resources: { ...s.resources, [pid]: res } })),

      getConfig: (pid) => get().configs[pid] ?? { ...DEFAULT_ENGAGEMENT_CONFIG },
      setConfig: (pid, cfg) => set(s => ({ configs: { ...s.configs, [pid]: cfg } })),
      updateConfig: (pid, updates) => {
        const cur = get().configs[pid] ?? { ...DEFAULT_ENGAGEMENT_CONFIG };
        set(s => ({ configs: { ...s.configs, [pid]: { ...cur, ...updates } } }));
      },

      getExpenses: (pid) => get().expenses[pid] ?? [],
      setExpenses: (pid, exp) => set(s => ({ expenses: { ...s.expenses, [pid]: exp } })),

      getAttachments: (pid) => get().attachments[pid] ?? [],
      setAttachments: (pid, att) => set(s => ({ attachments: { ...s.attachments, [pid]: att } })),

      getMilestones: (pid) => get().milestones[pid] ?? [],
      setMilestones: (pid, items) => set(s => ({ milestones: { ...s.milestones, [pid]: items } })),

      getRaidItems: (pid) => get().raidItems[pid] ?? [],
      setRaidItems: (pid, items) => set(s => ({ raidItems: { ...s.raidItems, [pid]: items } })),

      getSnapshots: (pid) => get().snapshots[pid] ?? [],
      setSnapshots: (pid, items) => set(s => ({ snapshots: { ...s.snapshots, [pid]: items } })),

      getDocuments: (pid) => get().documents[pid] ?? [],
      setDocuments: (pid, items) => set(s => ({ documents: { ...s.documents, [pid]: items } })),

      getComplianceRows: (pid) => get().complianceRows[pid] ?? [],
      setComplianceRows: (pid, items) => set(s => ({ complianceRows: { ...s.complianceRows, [pid]: items } })),

      getArchitecture: (pid) => get().architectures[pid] ?? null,
      setArchitecture: (pid, arch) =>
        set(s => {
          const next = { ...s.architectures };
          if (arch) next[pid] = arch;
          else delete next[pid];
          return { architectures: next };
        }),

      getApprovalLogs: (pid) => get().approvalLogs[pid] ?? [],
      setApprovalLogs: (pid, items) => set(s => ({ approvalLogs: { ...s.approvalLogs, [pid]: items } })),
      appendApprovalLog: (pid, entry) =>
        set(s => ({
          approvalLogs: {
            ...s.approvalLogs,
            [pid]: [entry, ...(s.approvalLogs[pid] ?? [])],
          },
        })),
      setGovernancePolicy: (policy) => set({ governancePolicy: policy }),

      setForex: (forex) => set({ forex }),
      setForexLoading: (v) => set({ isForexLoading: v }),
      setSecondaryCurrency: (code) => set({ secondaryCurrency: code }),

      pruneProject: (projectId) => {
        void deleteProjectFileBlobs(projectId);
        set((s) => {
          const omit = <T,>(rec: Record<string, T>): Record<string, T> => {
            if (!(projectId in rec)) return rec;
            const next = { ...rec };
            delete next[projectId];
            return next;
          };
          return {
            rateCards: omit(s.rateCards),
            resources: omit(s.resources),
            configs: omit(s.configs),
            expenses: omit(s.expenses),
            attachments: omit(s.attachments),
            milestones: omit(s.milestones),
            raidItems: omit(s.raidItems),
            snapshots: omit(s.snapshots),
            documents: omit(s.documents),
            complianceRows: omit(s.complianceRows),
            architectures: omit(s.architectures),
            approvalLogs: omit(s.approvalLogs),
          };
        });
      },

      resetAll: () => {
        void clearAllFileBlobs();
        set({
          rateCards: {},
          resources: {},
          configs: {},
          expenses: {},
          attachments: {},
          milestones: {},
          raidItems: {},
          snapshots: {},
          documents: {},
          complianceRows: {},
          architectures: {},
          approvalLogs: {},
          governancePolicy: { ...DEFAULT_GOVERNANCE_POLICY },
          forex: DEFAULT_FOREX.map((f) => ({ ...f })),
          secondaryCurrency: 'USD',
          isForexLoading: false,
        });
      },
    }),
    {
      name: 's3t-engagement-store',
      storage: createJSONStorage(() => safeLocalStorage),
      onRehydrateStorage: () => () => {
        setTimeout(() => {
          void migrateLegacyInlineBlobs();
        }, 0);
      },
    }
  )
);
