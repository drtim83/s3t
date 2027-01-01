import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardCheck, Upload, Sparkles, ShieldAlert, FileSpreadsheet, FileText,
  Plus, Trash2, Search, AlertTriangle, CheckCircle2, Loader2, X, StopCircle,
} from 'lucide-react';
import { useUIStore, useAuthStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { useEntitlement } from '../../hooks/useEntitlement';
import { useBillingStore } from '../../store/billingStore';
import { aiRequestHeaders, getByok } from '../../lib/billing';
import {
  calcComplianceSummary,
  type CompliancePriority,
  type ComplianceRow,
  type ComplianceStatus,
  type RaidItem,
} from '../../lib/calculations';
import {
  draftComplianceLocally,
  exportComplianceDocx,
  exportComplianceExcel,
  parseComplianceFile,
} from '../../lib/complianceParser';
import { getFileBlob } from '../../lib/fileBlobStore';
import { Modal } from '../ui/Modal';

const BATCH_SIZE = 30;
const PRIORITIES: CompliancePriority[] = ['M', 'O', 'I'];
const STATUSES: ComplianceStatus[] = ['Comply', 'Partially Comply', 'Non-Comply', 'Noted', 'Pending'];

type StatusFilter = 'All' | 'Risk' | ComplianceStatus;
type DraftScope = 'empty' | 'selected' | 'all';
type ModelTier = 'standard' | 'deep';
type LanguageMode = 'match' | 'en' | 'bm';

const STATUS_BADGE: Record<ComplianceStatus, string> = {
  Comply: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'Partially Comply': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'Non-Comply': 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  Noted: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  Pending: 'bg-secondary text-muted-foreground border-border',
};

const PRIORITY_BADGE: Record<CompliancePriority, string> = {
  M: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  O: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  I: 'bg-secondary text-muted-foreground border-border',
};

function estimateCredits(rows: ComplianceRow[], refChars: number, tier: ModelTier): number {
  if (rows.length === 0) return 0;
  // Helium: $1.50/1M in, $7.50/1M out (1 credit = $0.01). Neon: 2x.
  const mult = tier === 'deep' ? 2 : 1;
  const batches = Math.max(1, Math.ceil(rows.length / BATCH_SIZE));
  const estInTokens = batches * Math.min(refChars / 4, 12500) + rows.reduce((s, r) => s + Math.ceil(r.requirement.length / 4) + 30, 0);
  const estOutTokens = rows.length * 140; // avg response + thinking overhead
  const usd = ((estInTokens * 1.5 + estOutTokens * 7.5) / 1_000_000) * mult;
  return Math.max(1, Math.ceil(usd / 0.01));
}

export function CompliancePage() {
  const { activeProject } = useUIStore();
  const isDemoMode = useAuthStore(s => s.isDemoMode);
  const {
    getComplianceRows,
    setComplianceRows,
    getDocuments,
    getRaidItems,
    setRaidItems,
  } = useEngagementStore();
  const entitlement = useEntitlement();
  const { success, error: toastError, info } = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const pid = activeProject?.id ?? '';
  const rows = getComplianceRows(pid);
  const documents = getDocuments(pid);
  const raidItems = getRaidItems(pid);

  const [importing, setImporting] = useState(false);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [bilingual, setBilingual] = useState(true);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | CompliancePriority>('All');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // AI Draft controls & pre-flight modal
  const [estimatorOpen, setEstimatorOpen] = useState(false);
  const [draftScope, setDraftScope] = useState<DraftScope>('empty');
  const [modelTier, setModelTier] = useState<ModelTier>('standard');
  const [language, setLanguage] = useState<LanguageMode>('match');
  const [selectedRefDocIds, setSelectedRefDocIds] = useState<Set<string>>(new Set());
  const [loadedRefTexts, setLoadedRefTexts] = useState<Record<string, string>>({});
  const [singleTargetId, setSingleTargetId] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [progress, setProgress] = useState({ batch: 0, totalBatches: 0, doneRows: 0, totalRows: 0 });
  const [lastEngineLabel, setLastEngineLabel] = useState<string | null>(null);

  const summary = useMemo(() => calcComplianceSummary(rows), [rows]);
  const clausesOnly = useMemo(() => rows.filter(r => !r.is_section_header), [rows]);
  const gapCount = useMemo(
    () => clausesOnly.filter(r => (r.status === 'Partially Comply' || r.status === 'Non-Comply') && !r.pushed_to_raid).length,
    [clausesOnly]
  );

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filteredClauses = clausesOnly.filter(r => {
      if (priorityFilter !== 'All' && r.priority !== priorityFilter) return false;
      if (statusFilter === 'Risk') {
        if (!(r.priority === 'M' && (r.status === 'Non-Comply' || r.status === 'Partially Comply' || r.status === 'Pending'))) return false;
      } else if (statusFilter !== 'All' && r.status !== statusFilter) {
        return false;
      }
      if (q && !(`${r.row_no} ${r.section} ${r.requirement} ${r.response} ${r.reference}`.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });

    const visibleSections = new Set(filteredClauses.map(c => c.section));
    return rows.filter(r => {
      if (r.is_section_header) return visibleSections.has(r.section);
      return filteredClauses.includes(r);
    });
  }, [rows, clausesOnly, search, priorityFilter, statusFilter]);

  const refDocs = useMemo(
    () => documents.filter(d => (d.text_length ?? d.extracted_text?.length ?? 0) > 20),
    [documents]
  );

  // Hydrate full text from IndexedDB for selected Vault reference docs
  useEffect(() => {
    const missing = refDocs.filter(
      d => selectedRefDocIds.has(d.id) && d.text_blob_id && !(d.id in loadedRefTexts)
    );
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(
      missing.map(async d => {
        const rec = await getFileBlob(d.text_blob_id!, pid);
        return [d.id, rec?.text ?? d.extracted_text] as const;
      })
    ).then(entries => {
      if (cancelled) return;
      setLoadedRefTexts(prev => {
        const next = { ...prev };
        for (const [id, text] of entries) next[id] = text;
        return next;
      });
    });
    return () => { cancelled = true; };
  }, [refDocs, selectedRefDocIds, loadedRefTexts, pid]);

  const maxRefDocs = entitlement.gated && !entitlement.isPro ? 1 : 3;

  const rawRefCharCount = useMemo(
    () =>
      refDocs
        .filter(d => selectedRefDocIds.has(d.id))
        .slice(0, maxRefDocs)
        .reduce((s, d) => s + (loadedRefTexts[d.id]?.length ?? d.text_length ?? d.extracted_text.length) + d.name.length + 12, 0),
    [refDocs, selectedRefDocIds, maxRefDocs, loadedRefTexts]
  );

  const activeRefContext = useMemo(() => {
    const chosen = refDocs.filter(d => selectedRefDocIds.has(d.id)).slice(0, maxRefDocs);
    return chosen
      .map(d => `=== ${d.name} (${d.category}) ===\n${loadedRefTexts[d.id] ?? d.extracted_text}`)
      .join('\n\n')
      .slice(0, 50000);
  }, [refDocs, selectedRefDocIds, maxRefDocs, loadedRefTexts]);

  const targetDraftRows = useMemo(() => {
    if (singleTargetId) return clausesOnly.filter(r => r.id === singleTargetId);
    if (draftScope === 'selected') return clausesOnly.filter(r => selectedIds.has(r.id));
    if (draftScope === 'all') return clausesOnly;
    return clausesOnly.filter(r => r.status === 'Pending' || !r.response.trim());
  }, [singleTargetId, draftScope, clausesOnly, selectedIds]);

  const estCredits = useMemo(
    () => estimateCredits(targetDraftRows, activeRefContext.length, modelTier),
    [targetDraftRows, activeRefContext.length, modelTier]
  );

  const actualEnt = useBillingStore(s => s.entitlement);
  const byokConfigured =
    !isDemoMode &&
    Boolean(getByok()) &&
    (actualEnt?.plan === 'basic' || (actualEnt?.plan === 'pro' && (actualEnt.creditsRemaining ?? 0) <= 0));

  function updateRow(id: string, patch: Partial<ComplianceRow>) {
    setComplianceRows(pid, rows.map(r => (r.id === id ? { ...r, ...patch } : r)));
  }

  function deleteRow(id: string) {
    setComplianceRows(pid, rows.filter(r => r.id !== id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function addClause() {
    const nextNo = String(clausesOnly.length + 1);
    const newRow: ComplianceRow = {
      id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
      project_id: pid,
      row_no: nextNo,
      section: clausesOnly[clausesOnly.length - 1]?.section || 'GENERAL',
      requirement: '',
      priority: 'M',
      status: 'Pending',
      response: '',
      reference: '',
    };
    setComplianceRows(pid, [...rows, newRow]);
  }

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    const ids = visibleRows.filter(r => !r.is_section_header).map(r => r.id);
    const allSelected = ids.length > 0 && ids.every(id => selectedIds.has(id));
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allSelected) ids.forEach(id => next.delete(id));
      else ids.forEach(id => next.add(id));
      return next;
    });
  }

  function toggleRefDoc(docId: string) {
    setSelectedRefDocIds(prev => {
      const next = new Set(prev);
      if (next.has(docId)) {
        next.delete(docId);
      } else {
        if (next.size >= maxRefDocs) {
          if (maxRefDocs === 1) {
            next.clear();
            info('Single reference doc on Basic', 'Upgrade to Pro to ground compliance responses across up to 3 Vault documents at once.');
          } else {
            info('Max 3 reference documents', 'Deselect one document before adding another.');
            return prev;
          }
        }
        next.add(docId);
      }
      return next;
    });
  }

  async function handleFileImport(file: File | undefined) {
    if (!file || !pid) return;
    setImporting(true);
    try {
      const res = await parseComplianceFile(file, pid);
      if (res.rows.length === 0) {
        toastError(
          'No compliance table detected',
          `Could not find bilingual/English compliance columns in ${file.name}. Ensure the sheet has columns such as No./Bil., Requirement/Skop Kerja, and Compliance/Pematuhan.`
        );
        return;
      }
      let renamedCollisions = 0;
      let incomingRows = res.rows;
      if (importMode === 'append' && rows.length > 0) {
        const existingRowNos = new Set(rows.filter(r => !r.is_section_header).map(r => r.row_no.trim().toLowerCase()));
        incomingRows = res.rows.map(r => {
          if (r.is_section_header) return r;
          const key = r.row_no.trim().toLowerCase();
          if (existingRowNos.has(key)) {
            renamedCollisions++;
            const prefixed = `IMP-${r.row_no}`;
            existingRowNos.add(prefixed.toLowerCase());
            return { ...r, row_no: prefixed };
          }
          existingRowNos.add(key);
          return r;
        });
      }
      const nextRows = importMode === 'append' ? [...rows, ...incomingRows] : incomingRows;
      setComplianceRows(pid, nextRows);
      setSelectedIds(new Set());
      const importedClauses = incomingRows.filter(r => !r.is_section_header).length;
      const importedSections = incomingRows.filter(r => r.is_section_header).length;
      success(
        'Compliance table imported (0 AI credits)',
        `${importedClauses} clauses & ${importedSections} sections extracted deterministically from ${file.name}.${renamedCollisions > 0 ? ` Prefixed ${renamedCollisions} colliding row number(s) with IMP-.` : ''}`
      );
    } catch (err) {
      toastError('Import failed', err instanceof Error ? err.message : 'Unable to parse file');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function openBulkEstimator(scope: DraftScope = draftScope) {
    setSingleTargetId(null);
    setDraftScope(scope);
    if (selectedRefDocIds.size === 0 && refDocs.length > 0) {
      const preferred = refDocs.find(d => d.category === 'RFP Response') ?? refDocs[0];
      setSelectedRefDocIds(new Set([preferred.id]));
    }
    setEstimatorOpen(true);
  }

  function openSingleEstimator(rowId: string) {
    setSingleTargetId(rowId);
    if (selectedRefDocIds.size === 0 && refDocs.length > 0) {
      const preferred = refDocs.find(d => d.category === 'RFP Response') ?? refDocs[0];
      setSelectedRefDocIds(new Set([preferred.id]));
    }
    setEstimatorOpen(true);
  }

  async function runBatchDraft() {
    const queue = targetDraftRows;
    if (queue.length === 0) {
      info('Nothing to draft', 'No rows match your selected drafting scope.');
      return;
    }

    setEstimatorOpen(false);
    setDrafting(true);
    cancelRef.current = false;

    const totalBatches = Math.ceil(queue.length / BATCH_SIZE);
    setProgress({ batch: 0, totalBatches, doneRows: 0, totalRows: queue.length });

    let workingRows = [...rows];
    let totalCreditsUsed = 0;
    let engineLabel = 'Local Deterministic Fallback';
    let updatedCount = 0;

    try {
      for (let b = 0; b < totalBatches; b++) {
        if (cancelRef.current) break;
        const slice = queue.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
        setProgress({ batch: b + 1, totalBatches, doneRows: b * BATCH_SIZE, totalRows: queue.length });

        let batchDrafts: Pick<ComplianceRow, 'id' | 'status' | 'response' | 'reference' | 'risk_note'>[] | null = null;
        const canCallCloud = !isDemoMode;

        if (canCallCloud) {
          try {
            const res = await fetch('/api/draft-compliance', {
              method: 'POST',
              headers: await aiRequestHeaders(byokConfigured),
              body: JSON.stringify({
                rows: slice.map(r => ({
                  id: r.id,
                  row_no: r.row_no,
                  section: r.section,
                  requirement: r.requirement,
                  priority: r.priority,
                })),
                referenceContext: activeRefContext,
                modelTier,
                language,
              }),
            });
            if (res.ok) {
              const payload = (await res.json()) as {
                mode?: string;
                engine?: string;
                source?: string;
                model?: string;
                creditsUsed?: number;
                drafts?: Pick<ComplianceRow, 'id' | 'status' | 'response' | 'reference' | 'risk_note'>[];
              };
              if (payload.mode === 'cloud' && Array.isArray(payload.drafts)) {
                batchDrafts = payload.drafts;
                totalCreditsUsed += payload.creditsUsed ?? 0;
                engineLabel = `${payload.model ?? payload.engine ?? 'Cloud AI'} (${payload.source === 'byok' ? 'BYOK' : 'Managed'})`;
              }
            } else {
              const fail = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
              if (fail.code && fail.code !== 'AUTH_REQUIRED' && fail.message) {
                info('Switched to local drafter', fail.message);
              }
            }
          } catch {
            // Graceful fallback to deterministic matcher offline / in Demo Sandbox
          }
        }

        if (!batchDrafts) {
          batchDrafts = draftComplianceLocally(slice, activeRefContext, language);
          engineLabel = 'Local Deterministic Matcher';
        }

        const draftMap = new Map(batchDrafts.map(d => [d.id, d]));
        workingRows = workingRows.map(r => {
          const d = draftMap.get(r.id);
          if (!d) return r;
          updatedCount++;
          return {
            ...r,
            status: STATUSES.includes(d.status) ? d.status : r.status,
            response: d.response ?? r.response,
            reference: d.reference ?? r.reference,
            risk_note: d.risk_note ?? r.risk_note,
          };
        });
        setComplianceRows(pid, workingRows);
      }

      setLastEngineLabel(engineLabel);
      setProgress({ batch: totalBatches, totalBatches, doneRows: updatedCount, totalRows: queue.length });

      if (cancelRef.current) {
        info('Drafting cancelled', `Saved ${updatedCount} drafted row(s) so far.`);
      } else {
        success(
          `Drafted ${updatedCount} compliance row(s)`,
          totalCreditsUsed > 0
            ? `${engineLabel} · ${totalCreditsUsed.toFixed(2)} AI credits used.`
            : `${engineLabel} · 0 S3T credits charged.`
        );
        if (totalCreditsUsed > 0) void entitlement.refresh();
      }
    } finally {
      setDrafting(false);
      setSingleTargetId(null);
    }
  }

  function handlePushGapsToRaid() {
    const gaps = clausesOnly.filter(
      r => (r.status === 'Partially Comply' || r.status === 'Non-Comply') && !r.pushed_to_raid
    );
    if (gaps.length === 0) {
      info('No new compliance gaps', 'All Partially Comply / Non-Comply clauses have already been pushed to RAID.');
      return;
    }

    const newRaid: RaidItem[] = gaps.map(g => ({
      id: `raid-cmp-${crypto.randomUUID().slice(0, 6)}`,
      project_id: pid,
      type: 'Risk',
      title: `Compliance Gap [${g.priority}] Clause ${g.row_no}: ${g.requirement.slice(0, 72)}`,
      description: g.risk_note || g.response || g.requirement,
      owner: g.owner || 'Solution Architect',
      probability: g.status === 'Non-Comply' ? (g.priority === 'M' ? 75 : 45) : (g.priority === 'M' ? 45 : 30),
      cost_impact: g.priority === 'M' ? 150000 : 60000,
      mitigation: g.response || 'Propose alternative architecture or negotiate clarification during tender Q&A.',
      status: 'Open',
      include_in_sow: true,
      source_doc: g.source_doc || 'Compliance Matrix',
    }));

    setRaidItems(pid, [...newRaid, ...raidItems]);
    const pushedIds = new Set(gaps.map(g => g.id));
    setComplianceRows(
      pid,
      rows.map(r => (pushedIds.has(r.id) ? { ...r, pushed_to_raid: true } : r))
    );
    success(
      `Pushed ${newRaid.length} gap(s) to RAID`,
      'EMV exposure added automatically on /raid with Include in SOW enabled.'
    );
  }

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">RFP Compliance Matrix</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project to manage its Jadual Pematuhan / Compliance Matrix.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">RFP Compliance Matrix <span className="text-base font-medium text-muted-foreground">· Jadual Pematuhan</span></h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeProject.name} · Zero-token Word &amp; Excel table import (BM/EN merged headers), chunked AI drafting, disqualification risk alerts &amp; RAID push.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground px-2 py-1 rounded-lg border border-border bg-secondary/40">
            <input
              type="checkbox"
              checked={bilingual}
              onChange={e => setBilingual(e.target.checked)}
            />
            Bilingual BM/EN Export
          </label>
          <button
            type="button"
            onClick={() => void exportComplianceExcel(activeProject.name, rows, bilingual)}
            className="btn-secondary btn-sm"
            disabled={clausesOnly.length === 0}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => void exportComplianceDocx(activeProject.name, rows, bilingual)}
            className="btn-secondary btn-sm"
            disabled={clausesOnly.length === 0}
          >
            <FileText className="w-3.5 h-3.5 text-blue-400" />
            Export Word
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Clauses</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{summary.totalClauses}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.mandatoryTotal} Mandatory · {summary.optionalTotal} Optional</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Mandatory Coverage</p>
          <p className={`text-2xl font-black mt-1 tabular-nums ${summary.mandatoryCoveragePct >= 0.95 ? 'text-emerald-400' : summary.mandatoryCoveragePct >= 0.75 ? 'text-amber-400' : 'text-red-400'}`}>
            {(summary.mandatoryCoveragePct * 100).toFixed(1)}%
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.mandatoryComplied} / {summary.mandatoryTotal} M complied</p>
        </div>
        <button
          type="button"
          onClick={() => setStatusFilter(prev => (prev === 'Risk' ? 'All' : 'Risk'))}
          className={`card p-4 text-left transition-all border ${
            summary.mandatoryRiskCount > 0
              ? 'border-red-500/50 bg-red-500/10 hover:bg-red-500/15'
              : 'border-emerald-500/30 bg-emerald-500/5'
          } ${statusFilter === 'Risk' ? 'ring-2 ring-red-400' : ''}`}
        >
          <p className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1 text-red-400">
            <AlertTriangle className="w-3 h-3" />
            Disqualification Risk
          </p>
          <p className={`text-2xl font-black mt-1 tabular-nums ${summary.mandatoryRiskCount > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            {summary.mandatoryRiskCount}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {summary.mandatoryRiskCount > 0 ? 'Click to filter M Pending/Non-Comply' : 'All mandatory clauses addressed'}
          </p>
        </button>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Comply / Partial</p>
          <p className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
            {summary.complyCount} <span className="text-base text-amber-400">/ {summary.partialCount}</span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.nonComplyCount} Non-Comply · {summary.notedCount} Noted</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pending Rows</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">{summary.pendingCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {gapCount > 0 ? `${gapCount} gap(s) ready for RAID` : 'No unpushed gaps'}
          </p>
        </div>
      </div>

      {/* Action Bar */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".docx,.xlsx,.xls,.csv"
              className="hidden"
              aria-label="Import compliance sheet file"
              onChange={e => void handleFileImport(e.target.files?.[0])}
            />
            <select
              aria-label="Import mode"
              value={importMode}
              onChange={e => setImportMode(e.target.value as 'replace' | 'append')}
              className="bg-secondary border border-input rounded-lg px-2.5 py-1.5 text-xs text-foreground"
            >
              <option value="replace">Replace table</option>
              <option value="append">Append rows</option>
            </select>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={importing}
              className="btn-secondary btn-sm"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              Import Sheet (.docx / .xlsx / .csv)
            </button>
            <button type="button" onClick={addClause} className="btn-ghost btn-sm">
              <Plus className="w-3.5 h-3.5" />
              Add Clause
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openBulkEstimator(selectedIds.size > 0 ? 'selected' : 'empty')}
              disabled={drafting || clausesOnly.length === 0}
              className="btn-primary btn-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {selectedIds.size > 0 ? `AI Draft Selected (${selectedIds.size})` : 'AI Auto-Draft'}
            </button>
            <button
              type="button"
              onClick={handlePushGapsToRaid}
              disabled={gapCount === 0}
              className="btn-secondary btn-sm"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              Push Gaps to RAID ({gapCount})
            </button>
            <button
              type="button"
              onClick={() => navigate('/raid')}
              className="btn-ghost btn-sm text-xs"
            >
              View RAID →
            </button>
          </div>
        </div>

        {/* Live Batch Progress */}
        {drafting && (
          <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <Loader2 className="w-4 h-4 text-brand-400 animate-spin shrink-0" />
              <div className="flex-1 space-y-1">
                <p className="text-xs font-semibold text-foreground">
                  Drafting batch {progress.batch} of {progress.totalBatches} ({progress.doneRows}/{progress.totalRows} rows)…
                </p>
                <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div
                    className="h-full bg-brand-500 transition-all"
                    style={{ width: `${Math.round((progress.batch / Math.max(1, progress.totalBatches)) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { cancelRef.current = true; }}
              className="btn-secondary btn-sm text-xs text-red-400 border-red-500/30"
            >
              <StopCircle className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Search compliance clauses"
              className="input pl-8 py-1.5 text-xs"
              placeholder="Search clause, requirement, response or reference…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by priority"
            className="bg-secondary border border-input rounded-lg px-2.5 py-1.5 text-xs"
            value={priorityFilter}
            onChange={e => setPriorityFilter(e.target.value as 'All' | CompliancePriority)}
          >
            <option value="All">All Priority</option>
            <option value="M">Mandatory (M)</option>
            <option value="O">Optional (O)</option>
            <option value="I">Info (I)</option>
          </select>
          <select
            aria-label="Filter by compliance status"
            className="bg-secondary border border-input rounded-lg px-2.5 py-1.5 text-xs"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as StatusFilter)}
          >
            <option value="All">All Status</option>
            <option value="Risk">Disqualification Risk (M)</option>
            {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
          </select>
          {(search || priorityFilter !== 'All' || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => { setSearch(''); setPriorityFilter('All'); setStatusFilter('All'); }}
              className="btn-ghost btn-sm text-xs"
            >
              <X className="w-3 h-3" />
              Clear
            </button>
          )}
          {lastEngineLabel && (
            <span className="text-[11px] text-muted-foreground ml-auto flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Last draft: {lastEngineLabel}
            </span>
          )}
        </div>
      </div>

      {/* Compliance Table */}
      <div className="card overflow-hidden">
        {visibleRows.length === 0 ? (
          <div className="p-14 text-center space-y-2">
            <ClipboardCheck className="w-8 h-8 text-muted-foreground mx-auto opacity-50" />
            <p className="text-sm font-semibold text-foreground">No compliance rows match</p>
            <p className="text-xs text-muted-foreground">
              Import a Malaysian RFP Word (<code className="font-mono">LAMPIRAN_T.docx</code>) or Excel (<code className="font-mono">LAMPIRAN_B-2.xlsx</code>) compliance schedule, or clear your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full text-xs">
              <thead>
                <tr>
                  <th className="w-8 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all visible clauses"
                      checked={
                        visibleRows.some(r => !r.is_section_header) &&
                        visibleRows.filter(r => !r.is_section_header).every(r => selectedIds.has(r.id))
                      }
                      onChange={toggleSelectAllVisible}
                    />
                  </th>
                  <th className="w-16">Bil./No.</th>
                  <th className="min-w-[200px]">Skop Kerja &amp; Spesifikasi / Requirement</th>
                  <th className="w-16 text-center">M / O</th>
                  <th className="w-32">Pematuhan / Status</th>
                  <th className="min-w-[200px]">Cadangan &amp; Maklum Balas / Response</th>
                  <th className="w-32">Rujukan / Reference</th>
                  <th className="w-20 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(r => {
                  if (r.is_section_header) {
                    return (
                      <tr key={r.id} className="bg-brand-500/10 border-y border-brand-500/20">
                        <td colSpan={8} className="py-2 px-4 font-bold text-brand-300 text-xs tracking-wide uppercase">
                          {r.requirement}
                        </td>
                      </tr>
                    );
                  }
                  const isRisk = r.priority === 'M' && (r.status === 'Non-Comply' || r.status === 'Partially Comply' || r.status === 'Pending');
                  return (
                    <tr
                      key={r.id}
                      className={isRisk ? 'bg-red-500/5 hover:bg-red-500/10' : 'hover:bg-secondary/30'}
                    >
                      <td className="text-center align-top pt-3">
                        <input
                          type="checkbox"
                          aria-label={`Select clause ${r.row_no}`}
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      </td>
                      <td className="align-top pt-3 font-mono font-semibold text-foreground whitespace-nowrap">
                        {r.row_no}
                        {r.quantity && <div className="text-[10px] text-muted-foreground font-normal">Qty: {r.quantity}</div>}
                      </td>
                      <td className="align-top py-2.5">
                        <textarea
                          aria-label={`Requirement for clause ${r.row_no}`}
                          rows={3}
                          placeholder="Enter tender clause or specification requirement…"
                          className="w-full bg-transparent border border-transparent hover:border-border focus:border-brand-500 rounded-md p-1 text-xs text-foreground leading-relaxed resize-y focus:outline-none"
                          value={r.requirement}
                          onChange={e => updateRow(r.id, { requirement: e.target.value })}
                        />
                        {r.pushed_to_raid && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-amber-400 mt-0.5 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                            <ShieldAlert className="w-2.5 h-2.5" />
                            Tracked in RAID
                          </span>
                        )}
                      </td>
                      <td className="align-top pt-3 text-center">
                        <select
                          aria-label={`Priority for clause ${r.row_no}`}
                          value={r.priority}
                          onChange={e => updateRow(r.id, { priority: e.target.value as CompliancePriority })}
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${PRIORITY_BADGE[r.priority]}`}
                        >
                          {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </td>
                      <td className="align-top pt-2.5">
                        <select
                          aria-label={`Status for clause ${r.row_no}`}
                          value={r.status}
                          onChange={e => updateRow(r.id, { status: e.target.value as ComplianceStatus })}
                          className={`w-full text-[11px] font-semibold px-2 py-1 rounded-lg border ${STATUS_BADGE[r.status]}`}
                        >
                          {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                        {isRisk && (
                          <p className="text-[10px] text-red-400 font-semibold mt-1 flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            DQ Risk
                          </p>
                        )}
                      </td>
                      <td className="align-top py-2.5">
                        <textarea
                          aria-label={`Response for clause ${r.row_no}`}
                          rows={3}
                          placeholder="Draft tenderer response…"
                          className="w-full bg-secondary/40 border border-border focus:border-brand-500 rounded-md p-1.5 text-xs text-foreground leading-relaxed resize-y focus:outline-none"
                          value={r.response}
                          onChange={e => updateRow(r.id, { response: e.target.value })}
                        />
                        {r.risk_note && (
                          <p className="text-[10px] text-amber-400/90 mt-1 italic">⚠ {r.risk_note}</p>
                        )}
                      </td>
                      <td className="align-top py-2.5">
                        <input
                          aria-label={`Reference for clause ${r.row_no}`}
                          placeholder="e.g. T3 Sec 4.2"
                          className="w-full bg-secondary/40 border border-border focus:border-brand-500 rounded-md px-2 py-1 text-[11px] text-foreground focus:outline-none"
                          value={r.reference}
                          onChange={e => updateRow(r.id, { reference: e.target.value })}
                        />
                      </td>
                      <td className="align-top pt-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openSingleEstimator(r.id)}
                          disabled={drafting}
                          className="p-1.5 rounded hover:bg-brand-500/20 text-brand-400"
                          title="Re-draft this row with AI"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRow(r.id)}
                          className="p-1.5 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
                          title="Delete row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pre-Flight Credit Estimator Modal */}
      <Modal
        open={estimatorOpen}
        onClose={() => setEstimatorOpen(false)}
        title="AI Compliance Drafting — Pre-Flight Estimate"
        size="lg"
      >
        <div className="space-y-4 text-xs">
          {!singleTargetId && (
            <div>
              <label className="label">Draft Scope</label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { id: 'empty', label: 'Empty / Pending Only', count: clausesOnly.filter(r => r.status === 'Pending' || !r.response.trim()).length },
                  { id: 'selected', label: 'Selected Rows', count: selectedIds.size },
                  { id: 'all', label: 'Re-Draft All Clauses', count: clausesOnly.length },
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={opt.id === 'selected' && opt.count === 0}
                    onClick={() => setDraftScope(opt.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all disabled:opacity-40 ${
                      draftScope === opt.id
                        ? 'border-brand-500 bg-brand-500/15 text-foreground'
                        : 'border-border bg-secondary/30 text-muted-foreground hover:border-brand-500/40'
                    }`}
                  >
                    <p className="font-bold">{opt.label}</p>
                    <p className="text-[11px] opacity-80">{opt.count} clause(s)</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cmp-model-tier" className="label">Model Tier</label>
              <select
                id="cmp-model-tier"
                className="input text-xs"
                value={modelTier}
                onChange={e => setModelTier(e.target.value as ModelTier)}
              >
                <option value="standard">Gemini Helium (Fast · 1× credit rate)</option>
                <option value="deep">Gemini 4 Neon (Deep Audit · ~2× credit rate)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cmp-language" className="label">Response Language</label>
              <select
                id="cmp-language"
                className="input text-xs"
                value={language}
                onChange={e => setLanguage(e.target.value as LanguageMode)}
              >
                <option value="match">Match clause language (BM → BM, EN → EN)</option>
                <option value="en">English only</option>
                <option value="bm">Bahasa Melayu (Malaysian tender register)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">
              Ground against Vault Reference Docs ({selectedRefDocIds.size} selected · max {maxRefDocs})
            </label>
            {refDocs.length === 0 ? (
              <p className="text-muted-foreground text-[11px]">No extracted Vault documents yet. Upload proposals on /documents to ground responses with citations.</p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 border border-border rounded-xl p-2 bg-secondary/20">
                {refDocs.map(doc => (
                  <label key={doc.id} className="flex items-center gap-2 p-1.5 rounded hover:bg-secondary/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedRefDocIds.has(doc.id)}
                      onChange={() => toggleRefDoc(doc.id)}
                    />
                    <span className="font-medium text-foreground truncate flex-1">{doc.name}</span>
                    <span className="text-[10px] text-muted-foreground shrink-0">{doc.category} · {((doc.text_length ?? doc.extracted_text.length) / 1000).toFixed(1)}k chars</span>
                  </label>
                ))}
              </div>
            )}
            {rawRefCharCount > 50000 && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Combined reference text is <strong>{(rawRefCharCount / 1000).toFixed(1)}k chars</strong> and will be truncated to the first <strong>50.0k chars</strong> during AI drafting.
                </span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-brand-500/30 bg-brand-500/5 p-3.5 grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Target Rows</p>
              <p className="text-lg font-black text-foreground tabular-nums">{targetDraftRows.length}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Chunked Batches</p>
              <p className="text-lg font-black text-foreground tabular-nums">{targetDraftRows.length === 0 ? 0 : Math.ceil(targetDraftRows.length / BATCH_SIZE)}</p>
              <p className="text-[10px] text-muted-foreground">@ {BATCH_SIZE} rows/batch</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Est. AI Credits</p>
              <p className="text-lg font-black text-brand-400 tabular-nums">
                {targetDraftRows.length === 0 ? '0' : byokConfigured ? '0 (BYOK)' : `~${estCredits}`}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {byokConfigured ? 'Billed to your key' : 'Demo falls back to 0'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button type="button" onClick={() => setEstimatorOpen(false)} className="btn-secondary btn-sm">
              Cancel
            </button>
            <button
              type="button"
              disabled={targetDraftRows.length === 0}
              onClick={() => void runBatchDraft()}
              className="btn-primary btn-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Start Drafting ({targetDraftRows.length} {targetDraftRows.length === 1 ? 'row' : 'rows'})
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
