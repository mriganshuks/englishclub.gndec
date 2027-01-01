const crypto = require('crypto');

const REDACTED_KEYS = new Set([
  'password',
  'user_password',
  'oldpassword',
  'newpassword',
  'token',
  'refreshtoken',
  'refresh_token',
  'authorization',
  'cookie',
  'jwt_secret',
  'email_pass',
  'smtp_pass',
  'supabase_secret_key',
  'edit_token',
]);

function redactObject(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.length > 240 ? `${value.slice(0, 240)}…[truncated]` : value;
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactObject(item, depth + 1));
  }
  const clean = {};
  for (const [key, val] of Object.entries(value)) {
    if (REDACTED_KEYS.has(String(key).toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else {
      clean[key] = redactObject(val, depth + 1);
    }
  }
  return clean;
}

function getClientIp(req) {
  if (!req) return 'unknown';
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function attachRequestId(req, res, next) {
  const existing = req.headers['x-request-id'];
  const requestId =
    typeof existing === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)
      ? existing
      : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}

function logSecurityEvent(eventType, details = {}, severity = 'WARN', req = null) {
  const entry = {
    ts: new Date().toISOString(),
    channel: 'SECURITY',
    severity,
    event: eventType,
    requestId: req?.requestId || null,
    ip: req ? getClientIp(req) : null,
    method: req?.method || null,
    path: req?.originalUrl || req?.url || null,
    actorUserId: req?.user?.user_id ?? null,
    actorRole: req?.user?.user_role ?? null,
    details: redactObject(details),
  };

  const line = JSON.stringify(entry);
  if (severity === 'HIGH' || severity === 'CRITICAL') {
    console.error(line);
  } else if (severity === 'WARN') {
    console.warn(line);
  } else {
    console.info(line);
  }
}

module.exports = {
  attachRequestId,
  getClientIp,
  logSecurityEvent,
  redactObject,
};
