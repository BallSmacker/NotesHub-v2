import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { ArrowUp, ChevronRight, Plus, Minus } from 'lucide-react';

// Micro-interaction #6 (Velocity tilt — subtle pointer-responsive perspective on desktop pointer-fine)
export function TiltCard({ children, className = '', maxTilt = 4, style }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const canTilt =
    !reduced && typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: fine)').matches);

  const onMove = (event) => {
    if (!canTilt || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * maxTilt * 2, ry: px * maxTilt * 2 });
  };

  const onLeave = () => setTilt({ rx: 0, ry: 0 });

  return (
    <motion.div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{ perspective: 900, ...style }}
      animate={canTilt ? { rotateX: tilt.rx, rotateY: tilt.ry } : undefined}
      transition={{ type: 'spring', stiffness: 260, damping: 24, mass: 0.45 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Micro-interaction #9 (Scroll-linked reveal transition, compositor-only)
export function ScrollReveal({ children, delay = 0, className = '' }) {
  const reduced = useReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.42, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Micro-interaction #12 (Icon morphing — e.g. plus/minus or menu/close)
export function IconMorph({ toggled, IconA, IconB, className = 'h-4 w-4' }) {
  const reduced = useReducedMotion();
  return (
    <span className="relative inline-flex items-center justify-center">
      <AnimatePresence mode="wait" initial={false}>
        {toggled ? (
          <motion.span
            key="b"
            initial={reduced ? false : { rotate: -65, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: 65, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <IconB className={className} aria-hidden="true" />
          </motion.span>
        ) : (
          <motion.span
            key="a"
            initial={reduced ? false : { rotate: 65, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={reduced ? undefined : { rotate: -65, scale: 0.65, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <IconA className={className} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

// Micro-interaction #13 (Smart tooltip — keyboard & pointer accessible)
export function SmartTooltip({ content, children, position = 'top' }) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  const reduced = useReducedMotion();
  const posClass =
    position === 'bottom'
      ? 'top-[calc(100%+8px)] left-1/2 -translate-x-1/2'
      : 'bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2';

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
      aria-describedby={visible ? id : undefined}
    >
      {children}
      <AnimatePresence>
        {visible && content && (
          <motion.span
            id={id}
            role="tooltip"
            initial={reduced ? false : { opacity: 0, y: position === 'bottom' ? -4 : 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium shadow-md ${posClass}`}
            style={{ color: 'var(--text-primary)' }}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

// Micro-interaction #18 (Smooth accordion unfold without unmounting content)
export function Accordion({ title, subtitle, meta, defaultOpen = false, actions, children }) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <div className="aero-card overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer rounded-lg py-0.5"
        >
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-glass-soft)]"
            style={{ color: 'var(--accent-text)' }}
          >
            <IconMorph toggled={open} IconA={Plus} IconB={Minus} className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold sm:text-[15px]" style={{ color: 'var(--text-primary)' }}>
              {title}
            </span>
            {subtitle && (
              <span className="block truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </span>
            )}
          </span>
          {meta && (
            <span className="hidden shrink-0 text-xs tabular-nums sm:inline" style={{ color: 'var(--text-subtle)' }}>
              {meta}
            </span>
          )}
        </button>
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>
      <div
        id={contentId}
        className="grid transition-[grid-template-rows] duration-250 ease-out"
        style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
        aria-hidden={!open}
      >
        <div className="overflow-hidden">
          <div className="border-t border-[var(--border-subtle)] px-4 py-4 sm:px-5">{children}</div>
        </div>
      </div>
    </div>
  );
}

// Micro-interaction #21 (Count-up numbers for real dashboard figures)
export function CountUpNumber({ value, format = (n) => Math.round(n).toLocaleString(), className = '' }) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value ?? 0);
  const prevRef = useRef(0);

  useEffect(() => {
    const target = Number(value ?? 0);
    if (reduced) {
      setDisplay(target);
      prevRef.current = target;
      return undefined;
    }
    const from = prevRef.current;
    prevRef.current = target;
    const controls = animate(from, target, {
      duration: 0.65,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [value, reduced]);

  return <span className={`tabular-nums ${className}`}>{format(display)}</span>;
}

// Micro-interaction #23 (Breadcrumb transition)
export function Breadcrumbs({ items = [] }) {
  const reduced = useReducedMotion();
  if (!items.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-sm">
      <AnimatePresence initial={false}>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <motion.span
              key={`${item.to || item.label}-${idx}`}
              initial={reduced ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
              className="inline-flex items-center gap-1.5"
            >
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-subtle)' }} aria-hidden="true" />}
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="max-w-[200px] truncate transition-colors hover:underline"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="max-w-[260px] truncate font-medium"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.label}
                </span>
              )}
            </motion.span>
          );
        })}
      </AnimatePresence>
    </nav>
  );
}

// Micro-interaction #28 (Status dot — strictly for genuine app state, e.g. unread notifications / active user)
export function StatusDot({ tone = 'active', label }) {
  const color =
    tone === 'active'
      ? 'var(--success)'
      : tone === 'unread'
        ? 'var(--accent)'
        : tone === 'danger'
          ? 'var(--danger)'
          : 'var(--text-subtle)';
  return (
    <motion.span
      key={tone}
      initial={{ scale: 0.65, opacity: 0.4 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="inline-flex items-center gap-1.5 text-xs font-medium"
      style={{ color: label ? 'var(--text-secondary)' : color }}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full shrink-0"
        style={{ background: color }}
      />
      {label && <span>{label}</span>}
    </motion.span>
  );
}

// Micro-interaction #30 (Back-to-top reveal)
export function BackToTop() {
  const [visible, setVisible] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollUp = () => {
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          onClick={scrollUp}
          aria-label="Back to top"
          initial={reduced ? false : { opacity: 0, y: 14, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? undefined : { opacity: 0, y: 10, scale: 0.88 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="aero-btn-secondary fixed bottom-5 left-5 z-30 h-11 w-11 rounded-full !p-0 sm:bottom-6 sm:left-6"
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
