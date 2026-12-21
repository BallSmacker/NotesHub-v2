import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// Micro-interaction #34: Remembered scroll position stored strictly in memory (never in localStorage/sessionStorage).
// Restores scroll position when navigating back (POP) to academic listings, and scrolls to top on fresh forward navigation.
const scrollPositions = new Map();

function shouldRemember(pathname) {
  return (
    pathname === '/' ||
    pathname.startsWith('/semesters/') ||
    pathname.startsWith('/subjects/') ||
    pathname.startsWith('/sections/') ||
    pathname === '/search' ||
    pathname === '/bookmarks'
  );
}

export default function ScrollMemory() {
  const { pathname, search } = useLocation();
  const navType = useNavigationType();
  const key = `${pathname}${search}`;

  useEffect(() => {
    const save = () => {
      if (shouldRemember(pathname)) {
        scrollPositions.set(key, window.scrollY);
      }
    };
    window.addEventListener('scroll', save, { passive: true });
    return () => {
      save();
      window.removeEventListener('scroll', save);
    };
  }, [key, pathname]);

  useEffect(() => {
    if (navType === 'POP' && shouldRemember(pathname)) {
      const saved = scrollPositions.get(key);
      if (typeof saved === 'number' && saved > 0) {
        const id = requestAnimationFrame(() => {
          window.scrollTo({ top: saved, behavior: 'auto' });
        });
        return () => cancelAnimationFrame(id);
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [key, pathname, navType]);

  return null;
}
