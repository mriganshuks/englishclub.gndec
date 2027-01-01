const { sanitizePayload } = require('../utils/security');
const { getClientIp, logSecurityEvent } = require('../utils/securityLogger');

const MAX_STORE_ENTRIES = 5000;

/**
 * Sets strict HTTP security headers on all API responses.
 */
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production';
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  next();
}

/**
 * Prevents slow/hanging requests from exhausting Node.js server resources.
 */
function requestTimeout(timeoutMs = 15000) {
  return (req, res, next) => {
    const timer = setTimeout(() => {
      if (!res.headersSent) {
        logSecurityEvent('REQUEST_TIMEOUT', { timeoutMs }, 'WARN', req);
        res.status(503).json({ error: 'Request timed out. Please try again.' });
      }
    }, timeoutMs);

    const clear = () => clearTimeout(timer);
    res.on('finish', clear);
    res.on('close', clear);
    next();
  };
}

/**
 * Sanitizes request body and query parameters against prototype pollution
 * and NoSQL-style `$` operator object injection.
 */
function sanitizeRequest(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    const { clean, suspicious } = sanitizePayload(req.body);
    req.body = clean;
    if (suspicious) {
      logSecurityEvent(
        'SUSPICIOUS_INPUT',
        { location: 'body', reason: 'Blocked prototype pollution or $ operator key' },
        'HIGH',
        req
      );
      return res.status(400).json({ error: 'Invalid request payload' });
    }
  }

  if (req.query && typeof req.query === 'object') {
    const { clean, suspicious } = sanitizePayload(req.query);
    if (suspicious) {
      logSecurityEvent(
        'SUSPICIOUS_INPUT',
        { location: 'query', reason: 'Blocked prototype pollution or $ operator key' },
        'HIGH',
        req
      );
      return res.status(400).json({ error: 'Invalid query parameters' });
    }
    // Mutate existing query object safely (Express 5 req.query is a getter)
    for (const key of Object.keys(req.query)) {
      if (!Object.prototype.hasOwnProperty.call(clean, key)) {
        delete req.query[key];
      }
    }
  }

  next();
}

/**
 * In-memory fixed/sliding window rate limiter with bounded storage.
 * Emits standard RateLimit-* and Retry-After headers.
 */
function createRateLimiter({
  name = 'api',
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests. Please try again later.',
  keyGenerator = (req) => getClientIp(req),
  skip = null,
}) {
  const store = new Map();

  const cleanup = (now) => {
    if (store.size < MAX_STORE_ENTRIES) return;
    for (const [k, entry] of store.entries()) {
      if (now >= entry.resetAt) {
        store.delete(k);
      }
    }
    if (store.size >= MAX_STORE_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
  };

  return (req, res, next) => {
    if (req.method === 'OPTIONS' || (typeof skip === 'function' && skip(req))) {
      return next();
    }

    const now = Date.now();
    cleanup(now);

    const key = `${name}:${keyGenerator(req)}`;
    let entry = store.get(key);

    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      store.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      logSecurityEvent(
        'RATE_LIMIT_EXCEEDED',
        { limiter: name, count: entry.count, max, resetSeconds },
        'HIGH',
        req
      );
      return res.status(429).json({ error: message });
    }

    next();
  };
}

// Account lockout tracker for brute-force protection on login
const failedLoginStore = new Map();
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;

function checkAccountLockout(username, ip) {
  const key = `${String(username || '').toLowerCase().trim()}:${ip}`;
  const entry = failedLoginStore.get(key);
  if (!entry) return { locked: false };

  const now = Date.now();
  if (entry.lockedUntil && now < entry.lockedUntil) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
    };
  }

  if (now >= entry.windowResetAt) {
    failedLoginStore.delete(key);
    return { locked: false };
  }

  return { locked: false };
}

function recordFailedLogin(username, ip) {
  const now = Date.now();
  if (failedLoginStore.size >= MAX_STORE_ENTRIES) {
    for (const [k, v] of failedLoginStore.entries()) {
      if (now >= v.windowResetAt && (!v.lockedUntil || now >= v.lockedUntil)) {
        failedLoginStore.delete(k);
      }
    }
  }

  const key = `${String(username || '').toLowerCase().trim()}:${ip}`;
  let entry = failedLoginStore.get(key);
  if (!entry || now >= entry.windowResetAt) {
    entry = { attempts: 0, windowResetAt: now + LOCKOUT_WINDOW_MS, lockedUntil: null };
  }
  entry.attempts += 1;

  let justLocked = false;
  if (entry.attempts >= MAX_FAILED_LOGINS) {
    entry.lockedUntil = now + LOCKOUT_WINDOW_MS;
    justLocked = true;
  }

  failedLoginStore.set(key, entry);
  return { attempts: entry.attempts, justLocked };
}

function clearFailedLogins(username, ip) {
  const key = `${String(username || '').toLowerCase().trim()}:${ip}`;
  failedLoginStore.delete(key);
}

// Pre-configured route rate limiters
const globalApiLimiter = createRateLimiter({
  name: 'global',
  windowMs: 15 * 60 * 1000,
  max: 350,
  message: 'Too many requests from this IP. Please slow down and try again shortly.',
});

const loginRateLimiter = createRateLimiter({
  name: 'login',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many login attempts. Please wait 15 minutes before trying again.',
});

const refreshRateLimiter = createRateLimiter({
  name: 'refresh',
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many session refresh attempts. Please sign in again.',
});

const publicWriteLimiter = createRateLimiter({
  name: 'public_write',
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many submissions from this IP. Please wait a few minutes and try again.',
});

const emailValidationLimiter = createRateLimiter({
  name: 'email_validate',
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many email validation checks. Please try again shortly.',
});

module.exports = {
  securityHeaders,
  requestTimeout,
  sanitizeRequest,
  createRateLimiter,
  checkAccountLockout,
  recordFailedLogin,
  clearFailedLogins,
  globalApiLimiter,
  loginRateLimiter,
  refreshRateLimiter,
  publicWriteLimiter,
  emailValidationLimiter,
};
