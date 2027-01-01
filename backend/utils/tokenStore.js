const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_TTL = '15m';
const ACCESS_TOKEN_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;
const REFRESH_TOKEN_TTL = '7d';
const REFRESH_TOKEN_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const JWT_ALGORITHM = 'HS256';
const JWT_ISSUER = 'english-club-gndec-api';
const JWT_AUDIENCE = 'english-club-gndec-app';

// Revoked token JTIs mapped to their expiry timestamp (ms)
const revokedJtis = new Map();
// User-level revocation timestamp (ms): any token issued before this timestamp is rejected
const userRevokedBefore = new Map();

function pruneRevokedJtis() {
  if (revokedJtis.size < 2000) return;
  const now = Date.now();
  for (const [jti, expMs] of revokedJtis.entries()) {
    if (now >= expMs) {
      revokedJtis.delete(jti);
    }
  }
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET environment variable is not configured securely');
  }
  return secret;
}

function getRefreshSecret() {
  // Derive an independent signing key for refresh tokens when JWT_REFRESH_SECRET isn't set
  if (process.env.JWT_REFRESH_SECRET && process.env.JWT_REFRESH_SECRET.length >= 16) {
    return process.env.JWT_REFRESH_SECRET;
  }
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update('english-club-refresh-token-key-v1')
    .digest('hex');
}

function signAccessToken(user, permissions) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      user_id: user.user_id,
      user_name: user.user_name,
      user_role: user.user_role,
      permissions,
      typ: 'access',
      jti,
    },
    getJwtSecret(),
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: ACCESS_TOKEN_TTL,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
  return { token, jti };
}

function signRefreshToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      user_id: user.user_id,
      user_name: user.user_name,
      typ: 'refresh',
      jti,
    },
    getRefreshSecret(),
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: REFRESH_TOKEN_TTL,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }
  );
  return { token, jti };
}

function verifyAccessToken(token) {
  const secret = getJwtSecret();
  // Support tokens issued with or without iss/aud during seamless rollout,
  // while strictly pinning algorithm to HS256 to prevent alg:none / key confusion.
  const decoded = jwt.verify(token, secret, {
    algorithms: [JWT_ALGORITHM],
  });

  if (decoded.typ === 'refresh') {
    throw new Error('Refresh token cannot be used as an access token');
  }

  if (decoded.jti && isTokenRevoked(decoded.jti)) {
    const err = new Error('Token has been revoked');
    err.code = 'TOKEN_REVOKED';
    throw err;
  }

  if (decoded.user_id && decoded.iat) {
    const revokedAt = userRevokedBefore.get(String(decoded.user_id));
    if (revokedAt && decoded.iat * 1000 < revokedAt) {
      const err = new Error('Session has been invalidated');
      err.code = 'TOKEN_REVOKED';
      throw err;
    }
  }

  return decoded;
}

function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, getRefreshSecret(), {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });

  if (decoded.typ !== 'refresh' || !decoded.jti) {
    throw new Error('Invalid refresh token type');
  }

  if (isTokenRevoked(decoded.jti)) {
    const err = new Error('Refresh token has already been used or revoked');
    err.code = 'TOKEN_REVOKED';
    throw err;
  }

  if (decoded.user_id && decoded.iat) {
    const revokedAt = userRevokedBefore.get(String(decoded.user_id));
    if (revokedAt && decoded.iat * 1000 < revokedAt) {
      const err = new Error('Session has been invalidated');
      err.code = 'TOKEN_REVOKED';
      throw err;
    }
  }

  return decoded;
}

function revokeToken(jti, expSeconds) {
  if (!jti) return;
  pruneRevokedJtis();
  const expMs = expSeconds ? expSeconds * 1000 : Date.now() + REFRESH_TOKEN_COOKIE_MAX_AGE_MS;
  revokedJtis.set(jti, expMs);
}

function isTokenRevoked(jti) {
  if (!jti) return false;
  const expMs = revokedJtis.get(jti);
  if (!expMs) return false;
  if (Date.now() >= expMs) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

function revokeAllUserTokens(userId) {
  if (userId === undefined || userId === null) return;
  userRevokedBefore.set(String(userId), Date.now());
}

function getCookieOptions(maxAgeMs) {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

module.exports = {
  ACCESS_TOKEN_TTL,
  ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
  REFRESH_TOKEN_TTL,
  REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeToken,
  isTokenRevoked,
  revokeAllUserTokens,
  getCookieOptions,
};
