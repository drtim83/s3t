import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Profile, Project, ProjectRole } from '../lib/database.types';

// ─── Auth Store ──────────────────────────────────────────────────────────────
interface AuthState {
  user: Profile | null;
  sessionRole: ProjectRole | null;
  isDemoMode: boolean;
  isLoading: boolean;
  setUser: (user: Profile | null) => void;
  setSessionRole: (role: ProjectRole | null) => void;
  setDemoMode: (v: boolean) => void;
  setLoading: (v: boolean) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      sessionRole: null,
      isDemoMode: false,
      isLoading: true,
      setUser: (user) => set({ user }),
      setSessionRole: (role) => set({ sessionRole: role }),
      setDemoMode: (v) => set({ isDemoMode: v }),
      setLoading: (v) => set({ isLoading: v }),
      clearAuth: () => set({ user: null, sessionRole: null, isDemoMode: false }),
    }),
    { name: 'auth-store', partialize: (s) => ({ user: s.user, isDemoMode: s.isDemoMode }) }
  )
);

// ─── UI Store ────────────────────────────────────────────────────────────────
export const SIDEBAR_MIN_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 440;
export const SIDEBAR_DEFAULT_WIDTH = 240;
export const SIDEBAR_COLLAPSED_WIDTH = 56;

const clampSidebarWidth = (width: number) =>
  Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(width)));

interface UIState {
  sidebarOpen: boolean;
  sidebarWidth: number;
  activeProjectId: string | null;
  activeProject: Project | null;
  toggleSidebar: () => void;
  setSidebarOpen: (v: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setActiveProject: (project: Project | null) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      sidebarWidth: SIDEBAR_DEFAULT_WIDTH,
      activeProjectId: null,
      activeProject: null,
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (v) => set({ sidebarOpen: v }),
      setSidebarWidth: (width) => set({ sidebarWidth: clampSidebarWidth(width) }),
      setActiveProject: (project) =>
        set({ activeProject: project, activeProjectId: project?.id ?? null }),
    }),
    {
      name: 's3t-ui-store',
      partialize: (s) => ({
        sidebarOpen: s.sidebarOpen,
        sidebarWidth: s.sidebarWidth,
        activeProjectId: s.activeProjectId,
      }),
    }
  )
);

// ─── Notification Store ──────────────────────────────────────────────────────
export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface NotifState {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useNotifStore = create<NotifState>()((set) => ({
  toasts: [],
  addToast: (toast) =>
    set((s) => ({
      toasts: [...s.toasts, { ...toast, id: crypto.randomUUID() }],
    })),
  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

// Helper hook for easy toast usage
export const useToast = () => {
  const { addToast } = useNotifStore();
  return {
    success: (title: string, message?: string) => addToast({ type: 'success', title, message }),
    error:   (title: string, message?: string) => addToast({ type: 'error',   title, message }),
    warning: (title: string, message?: string) => addToast({ type: 'warning', title, message }),
    info:    (title: string, message?: string) => addToast({ type: 'info',    title, message }),
  };
};
