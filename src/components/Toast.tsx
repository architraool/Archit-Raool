import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-[90] flex flex-col gap-2.5 md:max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'success'
            ? 'bg-[var(--color-success)] text-white'
            : toast.tone === 'error'
              ? 'bg-[var(--color-danger)] text-white'
              : 'bg-[var(--color-steel-deep)] text-white';

        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto animate-toast-in flex items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-[var(--shadow-float)] ${toneClasses}`}
          >
            <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span className="flex-1 min-w-0 break-words leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="shrink-0 -mr-1.5 -my-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
