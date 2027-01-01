require('dotenv').config();
const app = require('./app');
require('./config/supabase'); // Initialize Supabase connection check
const { startAutoRejectScheduler } = require('./services/autoRejectScheduler');
const { logSecurityEvent } = require('./utils/securityLogger');

const PORT = process.env.PORT || 5000;

// Fail-safe process-level guards so unexpected async errors are logged cleanly
process.on('unhandledRejection', (reason) => {
  logSecurityEvent(
    'UNHANDLED_REJECTION',
    { reason: reason instanceof Error ? reason.message : String(reason) },
    'CRITICAL'
  );
});

process.on('uncaughtException', (err) => {
  logSecurityEvent('UNCAUGHT_EXCEPTION', { message: err?.message || String(err) }, 'CRITICAL');
});

// Start persistent scheduler & HTTP listener only when running as a long-lived server (not Vercel serverless)
if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
  startAutoRejectScheduler();
  app.listen(PORT, () => {
    console.log(`Server is running on port http://localhost:${PORT}`);
  });
}

module.exports = app;
