import { createContext } from 'react';

// Holds the auth state provided by AuthProvider. Read it through the useAuth() hook.
export const AuthContext = createContext(null);
