import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ListTree, Users, MessageSquare, LogOut,
  ChevronLeft, ChevronRight, Briefcase, Calculator,
  TrendingUp, LineChart, FileCheck, Globe, Settings2, FileText,
  CalendarDays, BarChart2, Workflow, HelpCircle, Sparkles,
  Wallet, ShieldAlert, FolderUp, Layers, CreditCard, ClipboardCheck, Network,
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

export function Sidebar() {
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
    navigate('/auth/login');
  }

  const NavItem = ({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) => (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(isActive ? 'nav-item-active' : 'nav-item', !sidebarOpen && 'justify-center px-0')
      }
      title={!sidebarOpen ? label : undefined}
    >
      <Icon className="w-4 h-4 shrink-0" />
      {sidebarOpen && <span className="truncate animate-fade-in text-sm">{label}</span>}
    </NavLink>
  );

  return (
    <aside
      style={{ width: sidebarOpen ? `${sidebarWidth}px` : `${SIDEBAR_COLLAPSED_WIDTH}px` }}
      className={cn(
        'relative flex flex-col h-screen bg-card border-r border-border shrink-0',
        isResizing ? 'transition-none' : 'transition-[width] duration-200'
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-4 border-b border-border', !sidebarOpen && 'justify-center px-0')}>
        <S3TLogoMark size="sm" />
        {sidebarOpen && (
          <div className="animate-fade-in min-w-0">
            <p className="text-foreground font-bold text-sm leading-tight truncate">S3T</p>
            <p className="text-muted-foreground/80 text-[10px] leading-snug">Solutioning, Sizing and Scoping Tool</p>
          </div>
        )}
      </div>

      {/* Org Switcher */}
      <OrgSwitcher collapsed={!sidebarOpen} />

      {/* Project Switcher */}
      <ProjectSwitcher collapsed={!sidebarOpen} />

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 flex flex-col gap-0.5 overflow-y-auto">
        {/* Core S3T tools */}
        {coreNav.map(item => <NavItem key={item.to} {...item} />)}

        {/* Divider */}
        <div className={cn('my-2 border-t border-border', !sidebarOpen && 'mx-2')} />

        {/* Utility tools */}
        {utilItems.map(item => <NavItem key={item.to} {...item} />)}
      </nav>

      {showCreditMeter && (
        <NavLink to="/billing" className="mx-2 mb-2 p-2.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary/70 transition-colors block">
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
      <div className={cn('px-2 py-3 border-t border-border flex flex-col gap-2', !sidebarOpen && 'px-1')}>
        <ThemeToggle collapsed={!sidebarOpen} />
        <div className={cn('flex items-center gap-2.5', !sidebarOpen && 'justify-center')}>
          <Avatar name={user?.full_name} src={user?.avatar_url} size="sm" className="shrink-0" />
          {sidebarOpen && (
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
          {sidebarOpen && (
            <button onClick={handleSignOut} className="text-muted-foreground/80 hover:text-red-400 transition-colors" title="Sign out">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Footer attribution */}
      {sidebarOpen && (
        <div className="px-3 pb-3">
          <p className="text-[9px] text-gray-600 text-center leading-relaxed">
            S3T v1.0 · Dr Ming Chan Tok<br />© 1 May 2026
          </p>
        </div>
      )}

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
  );
}
