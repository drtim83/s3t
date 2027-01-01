import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ListTree, Users, MessageSquare, LogOut,
  ChevronLeft, ChevronRight, Briefcase, Calculator,
  TrendingUp, LineChart, FileCheck, Globe, Settings2, FileText,
  CalendarDays, BarChart2, Workflow, HelpCircle, Sparkles,
  Wallet, ShieldAlert, FolderUp, Layers, CreditCard, ClipboardCheck, Network, X,
  type LucideIcon,
} from 'lucide-react';
import {
  useUIStore,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_COLLAPSED_WIDTH,
} from '../../store';
import { useAuth } from '../../hooks/useAuth';
import { Avatar } from '../ui/Avatar';
import { cn } from '../../lib/utils';
import { ProjectSwitcher } from './ProjectSwitcher';
import { ThemeToggle } from '../ui/ThemeToggle';
import { OrgSwitcher } from './OrgSwitcher';
import { S3TLogoMark } from '../ui/S3TLogo';
import { useEntitlement } from '../../hooks/useEntitlement';
import { BILLING_ENABLED } from '../../lib/billing';
import { useEngagementStore } from '../../store/engagementStore';
import { buildSupportMailto, SUPPORT_EMAIL } from '../../lib/support';

function CloudSyncBadge() {
  const status = useEngagementStore((s) => s.cloudSyncStatus);
  const label =
    status === 'syncing'
      ? 'Syncing to cloud…'
      : status === 'synced'
        ? 'Cloud synced'
        : status === 'error'
          ? 'Sync offline (saved locally)'
          : 'Cloud ready';
  const dotColor =
    status === 'syncing'
      ? 'bg-brand-500 animate-pulse'
      : status === 'synced'
        ? 'bg-emerald-500'
        : status === 'error'
          ? 'bg-amber-500'
          : 'bg-slate-400';

  return (
    <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColor)} />
      <span>{label}</span>
    </div>
  );
}

