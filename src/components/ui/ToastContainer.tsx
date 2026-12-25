import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { subscribeApiToasts, type ApiToastEvent } from '../../services/apiClient';
import { CloseButton } from './actions';

const MAX_TOASTS = 4;
const AUTO_DISMISS_MS = 5000;

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    tone: 'border-success/40 border-l-success bg-success-soft text-success',
  },
  warning: {
    icon: AlertTriangle,
    tone: 'border-warning/40 border-l-warning bg-warning-soft text-warning',
  },
  info: { icon: Info, tone: 'border-line border-l-line-strong bg-panel text-normal' },
  error: { icon: AlertCircle, tone: 'border-danger/40 border-l-danger bg-danger-soft text-danger' },
};

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ApiToastEvent[]>([]);

  useEffect(() => {
    const timers = new Map<string, number>();

    const unsubscribe = subscribeApiToasts((incoming) => {
      setToasts((prev) => [...prev, incoming].slice(-MAX_TOASTS));
      const timerId = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== incoming.id));
        timers.delete(incoming.id);
      }, AUTO_DISMISS_MS);
      timers.set(incoming.id, timerId);
    });

    return () => {
      unsubscribe();
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print fixed bottom-16 right-4 z-[80] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 lg:bottom-5 lg:right-5"
    >
      {toasts.map((toast) => {
        const { icon: Icon, tone } = TOAST_STYLES[toast.type];
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`animate-seal-in flex items-start gap-2.5 rounded-[3px] border border-l-4 px-3.5 py-3 text-sm shadow-lg ${tone}`}
          >
            <Icon className="mt-1.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1 py-1">
              {toast.title && <div className="font-bold leading-tight">{toast.title}</div>}
              <div className="leading-snug">{toast.message}</div>
            </div>
            <CloseButton onClick={() => dismiss(toast.id)} />
          </div>
        );
      })}
    </div>
  );
};
