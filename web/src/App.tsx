import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, MutationCache, QueryCache } from '@tanstack/react-query';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute, PublicOnlyRoute, RequireSubscription } from './components/auth/RouteGuards';
import { FeatureGate } from './components/billing/FeatureGate';
import { useNotifStore } from './store';
import { LoginPage } from './pages/auth/LoginPage';
import { useAuth } from './hooks/useAuth';
import { Spinner } from './components/ui/Spinner';
import { ToastContainer } from './components/ui/Toast';

// Route-level code-splitting for faster initial page load
const SignupPage = lazy(() => import('./pages/auth/SignupPage').then(m => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const SharedProjectView = lazy(() => import('./pages/SharedProjectView').then(m => ({ default: m.SharedProjectView })));
const TermsPage = lazy(() => import('./pages/LegalPages').then(m => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/LegalPages').then(m => ({ default: m.PrivacyPage })));
const DashboardPage = lazy(() => import('./components/dashboard/DashboardPage').then(m => ({ default: m.DashboardPage })));
const PortfolioPage = lazy(() => import('./components/portfolio/PortfolioPage').then(m => ({ default: m.PortfolioPage })));
const WBSEditorPage = lazy(() => import('./components/wbs/WBSEditorPage').then(m => ({ default: m.WBSEditorPage })));
const DiscussionsPage = lazy(() => import('./components/discussions/DiscussionsPage').then(m => ({ default: m.DiscussionsPage })));
const RatesPage = lazy(() => import('./components/rates/RatesPage').then(m => ({ default: m.RatesPage })));
const EffortPage = lazy(() => import('./components/effort/EffortPage').then(m => ({ default: m.EffortPage })));
const SummaryPage = lazy(() => import('./components/summary/SummaryPage').then(m => ({ default: m.SummaryPage })));
const ProcurementPage = lazy(() => import('./components/procurement/ProcurementPage').then(m => ({ default: m.ProcurementPage })));
const MilestonesPage = lazy(() => import('./components/milestones/MilestonesPage').then(m => ({ default: m.MilestonesPage })));
const RaidPage = lazy(() => import('./components/raid/RaidPage').then(m => ({ default: m.RaidPage })));
const AnalyticsPage = lazy(() => import('./components/analytics/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const SimulatorPage = lazy(() => import('./components/simulator/SimulatorPage').then(m => ({ default: m.SimulatorPage })));
const ApprovalPage = lazy(() => import('./components/approval/ApprovalPage').then(m => ({ default: m.ApprovalPage })));
const ForexPage = lazy(() => import('./components/forex/ForexPage').then(m => ({ default: m.ForexPage })));
const ProjectConfigPage = lazy(() => import('./components/project/ProjectConfigPage').then(m => ({ default: m.ProjectConfigPage })));
const GanttPage = lazy(() => import('./components/gantt/GanttPage').then(m => ({ default: m.GanttPage })));
const WBSAnalyticsPage = lazy(() => import('./components/analytics/WBSAnalyticsPage').then(m => ({ default: m.WBSAnalyticsPage })));
const WorkflowPage = lazy(() => import('./components/workflow/WorkflowPage').then(m => ({ default: m.WorkflowPage })));
const BillingPage = lazy(() => import('./components/billing/BillingPage').then(m => ({ default: m.BillingPage })));
const HelpPage = lazy(() => import('./components/help/HelpPage').then(m => ({ default: m.HelpPage })));
const DocumentsPage = lazy(() => import('./components/documents/DocumentsPage').then(m => ({ default: m.DocumentsPage })));
const CompliancePage = lazy(() => import('./components/compliance/CompliancePage').then(m => ({ default: m.CompliancePage })));
const ArchitecturePage = lazy(() => import('./components/architecture/ArchitecturePage').then(m => ({ default: m.ArchitecturePage })));
const AISOWParserPage = lazy(() => import('./components/ai/AISOWParserPage').then(m => ({ default: m.AISOWParserPage })));
const UserManagementPage = lazy(() => import('./components/users/UserManagementPage').then(m => ({ default: m.UserManagementPage })));
const NotFoundPage = lazy(() => import('./pages/PlaceholderPages').then(m => ({ default: m.NotFoundPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
  mutationCache: new MutationCache({
    onError: (error) => {
      console.error('Global Mutation Error:', error);
      useNotifStore.getState().addToast({
        type: 'error',
        title: 'Operation failed',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      });
    },
  }),
  queryCache: new QueryCache({
    onError: (error) => {
      console.error('Global Query Error:', error);
      useNotifStore.getState().addToast({
        type: 'error',
        title: 'Data load failed',
        message: error instanceof Error ? error.message : 'Could not fetch data',
      });
    },
  }),
});

function AuthInitializer({ children }: { children: React.ReactNode }) {
  useAuth();
  return <>{children}</>;
}

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <Spinner size="md" />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthInitializer>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              {/* Public auth routes */}
              <Route element={<PublicOnlyRoute />}>
                <Route path="/auth/login" element={<LoginPage />} />
                <Route path="/auth/signup" element={<SignupPage />} />
                <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
              </Route>

              {/* Shared & public legal routes */}
              <Route path="/share/:token" element={<SharedProjectView />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />

              {/* Protected S3T app routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  {/* Always reachable, even before a plan is active */}
                  <Route path="/billing" element={<BillingPage />} />
                  <Route path="/help" element={<HelpPage />} />
                  <Route element={<RequireSubscription />}>
                  {/* Core S3T tools */}
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/portfolio" element={<FeatureGate feature="enterprise"><PortfolioPage /></FeatureGate>} />
                  <Route path="/config" element={<ProjectConfigPage />} />
                  <Route path="/rates" element={<RatesPage />} />
                  <Route path="/effort" element={<EffortPage />} />
                  <Route path="/summary" element={<SummaryPage />} />
                  <Route path="/procurement" element={<ProcurementPage />} />
                  <Route path="/milestones" element={<MilestonesPage />} />
                  <Route path="/raid" element={<RaidPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/simulator" element={<SimulatorPage />} />
                  <Route path="/approval" element={<FeatureGate feature="enterprise"><ApprovalPage /></FeatureGate>} />
                  <Route path="/forex" element={<ForexPage />} />
                  {/* Utility tools */}
                  <Route path="/documents" element={<DocumentsPage />} />
                  <Route path="/compliance" element={<CompliancePage />} />
                  <Route path="/architecture" element={<ArchitecturePage />} />
                  <Route path="/wbs" element={<WBSEditorPage />} />
                  <Route path="/gantt" element={<GanttPage />} />
                  <Route path="/wbs-analytics" element={<WBSAnalyticsPage />} />
                  <Route path="/workflow" element={<WorkflowPage />} />
                  <Route path="/ai-parser" element={<AISOWParserPage />} />
                  <Route path="/users" element={<UserManagementPage />} />
                  <Route path="/discussions" element={<DiscussionsPage />} />
                  </Route>
                </Route>
              </Route>

              {/* Redirects */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AuthInitializer>
        <ToastContainer />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
