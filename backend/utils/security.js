const MAX_PASSWORD_LENGTH = 128;
const MIN_PASSWORD_LENGTH = 6;
const MAX_USERNAME_LENGTH = 64;
const MAX_EMAIL_LENGTH = 254;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POSITIVE_INT_REGEX = /^[1-9]\d{0,15}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Escapes untrusted text before placing it inside HTML templates (prevents SSTI / HTML injection).
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Strips CR/LF and control characters for email subjects and headers (prevents header injection).
 */
function sanitizeHeaderText(value, maxLength = 180) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Strips dangerous HTML/script payloads from rich article content on the server
 * while preserving safe Tiptap formatting markup.
 */
function sanitizeRichHtml(rawHtml) {
  if (typeof rawHtml !== 'string') return '';
  let html = rawHtml.slice(0, 250000);

  // Remove dangerous executable or embedded tags and their inner contents
  html = html.replace(
    /<\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base|applet)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );
  // Remove self-closing / unclosed dangerous tags
  html = html.replace(
    /<\s*\/?\s*(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base|applet|svg|math)\b[^>]*>/gi,
    ''
  );
  // Remove inline event handlers (onclick, onerror, onload, etc.)
  html = html.replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript:, vbscript:, and data:text/html URLs in href/src attributes
  html = html.replace(
    /(href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html|data\s*:\s*image\/svg\+xml)[^"']*\2/gi,
    '$1=$2#$2'
  );
  html = html.replace(
    /(href|src)\s*=\s*(?:javascript|vbscript):[^\s>]+/gi,
    '$1="#"'
  );

  return html;
}

/**
 * Recursively strips prototype-pollution keys and detects Mongo/NoSQL-style `$` operator payloads.
 */
function sanitizePayload(value, depth = 0) {
  if (depth > 10 || value === null || value === undefined) {
    return { clean: value, suspicious: false };
  }
  if (typeof value !== 'object') {
    return { clean: value, suspicious: false };
  }
  if (Array.isArray(value)) {
    let suspicious = false;
    const arr = value.map((item) => {
      const res = sanitizePayload(item, depth + 1);
      if (res.suspicious) suspicious = true;
      return res.clean;
    });
    return { clean: arr, suspicious };
  }

  let suspicious = false;
  const clean = {};
  for (const [key, val] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(key) || key.startsWith('$')) {
      suspicious = true;
      continue;
    }
    const res = sanitizePayload(val, depth + 1);
    if (res.suspicious) suspicious = true;
    clean[key] = res.clean;
  }
  return { clean, suspicious };
}

function isPlainString(val, { min = 0, max = 5000 } = {}) {
  return typeof val === 'string' && val.length >= min && val.length <= max;
}

function validatePasswordInput(password, { requireMin = false } = {}) {
  if (typeof password !== 'string') {
    return { valid: false, reason: 'Password must be a plain string' };
  }
  if (password.length === 0) {
    return { valid: false, reason: 'Password is required' };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters`,
    };
  }
  if (requireMin && password.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
    };
  }
  return { valid: true };
}

function validateUsernameInput(username) {
  if (typeof username !== 'string') {
    return { valid: false, reason: 'Username must be a plain string' };
  }
  const trimmed = username.trim();
  if (!trimmed || trimmed.length > MAX_USERNAME_LENGTH) {
    return {
      valid: false,
      reason: `Username must be between 1 and ${MAX_USERNAME_LENGTH} characters`,
    };
  }
  if (/[\r\n\u0000-\u001F\u007F]/.test(trimmed)) {
    return { valid: false, reason: 'Username contains invalid control characters' };
  }
  return { valid: true, value: trimmed };
}

function isPositiveIntId(val) {
  return POSITIVE_INT_REGEX.test(String(val ?? '').trim());
}

function isUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

function isSafeHttpUrl(val, { allowRelative = false } = {}) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !trimmed.includes('..') && !/[\r\n\u0000]/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeStorageKey(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed.includes('..') || trimmed.startsWith('/') || trimmed.includes('\\') || /[\r\n\u0000]/.test(trimmed)) {
    return false;
  }
  return true;
}

function pickAllowedFields(source, allowedKeys) {
  const result = {};
  if (!source || typeof source !== 'object') return result;
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

function sendSafeError(res, err, fallbackMessage = 'Internal Server Error', status = 500) {
  const isProd = process.env.NODE_ENV === 'production';
  if (err) {
    console.error(`[API Error] ${fallbackMessage}:`, err.message || err);
  }
  const message = isProd ? fallbackMessage : err?.message || fallbackMessage;
  return res.status(status).json({ error: message });
}

module.exports = {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  MAX_USERNAME_LENGTH,
  MAX_EMAIL_LENGTH,
  escapeHtml,
  sanitizeHeaderText,
  sanitizeRichHtml,
  sanitizePayload,
  isPlainString,
  validatePasswordInput,
  validateUsernameInput,
  isPositiveIntId,
  isUuid,
  isSafeHttpUrl,
  isSafeStorageKey,
  pickAllowedFields,
  sendSafeError,
};
