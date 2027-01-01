import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Sparkles, CheckCircle2, AlertCircle, ChevronRight, Loader2, Trash2,
  Plus, Wand2, Upload, FolderUp, ShieldAlert, Wallet, ListTree, CheckSquare,
} from 'lucide-react';
import { useUIStore, useAuthStore, useToast } from '../../store';
import { useBillingStore } from '../../store/billingStore';
import { aiRequestHeaders, getByok } from '../../lib/billing';
import { useEngagementStore } from '../../store/engagementStore';
import { useCreateWBSElement, useWBSElements } from '../../hooks/useWBS';
import { extractDocumentText } from '../../lib/documentTextExtractor';
import {
  getFileBlob,
  INLINE_TEXT_LIMIT,
  saveFileBlob,
  TEXT_PREVIEW_LIMIT,
} from '../../lib/fileBlobStore';
import type {
  PaymentMilestone,
  ProjectDocument,
  RaidItem,
  RaidType,
} from '../../lib/calculations';

// ─── Types ────────────────────────────────────────────────────────────────────
type ParserMode = 'sow' | 'rfp' | 'rfp_response';

interface AIWBSItem {
  wbs_code: string;
  level: number;
  name: string;
  description: string;
  phase: string;
  effort_hours: number;
  status: 'not_started';
}

interface AIRaidDraft {
  type: RaidType;
  title: string;
  description: string;
  probability: number;
  cost_impact: number;
  mitigation: string;
  include_in_sow: boolean;
}

interface AIMilestoneDraft {
  name: string;
  phase: string;
  billing_month: number;
  percentage: number;
  deliverable: string;
}

interface CoverageCheck {
  requirement: string;
  covered: boolean;
  matchedTerms: string[];
}

interface ParsedBundle {
  wbsItems: AIWBSItem[];
  raidItems: AIRaidDraft[];
  milestones: AIMilestoneDraft[];
  coverageChecks: CoverageCheck[];
}

const MODE_OPTIONS: { id: ParserMode; label: string; desc: string }[] = [
  { id: 'sow', label: 'SOW / Scope', desc: 'Extract phases, tasks & effort into WBS' },
  { id: 'rfp', label: 'Client RFP', desc: 'Extract requirements, risks, assumptions & billing' },
  { id: 'rfp_response', label: 'RFP Response / Proposal', desc: 'Parse proposal commitments & check RFP coverage' },
];

const SAMPLES: Record<ParserMode, { label: string; text: string }> = {
  sow: {
    label: 'Sample SOW',
    text: `Project: Digital Banking Platform Modernisation

Phase 1: Discovery & Requirements
Conduct stakeholder interviews with all key business units, analyse core banking architecture, and document current-state flows (120 hours).

Phase 2: Solution Design
Design the target-state API gateway layer, microservices architecture, and mobile-first user experience (160 hours).
Obtain formal architecture and security design sign-off from client stakeholders.

Phase 3: Development & Integration
Implement customer onboarding module, account management services, and transaction engine (480 hours).
Integrate with existing core banking system via RESTful APIs and build iOS/Android mobile apps.

Phase 4: Testing & Deployment
Perform integration, performance, penetration testing, and UAT (200 hours).
Deploy to production, configure monitoring, and deliver 30-day hypercare support.

Assumptions & Exclusions:
Assumption: Client provides sandbox core banking API credentials prior to Sprint 1.
Risk: Legacy data cleansing defects may delay migration rehearsals by 3 weeks.
Out of scope: Core banking mainframe upgrades and third-party license renewals.

Payment Milestones:
Milestone 1: 20% upon Kickoff and signed Project Charter (Month 1)
Milestone 2: 30% upon Solution Design Sign-Off (Month 3)
Milestone 3: 30% upon UAT Acceptance Certificate (Month 7)
Milestone 4: 20% upon Go-Live and Hypercare Handover (Month 9)`,
  },
  rfp: {
    label: 'Sample Client RFP',
    text: `RFP Ref: AFG-RFP-2026-DM01 — Enterprise Data Migration & Lakehouse Modernization

Section 1: Background & Objectives
Migrate 140+ legacy database tables and ERP datasets into a governed cloud lakehouse over 36 months with zero unscheduled downtime.

Section 2: Technical Requirements
2.1 Design hub-and-spoke cloud landing zone with KMS encryption and FinOps tagging controls.
2.2 Implement automated CDC pipelines and schema drift detection for core transactional workloads.
2.3 Deliver automated data quality profiling, row-count reconciliation, and column-level lineage.
2.4 Ensure full compliance with PDPA and BNM RMiT regulatory security guidelines.
2.5 Support dual-run parallel validation rehearsals and legacy system decommissioning.

Section 3: Governance, Risks & Assumptions
Risk: Delayed mainframe access permissions may impact Wave 2 migration factory schedule.
Dependency: Client InfoSec team must approve network peering and firewall requests within 10 business days.
Assumption: Source business SMEs will be available for data mapping sign-offs each wave.
Penalty / SLA: Cutover downtime exceeding agreed maintenance window may trigger SLA penalty clauses.

Section 4: Proposed Billing Milestones
Payment Milestone 1: 15% on Mobilization & Charter (Month 1)
Payment Milestone 2: 20% on Landing Zone Sign-Off (Month 6)
Payment Milestone 3: 30% on Wave 2 Core Cutover (Month 20)
Payment Milestone 4: 20% on Regulatory Reconciliation Sign-Off (Month 28)
Payment Milestone 5: 15% on Final Decommissioning & Handover (Month 36)`,
  },
  rfp_response: {
    label: 'Sample RFP Response',
    text: `RFP Response: Enterprise Data Migration Delivery Proposal (v2.0 BAFO)

Phase 1: Discovery, Landing Zone & Wave 1 (1,524 man-days)
Deliver hub-and-spoke cloud landing zone with KMS encryption, IAM guardrails, and FinOps tagging controls.
Build automated CDC pipelines with schema drift handlers and Wave 1 non-core migration validation.

Phase 2: Core Banking & ERP Migration Factory (1,912 man-days)
Execute Wave 2 core ledger and Wave 3 ERP historical backfill with zero-downtime CDC cutover.
Implement automated data quality profiling, row-count reconciliation, and column-level lineage certification aligned with PDPA and BNM RMiT.

Phase 3: Regulatory Cutover, Decommission & Hypercare (1,038 man-days)
Run dual-run parallel validation rehearsals, DR failover drills, and regulatory audit sign-offs.
Complete legacy system decommissioning, runbooks, and 24/7 hypercare transition.

Key Proposal Assumptions & Risk Mitigations:
Assumption: Client grants dedicated access to mainframe and staging environments prior to Month 2.
Assumption: Business SMEs sign off schema mapping packs within 5 business days per wave.
Risk: Data quality defects in legacy historical archives could require remediation sprints.
Dependency: Third-party InfoSec and BNM RMiT compliance auditors scheduled before Wave 3 cutover.

Commercial Billing Schedule:
Milestone 1: 15% upon Program Mobilization (Month 1)
Milestone 2: 15% upon Landing Zone & Architecture Sign-Off (Month 6)
Milestone 3: 15% upon Wave 1 Go-Live (Month 12)
Milestone 4: 20% upon Wave 2 Core Cutover (Month 20)
Milestone 5: 20% upon Wave 3 & Regulatory Sign-Off (Month 28)
Milestone 6: 15% upon Final Decommission & Hypercare (Month 36)`,
  },
};

