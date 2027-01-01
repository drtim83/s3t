import { useEffect, useState } from 'react';
import { BookOpen, LayoutDashboard, Briefcase, Users, Calculator, TrendingUp, LineChart, FileCheck, Globe, Settings2, FileText, ListTree, CalendarDays, BarChart2, Workflow, ChevronRight, PlayCircle, Video, Download, Clock, Wallet, ShieldAlert, FolderUp, Sparkles, Layers, Volume2, ClipboardCheck, Mail, Bug, LifeBuoy, Copy, Check, CreditCard, Network } from 'lucide-react';
import { S3TLogoMark } from '../ui/S3TLogo';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore, useUIStore, useToast } from '../../store';
import { buildBugReportTemplate, buildSupportMailto, SUPPORT_EMAIL, SUPPORT_SLA } from '../../lib/support';

interface DemoRecording {
  id: string;
  title: string;
  duration: string;
  description: string;
  src: string;
  tags: string[];
}

const demoRecordings: DemoRecording[] = [
  {
    id: 'full-walkthrough',
    title: 'Complete S3T Walkthrough — 1-Click Demo, 5 Projects, Effort Plan, P&L & Simulator',
    duration: '0:36',
    description:
      'Narrated tour featuring the S3T Scoping-Reticle logo, 1-click Demo Sandbox launch, all 5 pre-seeded simulation engagements, 36-month Effort Plan with WBS reconciliation, P&L Summary with Pricing Version Snapshots & BAFO Diff, and live Simulator presets.',
    src: '/demo-recordings/demo-full-walkthrough.mp4',
    tags: ['1-Click Demo', 'Effort Plan', 'P&L & Simulator'],
  },
  {
    id: 'rfp-commercial-suite',
    title: 'Pre-Sales Commercial Suite — RFP Vault, AI RFP/Response Parser, Milestones & RAID',
    duration: '0:36',
    description:
      'Narrated guide to uploading RFPs and responses in the Document Vault, parsing requirement coverage into WBS/RAID/Milestones, modeling cashflow working capital, justifying Risk Reserve via EMV, and importing vendor BoQs.',
    src: '/demo-recordings/demo-rfp-commercial-suite.mp4',
    tags: ['RFP Vault', 'AI Parser', 'Milestones & RAID'],
  },
  {
    id: 'portfolio-governance',
    title: 'Portfolio Capacity Heatmap, Margin-Floor Approval & Resizable Sidebar',
    duration: '0:24',
    description:
      'Narrated overview of cross-project pipeline TCV and 12M/24M/36M FTE capacity heatmaps, Tier 1–3 Margin-Floor governance policies (35% / 25%) with audit trail, and the resizable/collapsible sidebar (180–440 px).',
    src: '/demo-recordings/demo-portfolio-governance.mp4',
    tags: ['Portfolio', 'Governance', 'Resizable Sidebar'],
  },
  {
    id: 'config-rates-delivery',
    title: 'Project Config, Rate Card, WBS Editor & Gantt Timeline',
    duration: '0:26',
    description:
      'Narrated walkthrough of Project Config commercial terms, Rate Card job codes and margins, the 12-element WBS tree reconciled against Effort Plan, and auto-generated Gantt timeline bars.',
    src: '/demo-recordings/demo-config-rates-delivery.mp4',
    tags: ['Project Config', 'Rate Card', 'WBS & Gantt'],
  },
];

