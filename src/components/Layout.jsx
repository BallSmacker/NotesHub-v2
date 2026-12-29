import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  ChevronDown,
  History,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/useAuth.js';
import { getUnreadCount } from '../api/student.js';
import { useActivitySession } from '../hooks/useTracking.js';
import BrandMark from './BrandMark.jsx';
import AmbientBackground from './AmbientBackground.jsx';
import ScrollMemory from './ScrollMemory.jsx';
import { ExpandingSearch, OriginMenu, ThemeToggle } from './AeroControls.jsx';
import { BackToTop, IconMorph, StatusDot } from './AeroMotion.jsx';
import { useToast } from './ToastProvider.jsx';

function isBrowsePath(pathname) {
  return (
    pathname === '/' ||
    pathname.startsWith('/semesters/') ||
    pathname.startsWith('/subjects/') ||
    pathname.startsWith('/sections/') ||
    pathname.startsWith('/resources/')
  );
}

export default function Layout() {
  const { isSignedIn, isAdmin, user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const reduced = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  // Feeds the admin dashboard's "active users" figure; a no-op while signed out.
  useActivitySession(isSignedIn);

  // Close mobile drawer on route change or Escape key.
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  // Fetch genuine unread notification count when signed in.
  useEffect(() => {
    if (!isSignedIn) {
      setUnreadCount(0);
      return undefined;
    }
    let cancelled = false;
    getUnreadCount()
      .then((count) => {
        if (!cancelled) setUnreadCount(Number(count || 0));
      })
      .catch(() => {
        if (!cancelled) setUnreadCount(0);
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, location.pathname]);

  async function handleSignOut() {
    await signOut();
    toast.info('Signed out.');
    navigate('/');
  }

  function handleSearch(q) {
    navigate(`/search?q=${encodeURIComponent(q)}`);
  }

  const navItems = [
    { to: '/', label: 'Explore', active: isBrowsePath(location.pathname) },
    { to: '/search', label: 'Search', active: location.pathname.startsWith('/search') },
    ...(isSignedIn
      ? [
          { to: '/bookmarks', label: 'Bookmarks', active: location.pathname.startsWith('/bookmarks') },
          { to: '/leaderboard', label: 'Leaderboard', active: location.pathname.startsWith('/leaderboard') },
        ]
      : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', active: location.pathname.startsWith('/admin') }] : []),
  ];

  const isReader = /^\/resources\/[^/]+\/read/.test(location.pathname);

  return (
    <div className="relative flex min-h-screen flex-col">
      <AmbientBackground />
      <ScrollMemory />

      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[var(--surface-elevated)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
        style={{ color: 'var(--text-primary)' }}
      >
        Skip to content
      </a>

      {/* Floating Frutiger Aero Glass Top Navigation Bar */}
      <header className="sticky top-0 z-30 px-3 pt-2.5 sm:px-6 sm:pt-4">
        <div className="aero-glass-nav mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-4 rounded-2xl px-3.5 sm:h-[62px] sm:gap-8 sm:rounded-full sm:px-5">
          {/* Zone 1: Brand */}
          <Link
            to="/"
            className="inline-flex items-center rounded-full py-1 whitespace-nowrap shrink-0"
            aria-label="NotesHub home"
          >
            <BrandMark />
          </Link>

          {/* Zone 2: Primary nav links with sliding underline (#15) */}
          <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-current={item.active ? 'page' : undefined}
                className="relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
                style={{ color: item.active ? 'var(--text-primary)' : 'var(--text-muted)' }}
              >
                <span className="hover:text-[var(--text-primary)] transition-colors">{item.label}</span>
                {item.active && (
                  <motion.span
                    layoutId="header-nav-underline"
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full"
                    style={{ background: 'var(--accent)' }}
                  />
                )}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Controls & primary action */}
          <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
            <ExpandingSearch onSearch={handleSearch} className="hidden sm:flex" />
            <ThemeToggle />

            {isSignedIn ? (
              <OriginMenu
                label="Account menu"
                trigger={({ open }) => (
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-haspopup="menu"
                    className="aero-btn-secondary h-10 gap-2 rounded-full pl-3.5 pr-2.5 text-sm"
                  >
                    <span className="max-w-[100px] truncate font-semibold">{user.username}</span>
                    {unreadCount > 0 && <StatusDot tone="unread" />}
                    <ChevronDown
                      className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--text-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                )}
              >
                <div className="border-b border-[var(--border-subtle)] px-3 py-2 mb-1">
                  <p className="truncate text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {user.name || user.username}
                  </p>
                  <p className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                    @{user.username} · {user.role === 'admin' ? 'Administrator' : 'Student'}
                  </p>
                </div>
                <MenuLink to="/bookmarks" icon={Bookmark} label="Bookmarks" />
                <MenuLink to="/history" icon={History} label="History" />
                <MenuLink
                  to="/notifications"
                  icon={Bell}
                  label="Notifications"
                  badge={unreadCount > 0 ? unreadCount : undefined}
                />
                <MenuLink to="/leaderboard" icon={Trophy} label="Leaderboard" />
                <MenuLink to="/settings" icon={Settings} label="Settings" />
                {isAdmin && (
                  <>
                    <div className="my-1 border-t border-[var(--border-subtle)]" />
                    <MenuLink to="/admin" icon={ShieldCheck} label="Admin console" />
                  </>
                )}
                <div className="my-1 border-t border-[var(--border-subtle)]" />
                <button
                  type="button"
                  role="menuitem"
                  data-close-menu="true"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-[var(--danger-bg)] cursor-pointer"
                  style={{ color: 'var(--danger)' }}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              </OriginMenu>
            ) : (
              <Link
                to="/login"
                className="aero-btn-primary hidden h-10 rounded-full px-4 text-sm sm:inline-flex"
              >
                Sign in
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}

            {/* Mobile drawer toggle */}
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((o) => !o)}
              className="aero-btn-secondary h-10 w-10 rounded-full !p-0 md:hidden"
            >
              <IconMorph toggled={mobileOpen} IconA={Menu} IconB={X} className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>

        {/* Mobile navigation sheet */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="aero-glass mx-auto mt-2 max-w-[1220px] rounded-2xl p-3 md:hidden"
              style={{ background: 'var(--surface-elevated)' }}
            >
              <nav aria-label="Mobile" className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors"
                    style={{
                      background: item.active ? 'var(--accent-soft)' : 'transparent',
                      color: item.active ? 'var(--accent-text)' : 'var(--text-primary)',
                    }}
                  >
                    {item.label}
                  </Link>
                ))}
                {isSignedIn && (
                  <>
                    <Link
                      to="/history"
                      className="rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      History
                    </Link>
                    <Link
                      to="/notifications"
                      className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="tabular-nums text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
                          {unreadCount} unread
                        </span>
                      )}
                    </Link>
                    <Link
                      to="/settings"
                      className="rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Settings
                    </Link>
                  </>
                )}
                {!isSignedIn && (
                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <Link to="/login" className="aero-btn-secondary rounded-full py-2.5 text-center text-sm">
                      Sign in
                    </Link>
                    <Link to="/register" className="aero-btn-primary rounded-full py-2.5 text-center text-sm">
                      Register
                    </Link>
                  </div>
                )}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Content with short crossfade (#27) */}
      <main
        id="main-content"
        className={`mx-auto w-full flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 ${
          isReader ? 'max-w-[1400px]' : 'max-w-[1220px]'
        }`}
      >
        <motion.div
          key={location.pathname}
          initial={reduced ? false : { opacity: 0.01, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          <Outlet />
        </motion.div>
      </main>

      {/* Quiet minimal glass footer — zero telemetry or fake engines */}
      <footer className="mt-auto border-t border-[var(--border-glass)] bg-[var(--surface-glass-soft)] px-4 py-7 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1220px] flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>
              Organized academic notes for students.
            </span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <Link to="/" className="hover:underline">Semesters</Link>
            <Link to="/search" className="hover:underline">Search</Link>
            {isSignedIn ? (
              <>
                <Link to="/bookmarks" className="hover:underline">Bookmarks</Link>
                <Link to="/settings" className="hover:underline">Settings</Link>
              </>
            ) : (
              <>
                <Link to="/login" className="hover:underline">Sign in</Link>
                <Link to="/register" className="hover:underline">Create account</Link>
              </>
            )}
          </nav>
        </div>
      </footer>

      <BackToTop />
    </div>
  );
}

function MenuLink({ to, icon: Icon, label, badge }) {
  return (
    <Link
      to={to}
      role="menuitem"
      className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--surface-hover)]"
      style={{ color: 'var(--text-primary)' }}
    >
      <span className="inline-flex items-center gap-2.5">
        <Icon className="h-4 w-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
        {label}
      </span>
      {typeof badge === 'number' && badge > 0 && (
        <span className="tabular-nums text-xs font-semibold" style={{ color: 'var(--accent-text)' }}>
          {badge}
        </span>
      )}
    </Link>
  );
}
