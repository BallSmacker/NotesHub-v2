export function validateRegistration(body = {}) {
  const { name, username, password, recoveryCode } = body;
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) return 'Name must be 2–100 characters';
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,50}$/.test(username)) return 'Username must be 3–50 letters, numbers, or underscores';
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) return 'Password must be 12–128 characters';
  if (typeof recoveryCode !== 'string' || recoveryCode.trim().length < 8 || recoveryCode.length > 128) return 'Recovery code must be 8–128 characters';
  return null;
}

export function validateLogin(body = {}) {
  if (typeof body.username !== 'string' || typeof body.password !== 'string' || !body.username || !body.password) return 'Username and password are required';
  if (body.username.length > 50 || body.password.length > 128) return 'Invalid credentials';
  return null;
}

export function validateRecovery(body = {}) {
  if (typeof body.username !== 'string' || !body.username || typeof body.recoveryCode !== 'string' || typeof body.newPassword !== 'string') return 'Username, recovery code, and new password are required';
  if (body.newPassword.length < 12 || body.newPassword.length > 128) return 'New password must be 12–128 characters';
  if (body.recoveryCode.length < 8 || body.recoveryCode.length > 128) return 'Invalid recovery details';
  return null;
}
