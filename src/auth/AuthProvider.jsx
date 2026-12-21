import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './context.js';
import * as authApi from '../api/auth.js';
import { refreshSession, setSessionHandlers } from '../api/http.js';


// status: 'loading' while the page restores the session, then 'signedIn' or 'signedOut'.
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null });

  useEffect(() => {
    // The API layer reports session changes here, for example when a refresh fails mid-use.
    setSessionHandlers({
      onSessionUpdated: (user) => setState({ status: 'signedIn', user }),
      onSessionEnded: () => setState({ status: 'signedOut', user: null }),
    });
    // Restore the session from the refresh cookie. StrictMode runs this effect twice; both calls share one request.
    refreshSession()
      .catch(() => null)
      .then(() => setState((current) => (current.status === 'loading' ? { status: 'signedOut', user: null } : current)));
  }, []);

  const signIn = useCallback(async (credentials) => {
    const user = await authApi.login(credentials);
    setState({ status: 'signedIn', user });
    return user;
  }, []);

  const register = useCallback(async (details) => {
    const user = await authApi.register(details);
    setState({ status: 'signedIn', user });
    return user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Signed out locally even if the server could not be reached.
    }
    setState({ status: 'signedOut', user: null });
  }, []);

  const value = useMemo(() => ({
    status: state.status,
    user: state.user,
    isSignedIn: state.status === 'signedIn',
    isAdmin: state.user?.role === 'admin',
    signIn,
    register,
    signOut,
  }), [state, signIn, register, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