const sections = [
  {
    title: '🎯 S3T Core — Financial Sizing',
    color: 'border-brand-500/30 bg-brand-500/5',
    items: [
      { icon: Settings2,      route: '/config',       label: 'Project Config',  desc: 'Set engagement timeline, currency, discount %, allowance %, and risk reserve for the project.' },
      { icon: Briefcase,      route: '/rates',        label: 'Rate Card',       desc: 'Manage job codes, list prices, cost prices. All revenue calculations flow from here.' },
      { icon: Users,          route: '/effort',       label: 'Effort Plan',     desc: 'Assign resources to months (person-months matrix). Add per diem, travel, stay, and COLA costs.' },
      { icon: Calculator,     route: '/summary',      label: 'P&L Summary',     desc: 'Auto-calculated Revenue, Cost, and Margin using: Sell = List × (1 − Discount) × (1 + Allowance).' },
      { icon: FileText,       route: '/procurement',  label: 'Procurement',     desc: 'Track software, cloud, and 3rd-party expenses. Import BoQ (.xlsx/.csv) and attach documents.' },
      { icon: Wallet,         route: '/milestones',   label: 'Milestones & Cashflow', desc: 'Model billing milestones vs. monthly cost burn to see peak working-capital deficit & break-even.' },
      { icon: ShieldAlert,    route: '/raid',         label: 'RAID & Risk Reserve', desc: 'Quantify risk EMV (P × Impact) to justify risk reserve % and auto-insert assumptions into SOW DOCX.' },
      { icon: TrendingUp,     route: '/analytics',    label: 'Analytics',       desc: 'Yield bar charts, YoY trends, margin efficiency ranking, and revenue share by category.' },
      { icon: LineChart,      route: '/simulator',    label: 'Simulator',       desc: 'Move sliders for discount/allowance/risk and see live P&L delta vs actuals.' },
      { icon: FileCheck,      route: '/approval',     label: 'Approval',        desc: 'Dual sign-off governance gates. Document business case, solution approach, and risks.' },
      { icon: Globe,          route: '/forex',        label: 'Forex',           desc: 'Live exchange rates. Convert TCV to USD, SGD, EUR, or any currency for client proposals.' },
    ],
  },
  {
    title: '📐 Project Delivery — WBS & Planning',
    color: 'border-cyan-500/30 bg-cyan-500/5',
    items: [
      { icon: LayoutDashboard, route: '/dashboard',     label: 'Dashboard',       desc: 'Executive summary: WBS completion %, overdue items, financial KPIs. Clickable to drill down.' },
      { icon: Layers,          route: '/portfolio',     label: 'Portfolio & Capacity', desc: 'Cross-project pipeline TCV, weighted margin, and monthly FTE capacity heatmap by role category.' },
      { icon: FolderUp,        route: '/documents',     label: 'RFP Documents',   desc: 'Upload client RFPs, RFP Responses, SOWs, BoQs & Addenda (PDF/DOCX/XLSX/CSV/TXT) with auto text extraction.' },
      { icon: ClipboardCheck,  route: '/compliance',    label: 'Compliance Matrix', desc: 'Zero-token BM/EN Word & Excel Jadual Pematuhan import, Mandatory (M) disqualification alerts, chunked AI drafting & RAID push.' },
      { icon: Sparkles,        route: '/ai-parser',     label: 'AI RFP & SOW Parser', desc: 'Parse RFPs, RFP Responses, or SOWs directly from the Vault into WBS, RAID, Milestones & RFP Coverage Check.' },
      { icon: Network,         route: '/architecture',  label: 'Solution Architecture', desc: 'Design AWS/Azure/GCP/On-Prem diagrams, edit nodes/links, manage BYO icon packs, and export Mermaid, .drawio, SVG, PNG & DOCX.' },
      { icon: ListTree,        route: '/wbs',           label: 'WBS Editor',      desc: 'Build your Work Breakdown Structure tree. Set codes, phases, effort hours, and dates.' },
      { icon: CalendarDays,    route: '/gantt',         label: 'Gantt Chart',     desc: 'Auto-generated timeline from WBS start/end dates. Hover bars for task details.' },
      { icon: BarChart2,       route: '/wbs-analytics', label: 'WBS Analytics',   desc: 'Effort by phase, effort by WBS level, status pie, and budget burn health bars.' },
      { icon: Workflow,        route: '/workflow',      label: 'Workflow',        desc: 'Set up WHEN/THEN automation rules. Trigger email notifications on status changes.' },
    ],
  },
];

const gettingStarted = [
  { step: '1', text: 'Select or create a **Project** using the switcher in the sidebar' },
  { step: '2', text: 'Go to **Project Config** → set timeline, currency, and commercial terms' },
  { step: '3', text: 'Go to **Rate Card** → add or edit job codes and prices' },
  { step: '4', text: 'Go to **Effort Plan** → assign resources across months' },
  { step: '5', text: 'Go to **P&L Summary** → review calculated revenue, cost, and margin' },
  { step: '6', text: 'Use **Simulator** to test discount/allowance scenarios' },
  { step: '7', text: 'Use **Approval** to document the business case and get dual sign-off' },
  { step: '8', text: 'Use **WBS Editor** → add delivery tasks with dates → view on **Gantt Chart**' },
];