function parseExplicitHours(line: string): number | null {
  const mdMatch = line.match(/(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:man[-\s]?days?|md)\b/i);
  if (mdMatch) {
    return Math.round(parseFloat(mdMatch[1].replace(/,/g, '')) * 8);
  }
  const hrMatch = line.match(/(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:hours?|hrs?)\b/i);
  if (hrMatch) {
    return Math.round(parseFloat(hrMatch[1].replace(/,/g, '')));
  }
  return null;
}

function buildCoverageChecks(rfpText: string, responseText: string): CoverageCheck[] {
  if (!rfpText.trim()) return [];
  const respLower = responseText.toLowerCase();
  const lines = rfpText
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length >= 25 && /\b(must|shall|ensure|deliver|implement|design|support|comply|compliance|migrate|provide|automated|security|pdpa|rmit|lineage|reconciliation|cutover|training|hypercare|sla|guardrail|evaluation)\b/i.test(l));

  const stopWords = new Set([
    'with', 'from', 'that', 'this', 'have', 'will', 'must', 'shall', 'over', 'into', 'your', 'their',
    'prior', 'within', 'each', 'also', 'full', 'phase', 'section', 'ensure', 'provide', 'support',
    'deliver', 'implement', 'project', 'system', 'solution', 'client', 'using', 'based', 'across',
    'including', 'between', 'under', 'during', 'should', 'would', 'could', 'other',
  ]);
  return lines.slice(0, 30).map(req => {
    const clean = req.replace(/^[\d.\-*#]+\s*/, '').slice(0, 120);
    const words = Array.from(
      new Set(
        clean
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, ' ')
          .split(/\s+/)
          .filter(w => w.length >= 4 && !stopWords.has(w))
      )
    );
    const matchedTerms = words.filter(w => respLower.includes(w));
    const ratio = words.length > 0 ? matchedTerms.length / words.length : 0;
    return {
      requirement: clean,
      covered: words.length > 0 && (matchedTerms.length >= 2 || ratio >= 0.5),
      matchedTerms: matchedTerms.slice(0, 5),
    };
  });
}

async function parseDocumentWithAI(
  text: string,
  mode: ParserMode,
  referenceRfpText = ''
): Promise<ParsedBundle> {
  await new Promise(r => setTimeout(r, 650));

  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 6);
  const wbsItems: AIWBSItem[] = [];
  const raidItems: AIRaidDraft[] = [];
  const milestones: AIMilestoneDraft[] = [];

  const phaseKeywords = /^(phase|stage|workstream|section|wave|month|year)\s*\d*[:.\s-]/i;
  const taskKeywords = /\b(develop|implement|design|build|configure|test|deploy|create|integrate|analyse|analyze|review|document|setup|install|migrate|deliver|execute|ensure|support|run|complete|perform|conduct|establish|train)\b/i;
  const raidRiskKw = /\b(risk|delay|defect|penalty|downtime|breach|shortfall|bottleneck|failure)\b/i;
  const raidAssumptionKw = /\b(assumption|assume|out of scope|exclusion|excluded)\b/i;
  const raidDepKw = /\b(dependency|prerequisite|client\s+must|info\s*sec|access\s+permission|credentials?|waiting)\b/i;
  const raidIssueKw = /\b(issue|blocker|blocked|gap|overdue)\b/i;
  const milestoneKw = /\b(milestone|payment|billing|invoice)\b/i;

  let phaseCount = 0;
  let taskCount = 0;

