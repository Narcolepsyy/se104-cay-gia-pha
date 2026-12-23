import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useGenealogy } from '../../store/GenealogyContext';
import { subscribeApiToasts, type ApiToastEvent } from '../../services/apiClient';

const MAX_TOASTS = 4;
const AUTO_DISMISS_MS = 5000;

export const ToastContainer: React.FC = () => {
  const { theme } = useGenealogy();
  const isLight = theme === 'light';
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
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'warning'
              ? AlertTriangle
              : toast.type === 'info'
                ? Info
                : AlertCircle;

        const palette =
          toast.type === 'success'
            ? isLight
              ? 'border-[#A7CCC2] border-l-[#245C52] bg-[#F2FBF8] text-[#17443C]'
              : 'border-[#52AC9C]/45 border-l-[#52AC9C] bg-[#122622]/96 text-[#D8F3EC]'
            : toast.type === 'warning'
              ? isLight
                ? 'border-[#DEC28A] border-l-[#B87C18] bg-[#FFF9ED] text-[#6E490E]'
                : 'border-[#D69838]/55 border-l-[#E5A93C] bg-[#291E0F]/96 text-[#FCE3AE]'
              : toast.type === 'info'
                ? isLight
                  ? 'border-[#C9B38B] border-l-[#8C641B] bg-[#FAF6EC] text-[#3B3025]'
                  : 'border-[#C9A45C]/40 border-l-[#E5C682] bg-[#1B1713]/96 text-[#F5EFE2]'
                : isLight
                  ? 'border-[#DFB5B8] border-l-[#9B1F24] bg-[#FEF2F2] text-[#7A181D]'
                  : 'border-[#E05259]/55 border-l-[#E05259] bg-[#3B1316]/96 text-[#FFE8E9]';

        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`animate-seal-in flex items-start gap-2.5 rounded-[3px] border border-l-[3px] px-3.5 py-3 shadow-lg backdrop-blur-md ${palette}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              {toast.title && (
                <div className="text-[12px] font-bold leading-tight">{toast.title}</div>
              )}
              <div className="mt-0.5 text-[12px] leading-snug opacity-95">{toast.message}</div>
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Đóng thông báo"
              className="shrink-0 p-0.5 opacity-70 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
