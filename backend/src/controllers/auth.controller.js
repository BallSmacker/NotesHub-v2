import { register, login, refreshSession, logout, recoverAccount } from '../services/auth.service.js';
import { validateRegistration, validateLogin, validateRecovery } from '../validation/auth.validation.js';
import { env } from '../config/env.js';
import { logError } from '../utils/logger.js';

const cookieName = 'noteshub_refresh';
const cookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
  path: '/api/v1/auth',
  maxAge: env.refreshTokenDays * 24 * 60 * 60 * 1000,
};
function setRefreshCookie(res, token) { res.cookie(cookieName, token, cookieOptions); }
function clearRefreshCookie(res) { res.clearCookie(cookieName, { httpOnly: true, secure: env.nodeEnv === 'production', sameSite: env.nodeEnv === 'production' ? 'none' : 'lax', path: '/api/v1/auth' }); }
function getCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const item of header.split(';')) {
    const index = item.indexOf('=');
    if (index < 0) continue;
    if (item.slice(0, index).trim() === name) return decodeURIComponent(item.slice(index + 1).trim());
  }
  return null;
}
function handleError(res, error) {
  if (error.status) return res.status(error.status).json({ error: error.message });
  if (error.code === '23505') return res.status(409).json({ error: 'Username is unavailable' });
  logError(res.req, 'Authentication operation failed', error);
  return res.status(500).json({ error: 'Internal server error', requestId: res.req?.id });
}

export async function registerController(req, res) {
  const invalid = validateRegistration(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const session = await register(req.body);
    setRefreshCookie(res, session.refreshToken);
    return res.status(201).json({ accessToken: session.accessToken, user: session.user });
  } catch (error) { return handleError(res, error); }
}

export async function loginController(req, res) {
  const invalid = validateLogin(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    const session = await login(req.body);
    setRefreshCookie(res, session.refreshToken);
    return res.status(200).json({ accessToken: session.accessToken, user: session.user });
  } catch (error) { return handleError(res, error); }
}

export async function refreshController(req, res) {
  try {
    const token = getCookie(req, cookieName);
    const session = await refreshSession(token);
    setRefreshCookie(res, session.refreshToken);
    return res.status(200).json({ accessToken: session.accessToken, user: session.user });
  } catch (error) { clearRefreshCookie(res); return handleError(res, error); }
}

export async function logoutController(req, res) {
  try {
    await logout(getCookie(req, cookieName));
    clearRefreshCookie(res);
    return res.status(204).end();
  } catch (error) { clearRefreshCookie(res); return handleError(res, error); }
}

export async function recoveryController(req, res) {
  const invalid = validateRecovery(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  try {
    await recoverAccount(req.body);
    clearRefreshCookie(res);
    return res.status(200).json({ message: 'Password reset successfully. Log in with your new password.' });
  } catch (error) { return handleError(res, error); }
}
