import React from 'react';
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useNotifStore, type ToastType } from '../../store';
import { cn } from '../../lib/utils';

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle className="w-5 h-5 text-emerald-400" />,
  error:   <AlertCircle className="w-5 h-5 text-red-400" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-400" />,
  info:    <Info className="w-5 h-5 text-brand-400" />,
};

const borders: Record<ToastType, string> = {
  success: 'border-emerald-500/30',
  error:   'border-red-500/30',
  warning: 'border-amber-500/30',
  info:    'border-brand-500/30',
};

export function ToastContainer() {
  const { toasts, removeToast } = useNotifStore();

  React.useEffect(() => {
    if (toasts.length === 0) return;
    const latest = toasts[toasts.length - 1];
    const timer = setTimeout(() => removeToast(latest.id), 5000);
    return () => clearTimeout(timer);
  }, [toasts, removeToast]);

  const visibleToasts = toasts.slice(-3);

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:top-4 sm:bottom-auto sm:left-auto sm:right-6 z-40 flex flex-col gap-2.5 sm:max-w-sm pointer-events-none">
      {visibleToasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto card flex items-start gap-3 p-3.5 animate-slide-up border shadow-lg',
            borders[toast.type]
          )}
        >
          <span className="shrink-0 mt-0.5">{icons[toast.type]}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">{toast.title}</p>
            {toast.message && <p className="text-xs text-muted-foreground mt-0.5">{toast.message}</p>}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => removeToast(toast.id)}
            className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
