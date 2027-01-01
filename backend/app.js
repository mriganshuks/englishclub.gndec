const express = require('express');
const cookieParser = require('cookie-parser');
const { attachRequestId, logSecurityEvent } = require('./utils/securityLogger');
const {
  securityHeaders,
  requestTimeout,
  sanitizeRequest,
  globalApiLimiter,
} = require('./middleware/securityMiddleware');

const app = express();

// Trust Vercel / reverse proxy headers so req.ip & req.secure are accurate
app.set('trust proxy', 1);
// Hide Express server fingerprint
app.disable('x-powered-by');
// Disable ETag to prevent 304 caching issues with Vercel & CORS credentials
app.set('etag', false);

// Helper to normalize URLs (strip trailing slashes)
const normalizeUrl = (url) => (url || '').trim().replace(/\/+$/, '');

// Explicit CORS allowlist (never trust arbitrary *.vercel.app subdomains with credentials)
const EXPLICIT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://englishclubgndec.vercel.app',
  'https://english-club-beta.vercel.app',
  'https://ec-website-snowy.vercel.app',
].map(normalizeUrl);

// Attach request ID & strict security headers first
app.use(attachRequestId);
app.use(securityHeaders);

// CORS Middleware with explicit origin allowlist and credentials support
app.use((req, res, next) => {
  const origin = req.headers.origin;

  // Prevent browser & CDN caching of API responses
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (origin) {
    const reqOrigin = normalizeUrl(origin);
    const configuredOrigins = (process.env.FRONTEND_URL || '')
      .split(',')
      .map(normalizeUrl)
      .filter(Boolean);

    const allowedOrigins = [...configuredOrigins, ...EXPLICIT_ALLOWED_ORIGINS];
    const isLocalDevelopmentOrigin =
      process.env.NODE_ENV !== 'production' &&
      /^https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?$/.test(reqOrigin);

    const isAllowed = allowedOrigins.includes(reqOrigin) || isLocalDevelopmentOrigin;

    if (isAllowed) {
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    } else {
      logSecurityEvent('CORS_ORIGIN_BLOCKED', { origin: reqOrigin }, 'WARN', req);
    }
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  next();
});

// Request timeout, strict body size cap (DoS defense), cookie parsing, sanitization, global rate limit
app.use(requestTimeout(15000));
app.use(express.json({ limit: '512kb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(cookieParser());
app.use(sanitizeRequest);
app.use('/api', globalApiLimiter);

// Routes
app.use('/api/user', require('./routes/userRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));
app.use('/api/registration', require('./routes/registrationRoutes'));
app.use('/api/members', require('./routes/memberRoutes'));
app.use('/api/recruitment', require('./routes/recruitmentRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/submission', require('./routes/submissionRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/roles', require('./routes/roleRoutes'));

app.get('/', (req, res) => {
  res.json({ message: 'English Club API is running' });
});

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global error handler (handles oversized payloads, malformed JSON, and unexpected exceptions safely)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    logSecurityEvent('PAYLOAD_TOO_LARGE', { limit: '512kb' }, 'WARN', req);
    return res.status(413).json({ error: 'Request payload is too large' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }

  logSecurityEvent('UNHANDLED_ERROR', { message: err?.message || 'Unknown error' }, 'HIGH', req);
  if (res.headersSent) return;
  res.status(err?.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err?.message || 'Internal Server Error',
  });
});

module.exports = app;
