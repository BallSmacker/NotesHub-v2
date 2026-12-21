// Error logging that stays free of sensitive data: only the error class, code and a path-redacted message are
// written. Request bodies, headers, tokens, cookies and recovery codes are never passed in here.
const ABSOLUTE_PATH = /(?<![\w.:-])(?:[A-Za-z]:)?[\\/][^\s'"`]+/g;

export function describeError(error) {
  const name = error?.name || 'Error';
  const code = error?.code ? ` ${error.code}` : '';
  const message = String(error?.message ?? '').replace(ABSOLUTE_PATH, '[path]').slice(0, 300);
  return `${name}${code}: ${message}`;
}

export function logError(req, context, error) {
  const id = req?.id ? ` [${req.id}]` : '';
  console.error(`${context}${id}: ${describeError(error)}`);
}
