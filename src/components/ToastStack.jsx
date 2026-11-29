import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border bg-surface-light dark:bg-surface-dark px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-lg ${
            toast.tone === 'alert'
              ? 'border-red-500/40'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            ) : toast.tone === 'alert' ? (
              <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-blue-500 shrink-0" />
            )}
            {toast.message}
          </span>
          <button
            onClick={() => onDismiss(toast.id)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
