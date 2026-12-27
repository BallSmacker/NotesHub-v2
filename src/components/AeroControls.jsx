import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bookmark, Check, Download, Loader2, Moon, Search, Sun, X, AlertCircle } from 'lucide-react';
import { useTheme } from './ThemeProvider.jsx';
import { downloadResourcePdf } from '../api/files.js';

function useFinePointer() {
  const [fine, setFine] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(pointer: fine)').matches : false,
  );
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(pointer: fine)');
    const onChange = (e) => setFine(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return fine;
}

// Micro-interactions #11 (Soft ripple click) + #26 (Press depth) + #17 (Focus glow)
export function RippleButton({
  children,
  className = '',
  variant = 'primary',
  onClick,
  type = 'button',
  disabled = false,
  ...props
}) {
  const reduced = useReducedMotion();
  const [ripples, setRipples] = useState([]);
  const nextId = useRef(1);

  const handleClick = (event) => {
    if (disabled) return;
    if (!reduced && event.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 1.1;
      const x = event.clientX ? event.clientX - rect.left - size / 2 : rect.width / 2 - size / 2;
      const y = event.clientY ? event.clientY - rect.top - size / 2 : rect.height / 2 - size / 2;
      const id = nextId.current++;
      setRipples((curr) => [...curr.slice(-2), { id, x, y, size }]);
      setTimeout(() => {
        setRipples((curr) => curr.filter((r) => r.id !== id));
      }, 540);
    }
    onClick?.(event);
  };

  const baseClass =
    variant === 'primary'
      ? 'aero-btn-primary rounded-full px-5 py-2.5 text-sm'
      : variant === 'secondary'
        ? 'aero-btn-secondary rounded-full px-5 py-2.5 text-sm'
        : variant === 'danger'
          ? 'aero-btn-danger rounded-full px-4 py-2 text-sm'
          : 'relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)] cursor-pointer';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${baseClass} ${className}`}
      {...props}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="aero-ripple"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

// Micro-interactions #1 (Toggle squash-to-confirm) + #12 (Sun/Moon icon morph)
export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const reduced = useReducedMotion();
  const [pulse, setPulse] = useState(0);

  const handleToggle = () => {
    setPulse((p) => p + 1);
    toggleTheme();
  };

  return (
    <motion.button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Light mode' : 'Dark mode'}
      key={pulse}
      initial={reduced ? false : { scaleX: 1.18, scaleY: 0.82 }}
      animate={reduced ? undefined : { scaleX: 1, scaleY: 1 }}
      whileTap={reduced ? undefined : { scaleX: 1.14, scaleY: 0.84 }}
      transition={{ type: 'spring', stiffness: 520, damping: 20 }}
      className={`aero-btn-secondary h-10 w-10 rounded-full !p-0 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="moon"
            initial={reduced ? false : { rotate: -70, scale: 0.5, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: 70, scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <Moon className="h-[18px] w-[18px]" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={reduced ? false : { rotate: 70, scale: 0.5, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: -70, scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <Sun className="h-[18px] w-[18px]" style={{ color: '#d97706' }} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// Micro-interaction #3 (Magnetic button — desktop fine pointer only, disabled on touch & reduced motion)
export function MagneticButton({ children, className = '', strength = 0.2, ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const active = !reduced && fine;

  const onMove = (event) => {
    if (!active || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    setOffset({
      x: Math.max(-7, Math.min(7, dx * strength)),
      y: Math.max(-5, Math.min(5, dy * strength)),
    });
  };

  const onLeave = () => setOffset({ x: 0, y: 0 });

  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      animate={active ? { x: offset.x, y: offset.y } : { x: 0, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22, mass: 0.4 }}
      className="inline-flex"
    >
      <RippleButton className={className} {...props}>
        {children}
      </RippleButton>
    </motion.div>
  );
}

// Micro-interaction #2 (Hold-to-confirm for destructive admin actions)
export function HoldConfirmButton({
  children,
  holdLabel = 'Keep holding…',
  duration = 1100,
  onConfirm,
  disabled = false,
  tone = 'danger',
  className = '',
  title,
  'aria-label': ariaLabel,
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const completedRef = useRef(false);

  const cancel = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setHolding(false);
    setProgress(0);
    completedRef.current = false;
  }, []);

  useEffect(() => () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  }, []);

  const start = useCallback(() => {
    if (disabled || busy || completedRef.current) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = async (now) => {
      const pct = Math.min(1, (now - startRef.current) / duration);
      setProgress(pct);
      if (pct >= 1) {
        completedRef.current = true;
        rafRef.current = 0;
        setHolding(false);
        setProgress(0);
        setBusy(true);
        try {
          await onConfirm?.();
        } finally {
          setBusy(false);
          completedRef.current = false;
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, busy, duration, onConfirm]);

  const isAccent = tone === 'accent';

  return (
    <button
      type="button"
      disabled={disabled || busy}
      title={title || 'Press and hold to confirm'}
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        start();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        } else if (e.key === 'Escape') {
          cancel();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancel();
      }}
      style={
        isAccent
          ? {
              background: 'var(--accent-soft)',
              color: 'var(--accent-text)',
              borderColor: 'var(--accent)',
            }
          : undefined
      }
      className={`${isAccent ? 'relative overflow-hidden inline-flex items-center justify-center gap-1.5 border font-semibold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed' : 'aero-btn-danger'} select-none rounded-full px-3.5 py-1.5 text-xs ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 origin-left"
        style={{
          width: '100%',
          transform: `scaleX(${progress})`,
          background: isAccent ? 'var(--accent)' : 'var(--danger)',
          opacity: 0.24,
          transition: holding ? 'none' : 'transform 160ms ease',
        }}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
        {holding ? holdLabel : children}
      </span>
    </button>
  );
}

// Micro-interaction #4 (Expanding search control with Escape to close & real submit)
export function ExpandingSearch({ onSearch, initialValue = '', className = '' }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef(null);
  const containerRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [open]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    onSearch?.(trimmed);
    setOpen(false);
    setValue('');
  };

  return (
    <div ref={containerRef} className={`relative flex items-center ${className}`}>
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.form
            key="form"
            role="search"
            onSubmit={handleSubmit}
            initial={reduced ? false : { opacity: 0, scaleX: 0.75 }}
            animate={{ opacity: 1, scaleX: 1 }}
            exit={reduced ? undefined : { opacity: 0, scaleX: 0.75 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: 'right center' }}
            className="flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] py-1 pl-3.5 pr-1.5 shadow-sm"
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
              placeholder="Search notes…"
              aria-label="Search resources"
              className="w-36 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none sm:w-52"
            />
            <button
              type="button"
              aria-label="Close search"
              onClick={() => setOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-hover)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </motion.form>
        ) : (
          <motion.button
            key="trigger"
            type="button"
            aria-label="Open search"
            onClick={() => setOpen(true)}
            initial={reduced ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.16 }}
            className="aero-btn-secondary h-10 w-10 rounded-full !p-0"
          >
            <Search className="h-[17px] w-[17px]" aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

// Micro-interaction #5 (Sliding pill indicator for tabs and segmented filters)
export function SlidingTabs({ options, value, onChange, layoutId, label = 'Options', className = '' }) {
  const autoId = useId();
  const pillId = layoutId || `sliding-pill-${autoId}`;
  const reduced = useReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={label}
      className={`inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] p-1 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className="relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-[13px]"
            style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
          >
            {active && (
              <motion.span
                layoutId={pillId}
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                aria-hidden="true"
                className="absolute inset-0 rounded-full border border-[var(--border-glass)] bg-[var(--surface-elevated)] shadow-sm"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              {opt.label}
              {typeof opt.count === 'number' && (
                <span className="tabular-nums text-[11px]" style={{ color: 'var(--text-subtle)' }}>
                  {opt.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const VIEWPORT_MARGIN = 12;

// Keeps an open absolutely positioned menu fully inside the viewport with a 12px margin on all four sides.
function useKeepInViewport(ref, open) {
  useLayoutEffect(() => {
    if (!open || !ref.current) return undefined;

    const clamp = () => {
      if (!ref.current) return;
      const node = ref.current;
      // Reset any previous adjustment and pause animation transform while measuring resting bounds.
      const prevTransform = node.style.transform;
      node.style.right = '';
      node.style.marginTop = '';
      node.style.maxHeight = '';
      node.style.overflowY = '';
      node.style.transform = 'none';

      const rect = node.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;

      let shiftX = 0;
      if (rect.right > vw - VIEWPORT_MARGIN) shiftX = vw - VIEWPORT_MARGIN - rect.right;
      if (rect.left + shiftX < VIEWPORT_MARGIN) shiftX = VIEWPORT_MARGIN - rect.left;

      let shiftY = 0;
      if (rect.bottom > vh - VIEWPORT_MARGIN) shiftY = vh - VIEWPORT_MARGIN - rect.bottom;
      if (rect.top + shiftY < VIEWPORT_MARGIN) shiftY = VIEWPORT_MARGIN - rect.top;

      if (shiftX !== 0) node.style.right = `${-shiftX}px`;
      if (shiftY !== 0) node.style.marginTop = `${8 + shiftY}px`;

      const maxAvailableHeight = vh - VIEWPORT_MARGIN * 2;
      if (rect.height > maxAvailableHeight) {
        node.style.maxHeight = `${Math.max(120, maxAvailableHeight)}px`;
        node.style.overflowY = 'auto';
      }

      node.style.transform = prevTransform;
    };

    clamp();
    window.addEventListener('resize', clamp, { passive: true });
    return () => window.removeEventListener('resize', clamp);
  }, [ref, open]);
}

function getMenuItems(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll('[role="menuitem"], a[href], button:not(:disabled)'),
  ).filter((el) => el.getAttribute('aria-hidden') !== 'true');
}

// Micro-interaction #8 (Origin-aware menu/popover with viewport awareness and Escape/keyboard handling)
export function OriginMenu({ trigger, children, className = '', label = 'Menu' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const focusFirstOnOpenRef = useRef(false);
  const reduced = useReducedMotion();

  useKeepInViewport(menuRef, open);

  const focusTrigger = useCallback(() => {
    triggerRef.current?.querySelector('button, [role="button"], a[href]')?.focus();
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) focusTrigger();
  }, [focusTrigger]);

  useEffect(() => {
    if (!open) return undefined;
    if (focusFirstOnOpenRef.current) {
      focusFirstOnOpenRef.current = false;
      const items = getMenuItems(menuRef.current);
      items[0]?.focus();
    }

    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
        return;
      }
      if (!menuRef.current) return;
      const items = getMenuItems(menuRef.current);
      if (!items.length) return;
      const activeIdx = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(activeIdx + 1) % items.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(activeIdx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      }
    };
    const onFocusOut = (e) => {
      if (wrapRef.current && e.relatedTarget && !wrapRef.current.contains(e.relatedTarget)) {
        setOpen(false);
      }
    };

    const wrapEl = wrapRef.current;
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    wrapEl?.addEventListener('focusout', onFocusOut);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      wrapEl?.removeEventListener('focusout', onFocusOut);
    };
  }, [open, closeMenu]);

  const handleTriggerKeyDown = (e) => {
    if (!open && e.key === 'ArrowDown') {
      e.preventDefault();
      focusFirstOnOpenRef.current = true;
      setOpen(true);
    }
  };

  return (
    <div ref={wrapRef} className={`relative inline-flex ${className}`}>
      <div
        ref={triggerRef}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        className="inline-flex"
      >
        {typeof trigger === 'function' ? trigger({ open, toggle: () => setOpen((o) => !o) }) : trigger}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            role="menu"
            aria-label={label}
            initial={reduced ? false : { opacity: 0, scale: 0.92, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.94, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{
              transformOrigin: 'top right',
              background: 'var(--surface-elevated)',
              borderColor: 'var(--border-strong)',
            }}
            onClick={(e) => {
              if (e.target.closest('a, [data-close-menu="true"]')) setOpen(false);
            }}
            className="aero-glass absolute right-0 top-full mt-2 z-40 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl p-2"
          >
            {typeof children === 'function' ? children({ close: () => setOpen(false) }) : children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Micro-interaction #14 (Copy success morph — never reports success on failure!)
export function CopyButton({ text, label = 'Copy link', copiedLabel = 'Copied', onCopyError, className = '', iconOnly = false }) {
  const [state, setState] = useState('idle'); // idle | copied | error
  const reduced = useReducedMotion();

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard access is unavailable in this browser.');
      }
      await navigator.clipboard.writeText(text);
      setState('copied');
      setTimeout(() => setState('idle'), 2000);
    } catch (err) {
      setState('error');
      onCopyError?.(err);
      setTimeout(() => setState('idle'), 2200);
    }
  };

  return (
    <RippleButton
      variant="secondary"
      onClick={handleCopy}
      aria-label={state === 'copied' ? copiedLabel : label}
      title={state === 'copied' ? copiedLabel : state === 'error' ? 'Could not copy' : label}
      className={`${iconOnly ? 'h-9 w-9 !p-0 rounded-full' : 'px-4 py-2 text-sm'} ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === 'copied' ? (
          <motion.span
            key="ok"
            initial={reduced ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1.5"
            style={{ color: 'var(--success)' }}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            {!iconOnly && <span>{copiedLabel}</span>}
          </motion.span>
        ) : state === 'error' ? (
          <motion.span
            key="err"
            initial={reduced ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { scale: 0.6, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1.5"
            style={{ color: 'var(--danger)' }}
          >
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {!iconOnly && <span>Failed</span>}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={reduced ? false : { scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { scale: 0.8, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1.5"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            {!iconOnly && <span>{label}</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </RippleButton>
  );
}

// Micro-interaction #19 (Download progress morph — real axios progress when Content-Length exists, truthful indeterminate spinner otherwise)
export function DownloadButton({ resourceId, label = 'Download PDF', variant = 'secondary', className = '', onSuccess, onError, compact = false }) {
  const [phase, setPhase] = useState('idle'); // idle | downloading | done | error
  const [percent, setPercent] = useState(null); // null when server omits Content-Length
  const timerRef = useRef(0);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleDownload = async () => {
    if (phase === 'downloading') return;
    setPhase('downloading');
    setPercent(null);
    try {
      await downloadResourcePdf(resourceId, {
        onDownloadProgress: (progressEvent) => {
          if (progressEvent.total && progressEvent.total > 0) {
            setPercent(Math.min(100, Math.round((progressEvent.loaded / progressEvent.total) * 100)));
          } else {
            setPercent(null);
          }
        },
      });
      setPhase('done');
      onSuccess?.();
      timerRef.current = setTimeout(() => {
        setPhase('idle');
        setPercent(null);
      }, 2400);
    } catch (err) {
      setPhase('error');
      onError?.(err);
      timerRef.current = setTimeout(() => {
        setPhase('idle');
        setPercent(null);
      }, 2600);
    }
  };

  return (
    <RippleButton
      variant={variant}
      onClick={handleDownload}
      disabled={phase === 'downloading'}
      aria-label={
        phase === 'downloading'
          ? percent !== null
            ? `Downloading ${percent}%`
            : 'Downloading PDF'
          : label
      }
      className={`${compact ? 'h-9 px-3 text-xs' : 'px-4 py-2 text-sm'} ${className}`}
    >
      {phase === 'downloading' && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 ${percent === null ? 'aero-progress-indeterminate' : ''}`}
          style={{ color: 'var(--accent)', background: 'var(--surface-hover)' }}
        >
          {percent !== null && (
            <span
              className="block h-full transition-[width] duration-150"
              style={{ width: `${percent}%`, background: 'var(--accent)' }}
            />
          )}
        </span>
      )}
      {phase === 'downloading' ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span className="tabular-nums">{percent !== null ? `${percent}%` : 'Downloading…'}</span>
        </>
      ) : phase === 'done' ? (
        <>
          <Check className="h-4 w-4" style={{ color: variant === 'primary' ? 'currentColor' : 'var(--success)' }} aria-hidden="true" />
          {!compact && <span>Downloaded</span>}
        </>
      ) : phase === 'error' ? (
        <>
          <AlertCircle className="h-4 w-4" style={{ color: variant === 'primary' ? 'currentColor' : 'var(--danger)' }} aria-hidden="true" />
          {!compact && <span>Retry</span>}
        </>
      ) : (
        <>
          <Download className="h-4 w-4" aria-hidden="true" />
          {!compact && <span>{label}</span>}
        </>
      )}
    </RippleButton>
  );
}

// Micro-interactions #10 (Liquid bookmark morph) + #35 (Optimistic feedback with rollback on API failure)
export function LiquidBookmarkButton({ saved, onToggle, labelSaved = 'Bookmarked', labelIdle = 'Bookmark', compact = false, className = '' }) {
  const [optimistic, setOptimistic] = useState(saved);
  const [pending, setPending] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!pending) setOptimistic(saved);
  }, [saved, pending]);

  const handleClick = async () => {
    if (pending) return;
    const previous = optimistic;
    const next = !previous;
    setOptimistic(next);
    if (next) setBurstKey((k) => k + 1);
    setPending(true);
    try {
      await onToggle(next);
    } catch {
      setOptimistic(previous);
    } finally {
      setPending(false);
    }
  };

  return (
    <RippleButton
      variant="secondary"
      onClick={handleClick}
      aria-pressed={optimistic}
      aria-label={optimistic ? labelSaved : labelIdle}
      className={`${compact ? 'h-9 w-9 !p-0 rounded-full' : 'px-4 py-2 text-sm'} ${className}`}
      style={
        optimistic
          ? { borderColor: 'var(--accent)', color: 'var(--accent-text)', background: 'var(--accent-soft)' }
          : undefined
      }
    >
      <motion.span
        key={burstKey}
        initial={reduced ? false : optimistic ? { scale: 0.72 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 520, damping: 16 }}
        className="inline-flex items-center"
      >
        <Bookmark
          className="h-4 w-4 transition-colors"
          fill={optimistic ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      </motion.span>
      {!compact && <span>{optimistic ? labelSaved : labelIdle}</span>}
    </RippleButton>
  );
}

// Micro-interaction #24 (Draw-on checkbox with accessible native <input>)
export function AeroCheckbox({ checked, onChange, disabled = false, label, description, id }) {
  const autoId = useId();
  const inputId = id || autoId;
  const reduced = useReducedMotion();

  return (
    <label
      htmlFor={inputId}
      className={`group flex items-start gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)] p-4 transition-colors ${
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:border-[var(--border-strong)]'
      }`}
    >
      <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onChange}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="flex h-5 w-5 items-center justify-center rounded-md border transition-all duration-200 peer-focus-visible:shadow-[var(--focus-ring)]"
          style={{
            background: checked ? 'var(--accent)' : 'var(--surface-input)',
            borderColor: checked ? 'var(--accent)' : 'var(--border-strong)',
          }}
        >
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
            <motion.path
              d="M3.2 8.4L6.4 11.6L12.8 4.8"
              stroke="var(--text-on-accent)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
              transition={reduced ? { duration: 0 } : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {description}
          </span>
        )}
      </span>
    </label>
  );
}
