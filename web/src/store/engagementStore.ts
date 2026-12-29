// S3T — Zustand store for engagement-level state (per-project financial data)
// Persists to localStorage keyed by project ID
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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

      pruneProject: (projectId) =>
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
        }),

      resetAll: () =>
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
        }),
    }),
    {
      name: 's3t-engagement-store',
    }
  )
);
