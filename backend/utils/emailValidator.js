const dns = require('dns').promises;

const MAX_EMAIL_LENGTH = 254;
const MAX_LOCAL_LENGTH = 64;
const MAX_DOMAIN_LENGTH = 253;

// List of disposable, temporary, and common fake email domains to block
const DISPOSABLE_DOMAINS = new Set([
  'tempmail.com', '10minutemail.com', 'mailinator.com', 'trashmail.com',
  'dispostable.com', 'yopmail.com', 'guerrillamail.com', 'sharklasers.com',
  'getnada.com', 'example.com', 'test.com', 'asdf.com', 'foo.com',
  'maildrop.cc', 'inboxalias.com', 'throwawaymail.com', 'fakeinbox.com',
  'temp-mail.org', 'tempmail.net', 'crazymailing.com', 'bupmail.com',
  'kjbkub.com', 'testtest.com', 'fake.com', 'sample.com'
]);

// Linear-time (ReDoS-safe) validation patterns evaluated only after strict length bounds
const LOCAL_PART_REGEX = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?$/i;
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_REGEX = /^[a-z]{2,24}$/i;

const GIBBERISH_PREFIXES = ['asdf', 'qwerty', 'zxcvbn', '1234', '0000', 'test', 'fake', 'junk', 'dummy', 'jkbk'];

function isGibberishUsername(username) {
  if (/^([a-z])\1{3,}/i.test(username)) return true;
  for (const prefix of GIBBERISH_PREFIXES) {
    if (username.startsWith(prefix)) return true;
  }
  if (/(?:asdf|qwerty|zxcvbn|jkbk){2}/i.test(username)) return true;
  return false;
}

/**
 * Validates email format using ReDoS-safe linear checks (length-bounded first),
 * blocks disposable domains and gibberish usernames, and checks DNS MX records.
 */
const validateLegitEmail = async (email) => {
  if (!email || typeof email !== 'string') {
    return { valid: false, reason: 'Email address is required' };
  }

  const emailLower = email.trim().toLowerCase();

  // Enforce RFC 5321 max length BEFORE any parsing or regex evaluation (prevents ReDoS)
  if (emailLower.length === 0 || emailLower.length > MAX_EMAIL_LENGTH) {
    return { valid: false, reason: `Email address must be under ${MAX_EMAIL_LENGTH} characters` };
  }

  const atIndex = emailLower.indexOf('@');
  if (atIndex <= 0 || atIndex !== emailLower.lastIndexOf('@')) {
    return { valid: false, reason: 'Please enter a valid email address format (e.g. name@example.com)' };
  }

  const username = emailLower.slice(0, atIndex);
  const domain = emailLower.slice(atIndex + 1);

  if (username.length < 3 || username.length > MAX_LOCAL_LENGTH || domain.length > MAX_DOMAIN_LENGTH) {
    return { valid: false, reason: 'Please enter a valid email address format (e.g. name@example.com)' };
  }

  if (username.includes('..') || !LOCAL_PART_REGEX.test(username)) {
    return { valid: false, reason: 'Please enter a valid email address format (e.g. name@example.com)' };
  }

  const domainLabels = domain.split('.');
  if (domainLabels.length < 2) {
    return { valid: false, reason: 'Please enter a valid email address format (e.g. name@example.com)' };
  }

  const tld = domainLabels[domainLabels.length - 1];
  if (!TLD_REGEX.test(tld) || !domainLabels.every((label) => DOMAIN_LABEL_REGEX.test(label))) {
    return { valid: false, reason: 'Please enter a valid email address format (e.g. name@example.com)' };
  }

  if (isGibberishUsername(username)) {
    return { valid: false, reason: 'Please enter a legitimate email address instead of test or gibberish characters' };
  }

  if (DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, reason: `Temporary, fake, or disposable email domains (@${domain}) are not permitted` };
  }

  // Perform DNS MX lookup with a 3.5s timeout to ensure domain has real mail receiving servers
  try {
    const mxLookup = dns.resolveMx(domain);
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('TIMEOUT')), 3500)
    );

    const mxRecords = await Promise.race([mxLookup, timeout]);
    if (!mxRecords || mxRecords.length === 0) {
      return { valid: false, reason: `Domain @${domain} does not have active mail servers` };
    }
    return { valid: true };
  } catch (err) {
    if (err.message === 'TIMEOUT') {
      return { valid: false, reason: `Email domain @${domain} took too long to respond or is unroutable` };
    }
    return { valid: false, reason: `Domain @${domain} does not exist or cannot receive emails` };
  }
};

module.exports = {
  validateLegitEmail
};
