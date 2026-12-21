import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './useAuth.js';
import { Loading } from '../components/StatusMessage.jsx';

// Route guards for the route table in App.jsx. They only control what the browser shows. The API enforces the same
// rules on every request, so a guard can never be the only protection.

export function RequireSignedIn() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const { status, isAdmin } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status === 'signedOut') return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}

// Login and register pages. Once signed in, send the user back to where they came from.
export function GuestOnly() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'signedIn') return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}