function estimateDeterministicHours(text: string): number {
  const lower = text.toLowerCase();
  if (/\b(migrat|architect|integrat|build|develop|implement|platform|etl|cdc)\b/.test(lower)) return 48;
  if (/\b(design|configur|deploy|test|cutover|pipeline|automate|security)\b/.test(lower)) return 40;
  if (/\b(review|analy[sz]e|setup|install|support|train|deliver|establish)\b/.test(lower)) return 32;
  return 24;
}

  for (const rawLine of lines.slice(0, 2500)) {
    if (wbsItems.length >= 60 && raidItems.length >= 25 && milestones.length >= 12) break;
    const clean = rawLine.replace(/^[\d.\-*#•]+\s*/, '').trim();
    if (clean.length < 8) continue;

    // 1. Payment milestones
    if (milestones.length < 12 && milestoneKw.test(clean) && clean.includes('%')) {
      const pctMatch = clean.match(/(\d+(?:\.\d+)?)\s*%/);
      const monthMatch = clean.match(/month\s*(\d+)/i);
      const pct = pctMatch ? parseFloat(pctMatch[1]) : 0;
      const mNum = monthMatch ? Math.max(1, parseInt(monthMatch[1], 10)) : Math.max(1, (milestones.length + 1) * 2);
      const rawTitle = clean.split(/[:—–]/)[1]?.trim() || clean;
      const prefix = clean.split(/[:—–]/)[0]?.trim() || '';
      const hasUsefulPrefix = prefix && !/^(payment\s*)?milestone\s*\d+$/i.test(prefix) && prefix.length <= 24;
      const title = hasUsefulPrefix && rawTitle !== clean ? `${prefix} — ${rawTitle}` : rawTitle;
      milestones.push({
        name: title.replace(/\s*\(Month\s*\d+\)\s*$/i, '').slice(0, 72),
        phase: `Milestone ${milestones.length + 1}`,
        billing_month: mNum,
        percentage: pct,
        deliverable: clean.slice(0, 120),
      });
      continue;
    }

    // Skip section heading lines ending with ":" before RAID classification
    if (clean.endsWith(':') && clean.length < 75 && /^(key\s+|proposal\s+)?(assumptions|risks|risk\s+mitigations|exclusions|dependencies|governance|commercial|payment)/i.test(clean)) {
      continue;
    }

    // 2. RAID items
    if (raidItems.length < 25 && raidRiskKw.test(clean) && !phaseKeywords.test(rawLine) && !clean.endsWith(':')) {
      raidItems.push({
        type: 'Risk',
        title: clean.replace(/^risk[:\s-]*/i, '').slice(0, 90),
        description: clean,
        probability: /\b(penalty|delay|downtime|defect|mainframe)\b/i.test(clean) ? 40 : 25,
        cost_impact: mode === 'rfp' ? 120000 : 80000,
        mitigation: 'Track in bi-weekly steering committee and maintain contingency buffer.',
        include_in_sow: true,
      });
      continue;
    }
    if (raidAssumptionKw.test(clean) && !phaseKeywords.test(rawLine)) {
      raidItems.push({
        type: 'Assumption',
        title: clean.replace(/^(assumption|out of scope|exclusion)[:\s-]*/i, '').slice(0, 90),
        description: clean,
        probability: 0,
        cost_impact: 0,
        mitigation: 'Confirm written sign-off prior to project mobilization.',
        include_in_sow: true,
      });
      continue;
    }
    if (raidDepKw.test(clean) && !phaseKeywords.test(rawLine)) {
      raidItems.push({
        type: 'Dependency',
        title: clean.replace(/^(dependency|prerequisite)[:\s-]*/i, '').slice(0, 90),
        description: clean,
        probability: 0,
        cost_impact: 0,
        mitigation: 'Assign named client owner and track readiness SLA.',
        include_in_sow: true,
      });
      continue;
    }
    if (raidIssueKw.test(clean) && !phaseKeywords.test(rawLine)) {
      raidItems.push({
        type: 'Issue',
        title: clean.replace(/^(issue|blocker)[:\s-]*/i, '').slice(0, 90),
        description: clean,
        probability: 0,
        cost_impact: 0,
        mitigation: 'Escalate to delivery lead and agree remediation action.',
        include_in_sow: false,
      });
      continue;
    }

    // 3. WBS Phases & Tasks
    if (wbsItems.length < 60 && (phaseKeywords.test(clean) || (clean.endsWith(':') && clean.length < 70))) {
      if (/^(assumptions|risks|payment|commercial|exclusions|governance)/i.test(clean)) continue;
      phaseCount++;
      taskCount = 0;
      const explicitHrs = parseExplicitHours(clean);
      wbsItems.push({
        wbs_code: String(phaseCount),
        level: 1,
        name: clean.replace(/:$/, '').slice(0, 75),
        description: '',
        phase: `Phase ${phaseCount}`,
        effort_hours: explicitHrs ?? 0,
        status: 'not_started',
      });
    } else if (wbsItems.length < 60 && (taskKeywords.test(clean) || /^\d+\.\d+/.test(rawLine))) {
      if (phaseCount === 0) {
        phaseCount = 1;
        wbsItems.push({
          wbs_code: '1',
          level: 1,
          name: mode === 'rfp' ? 'RFP Requirements Scope' : mode === 'rfp_response' ? 'Proposal Commitments' : 'General Scope',
          description: '',
          phase: 'Phase 1',
          effort_hours: 0,
          status: 'not_started',
        });
      }
      taskCount++;
      const explicitHrs = parseExplicitHours(clean);
      wbsItems.push({
        wbs_code: `${phaseCount}.${taskCount}`,
        level: 2,
        name: clean.slice(0, 90),
        description: clean,
        phase: `Phase ${phaseCount}`,
        effort_hours: explicitHrs ?? estimateDeterministicHours(clean),
        status: 'not_started',
      });
    }
  }

  // Fallback if sparse
  if (wbsItems.length === 0) {
    const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 20).slice(0, 6);
    paragraphs.forEach((para, i) => {
      wbsItems.push({
        wbs_code: String(i + 1),
        level: 1,
        name: para.trim().slice(0, 75),
        description: para.trim(),
        phase: `Phase ${i + 1}`,
        effort_hours: parseExplicitHours(para) ?? 80,
        status: 'not_started',
      });
    });
  }

  // Coverage check when parsing an RFP Response against an uploaded RFP
  const coverageChecks =
    mode === 'rfp_response' && referenceRfpText.trim()
      ? buildCoverageChecks(referenceRfpText, text)
      : [];

  return { wbsItems, raidItems, milestones, coverageChecks };
}

