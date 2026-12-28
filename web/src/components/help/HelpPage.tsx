import { useState } from 'react';
import { BookOpen, LayoutDashboard, Briefcase, Users, Calculator, TrendingUp, LineChart, FileCheck, Globe, Settings2, FileText, ListTree, CalendarDays, BarChart2, Workflow, ChevronRight, PlayCircle, Video, Download, Clock, Wallet, ShieldAlert, FolderUp, Sparkles, Layers } from 'lucide-react';
import { S3TLogoMark } from '../ui/S3TLogo';
import { useNavigate } from 'react-router-dom';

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
    title: 'Full Platform Walkthrough — Demo Projects, Simulator & 36-Month Effort Plan',
    duration: '2:37',
    description:
      'End-to-end tour covering all 5 pre-seeded simulation projects, Simulator pricing presets, man-days & blended day-rate KPIs, and the auto-matched 36-month Effort Plan.',
    src: '/demo-recordings/demo-full-walkthrough.mp4',
    tags: ['Simulator', 'Effort Plan', '5 Projects'],
  },
  {
    id: 'project-config-ratecard',
    title: 'Project Switcher, Project Configuration & Rate Card',
    duration: '0:51',
    description:
      'Browse active demo engagements, inspect timeline and commercial parameters in Project Config, and review job codes, list/cost rates, and margins in Rate Card.',
    src: '/demo-recordings/demo-project-config-ratecard.mp4',
    tags: ['Project Config', 'Rate Card'],
  },
  {
    id: 'login-and-resizable-sidebar',
    title: '1-Click Demo Login & Resizable Navigation Sidebar',
    duration: '1:41',
    description:
      'Enter the Demo Sandbox in one click from the sign-in screen, drag the left sidebar wider or narrower (180–440 px), reset with double-click, and collapse/expand cleanly.',
    src: '/demo-recordings/demo-login-and-resizable-sidebar.mp4',
    tags: ['1-Click Demo', 'Resizable Sidebar'],
  },
  {
    id: 'quick-login-overview',
    title: 'Quick Overview — S3T Branding & Instant Sandbox Launch',
    duration: '0:29',
    description:
      'Fast snapshot of the S3T sign-in experience, full Solutioning, Sizing and Scoping Tool branding, and instant transition into the interactive dashboard.',
    src: '/demo-recordings/demo-quick-login-overview.mp4',
    tags: ['Quick Start', 'Dashboard'],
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
      { icon: Sparkles,        route: '/ai-parser',     label: 'AI RFP & SOW Parser', desc: 'Parse RFPs, RFP Responses, or SOWs directly from the Vault into WBS, RAID, Milestones & RFP Coverage Check.' },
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
  const [activeRecordingId, setActiveRecordingId] = useState(demoRecordings[0].id);
  const activeRecording = demoRecordings.find(r => r.id === activeRecordingId) ?? demoRecordings[0];

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl">
      {/* Header */}
      <div className="flex items-start gap-4">
        <S3TLogoMark size="lg" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">S3T — Solutioning, Sizing and Scoping Tool</h1>
          <p className="text-muted-foreground mt-1 text-sm">User Guide · Created by Dr Ming Chan Tok · 1 May 2026</p>
        </div>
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
              <h2 className="text-sm font-bold text-foreground">Demo Walkthrough Recordings</h2>
              <p className="text-xs text-muted-foreground">Watch live interactive tours of the S3T Demo Sandbox</p>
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
                  isActive ? 'bg-brand-600 text-foreground' : 'bg-secondary text-muted-foreground'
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
              <span className="w-6 h-6 rounded-full bg-brand-600/30 text-brand-400 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                {item.step}
              </span>
              <p className="text-sm text-muted-foreground leading-relaxed"
                dangerouslySetInnerHTML={{ __html: item.text.replace(/\*\*(.*?)\*\*/g, '<strong class="text-foreground">$1</strong>') }}
              />
            </div>
          ))}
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
                    <p className="text-sm font-semibold text-foreground group-hover:text-brand-300 transition-colors">{item.label}</p>
                    <ChevronRight className="w-3 h-3 text-gray-600 group-hover:text-brand-400 transition-colors" />
                  </div>
                  <p className="text-xs text-muted-foreground/80 mt-0.5 leading-relaxed">{item.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}

      {/* Footer */}
      <div className="text-center py-4 border-t border-border">
        <p className="text-xs text-gray-600">S3T v1.0 · Created by Dr Ming Chan Tok · © 1 May 2026 · Built on React + Firebase + Netlify</p>
      </div>
    </div>
  );
}
