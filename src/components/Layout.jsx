import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth.js';

// The page frame: header navigation and the current page in <Outlet />.
export default function Layout() {
  const { isSignedIn, isAdmin, user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  return (
    <>
      <header>
        <Link to="/">NotesHub</Link>
        <nav aria-label="Main">
          <NavLink to="/search">Search</NavLink>
          {isSignedIn && (
            <>
              <NavLink to="/bookmarks">Bookmarks</NavLink>
              <NavLink to="/history">History</NavLink>
              <NavLink to="/notifications">Notifications</NavLink>
              <NavLink to="/leaderboard">Leaderboard</NavLink>
              <NavLink to="/settings">Settings</NavLink>
            </>
          )}
          {isAdmin && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        {isSignedIn ? (
          <div>
            <span>{user.username}</span>{' '}
            <button type="button" onClick={handleSignOut}>Sign out</button>
          </div>
        ) : (
          <div>
            <NavLink to="/login">Sign in</NavLink>{' '}
            <NavLink to="/register">Create account</NavLink>
          </div>
        )}
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
