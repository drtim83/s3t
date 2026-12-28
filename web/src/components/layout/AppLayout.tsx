import { Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FlaskConical, RotateCcw, LogOut, Video } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { ToastContainer } from '../ui/Toast';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { useAuthStore, useUIStore, useToast } from '../../store';
import { useAuth } from '../../hooks/useAuth';
import { resetDemoSandbox } from '../../lib/demoSandbox';

const ONBOARDING_KEY = 's3t-onboarding-seen';

export function AppLayout() {
  const { user, isDemoMode } = useAuthStore();
  const { signOut } = useAuth();
  const { setActiveProject } = useUIStore();
  const { success } = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);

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
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {isDemoMode && (
          <div className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2 px-6 py-2.5 bg-amber-500/15 border-b border-amber-500/30 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-xs text-foreground">
              <FlaskConical className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                <strong className="font-semibold">Sandbox Demo Mode</strong> (Demo / demo) — All edits stay in your browser and never modify Firestore.
              </span>
            </div>
            <div className="flex items-center gap-2">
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
      <ToastContainer />
      <OnboardingModal
        open={showOnboarding}
        onClose={handleCloseOnboarding}
        userRole={userRole}
        userName={user?.full_name ?? undefined}
      />
    </div>
  );
}
