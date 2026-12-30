import { Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, RotateCcw, LogOut, Video, Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { S3TLogoMark } from '../ui/S3TLogo';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { useAuthStore, useUIStore, useToast } from '../../store';
import { useAuth } from '../../hooks/useAuth';
import { resetDemoSandbox } from '../../lib/demoSandbox';
import { hydrateProjectEngagement, hydrateUserPreferences } from '../../lib/engagementCloudSync';

const ONBOARDING_KEY = 's3t-onboarding-seen';

export function AppLayout() {
  const { user, isDemoMode } = useAuthStore();
  const { signOut } = useAuth();
  const { setActiveProject, activeProject } = useUIStore();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    const onStorageError = (ev: Event) => {
      const msg = (ev as CustomEvent<{ message?: string }>).detail?.message;
      toastError('Browser storage full', msg || 'Could not persist changes to localStorage.');
    };
    window.addEventListener('s3t-storage-error', onStorageError);
    return () => window.removeEventListener('s3t-storage-error', onStorageError);
  }, [toastError]);

  // Hydrate cloud-synced commercial preferences & active project engagement data for signed-in accounts
  useEffect(() => {
    if (isDemoMode || !user?.id) return;
    void hydrateUserPreferences();
    if (activeProject?.id) {
      void hydrateProjectEngagement(activeProject.id);
    }
  }, [isDemoMode, user?.id, activeProject?.id]);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const showOnboarding = Boolean(
    !isDemoMode &&
    !dismissed &&
    user?.id &&
    typeof window !== 'undefined' &&
    !localStorage.getItem(`${ONBOARDING_KEY}-${user.id}`)
  );

  const handleCloseOnboarding = () => {
    if (user?.id) {
      localStorage.setItem(`${ONBOARDING_KEY}-${user.id}`, '1');
    }
    setDismissed(true);
  };

  const handleResetDemo = () => {
    const primary = resetDemoSandbox();
    setActiveProject(primary);
    qc.clear();
    success('Demo data reset', 'Sandbox sample projects and financials have been restored.');
  };

  const handleExitDemo = async () => {
    await signOut();
    navigate('/auth/login');
  };

  // Derive role from job_title field (fallback to PM)
  const userRole = user?.job_title ?? 'PM';

  return (
    <div className="flex h-screen overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-brand-600 focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 overflow-y-auto outline-none">
        {/* Mobile header with drawer trigger */}
        <div className="flex md:hidden items-center justify-between gap-3 px-4 py-2.5 bg-card border-b border-border sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-1.5 rounded-lg border border-border text-foreground hover:bg-secondary shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <S3TLogoMark size="sm" />
            <span className="text-xs font-bold text-foreground truncate">
              {activeProject?.name ?? 'S3T'}
            </span>
          </div>
        </div>
        {isDemoMode && (
          <div className="sticky top-[49px] md:top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-amber-50 dark:bg-amber-950 border-b border-amber-500/40 shadow-sm">
            <div className="flex items-center gap-2 text-xs text-foreground">
              <FlaskConical className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                <strong className="font-semibold">Sandbox Demo Mode</strong> (Demo / demo) — All edits stay in your browser and never modify Firestore.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/help')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-brand-500/40 bg-brand-500/15 hover:bg-brand-500/25 text-foreground transition-colors"
              >
                <Video className="w-3 h-3 text-brand-400" />
                Watch Demo Videos
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-amber-500/40 bg-background/70 hover:bg-amber-500/20 text-foreground transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Demo Data
              </button>
              <button
                type="button"
                onClick={handleExitDemo}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/25 hover:bg-amber-500/35 text-foreground transition-colors"
              >
                <LogOut className="w-3 h-3" />
                Exit Demo
              </button>
            </div>
          </div>
        )}
        <div className="min-h-full p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
      <OnboardingModal
        open={showOnboarding}
        onClose={handleCloseOnboarding}
        userRole={userRole}
        userName={user?.full_name ?? undefined}
      />
    </div>
  );
}