// ─── Main Component ────────────────────────────────────────────────────────────
export function AISOWParserPage() {
  const { activeProject } = useUIStore();
  const isDemoMode = useAuthStore(s => s.isDemoMode);
  const {
    getDocuments,
    setDocuments,
    getRaidItems,
    setRaidItems,
    getMilestones,
    setMilestones,
  } = useEngagementStore();
  const { success, error: toastError } = useToast();
  const createWBS = useCreateWBSElement();
  const [searchParams, setSearchParams] = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const pid = activeProject?.id ?? '';
  const { data: existingWbsData } = useWBSElements(pid || null);
  const projectDocs = useMemo(() => (pid ? getDocuments(pid) : []), [pid, getDocuments]);

  const initialQueryDoc = useMemo(() => {
    const qDocId = searchParams.get('docId');
    if (!qDocId || !pid) return null;
    return projectDocs.find(d => d.id === qDocId) ?? null;
  }, [searchParams, pid, projectDocs]);

  const initialMode: ParserMode = initialQueryDoc?.category === 'RFP'
    ? 'rfp'
    : initialQueryDoc?.category === 'RFP Response'
      ? 'rfp_response'
      : 'sow';

  const [step, setStep] = useState<'input' | 'parsing' | 'review' | 'done'>('input');
  const [mode, setMode] = useState<ParserMode>(initialMode);
  const [sowText, setSowText] = useState(initialQueryDoc?.extracted_text ?? '');
  const [sourceDocId, setSourceDocId] = useState<string | null>(initialQueryDoc?.id ?? null);
  const [sourceDocName, setSourceDocName] = useState<string>(initialQueryDoc?.name ?? '');
  const [extractingFile, setExtractingFile] = useState(false);
  const [useCloudAI, setUseCloudAI] = useState(true);
  const [lastEngine, setLastEngine] = useState<'none' | 'gemini' | 'openai' | 'local'>('none');

  const [draftWBS, setDraftWBS] = useState<AIWBSItem[]>([]);
  const [selectedWBS, setSelectedWBS] = useState<Set<number>>(new Set());
  const [draftRaid, setDraftRaid] = useState<AIRaidDraft[]>([]);
  const [selectedRaid, setSelectedRaid] = useState<Set<number>>(new Set());
  const [draftMilestones, setDraftMilestones] = useState<AIMilestoneDraft[]>([]);
  const [selectedMilestones, setSelectedMilestones] = useState<Set<number>>(new Set());
  const [coverageChecks, setCoverageChecks] = useState<CoverageCheck[]>([]);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState({ wbs: 0, raid: 0, ms: 0 });
  const [refRfpCache, setRefRfpCache] = useState<{ id: string; text: string } | null>(null);

  const referenceRfpDoc = useMemo(
    () => projectDocs.find(d => d.category === 'RFP' && d.id !== sourceDocId) ?? null,
    [projectDocs, sourceDocId]
  );

  const refRfpFullText = referenceRfpDoc
    ? (refRfpCache?.id === referenceRfpDoc.id ? refRfpCache.text : referenceRfpDoc.extracted_text)
    : '';

  // Hydrate full text for initial ?docId= query doc when offloaded to IndexedDB
  useEffect(() => {
    const qTextId = initialQueryDoc?.text_blob_id;
    if (!qTextId) return;
    let cancelled = false;
    void getFileBlob(qTextId, pid).then(rec => {
      if (!cancelled && rec?.text) {
        setSowText(rec.text);
      }
    });
    return () => { cancelled = true; };
  }, [initialQueryDoc?.id, initialQueryDoc?.text_blob_id, pid]);

  // Hydrate reference RFP text for coverage checks when offloaded to IndexedDB
  useEffect(() => {
    const docId = referenceRfpDoc?.id;
    const textBlobId = referenceRfpDoc?.text_blob_id;
    if (!docId || !textBlobId) return;
    let cancelled = false;
    void getFileBlob(textBlobId, pid).then(rec => {
      if (!cancelled && rec?.text) {
        setRefRfpCache({ id: docId, text: rec.text });
      }
    });
    return () => { cancelled = true; };
  }, [referenceRfpDoc?.id, referenceRfpDoc?.text_blob_id, pid]);

  // Reset parser state when active project changes so previous-project docs never leak across projects
  const prevPidRef = useRef(pid);
  useEffect(() => {
    if (prevPidRef.current && prevPidRef.current !== pid) {
      prevPidRef.current = pid;
      setStep('input');
      setSowText('');
      setSourceDocId(null);
      setSourceDocName('');
      setDraftWBS([]);
      setSelectedWBS(new Set());
      setDraftRaid([]);
      setSelectedRaid(new Set());
      setDraftMilestones([]);
      setSelectedMilestones(new Set());
      setCoverageChecks([]);
      setLastEngine('none');
      if (searchParams.has('docId')) {
        const next = new URLSearchParams(searchParams);
        next.delete('docId');
        setSearchParams(next, { replace: true });
      }
    } else {
      prevPidRef.current = pid;
    }
  }, [pid, searchParams, setSearchParams]);

  function loadDocumentIntoParser(doc: ProjectDocument) {
    setSourceDocId(doc.id);
    setSourceDocName(doc.name);
    setSowText(doc.extracted_text);
    if (doc.category === 'RFP') setMode('rfp');
    else if (doc.category === 'RFP Response') setMode('rfp_response');
    else setMode('sow');
    setStep('input');
    if (doc.text_blob_id) {
      void getFileBlob(doc.text_blob_id, pid).then(rec => {
        if (rec?.text) setSowText(rec.text);
      });
    }
  }

  async function handleDirectFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !pid) return;
    setExtractingFile(true);
    try {
      const extracted = await extractDocumentText(file);
      const docId = `doc-${crypto.randomUUID().slice(0, 8)}`;
      const blobId = `bin-${docId}`;
      const storedBin = await saveFileBlob({
        id: blobId,
        projectId: pid,
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        blob: file,
      });
      let textBlobId: string | undefined;
      let inlineText = extracted;
      if (extracted.length > INLINE_TEXT_LIMIT) {
        const candidateTextId = `txt-${docId}`;
        const storedText = await saveFileBlob({
          id: candidateTextId,
          projectId: pid,
          name: `${file.name}.extracted.txt`,
          mimeType: 'text/plain;charset=utf-8',
          size: extracted.length,
          text: extracted,
        });
        if (storedText) {
          textBlobId = candidateTextId;
          inlineText = extracted.slice(0, TEXT_PREVIEW_LIMIT);
        }
      }
      const newDoc: ProjectDocument = {
        id: docId,
        project_id: pid,
        name: file.name,
        category: mode === 'rfp' ? 'RFP' : mode === 'rfp_response' ? 'RFP Response' : 'SOW',
        version: 'v1.0',
        owner: 'Pre-Sales Lead',
        status: 'Draft',
        mime_type: file.type || 'application/octet-stream',
        size: file.size,
        uploaded_at: new Date().toISOString(),
        extracted_text: inlineText,
        text_length: extracted.length,
        ...(textBlobId ? { text_blob_id: textBlobId } : {}),
        ...(storedBin ? { blob_id: blobId } : {}),
      };
      setDocuments(pid, [newDoc, ...getDocuments(pid)]);
      setSourceDocId(newDoc.id);
      setSourceDocName(newDoc.name);
      setSowText(extracted);
      success('Document extracted & saved to Vault', `${file.name} (${extracted.length.toLocaleString()} chars)`);
    } catch (err) {
      toastError('File read failed', err instanceof Error ? err.message : 'Could not extract text');
    } finally {
      setExtractingFile(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleParse() {
    if (!sowText.trim()) return;
    setStep('parsing');
    try {
      let bundle: ParsedBundle | null = null;
      let engine: 'gemini' | 'openai' | 'local' = 'local';

      const entSnap = useBillingStore.getState().entitlement;
      const allowByok =
        !isDemoMode &&
        Boolean(getByok()) &&
        (entSnap?.plan === 'basic' || (entSnap?.plan === 'pro' && (entSnap.creditsRemaining ?? 0) <= 0));
      if (useCloudAI && !isDemoMode) {
        try {
          const res = await fetch('/api/parse-document', {
            method: 'POST',
            headers: await aiRequestHeaders(allowByok),
            body: JSON.stringify({
              text: sowText,
              mode,
              referenceRfpText: refRfpFullText || referenceRfpDoc?.extracted_text || '',
            }),
          });
          if (!res.ok) {
            const failure = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
            // Demo and signed-out sessions silently use the local parser; paid-plan problems are explained.
            if (failure.code && failure.code !== 'AUTH_REQUIRED' && failure.message) {
              toastError('Cloud AI unavailable', `${failure.message} Using the local parser instead.`);
            }
          }
          if (res.ok) {
            const payload = (await res.json()) as {
              ok?: boolean;
              mode?: string;
              engine?: 'gemini' | 'openai';
              data?: Partial<ParsedBundle>;
            };
            if (payload.mode === 'cloud' && payload.engine && payload.data) {
              bundle = {
                wbsItems: Array.isArray(payload.data.wbsItems) ? payload.data.wbsItems : [],
                raidItems: Array.isArray(payload.data.raidItems) ? payload.data.raidItems : [],
                milestones: Array.isArray(payload.data.milestones) ? payload.data.milestones : [],
                coverageChecks: Array.isArray(payload.data.coverageChecks) ? payload.data.coverageChecks : [],
              };
              engine = payload.engine;
            }
          }
        } catch {
          // Graceful fallback to local deterministic NLP when running offline or without Cloud AI key
        }
      }

      if (!bundle) {
        bundle = await parseDocumentWithAI(
          sowText,
          mode,
          refRfpFullText || referenceRfpDoc?.extracted_text || ''
        );
        engine = 'local';
      }

      setLastEngine(engine);
      setDraftWBS(bundle.wbsItems);
      setSelectedWBS(new Set(bundle.wbsItems.map((_, i) => i)));
      setDraftRaid(bundle.raidItems);
      setSelectedRaid(new Set(bundle.raidItems.map((_, i) => i)));
      setDraftMilestones(bundle.milestones);
      setSelectedMilestones(new Set(bundle.milestones.map((_, i) => i)));
      setCoverageChecks(bundle.coverageChecks);
      setStep('review');
    } catch {
      toastError('Parse failed', 'Could not analyse the document text. Try again.');
      setStep('input');
    }
  }

  async function handleImport() {
    if (!activeProject) return;
    setImporting(true);
    let wbsCount = 0;
    let raidCount = 0;
    let msCount = 0;
    let lastParentId: string | null = null;

    try {
      // 1. WBS — preserve original L1 parent mapping & offset sort_order past existing items
      const origParentIdxByDraft = new Map<number, number | null>();
      let currentL1Idx: number | null = null;
      for (let i = 0; i < draftWBS.length; i++) {
        if (draftWBS[i].level === 1) {
          currentL1Idx = i;
          origParentIdxByDraft.set(i, null);
        } else {
          origParentIdxByDraft.set(i, currentL1Idx);
        }
      }
      const existingMaxSort = (existingWbsData?.flat ?? []).reduce(
        (mx, el) => Math.max(mx, el.sort_order ?? 0),
        0
      );
      const createdIdByDraftIdx = new Map<number, string>();
      const sortedIndices = Array.from(selectedWBS).sort((a, b) => a - b);
      for (let pos = 0; pos < sortedIndices.length; pos++) {
        const draftIdx = sortedIndices[pos];
        const item = draftWBS[draftIdx];
        const origParentIdx = origParentIdxByDraft.get(draftIdx) ?? null;
        const resolvedParentId =
          item.level > 1 && origParentIdx !== null
            ? (createdIdByDraftIdx.get(origParentIdx) ?? null)
            : null;
        const createdEl = await createWBS.mutateAsync({
          project_id: activeProject.id,
          parent_id: resolvedParentId,
          wbs_code: item.wbs_code,
          level: resolvedParentId ? item.level : 1,
          name: item.name,
          description: item.description || null,
          phase: item.phase || null,
          effort_hours: item.effort_hours || 0,
          sort_order: existingMaxSort + (pos + 1) * 10,
          status: item.status,
        });
        createdIdByDraftIdx.set(draftIdx, createdEl.id);
        if (item.level === 1) lastParentId = createdEl.id;
        wbsCount++;
      }
      void lastParentId;

      // 2. RAID items (deduplicated against existing titles)
      if (selectedRaid.size > 0) {
        const existingRaid = getRaidItems(activeProject.id);
        const existingTitles = new Set(existingRaid.map(r => r.title.trim().toLowerCase()));
        const newRaid: RaidItem[] = Array.from(selectedRaid)
          .map(i => draftRaid[i])
          .filter(r => !existingTitles.has(r.title.trim().toLowerCase()))
          .map(r => ({
            id: `raid-${crypto.randomUUID().slice(0, 6)}`,
            project_id: activeProject.id,
            type: r.type,
            title: r.title,
            description: r.description,
            owner: 'Pre-Sales Lead',
            probability: r.probability,
            cost_impact: r.cost_impact,
            mitigation: r.mitigation,
            status: 'Open',
            include_in_sow: r.include_in_sow,
            source_doc: sourceDocName || undefined,
          }));
        if (newRaid.length > 0) {
          setRaidItems(activeProject.id, [...newRaid, ...existingRaid]);
        }
        raidCount = newRaid.length;
      }

      // 3. Payment Milestones — guard against blindly pushing billing > 100%
      if (selectedMilestones.size > 0) {
        const existingMs = getMilestones(activeProject.id);
        const newMs: PaymentMilestone[] = Array.from(selectedMilestones).map(i => {
          const m = draftMilestones[i];
          return {
            id: `ms-${crypto.randomUUID().slice(0, 6)}`,
            project_id: activeProject.id,
            name: m.name,
            phase: m.phase,
            billing_month: m.billing_month,
            percentage: m.percentage,
            status: 'planned',
            deliverable: m.deliverable,
          };
        });
        const existingPct = existingMs.reduce((s, m) => s + (m.percentage || 0), 0);
        const incomingPct = newMs.reduce((s, m) => s + (m.percentage || 0), 0);
        if (existingMs.length > 0 && existingPct + incomingPct > 100) {
          const replace = window.confirm(
            `Existing milestones (${existingPct.toFixed(0)}%) + imported milestones (${incomingPct.toFixed(0)}%) exceed 100%. Click OK to replace existing milestones, or Cancel to keep existing milestones.`
          );
          if (replace) {
            setMilestones(activeProject.id, newMs);
            msCount = newMs.length;
          }
        } else {
          setMilestones(activeProject.id, [...existingMs, ...newMs]);
          msCount = newMs.length;
        }
      }

      // 4. Mark source document parsed
      if (sourceDocId) {
        const now = new Date().toISOString();
        setDocuments(
          activeProject.id,
          getDocuments(activeProject.id).map(d => d.id === sourceDocId ? { ...d, parsed_at: now } : d)
        );
      }

      setImportSummary({ wbs: wbsCount, raid: raidCount, ms: msCount });
      success(
        'Parsed artifacts imported',
        `Added ${wbsCount} WBS, ${raidCount} RAID items, and ${msCount} billing milestones.`
      );
      setStep('done');
    } catch (err: unknown) {
      toastError('Import failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setImporting(false);
    }
  }

  function toggleSetItem(setter: React.Dispatch<React.SetStateAction<Set<number>>>, idx: number) {
    setter(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  const totalSelected = selectedWBS.size + selectedRaid.size + selectedMilestones.size;
  const coveredCount = coverageChecks.filter(c => c.covered).length;

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">AI RFP, Response &amp; SOW Parser</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project first to parse RFP, RFP Response, or SOW documents.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-lg shrink-0">
            <Sparkles className="w-6 h-6 text-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">AI RFP, Response &amp; SOW Parser</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Load from RFP Vault or paste text → Extract WBS, RAID Risks/Assumptions, Payment Milestones &amp; RFP Coverage
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/architecture?generate=1" className="btn-secondary btn-sm">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" /> Generate Architecture →
          </Link>
          <Link to="/documents" className="btn-secondary btn-sm">
            <FolderUp className="w-3.5 h-3.5" /> RFP Document Vault
          </Link>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {MODE_OPTIONS.map(opt => (
          <button
            key={opt.id}
            type="button"
            onClick={() => { setMode(opt.id); if (step === 'review' || step === 'done') setStep('input'); }}
            className={`text-left p-3 rounded-xl border transition-all ${
              mode === opt.id
                ? 'border-brand-500 bg-brand-500/15 text-foreground'
                : 'border-border bg-secondary/30 text-muted-foreground hover:text-foreground'
            }`}
          >
            <p className="text-xs font-bold">{opt.label}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{opt.desc}</p>
          </button>
        ))}
      </div>

      {/* Progress steps */}
      <div className="flex items-center gap-2 text-xs">
        {(['input', 'parsing', 'review', 'done'] as const).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold transition-all ${
              step === s ? 'bg-brand-600 text-foreground' :
              ['input', 'parsing', 'review', 'done'].indexOf(step) > i ? 'bg-emerald-600 text-foreground' :
              'bg-secondary text-muted-foreground/80'
            }`}>
              {['input', 'parsing', 'review', 'done'].indexOf(step) > i ? '✓' : i + 1}
            </div>
            <span className={step === s ? 'text-foreground font-semibold' : 'text-muted-foreground/80'}>
              {['Load / Input', 'AI Parsing', 'Review & Import', 'Done'][i]}
            </span>
            {i < 3 && <ChevronRight className="w-3 h-3 text-gray-600" />}
          </div>
        ))}
      </div>

      {/* ── Step 1: Input ── */}
      {step === 'input' && (
        <div className="space-y-4">
          <div className="card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {projectDocs.length > 0 && (
                  <select
                    aria-label="Load from uploaded documents"
                    className="bg-secondary border border-input rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none"
                    value={sourceDocId ?? ''}
                    onChange={e => {
                      const doc = projectDocs.find(d => d.id === e.target.value);
                      if (doc) loadDocumentIntoParser(doc);
                    }}
                  >
                    <option value="">Load from RFP Vault…</option>
                    {projectDocs.map(d => (
                      <option key={d.id} value={d.id}>
                        [{d.category}] {d.name} ({d.version})
                      </option>
                    ))}
                  </select>
                )}

                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md"
                  className="hidden"
                  onChange={e => void handleDirectFileUpload(e)}
                />
                <button
                  type="button"
                  disabled={extractingFile}
                  onClick={() => fileRef.current?.click()}
                  className="btn-secondary btn-sm text-xs"
                >
                  {extractingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload File
                </button>
              </div>

              <button
                type="button"
                onClick={() => { setSourceDocId(null); setSourceDocName(SAMPLES[mode].label); setSowText(SAMPLES[mode].text); }}
                className="text-xs px-2.5 py-1 rounded-lg border border-brand-500/30 bg-brand-500/10 text-brand-400 hover:bg-brand-500/20 font-medium transition-colors"
              >
                Load {SAMPLES[mode].label}
              </button>
            </div>

            {sourceDocName && (
              <p className="text-xs text-emerald-400">
                Loaded source: <span className="font-semibold">{sourceDocName}</span>
                {mode === 'rfp_response' && referenceRfpDoc && (
                  <span className="text-muted-foreground">
                    {' · '}Coverage check against RFP: <span className="text-foreground font-medium">{referenceRfpDoc.name}</span>
                  </span>
                )}
              </p>
            )}

            <textarea
              className="input resize-none font-mono text-xs leading-relaxed"
              rows={15}
              placeholder="Paste your Client RFP, RFP Response / Proposal, or Statement of Work text here — or upload / select a document from the RFP Vault above."
              value={sowText}
              onChange={e => setSowText(e.target.value)}
            />

            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground/80">
                {sowText.length.toLocaleString()} characters · {sowText.split('\n').filter(l => l.trim()).length} lines
              </p>
              <button
                type="button"
                onClick={handleParse}
                disabled={sowText.trim().length < 40}
                className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Wand2 className="w-4 h-4" />
                Parse {mode === 'rfp' ? 'Client RFP' : mode === 'rfp_response' ? 'RFP Response' : 'SOW'}
              </button>
            </div>
          </div>

          <div className="glass p-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-300 leading-relaxed">
                <span className="font-bold">AI Engine:</span> Calls <code className="font-mono">/api/parse-document</code> (Gemini / OpenAI via Netlify Function) when configured with <code className="font-mono">GEMINI_API_KEY</code> or <code className="font-mono">OPENAI_API_KEY</code>, and automatically falls back to local deterministic NLP when no key is set.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={useCloudAI}
                onChange={e => setUseCloudAI(e.target.checked)}
                className="accent-brand-500"
              />
              Use Cloud AI when available
            </label>
          </div>
        </div>
      )}

      {/* ── Step 2: Parsing ── */}
      {step === 'parsing' && (
        <div className="card p-16 flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-foreground animate-pulse" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-brand-500/30 animate-ping" />
          </div>
          <div className="text-center space-y-2">
            <p className="text-foreground font-semibold">
              Analysing {mode === 'rfp' ? 'Client RFP' : mode === 'rfp_response' ? 'RFP Response' : 'SOW'}…
            </p>
            <p className="text-muted-foreground/80 text-sm">
              Extracting WBS hierarchy, RAID risks &amp; assumptions, billing milestones, and coverage checks
            </p>
          </div>
          <Loader2 className="w-5 h-5 text-brand-400 animate-spin" />
        </div>
      )}

      {/* ── Step 3: Review ── */}
      {step === 'review' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              lastEngine === 'local'
                ? 'bg-secondary text-muted-foreground border-border'
                : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
            }`}>
              Engine: {lastEngine === 'gemini' ? 'Cloud AI (Gemini 2.5 Flash)' : lastEngine === 'openai' ? 'Cloud AI (OpenAI GPT-4o mini)' : 'Local NLP Fallback'}
            </span>
          </div>
          {/* RFP Coverage Check */}
          {coverageChecks.length > 0 && (
            <div className="card p-5 space-y-3 border-emerald-500/30 bg-emerald-500/5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                  RFP Requirement Coverage Check ({coveredCount} / {coverageChecks.length} Covered)
                </h3>
                <span className="text-xs text-muted-foreground">Compared against {referenceRfpDoc?.name}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {coverageChecks.map((c, idx) => (
                  <div key={idx} className="p-2.5 rounded-lg border border-border bg-background/40 flex items-start gap-2">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 mt-0.5 ${
                      c.covered ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {c.covered ? 'Covered' : 'Review'}
                    </span>
                    <p className="text-xs text-foreground/90 leading-snug">{c.requirement}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WBS Draft */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <ListTree className="w-4 h-4 text-cyan-400" />
                WBS Elements ({selectedWBS.size} / {draftWBS.length} selected)
              </h3>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSelectedWBS(new Set(draftWBS.map((_, i) => i)))} className="btn-ghost btn-sm text-xs">All</button>
                <button type="button" onClick={() => setSelectedWBS(new Set())} className="btn-ghost btn-sm text-xs">None</button>
              </div>
            </div>
            <div className="space-y-2 max-h-[38vh] overflow-y-auto pr-1">
              {draftWBS.map((item, i) => (
                <div
                  key={i}
                  className={`card p-3 transition-all ${selectedWBS.has(i) ? 'border-brand-500/30' : 'opacity-50 border-border'}`}
                  style={{ marginLeft: `${(item.level - 1) * 18}px` }}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedWBS.has(i)}
                      onChange={() => toggleSetItem(setSelectedWBS, i)}
                      className="mt-1 accent-brand-500"
                    />
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div className="md:col-span-2">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-mono text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded">{item.wbs_code}</span>
                          <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                            L{item.level} {item.level === 1 ? 'Phase' : 'Task'}
                          </span>
                        </div>
                        <input
                          className="input input-sm text-xs"
                          value={item.name}
                          onChange={e => setDraftWBS(prev => prev.map((it, idx) => idx === i ? { ...it, name: e.target.value } : it))}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1">
                          <label className="text-[9px] text-muted-foreground uppercase font-bold">Hours</label>
                          <input
                            type="number"
                            className="input input-sm text-xs"
                            value={item.effort_hours}
                            min={0}
                            step={8}
                            onChange={e => setDraftWBS(prev => prev.map((it, idx) => idx === i ? { ...it, effort_hours: parseFloat(e.target.value) || 0 } : it))}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftWBS(prev => prev.filter((_, idx) => idx !== i));
                            setSelectedWBS(prev => {
                              const next = new Set<number>();
                              prev.forEach(idx => { if (idx !== i) next.add(idx > i ? idx - 1 : idx); });
                              return next;
                            });
                          }}
                          className="mt-4 p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RAID Draft */}
          {draftRaid.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Extracted RAID Risks, Assumptions &amp; Dependencies ({selectedRaid.size} / {draftRaid.length} selected)
                </h3>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSelectedRaid(new Set(draftRaid.map((_, i) => i)))} className="btn-ghost btn-sm text-xs">All</button>
                  <button type="button" onClick={() => setSelectedRaid(new Set())} className="btn-ghost btn-sm text-xs">None</button>
                </div>
              </div>
              <div className="space-y-2">
                {draftRaid.map((r, i) => (
                  <div key={i} className={`card p-3 flex items-start gap-3 ${selectedRaid.has(i) ? 'border-amber-500/30' : 'opacity-50'}`}>
                    <input
                      type="checkbox"
                      checked={selectedRaid.has(i)}
                      onChange={() => toggleSetItem(setSelectedRaid, i)}
                      className="mt-1 accent-amber-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-secondary text-foreground">{r.type}</span>
                        <p className="text-xs font-semibold text-foreground truncate">{r.title}</p>
                        {r.type === 'Risk' && (
                          <span className="text-[10px] text-amber-400 font-mono ml-auto shrink-0">
                            P:{r.probability}% × RM {r.cost_impact.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{r.mitigation}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Milestones Draft */}
          {draftMilestones.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  Extracted Payment Milestones ({selectedMilestones.size} / {draftMilestones.length} selected)
                </h3>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setSelectedMilestones(new Set(draftMilestones.map((_, i) => i)))} className="btn-ghost btn-sm text-xs">All</button>
                  <button type="button" onClick={() => setSelectedMilestones(new Set())} className="btn-ghost btn-sm text-xs">None</button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {draftMilestones.map((m, i) => (
                  <div key={i} className={`card p-3 flex items-start gap-3 ${selectedMilestones.has(i) ? 'border-emerald-500/30' : 'opacity-50'}`}>
                    <input
                      type="checkbox"
                      checked={selectedMilestones.has(i)}
                      onChange={() => toggleSetItem(setSelectedMilestones, i)}
                      className="mt-1 accent-emerald-500"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{m.name}</p>
                      <p className="text-[11px] text-muted-foreground">Month {m.billing_month} · <span className="text-emerald-400 font-bold">{m.percentage}%</span></p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2 border-t border-border">
            <button type="button" onClick={() => setStep('input')} className="btn-secondary">← Back</button>
            <div className="flex-1" />
            <button
              type="button"
              onClick={handleImport}
              disabled={totalSelected === 0 || importing}
              className="btn-primary disabled:opacity-40"
            >
              {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {importing ? 'Importing…' : `Import ${totalSelected} Selected Artifacts`}
            </button>
          </div>
        </div>
      )}

      {/* ── Step 4: Done ── */}
      {step === 'done' && (
        <div className="card p-14 flex flex-col items-center gap-6 text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400" />
          </div>
          <div className="space-y-2">
            <p className="text-foreground text-xl font-bold">Document Artifacts Imported</p>
            <p className="text-muted-foreground text-sm">
              Imported <strong>{importSummary.wbs} WBS</strong> elements, <strong>{importSummary.raid} RAID</strong> items, and <strong>{importSummary.ms} payment milestones</strong>.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => { setStep('input'); setDraftWBS([]); setDraftRaid([]); setDraftMilestones([]); setCoverageChecks([]); }}
              className="btn-secondary"
            >
              Parse another document
            </button>
            <Link to="/wbs" className="btn-secondary">WBS Editor</Link>
            <Link to="/raid" className="btn-secondary">RAID Log</Link>
            <Link to="/architecture?generate=1" className="btn-secondary">Generate Solution Architecture →</Link>
            <Link to="/milestones" className="btn-primary">Milestones &amp; Cashflow →</Link>
          </div>
        </div>
      )}
    </div>
  );
}
