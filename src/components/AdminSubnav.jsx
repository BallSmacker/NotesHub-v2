import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { BarChart3, BellRing, FolderTree, Upload, Users } from 'lucide-react';

const LINKS = [
  { to: '/admin', label: 'Overview', icon: BarChart3, exact: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/content', label: 'Content', icon: FolderTree },
  { to: '/admin/upload', label: 'Upload', icon: Upload },
  { to: '/admin/notifications', label: 'Broadcast', icon: BellRing },
];

export default function AdminSubnav() {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();

  return (
    <nav
      aria-label="Admin sections"
      className="mb-6 flex flex-wrap items-center gap-1 border-b border-[var(--border-subtle)] pb-1"
    >
      {LINKS.map((item) => {
        const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className="relative inline-flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
            style={{ color: active ? 'var(--text-primary)' : 'var(--text-muted)' }}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{item.label}</span>
            {active && (
              <motion.span
                layoutId="admin-subnav-underline"
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-x-2 -bottom-[5px] h-[2px] rounded-full"
                style={{ background: 'var(--accent)' }}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
