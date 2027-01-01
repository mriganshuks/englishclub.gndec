const supabase = require('../config/supabase');
const { SYSTEM_ROLES } = require('../utils/permissions');
const { verifyAccessToken } = require('../utils/tokenStore');
const { logSecurityEvent } = require('../utils/securityLogger');

// In-memory cache for custom role permissions (5-minute TTL)
const rolePermissionsCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

// Short-lived cache for user validity/updated_at checks (30s TTL)
const userSessionMetaCache = new Map();
const USER_META_TTL_MS = 30 * 1000;

const invalidateRoleCache = (roleName) => {
  if (roleName) {
    rolePermissionsCache.delete(String(roleName).toUpperCase().trim());
  } else {
    rolePermissionsCache.clear();
  }
};

const invalidateUserSessionCache = (userId) => {
  if (userId !== undefined && userId !== null) {
    userSessionMetaCache.delete(String(userId));
  }
};

const fetchUserSessionMeta = async (userId) => {
  const key = String(userId);
  const cached = userSessionMetaCache.get(key);
  if (cached && Date.now() - cached.timestamp < USER_META_TTL_MS) {
    return cached.meta;
  }

  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('users')
      .select('user_id, user_role, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) return null;
    const meta = data
      ? {
          exists: true,
          user_role: data.user_role,
          updatedAtMs: data.updated_at ? new Date(data.updated_at).getTime() : 0,
        }
      : { exists: false };

    userSessionMetaCache.set(key, { meta, timestamp: Date.now() });
    return meta;
  } catch {
    return null;
  }
};

const fetchRolePermissions = async (roleName) => {
  if (!roleName) return [];
  const normalized = String(roleName).toUpperCase().trim();

  // Check system roles first
  if (SYSTEM_ROLES[normalized]) {
    return SYSTEM_ROLES[normalized].permissions;
  }

  // Check cache
  const cached = rolePermissionsCache.get(normalized);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.permissions;
  }

  try {
    const { data, error } = await supabase
      .from('roles')
      .select('permissions')
      .eq('role_name', normalized)
      .single();

    if (!error && data?.permissions) {
      const permissions = Array.isArray(data.permissions) ? data.permissions : [];
      rolePermissionsCache.set(normalized, { permissions, timestamp: Date.now() });
      return permissions;
    }
  } catch (err) {
    console.error(`Failed to fetch permissions for role ${normalized}:`, err.message);
  }

  return [];
};

const extractAccessToken = (req) => {
  let token = req.cookies ? req.cookies.token : null;

  if (!token && req.headers.authorization) {
    const authHeader = req.headers.authorization;
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
  }
  return token || null;
};

const verifyToken = async (req, res, next) => {
  const token = extractAccessToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Access token missing' });
  }

  try {
    const decoded = verifyAccessToken(token);

    // Check live DB user existence, current role, and whether credentials/role changed after token issue
    const meta = await fetchUserSessionMeta(decoded.user_id);
    if (meta) {
      if (!meta.exists) {
        logSecurityEvent('TOKEN_REVOKED', { reason: 'User account no longer exists', userId: decoded.user_id }, 'HIGH', req);
        return res.status(401).json({ error: 'Unauthorized: Session is no longer valid' });
      }
      // Allow a 2-second grace window for DB trigger timestamps during login/update
      if (decoded.iat && meta.updatedAtMs && meta.updatedAtMs - decoded.iat * 1000 > 2000) {
        logSecurityEvent('TOKEN_REVOKED', { reason: 'Credentials or role updated after token issued', userId: decoded.user_id }, 'WARN', req);
        return res.status(401).json({ error: 'Unauthorized: Session expired after account update. Please sign in again.' });
      }
      // Always enforce the latest role from the database rather than a stale JWT claim
      decoded.user_role = meta.user_role;
    }

    req.user = decoded;
    req.accessToken = token;
    next();
  } catch (err) {
    const eventType = err.code === 'TOKEN_REVOKED' ? 'TOKEN_REVOKED' : 'TOKEN_INVALID';
    logSecurityEvent(eventType, { reason: err.message }, 'WARN', req);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

const restrictRoles = (...forbiddenRoles) => {
  return (req, res, next) => {
    const userRole = String(req.user?.user_role || '').toUpperCase().trim();
    const normalizedForbidden = forbiddenRoles.map((r) => String(r).toUpperCase().trim());
    if (!req.user || normalizedForbidden.includes(userRole)) {
      logSecurityEvent('PERMISSION_DENIED', { forbiddenRoles: normalizedForbidden }, 'WARN', req);
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this role' });
    }
    next();
  };
};

const allowRoles = (...allowedRoles) => {
  return (req, res, next) => {
    const userRole = String(req.user?.user_role || '').toUpperCase().trim();
    const normalizedAllowed = allowedRoles.map((r) => String(r).toUpperCase().trim());

    if (!req.user || !normalizedAllowed.includes(userRole)) {
      logSecurityEvent('PERMISSION_DENIED', { requiredRoles: normalizedAllowed }, 'WARN', req);
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this role' });
    }
    next();
  };
};

const allowAdminOrSelf = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: No active session' });
  }
  const userRole = String(req.user.user_role || '').toUpperCase().trim();
  const isSelf = String(req.user.user_id) === String(req.params.user_id);
  if (userRole === 'ADMIN' || isSelf) {
    return next();
  }
  logSecurityEvent('PERMISSION_DENIED', { targetUserId: req.params.user_id, reason: 'IDOR blocked' }, 'HIGH', req);
  return res.status(403).json({ error: 'Forbidden: Insufficient permissions for this role' });
};

// Granular RBAC Permission Middleware
const requirePermission = (permission) => {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized: No active session' });
    }

    const userRole = String(req.user.user_role || '').toUpperCase().trim();

    // ADMIN has full access across all routes
    if (userRole === 'ADMIN') {
      return next();
    }

    // Check role permissions (including MANAGER, INTERVIEWEE, and custom roles)
    try {
      const permissions = await fetchRolePermissions(userRole);
      if (permissions.includes(permission)) {
        return next();
      }
    } catch (err) {
      console.error('Error verifying permission:', err);
    }

    logSecurityEvent('PERMISSION_DENIED', { requiredPermission: permission }, 'WARN', req);
    return res.status(403).json({
      error: `Forbidden: Missing required permission '${permission}'`,
      requiredPermission: permission,
    });
  };
};

const optionalVerifyToken = async (req, res, next) => {
  const token = extractAccessToken(req);

  if (token) {
    try {
      const decoded = verifyAccessToken(token);
      const meta = await fetchUserSessionMeta(decoded.user_id);
      if (!meta || meta.exists) {
        if (meta?.user_role) decoded.user_role = meta.user_role;
        req.user = decoded;
      }
    } catch {
      // Ignore invalid or expired token for optional auth check
    }
  }
  next();
};

module.exports = {
  verifyToken,
  restrictRoles,
  allowRoles,
  allowAdminOrSelf,
  requirePermission,
  optionalVerifyToken,
  fetchRolePermissions,
  invalidateRoleCache,
  invalidateUserSessionCache,
};