const coreNav = [
  { to: '/dashboard',   icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/portfolio',   icon: Layers,          label: 'Portfolio & Capacity' },
  { to: '/config',      icon: Settings2,       label: 'Project Config' },
  { to: '/rates', icon: Briefcase, label: 'Rate Card' },
  { to: '/effort', icon: Users, label: 'Effort Plan' },
  { to: '/summary', icon: Calculator, label: 'P&L Summary' },
  { to: '/procurement', icon: FileText,        label: 'Procurement' },
  { to: '/milestones',  icon: Wallet,          label: 'Milestones & Cashflow' },
  { to: '/raid',        icon: ShieldAlert,     label: 'RAID & Risk Reserve' },
  { to: '/analytics',   icon: TrendingUp,      label: 'Analytics' },
  { to: '/simulator',   icon: LineChart,       label: 'Simulator' },
  { to: '/approval',    icon: FileCheck,       label: 'Approval' },
  { to: '/forex',       icon: Globe,           label: 'Forex' },
];

const utilNav = [
  { to: '/users',         icon: Users,         label: 'User Management' },
  { to: '/documents',     icon: FolderUp,       label: 'RFP Documents' },
  { to: '/compliance',    icon: ClipboardCheck, label: 'Compliance Matrix' },
  { to: '/architecture',  icon: Network,        label: 'Solution Architecture' },
  { to: '/wbs',           icon: ListTree,      label: 'WBS Editor' },
  { to: '/gantt',         icon: CalendarDays,  label: 'Gantt Chart' },
  { to: '/wbs-analytics', icon: BarChart2,     label: 'WBS Analytics' },
  { to: '/workflow',      icon: Workflow,      label: 'Workflow' },
  { to: '/ai-parser',     icon: Sparkles,      label: 'AI RFP & SOW Parser' },
  { to: '/discussions', icon: MessageSquare, label: 'Discussions' },
  { to: '/help', icon: HelpCircle, label: 'Help & Guide' },
];

function NavItem({
  to,
  icon: Icon,
  label,
  sidebarOpen,
  onNavigate,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  sidebarOpen: boolean;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(isActive ? 'nav-item-active' : 'nav-item', !sidebarOpen && 'justify-center px-0')
      }
      title={!sidebarOpen ? label : undefined}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {sidebarOpen && <span className="truncate animate-fade-in text-sm">{label}</span>}
    </NavLink>
  );
}

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const { sidebarOpen, sidebarWidth, toggleSidebar, setSidebarWidth } = useUIStore();
  const { user, isDemoMode, signOut } = useAuth();
  const navigate = useNavigate();
  const entitlement = useEntitlement();
  const showBilling = BILLING_ENABLED || isDemoMode;
  const utilItems = showBilling ? [...utilNav, { to: '/billing', icon: CreditCard, label: 'Plans & Billing' }] : utilNav;
  const showCreditMeter = sidebarOpen && entitlement.gated && entitlement.plan === 'pro' && entitlement.monthlyCredits > 0;
  const creditPct = entitlement.monthlyCredits > 0
    ? Math.min(100, Math.round((entitlement.usedCredits / entitlement.monthlyCredits) * 100))
    : 0;
  const [isResizing, setIsResizing] = useState(false);
  const dragStartRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    if (!isResizing) return;

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handlePointerMove = (ev: PointerEvent) => {
      if (!dragStartRef.current) return;
      const delta = ev.clientX - dragStartRef.current.startX;
      setSidebarWidth(dragStartRef.current.startWidth + delta);
    };

    const handlePointerUp = () => {
      dragStartRef.current = null;
      setIsResizing(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizing, setSidebarWidth]);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragStartRef.current = { startX: e.clientX, startWidth: sidebarWidth };
    setIsResizing(true);
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSidebarWidth(sidebarWidth + 16);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSidebarWidth(sidebarWidth - 16);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSidebarWidth(SIDEBAR_DEFAULT_WIDTH);
    }
  };

  async function handleSignOut() {
    await signOut();
    onCloseMobile?.();
    navigate('/auth/login');
  }

  const renderSidebarBody = (expanded: boolean, isMobileDrawer: boolean) => (
    <>
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-4 border-b border-border', !expanded && 'justify-center px-0')}>
        <S3TLogoMark size="sm" />
        {expanded && (
          <div className="animate-fade-in min-w-0 flex-1">
            <p className="text-foreground font-bold text-sm leading-tight truncate">S3T</p>
            <p className="text-muted-foreground/80 text-[10px] leading-snug">Solutioning, Sizing and Scoping Tool</p>
          </div>
        )}
        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Org Switcher */}
      <OrgSwitcher collapsed={!expanded} />

      {/* Project Switcher */}
      <ProjectSwitcher collapsed={!expanded} />

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 flex flex-col gap-0.5 overflow-y-auto">
        {/* Core S3T tools */}
        {coreNav.map(item => (
          <NavItem
            key={item.to}
            {...item}
            sidebarOpen={expanded}
            onNavigate={isMobileDrawer ? onCloseMobile : undefined}
          />
        ))}

        {/* Divider */}
        <div className={cn('my-2 border-t border-border', !expanded && 'mx-2')} />

        {/* Utility tools */}
        {utilItems.map(item => (
          <NavItem
            key={item.to}
            {...item}
            sidebarOpen={expanded}
            onNavigate={isMobileDrawer ? onCloseMobile : undefined}
          />
        ))}
      </nav>

      {showCreditMeter && expanded && (
        <NavLink
          to="/billing"
          onClick={isMobileDrawer ? onCloseMobile : undefined}
          className="mx-2 mb-2 p-2.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary/70 transition-colors block"
        >
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span className="font-semibold text-foreground">AI credits</span>
            <span className="tabular-nums">{Math.round(entitlement.creditsRemaining).toLocaleString()} left</span>
          </div>
          <div className="h-1.5 rounded-full bg-secondary mt-1.5 overflow-hidden">
            <div className={cn('h-full', creditPct >= 95 ? 'bg-red-500' : creditPct >= 80 ? 'bg-amber-500' : 'bg-brand-500')} style={{ width: `${creditPct}%` }} />
          </div>
        </NavLink>
      )}

      {/* User */}
      <div className={cn('px-2 py-3 border-t border-border flex flex-col gap-2', !expanded && 'px-1')}>
        <ThemeToggle collapsed={!expanded} />
        <div className={cn('flex items-center gap-2.5', !expanded && 'justify-center')}>
          <Avatar name={user?.full_name} src={user?.avatar_url} size="sm" className="shrink-0" />
          {expanded && (
            <div className="flex-1 min-w-0 animate-fade-in">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{user?.full_name ?? 'User'}</p>
                {isDemoMode && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-500 border border-amber-500/30 shrink-0">
                    DEMO
                  </span>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground/80 truncate">{user?.job_title ?? 'Member'}</p>
            </div>
          )}
          {expanded && (
            <button onClick={handleSignOut} className="text-muted-foreground/80 hover:text-red-400 transition-colors" title="Sign out">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Footer attribution + Support + Cloud sync indicator */}
      {expanded && (
        <div className="px-3 pb-3 space-y-2">
          {!isDemoMode && <CloudSyncBadge />}
          <div className="flex flex-col items-center gap-0.5 pt-1.5 border-t border-border/60">
            <NavLink
              to="/help#support"
              onClick={isMobileDrawer ? onCloseMobile : undefined}
              className="text-[10px] font-medium text-brand-600 dark:text-brand-400 hover:underline"
            >
              Support &amp; Bug Report
            </NavLink>
            <a
              href={buildSupportMailto('question', {
                userEmail: user?.email,
                isDemoMode,
              })}
              className="text-[9px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {SUPPORT_EMAIL}
            </a>
            <div className="flex items-center gap-2 text-[9px] text-muted-foreground mt-0.5">
              <NavLink to="/terms" onClick={isMobileDrawer ? onCloseMobile : undefined} className="hover:text-foreground transition-colors">
                Terms
              </NavLink>
              <span>·</span>
              <NavLink to="/privacy" onClick={isMobileDrawer ? onCloseMobile : undefined} className="hover:text-foreground transition-colors">
                Privacy
              </NavLink>
            </div>
          </div>
          <p className="text-[9px] text-muted-foreground text-center leading-relaxed">
            S3T v1.0 · Dr Ming Chan Tok<br />© 1 May 2026
          </p>
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        style={{ width: sidebarOpen ? `${sidebarWidth}px` : `${SIDEBAR_COLLAPSED_WIDTH}px` }}
        className={cn(
          'hidden md:flex relative flex-col h-screen bg-card border-r border-border shrink-0',
          isResizing ? 'transition-none' : 'transition-[width] duration-200'
        )}
      >
        {renderSidebarBody(sidebarOpen, false)}

        {/* Resize handle */}
        {sidebarOpen && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize left sidebar"
            aria-valuemin={SIDEBAR_MIN_WIDTH}
            aria-valuemax={SIDEBAR_MAX_WIDTH}
            aria-valuenow={sidebarWidth}
            tabIndex={0}
            title="Drag to resize sidebar (double-click to reset)"
            onPointerDown={handleResizePointerDown}
            onDoubleClick={() => setSidebarWidth(SIDEBAR_DEFAULT_WIDTH)}
            onKeyDown={handleResizeKeyDown}
            className="group/resize absolute top-0 right-0 bottom-0 w-2 translate-x-1/2 cursor-col-resize z-20 flex justify-center select-none touch-none focus:outline-none"
          >
            <span
              className={cn(
                'w-[3px] h-full rounded-full transition-colors',
                isResizing
                  ? 'bg-primary'
                  : 'bg-transparent group-hover/resize:bg-primary/60 group-focus-visible/resize:bg-primary/60'
              )}
            />
          </div>
        )}

        {/* Collapse toggle */}
        <button
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          className="absolute -right-3 top-16 w-6 h-6 rounded-full bg-secondary/50 border border-input flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-brand-600 transition-all duration-200 z-30"
        >
          {sidebarOpen ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </button>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <aside className="relative z-10 flex flex-col w-[260px] max-w-[85vw] h-full bg-card border-r border-border shadow-2xl">
            {renderSidebarBody(true, true)}
          </aside>
        </div>
      )}
    </>
  );
}
