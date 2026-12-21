import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

// Micro-interaction #16: Toast entrance & exit with accessible live region and hover pause.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    const t = timers.current.get(id);
    if (t) {
      clearTimeout(t);
      timers.current.delete(id);
    }
    setToasts((curr) => curr.filter((item) => item.id !== id));
  }, []);

  const scheduleDismiss = useCallback((id, duration) => {
    const existing = timers.current.get(id);
    if (existing) clearTimeout(existing);
    if (duration > 0) {
      timers.current.set(id, setTimeout(() => dismiss(id), duration));
    }
  }, [dismiss]);

  const toast = useCallback(({ message, tone = 'info', duration = 3800 }) => {
    const id = nextId.current++;
    setToasts((curr) => [...curr.slice(-3), { id, message, tone, duration }]);
    scheduleDismiss(id, duration);
    return id;
  }, [scheduleDismiss]);

  const api = useMemo(() => ({
    toast,
    success: (message, duration) => toast({ message, tone: 'success', duration }),
    error: (message, duration = 5200) => toast({ message, tone: 'error', duration }),
    info: (message, duration) => toast({ message, tone: 'info', duration }),
    dismiss,
  }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2.5 sm:bottom-6 sm:right-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const Icon = ICONS[item.tone] || Info;
            const toneColor =
              item.tone === 'success'
                ? 'var(--success)'
                : item.tone === 'error'
                  ? 'var(--danger)'
                  : 'var(--accent-text)';
            return (
              <motion.div
                key={item.id}
                role={item.tone === 'error' ? 'alert' : 'status'}
                layout
                initial={{ opacity: 0, y: 18, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95, transition: { duration: 0.16 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                onMouseEnter={() => {
                  const t = timers.current.get(item.id);
                  if (t) { clearTimeout(t); timers.current.delete(item.id); }
                }}
                onMouseLeave={() => scheduleDismiss(item.id, 1800)}
                className="aero-glass pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3 text-sm"
                style={{
                  background: 'var(--surface-elevated)',
                  borderColor:
                    item.tone === 'error'
                      ? 'var(--danger-border)'
                      : item.tone === 'success'
                        ? 'var(--success-border)'
                        : 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: toneColor }} aria-hidden="true" />
                <span className="min-w-0 flex-1 leading-snug">{item.message}</span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(item.id)}
                  className="-mr-1 -mt-0.5 rounded-lg p-1 transition-colors hover:bg-[var(--surface-hover)]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