export function HelpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isDemoMode } = useAuthStore();
  const { activeProject } = useUIStore();
  const { success, error: toastError } = useToast();
  const [activeRecordingId, setActiveRecordingId] = useState(demoRecordings[0].id);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const activeRecording = demoRecordings.find(r => r.id === activeRecordingId) ?? demoRecordings[0];

  const supportCtx = {
    route: `${location.pathname}${location.search}`,
    projectName: activeProject?.name,
    userEmail: user?.email,
    isDemoMode,
  };

  useEffect(() => {
    if (location.hash === '#support') {
      setTimeout(() => {
        document.getElementById('support')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [location.hash]);

  async function copySupportEmail() {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopiedEmail(true);
      success('Support email copied', SUPPORT_EMAIL);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      toastError('Copy failed', `Email us manually at ${SUPPORT_EMAIL}`);
    }
  }

  async function copyBugTemplate() {
    try {
      await navigator.clipboard.writeText(buildBugReportTemplate(supportCtx));
      setCopiedTemplate(true);
      success('Bug report template copied', `Paste into an email to ${SUPPORT_EMAIL}`);
      setTimeout(() => setCopiedTemplate(false), 1800);
    } catch {
      toastError('Copy failed', 'Unable to access clipboard. Click Report a Bug to open your email app.');
    }
  }

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <S3TLogoMark size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-foreground">S3T — Solutioning, Sizing and Scoping Tool</h1>
            <p className="text-muted-foreground mt-1 text-sm">User Guide · Created by Dr Ming Chan Tok · 1 May 2026</p>
          </div>
        </div>
        <a
          href="#support"
          className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 shrink-0"
        >
          <LifeBuoy className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
          Need Help? Contact Support
        </a>
      </div>

      {/* What is S3T */}
      <div className="glass p-6 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-brand-400" />
          <h2 className="text-sm font-bold text-foreground">What is S3T?</h2>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          S3T is an enterprise financial sizing and project scoping tool. It replaces manual Excel-based estimation workbooks with a real-time, web-based platform. Start by building a <strong className="text-foreground">Rate Card</strong>, assign resources in the <strong className="text-foreground">Effort Plan</strong>, and the <strong className="text-foreground">P&L Summary</strong> automatically computes your revenue, cost, and margin. Use the <strong className="text-foreground">Simulator</strong> to model scenarios, and the <strong className="text-foreground">Approval</strong> module for governance sign-off.
        </p>
      </div>

      {/* Demo Walkthrough Recordings */}
      <div className="card p-6 space-y-4 border border-brand-500/30 bg-brand-500/5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-brand-600/20 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4 text-brand-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-foreground">Demo Walkthrough Recordings</h2>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-600/15 text-brand-700 dark:text-brand-300 border border-brand-500/30">
                  <Volume2 className="w-3 h-3" />
                  Narrated · HD
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Short, voice-narrated tours of the S3T Demo Sandbox — unmute for audio</p>
            </div>
          </div>
          <a
            href={activeRecording.src}
            download
            className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download MP4
          </a>
        </div>

        <video
          key={activeRecording.id}
          src={activeRecording.src}
          controls
          playsInline
          preload="metadata"
          className="w-full rounded-xl border border-border bg-black aspect-video"
        >
          Your browser does not support HTML5 video playback.
        </video>

        <div className="flex flex-wrap items-start justify-between gap-3 pt-1">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">{activeRecording.title}</h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border shrink-0">
                <Clock className="w-3 h-3" />
                {activeRecording.duration}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{activeRecording.description}</p>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {activeRecording.tags.map(tag => (
              <span key={tag} className="badge-brand text-[10px] px-2 py-0.5">{tag}</span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-border">
          {demoRecordings.map(rec => {
            const isActive = rec.id === activeRecording.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => setActiveRecordingId(rec.id)}
                className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'border-brand-500 bg-brand-500/15'
                    : 'border-border bg-background/40 hover:border-brand-500/40 hover:bg-white/5'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  isActive ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground'
                }`}>
                  <PlayCircle className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-xs font-semibold leading-snug ${isActive ? 'text-foreground' : 'text-foreground/90'}`}>
                      {rec.title}
                    </p>
                    <span className="text-[10px] font-mono text-muted-foreground shrink-0">{rec.duration}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {rec.tags.map(tag => (
                      <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary/80 text-muted-foreground">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Getting Started */}
      <div className="card p-6 space-y-4">
        <h2 className="text-sm font-bold text-foreground uppercase tracking-widest">⚡ Getting Started (Recommended Flow)</h2>
        <div className="space-y-2">
          {gettingStarted.map(item => (
            <div key={item.step} className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-brand-600/15 text-brand-700 dark:text-brand-300 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                {item.step}
              </span>
              <p className="text-sm text-muted-foreground leading-relaxed"
                dangerouslySetInnerHTML={{ __html: item.text.replace(/\*\*(.*?)\*\*/g, '<strong class="text-foreground">$1</strong>') }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Support & Bug Reporting */}
      <div id="support" className="card p-6 space-y-5 border border-emerald-500/30 bg-emerald-500/5 scroll-mt-20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <LifeBuoy className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Support &amp; Bug Reporting</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Questions about sizing, exports, or found a bug? Reach us directly and include a quick diagnostic snapshot for fastest help.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shrink-0">
            <Clock className="w-3 h-3" />
            Target reply: 1 business day
          </span>
        </div>

        {/* Support Email Bar */}
        <div className="rounded-xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Mail className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Support Email</p>
              <a
                href={buildSupportMailto('question', supportCtx)}
                className="text-sm font-bold text-brand-600 dark:text-brand-400 hover:underline break-all"
              >
                {SUPPORT_EMAIL}
              </a>
              <p className="text-[11px] text-muted-foreground mt-0.5">{SUPPORT_SLA}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void copySupportEmail()}
              className="btn-secondary btn-sm text-xs"
            >
              {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedEmail ? 'Copied' : 'Copy Email'}
            </button>
            <a
              href={buildSupportMailto('question', supportCtx)}
              className="btn-secondary btn-sm text-xs"
            >
              <Mail className="w-3.5 h-3.5" />
              Email Support
            </a>
            <a
              href={buildSupportMailto('bug', supportCtx)}
              className="btn-primary btn-sm text-xs"
            >
              <Bug className="w-3.5 h-3.5" />
              Report a Bug
            </a>
            <button
              type="button"
              onClick={() => void copyBugTemplate()}
              className="btn-secondary btn-sm text-xs"
            >
              {copiedTemplate ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedTemplate ? 'Template Copied' : 'Copy Bug Template'}
            </button>
          </div>
        </div>

        {/* 3-Column How to Get Support Guide */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <h3 className="text-xs font-bold text-foreground">1. Product Questions</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Need help with pricing formulas, Compliance Matrix imports, Architecture exports, or BYOK keys? Email <strong className="text-foreground">{SUPPORT_EMAIL}</strong> with the module name and what you&apos;re trying to build.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
            <div className="flex items-center gap-2">
              <Bug className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <h3 className="text-xs font-bold text-foreground">2. Reporting a Bug</h3>
            </div>
            <ul className="text-xs text-muted-foreground leading-relaxed space-y-1 list-disc pl-4">
              <li>Page URL / module name</li>
              <li>Steps to reproduce the issue</li>
              <li>Expected vs. actual result</li>
              <li>Screenshot or error text (if any)</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card space-y-1.5">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <h3 className="text-xs font-bold text-foreground">3. Billing &amp; Account</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Include your registered account email and plan tier (<strong className="text-foreground">Basic</strong> / <strong className="text-foreground">Pro</strong>). You can manage invoices and cancellations anytime on{' '}
              <button
                type="button"
                onClick={() => navigate('/billing')}
                className="text-brand-600 dark:text-brand-400 hover:underline font-medium"
              >
                Plans &amp; Billing
              </button>.
            </p>
          </div>
        </div>

        {/* Quick Self-Service Checks */}
        <div className="rounded-xl border border-border bg-background/60 p-4 space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Quick Checks Before Emailing</p>
          <ul className="text-xs text-muted-foreground leading-relaxed space-y-1 list-disc pl-4">
            <li><strong className="text-foreground">Hard-refresh the page</strong> (<code className="text-[11px] px-1 py-0.5 rounded bg-secondary text-foreground">Cmd+Shift+R</code> / <code className="text-[11px] px-1 py-0.5 rounded bg-secondary text-foreground">Ctrl+Shift+R</code>) to make sure you&apos;re on the latest version.</li>
            <li><strong className="text-foreground">In Demo Mode:</strong> click <strong className="text-foreground">Reset Demo Data</strong> in the top banner if sample numbers look modified.</li>
            <li><strong className="text-foreground">AI Parser / Compliance issues:</strong> check your AI credits or BYOK API key on <button type="button" onClick={() => navigate('/billing')} className="text-brand-600 dark:text-brand-400 hover:underline font-medium">/billing</button>.</li>
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs text-muted-foreground">
          <span>Your RFPs, pricing models, and BYOK keys remain confidential under our legal terms.</span>
          <div className="flex items-center gap-3">
            <Link to="/terms" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Terms of Service</Link>
            <span>·</span>
            <Link to="/privacy" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Privacy Policy</Link>
          </div>
        </div>
      </div>

      {/* Understanding RAID & Risk Reserve */}
      <div className="card p-6 space-y-5 border border-amber-500/30 bg-amber-500/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Understanding RAID &amp; Risk Reserve</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                How pre-sales and delivery teams capture uncertainty, defend pricing contingency, and protect commercial scope in S3T.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/raid')}
            className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1 shrink-0"
          >
            Open RAID &amp; Risk Reserve
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 2x2 RAID breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/5 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30">R</span>
              <h3 className="text-xs font-bold text-foreground">Risks</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Uncertain future events that could increase cost, delay milestones, or disrupt scope. Each non-closed Risk carries a <strong className="text-foreground">Probability (%)</strong> and <strong className="text-foreground">Cost Impact</strong> to compute <strong className="text-foreground">EMV (Expected Monetary Value)</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-blue-500/30 bg-blue-500/5 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">A</span>
              <h3 className="text-xs font-bold text-foreground">Assumptions</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Conditions assumed true while sizing and pricing (for example, timely client sign-off or environment readiness). Protects commercial boundaries if client realities shift during delivery.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">I</span>
              <h3 className="text-xs font-bold text-foreground">Issues</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Active problems already happening that require a named owner, mitigation or action plan, and status tracking until resolved.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-purple-500/30 bg-purple-500/5 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">D</span>
              <h3 className="text-xs font-bold text-foreground">Dependencies</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              External prerequisites outside the delivery team&apos;s direct control (for example, vendor licenses, client landing zone, or regulatory approvals) that can block downstream tasks.
            </p>
          </div>
        </div>

        {/* Risk Reserve explainer + formulas */}
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-foreground">What is Risk Reserve — and how do they work together in S3T?</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Risk Reserve</strong> is a contingency percentage (<strong className="text-foreground">0%–30%</strong>) applied on top of <strong className="text-foreground">Base Cost</strong> (Labor + Procurement) to absorb delivery shocks and protect engagement margin — especially on Fixed-Price bids.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background/60 p-3.5 font-mono text-[11px] text-foreground/90 space-y-1.5 overflow-x-auto">
            <div>
              <span className="text-amber-700 dark:text-amber-400 font-semibold">Risk EMV</span> = (Probability % ÷ 100) × Cost Impact <span className="text-muted-foreground">(summed across non-closed Risks)</span>
            </div>
            <div>
              <span className="text-amber-700 dark:text-amber-400 font-semibold">Recommended Risk Reserve %</span> = Total Open Risk EMV ÷ Base Cost
            </div>
            <div>
              <span className="text-brand-700 dark:text-brand-400 font-semibold">Risk Buffer</span> = Base Cost × Risk Reserve % → <span className="text-brand-700 dark:text-brand-400 font-semibold">Total Cost</span> = Base Cost + Risk Buffer → <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Net Margin</span> = Revenue − Total Cost
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-muted-foreground leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-amber-700 dark:text-amber-400 font-bold shrink-0">•</span>
              <span><strong className="text-foreground">Evidence-based contingency:</strong> Replaces arbitrary % guesses with quantified risk exposure — log items manually or extract them automatically via the <strong className="text-foreground">AI RFP &amp; SOW Parser</strong>.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-400 font-bold shrink-0">•</span>
              <span><strong className="text-foreground">One-click commercial sync:</strong> Clicking <strong className="text-foreground">Apply to Risk Reserve</strong> on <code className="text-[11px] px-1 py-0.5 rounded bg-secondary text-foreground">/raid</code> updates <strong className="text-foreground">Project Config</strong> and recalculates <strong className="text-foreground">P&amp;L Summary</strong>, <strong className="text-foreground">Simulator</strong>, <strong className="text-foreground">Portfolio</strong>, and <strong className="text-foreground">Approval</strong> margin-floor gates (<strong className="text-foreground">35% / 25%</strong>).</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-400 font-bold shrink-0">•</span>
              <span><strong className="text-foreground">Contract protection:</strong> Toggling <strong className="text-foreground">Include in SOW</strong> automatically embeds selected Risks, Assumptions, and Dependencies into exported <strong className="text-foreground">SOW DOCX</strong> proposals.</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Feature sections */}
      {sections.map(section => (
        <div key={section.title} className={`card p-6 space-y-4 border ${section.color}`}>
          <h2 className="text-sm font-bold text-foreground">{section.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {section.items.map(item => (
              <button
                key={item.route}
                onClick={() => navigate(item.route)}
                className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 group-hover:bg-brand-600/20 transition-colors">
                  <item.icon className="w-4 h-4 text-muted-foreground group-hover:text-brand-400 transition-colors" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-semibold text-foreground group-hover:text-brand-600 dark:group-hover:text-brand-300 transition-colors">{item.label}</p>
                    <ChevronRight className="w-3 h-3 text-muted-foreground group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Footer */}
      <div className="text-center py-4 border-t border-border">
        <p className="text-xs text-muted-foreground">S3T v1.0 · Created by Dr Ming Chan Tok · © 1 May 2026 · Built on React + Firebase + Netlify</p>
      </div>
    </div>
  );
}
