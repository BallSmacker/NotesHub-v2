import { http, setAccessToken, clearSession } from './http.js';

// Public endpoints opt out of the automatic refresh so their errors (such as a wrong password) are reported as-is.
const PUBLIC = { skipAuthRefresh: true };

export async function register({ name, username, password, recoveryCode }) {
  const { data } = await http.post('/auth/register', { name, username, password, recoveryCode }, PUBLIC);
  setAccessToken(data.accessToken);
  return data.user;
}

export async function login({ username, password }) {
  const { data } = await http.post('/auth/login', { username, password }, PUBLIC);
  setAccessToken(data.accessToken);
  return data.user;
}

// Clears the in-memory token even when the server cannot be reached, so the user is always signed out locally.
export async function logout() {
  try {
    await http.post('/auth/logout', null, PUBLIC);
  } finally {
    clearSession();
  }
}

export async function recoverAccount({ username, recoveryCode, newPassword }) {
  const { data } = await http.post('/auth/recover', { username, recoveryCode, newPassword }, PUBLIC);
  return data;
}
