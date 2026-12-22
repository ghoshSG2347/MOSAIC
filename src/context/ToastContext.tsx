import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Check, Info, AlertCircle, X } from 'lucide-react';

export type ToastTone = 'default' | 'success' | 'error';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (title: string, options?: { description?: string; tone?: ToastTone }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (title: string, options?: { description?: string; tone?: ToastTone }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: ToastItem = {
        id,
        title,
        description: options?.description,
        tone: options?.tone ?? 'default',
      };
      setToasts((prev) => [...prev.slice(-2), item]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-6 right-6 z-50 flex w-[calc(100vw-3rem)] max-w-sm flex-col gap-2.5"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-[16px] bg-[var(--bg-card-elevated)] px-4 py-3.5 text-[var(--text-primary)] animate-page-in"
            style={{ boxShadow: 'var(--shadow-popover)' }}
          >
            <span className="mt-0.5 shrink-0 text-[var(--text-secondary)]">
              {toast.tone === 'success' ? (
                <Check className="h-4 w-4 text-[var(--text-primary)]" />
              ) : toast.tone === 'error' ? (
                <AlertCircle className="h-4 w-4 text-[var(--color-sienna-brown)]" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-[480] leading-snug">{toast.title}</p>
              {toast.description ? (
                <p className="mt-0.5 text-[13px] leading-snug text-[var(--text-secondary)]">
                  {toast.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="shrink-0 rounded-full p-1 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
