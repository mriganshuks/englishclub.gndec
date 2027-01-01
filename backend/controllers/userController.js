const supabase = require('../config/supabase');
const bcrypt = require('bcryptjs');
const { logAuditEvent } = require('../utils/auditLogger');
const {
  fetchRolePermissions,
  invalidateUserSessionCache,
} = require('../middleware/authMiddleware');
const {
  validatePasswordInput,
  validateUsernameInput,
  isPositiveIntId,
  isUuid,
  sendSafeError,
} = require('../utils/security');
const {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  revokeToken,
  revokeAllUserTokens,
  getCookieOptions,
  ACCESS_TOKEN_COOKIE_MAX_AGE_MS,
  REFRESH_TOKEN_COOKIE_MAX_AGE_MS,
} = require('../utils/tokenStore');
const {
  checkAccountLockout,
  recordFailedLogin,
  clearFailedLogins,
} = require('../middleware/securityMiddleware');
const { getClientIp, logSecurityEvent } = require('../utils/securityLogger');

const USER_PUBLIC_COLUMNS = `
  user_id,
  member_id,
  user_name,
  user_role,
  created_at,
  updated_at,
  members:members!users_member_id_fkey (
    member_name,
    member_email,
    member_profile_picture_key,
    member_postion,
    member_club_department
  )
`;

const sanitizeUserRecord = (u) => {
  if (!u || typeof u !== 'object') return null;
  const copy = { ...u };
  delete copy.user_password;
  return copy;
};

const userController = {
  // GET /api/user/:user_id/getUsers
  getUsers: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select(USER_PUBLIC_COLUMNS);

      if (error) throw error;
      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch users');
    }
  },

  // GET /api/user/:user_id (excluding password)
  getUserById: async (req, res) => {
    try {
      if (!isPositiveIntId(req.params.user_id)) {
        return res.status(400).json({ error: 'Invalid user_id format' });
      }

      const { data, error } = await supabase
        .from('users')
        .select(USER_PUBLIC_COLUMNS)
        .eq('user_id', req.params.user_id)
        .single();

      if (error || !data) return res.status(404).json({ error: 'User not found' });
      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch user');
    }
  },

  // POST /api/user/:user_id/createUser
  createUser: async (req, res) => {
    try {
      const { user_name, user_password, user_role, member_id } = req.body;

      const usernameCheck = validateUsernameInput(user_name);
      if (!usernameCheck.valid) {
        return res.status(400).json({ error: usernameCheck.reason });
      }

      const passwordCheck = validatePasswordInput(user_password, { requireMin: true });
      if (!passwordCheck.valid) {
        return res.status(400).json({ error: passwordCheck.reason });
      }

      if (!member_id || !isUuid(member_id)) {
        return res.status(400).json({ error: 'Valid Member ID (UUID) is required' });
      }

      if (!user_role || typeof user_role !== 'string' || !user_role.trim()) {
        return res.status(400).json({ error: 'User role is required' });
      }

      const rawRole = user_role.trim().toUpperCase();
      const role = rawRole === 'MASTER' ? 'ADMIN' : rawRole;

      // Hash the password (input length already capped to 128 chars to prevent Long Password DoS)
      const hashedPassword = await bcrypt.hash(user_password, 10);

      const { data, error } = await supabase
        .from('users')
        .insert([
          {
            user_name: usernameCheck.value,
            user_password: hashedPassword,
            user_role: role,
            member_id,
          },
        ])
        .select('user_id, member_id, user_name, user_role, created_at, updated_at');

      if (error) {
        if (error.code === '23505') {
          return res.status(409).json({ error: 'A user account already exists for this username or member' });
        }
        throw error;
      }

      const createdUser = sanitizeUserRecord(data[0]);
      logSecurityEvent(
        'USER_CREATED',
        { createdUserId: createdUser?.user_id, role },
        'INFO',
        req
      );

      res.status(201).json({ message: 'User created successfully', user: createdUser });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create user');
    }
  },

  // PATCH /api/user/:user_id/updateUser
  updateUser: async (req, res) => {
    try {
      const { user_id } = req.params;
      if (!isPositiveIntId(user_id)) {
        return res.status(400).json({ error: 'Invalid user_id format' });
      }

      const { data: existingUser, error: existError } = await supabase
        .from('users')
        .select('user_id, member_id, user_name, user_role, created_at, updated_at')
        .eq('user_id', user_id)
        .single();

      if (existError || !existingUser) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Explicit field allowlist (prevents mass assignment)
      const updateData = {};
      const requesterRole = String(req.user?.user_role || '').toUpperCase();

      if (req.body.user_name !== undefined) {
        const usernameCheck = validateUsernameInput(req.body.user_name);
        if (!usernameCheck.valid) {
          return res.status(400).json({ error: usernameCheck.reason });
        }
        updateData.user_name = usernameCheck.value;
      }

      let roleChanged = false;
      let passwordChanged = false;

      if (requesterRole === 'ADMIN') {
        if (req.body.user_role !== undefined) {
          if (typeof req.body.user_role !== 'string' || !req.body.user_role.trim()) {
            return res.status(400).json({ error: 'Valid user_role is required' });
          }
          const normalizedRole = req.body.user_role.trim().toUpperCase();
          const finalRole = normalizedRole === 'MASTER' ? 'ADMIN' : normalizedRole;
          updateData.user_role = finalRole;
          roleChanged = finalRole !== String(existingUser.user_role || '').toUpperCase();
        }

        if (req.body.member_id !== undefined && req.body.member_id !== null) {
          if (!isUuid(req.body.member_id)) {
            return res.status(400).json({ error: 'Invalid member_id format' });
          }
          updateData.member_id = req.body.member_id;
        }
      }

      if (req.body.user_password !== undefined && req.body.user_password !== '') {
        const passwordCheck = validatePasswordInput(req.body.user_password, { requireMin: true });
        if (!passwordCheck.valid) {
          return res.status(400).json({ error: passwordCheck.reason });
        }
        updateData.user_password = await bcrypt.hash(req.body.user_password, 10);
        passwordChanged = true;
      }

      if (Object.keys(updateData).length === 0) {
        return res.json({ message: 'No changes provided', user: existingUser });
      }

      updateData.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('users')
        .update(updateData)
        .eq('user_id', user_id)
        .select('user_id, member_id, user_name, user_role, created_at, updated_at');

      if (error) throw error;

      const updatedUser = sanitizeUserRecord(data[0]);

      // Invalidate cached session metadata; revoke existing tokens on role or password change
      invalidateUserSessionCache(user_id);
      if (roleChanged || passwordChanged) {
        revokeAllUserTokens(user_id);
        logSecurityEvent(
          roleChanged ? 'ROLE_OR_PERMISSION_CHANGED' : 'USER_PASSWORD_CHANGED',
          { targetUserId: user_id, oldRole: existingUser.user_role, newRole: updatedUser?.user_role },
          'HIGH',
          req
        );
      }

      logAuditEvent({
        serviceName: 'user_service',
        tableName: 'users',
        tablePrimaryKeyId: user_id,
        eventName: 'USER_UPDATED',
        performedBy: req.user?.user_id,
        oldValue: sanitizeUserRecord(existingUser),
        newValue: updatedUser,
      });

      res.json({ message: 'User details updated successfully', user: updatedUser });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update user details');
    }
  },

  // GET /api/user/:member_id/getUserByMemberId (ADMIN only)
  getUserByMemberId: async (req, res) => {
    try {
      const { member_id } = req.params;
      if (!isUuid(member_id)) {
        return res.status(400).json({ error: 'Invalid member_id format' });
      }

      const { data, error } = await supabase
        .from('users')
        .select(`
          user_id,
          member_id,
          user_name,
          user_role,
          created_at,
          updated_at,
          members:members!users_member_id_fkey (*)
        `)
        .eq('member_id', member_id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'User/Member not found' });
      }

      res.json(sanitizeUserRecord(data));
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch user by member ID');
    }
  },

  // PATCH /api/user/:user_id/updatePassword
  updatePassword: async (req, res) => {
    try {
      const { user_id } = req.params;
      if (!isPositiveIntId(user_id)) {
        return res.status(400).json({ error: 'Invalid user_id format' });
      }

      const { oldPassword, newPassword } = req.body;

      const oldCheck = validatePasswordInput(oldPassword);
      if (!oldCheck.valid) {
        return res.status(400).json({ error: oldCheck.reason });
      }

      const newCheck = validatePasswordInput(newPassword, { requireMin: true });
      if (!newCheck.valid) {
        return res.status(400).json({ error: newCheck.reason });
      }

      const { data: user, error: fetchError } = await supabase
        .from('users')
        .select('user_password')
        .eq('user_id', user_id)
        .single();

      if (fetchError || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const isMatch = await bcrypt.compare(oldPassword, user.user_password);
      if (!isMatch) {
        logSecurityEvent('PASSWORD_CHANGE_FAILED', { targetUserId: user_id }, 'WARN', req);
        return res.status(400).json({ error: 'Incorrect current password' });
      }

      const hashedNewPassword = await bcrypt.hash(newPassword, 10);

      const { error: updateError } = await supabase
        .from('users')
        .update({
          user_password: hashedNewPassword,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', user_id);

      if (updateError) throw updateError;

      // Revoke prior tokens so stolen sessions cannot survive a password change
      invalidateUserSessionCache(user_id);
      revokeAllUserTokens(user_id);
      logSecurityEvent('USER_PASSWORD_CHANGED', { targetUserId: user_id }, 'HIGH', req);

      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update password');
    }
  },

  // POST /api/user/login
  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      // Strict input type & max-length checks BEFORE DB lookup or bcrypt (Long Password DoS & injection defense)
      const usernameCheck = validateUsernameInput(username);
      if (!usernameCheck.valid) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      const passwordCheck = validatePasswordInput(password);
      if (!passwordCheck.valid) {
        return res.status(400).json({ error: passwordCheck.reason });
      }

      const clientIp = getClientIp(req);
      const lockout = checkAccountLockout(usernameCheck.value, clientIp);
      if (lockout.locked) {
        res.setHeader('Retry-After', String(lockout.retryAfterSeconds));
        logSecurityEvent(
          'LOGIN_LOCKED',
          { username: usernameCheck.value, retryAfterSeconds: lockout.retryAfterSeconds },
          'HIGH',
          req
        );
        return res.status(429).json({
          error: `Too many failed login attempts. Please try again in ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s).`,
        });
      }

      const { data: user, error } = await supabase
        .from('users')
        .select(`
          user_id,
          member_id,
          user_name,
          user_password,
          user_role,
          members:members!users_member_id_fkey (
            member_name,
            member_email,
            member_profile_picture_key,
            member_postion,
            member_club_department
          )
        `)
        .eq('user_name', usernameCheck.value)
        .single();

      if (error || !user) {
        const failInfo = recordFailedLogin(usernameCheck.value, clientIp);
        logSecurityEvent(
          failInfo.justLocked ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
          { username: usernameCheck.value, attempts: failInfo.attempts, reason: 'user_not_found' },
          failInfo.justLocked ? 'HIGH' : 'WARN',
          req
        );
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      const isMatch = await bcrypt.compare(password, user.user_password);
      if (!isMatch) {
        const failInfo = recordFailedLogin(usernameCheck.value, clientIp);
        logSecurityEvent(
          failInfo.justLocked ? 'LOGIN_LOCKED' : 'LOGIN_FAILED',
          { username: usernameCheck.value, attempts: failInfo.attempts, reason: 'wrong_password' },
          failInfo.justLocked ? 'HIGH' : 'WARN',
          req
        );
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      clearFailedLogins(usernameCheck.value, clientIp);

      const permissions = await fetchRolePermissions(user.user_role);
      user.permissions = permissions;

      // Issue short-lived access token (15m) + rotating refresh token (7d)
      const { token: accessToken } = signAccessToken(user, permissions);
      const { token: refreshToken } = signRefreshToken(user);

      res.cookie('token', accessToken, getCookieOptions(ACCESS_TOKEN_COOKIE_MAX_AGE_MS));
      res.cookie('refresh_token', refreshToken, getCookieOptions(REFRESH_TOKEN_COOKIE_MAX_AGE_MS));

      const safeUser = sanitizeUserRecord(user);
      logSecurityEvent(
        'LOGIN_SUCCESS',
        { userId: safeUser.user_id, role: safeUser.user_role },
        'INFO',
        req
      );

      res.json({
        message: 'Login successful',
        user: safeUser,
        token: accessToken,
        refreshToken,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Login failed');
    }
  },

  // POST /api/user/refresh
  // Validates refresh token, revokes the used refresh token (rotation), and issues a fresh pair
  refreshSession: async (req, res) => {
    try {
      const incomingRefresh =
        (req.cookies && req.cookies.refresh_token) ||
        (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : null);

      if (!incomingRefresh) {
        return res.status(401).json({ error: 'Refresh token missing' });
      }

      let decoded;
      try {
        decoded = verifyRefreshToken(incomingRefresh);
      } catch (err) {
        logSecurityEvent('REFRESH_TOKEN_INVALID', { reason: err.message }, 'WARN', req);
        return res.status(401).json({ error: 'Invalid or expired refresh token' });
      }

      // Immediately revoke the consumed refresh token (one-time rotation prevents replay)
      revokeToken(decoded.jti, decoded.exp);

      const { data: user, error } = await supabase
        .from('users')
        .select(USER_PUBLIC_COLUMNS)
        .eq('user_id', decoded.user_id)
        .single();

      if (error || !user) {
        return res.status(401).json({ error: 'Account no longer exists' });
      }

      // Reject refresh if account password/role was updated after refresh token was issued
      if (decoded.iat && user.updated_at) {
        const updatedAtMs = new Date(user.updated_at).getTime();
        if (updatedAtMs - decoded.iat * 1000 > 2000) {
          logSecurityEvent('TOKEN_REVOKED', { reason: 'Account updated after refresh token issued', userId: user.user_id }, 'WARN', req);
          return res.status(401).json({ error: 'Session invalidated after account update. Please sign in again.' });
        }
      }

      const permissions = await fetchRolePermissions(user.user_role);
      user.permissions = permissions;

      const { token: accessToken } = signAccessToken(user, permissions);
      const { token: newRefreshToken } = signRefreshToken(user);

      res.cookie('token', accessToken, getCookieOptions(ACCESS_TOKEN_COOKIE_MAX_AGE_MS));
      res.cookie('refresh_token', newRefreshToken, getCookieOptions(REFRESH_TOKEN_COOKIE_MAX_AGE_MS));

      res.json({
        message: 'Session refreshed',
        user,
        token: accessToken,
        refreshToken: newRefreshToken,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to refresh session');
    }
  },

  // POST /api/user/logout
  logout: async (req, res) => {
    try {
      // Revoke access token if present
      let accessToken = req.cookies?.token;
      if (!accessToken && req.headers.authorization?.startsWith('Bearer ')) {
        accessToken = req.headers.authorization.substring(7).trim();
      }
      if (accessToken) {
        try {
          const decoded = verifyAccessToken(accessToken);
          revokeToken(decoded.jti, decoded.exp);
        } catch {
          // Ignore expired/invalid token on logout
        }
      }

      // Revoke refresh token if present
      const refreshToken =
        req.cookies?.refresh_token ||
        (typeof req.body?.refreshToken === 'string' ? req.body.refreshToken.trim() : null);
      if (refreshToken) {
        try {
          const decodedRefresh = verifyRefreshToken(refreshToken);
          revokeToken(decodedRefresh.jti, decodedRefresh.exp);
        } catch {
          // Ignore expired/invalid token on logout
        }
      }
    } catch {
      // Always clear cookies even if revocation check threw
    }

    res.clearCookie('token', getCookieOptions());
    res.clearCookie('refresh_token', getCookieOptions());
    res.json({ message: 'Logged out successfully' });
  },

  // GET /api/user/me
  getMe: async (req, res) => {
    try {
      const userId = req.user.user_id;
      const { data: user, error } = await supabase
        .from('users')
        .select(USER_PUBLIC_COLUMNS)
        .eq('user_id', userId)
        .single();

      if (error || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      const permissions = await fetchRolePermissions(user.user_role);
      user.permissions = permissions;

      res.json({ user });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch current session');
    }
  },

  // DELETE /api/user/:user_id
  deleteUser: async (req, res) => {
    try {
      const { user_id } = req.params;
      if (!isPositiveIntId(user_id)) {
        return res.status(400).json({ error: 'Invalid user_id format' });
      }

      const performerId = req.user?.user_id;

      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('user_id', user_id)
        .maybeSingle();

      if (!existingUser) {
        return res.status(404).json({ error: 'User not found' });
      }

      let fallbackUserId = performerId && String(performerId) !== String(user_id) ? performerId : null;

      if (!fallbackUserId) {
        const { data: fallbackUsers } = await supabase
          .from('users')
          .select('user_id')
          .neq('user_id', user_id)
          .eq('user_role', 'ADMIN')
          .limit(1);

        if (fallbackUsers && fallbackUsers.length > 0) {
          fallbackUserId = fallbackUsers[0].user_id;
        }
      }

      // Prevent locking out the system by deleting the final ADMIN account
      if (String(existingUser.user_role || '').toUpperCase() === 'ADMIN' && !fallbackUserId) {
        return res.status(400).json({ error: 'Cannot delete the last remaining ADMIN account' });
      }

      try {
        await supabase
          .from('events')
          .update({ created_by: fallbackUserId || null })
          .eq('created_by', user_id);
      } catch (eventsErr) {
        console.warn('Non-fatal: failed to update events created_by:', eventsErr.message);
      }

      try {
        await supabase
          .from('candidates')
          .update({ status_updated_by: fallbackUserId || null })
          .eq('status_updated_by', user_id);
      } catch (candErr) {
        console.warn('Non-fatal: failed to update candidates status_updated_by:', candErr.message);
      }

      const { data, error } = await supabase
        .from('users')
        .delete()
        .eq('user_id', user_id)
        .select('user_id');

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }

      invalidateUserSessionCache(user_id);
      revokeAllUserTokens(user_id);

      logAuditEvent({
        serviceName: 'user_service',
        tableName: 'users',
        tablePrimaryKeyId: user_id,
        eventName: 'USER_DELETED',
        performedBy: performerId,
        oldValue: sanitizeUserRecord(existingUser),
        newValue: null,
      });

      res.json({ message: 'User deleted successfully' });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete user');
    }
  },

  // DELETE /api/user/:user_id/deleteMultipleUsers or /api/user/deleteMultiple
  deleteMultipleUsers: async (req, res) => {
    try {
      let user_ids = req.body?.user_ids;
      if (!user_ids && Array.isArray(req.body)) {
        user_ids = req.body;
      } else if (!user_ids && req.body?.ids) {
        user_ids = req.body.ids;
      }

      if (!user_ids || !Array.isArray(user_ids) || user_ids.length === 0 || user_ids.length > 100) {
        return res.status(400).json({ error: 'user_ids array (1-100 items) is required' });
      }

      // Strictly validate every ID is a positive integer to prevent PostgREST filter injection
      const cleanIds = [];
      for (const rawId of user_ids) {
        if (!isPositiveIntId(rawId)) {
          return res.status(400).json({ error: 'All user_ids must be valid numeric IDs' });
        }
        cleanIds.push(Number(rawId));
      }

      const performerId = req.user?.user_id;

      const { data: existingUsers } = await supabase
        .from('users')
        .select('*')
        .in('user_id', cleanIds);

      if (!existingUsers || existingUsers.length === 0) {
        return res.status(404).json({ error: 'No matching user accounts found' });
      }

      let fallbackUserId =
        performerId && !cleanIds.map(String).includes(String(performerId)) ? performerId : null;

      if (!fallbackUserId) {
        const { data: fallbackUsers } = await supabase
          .from('users')
          .select('user_id')
          .not('user_id', 'in', `(${cleanIds.join(',')})`)
          .eq('user_role', 'ADMIN')
          .limit(1);

        if (fallbackUsers && fallbackUsers.length > 0) {
          fallbackUserId = fallbackUsers[0].user_id;
        }
      }

      const deletingAdmin = existingUsers.some((u) => String(u.user_role || '').toUpperCase() === 'ADMIN');
      if (deletingAdmin && !fallbackUserId) {
        return res.status(400).json({ error: 'Cannot delete all remaining ADMIN accounts' });
      }

      try {
        await supabase
          .from('events')
          .update({ created_by: fallbackUserId || null })
          .in('created_by', cleanIds);
      } catch (eventsErr) {
        console.warn('Non-fatal: failed to update events created_by:', eventsErr.message);
      }

      try {
        await supabase
          .from('candidates')
          .update({ status_updated_by: fallbackUserId || null })
          .in('status_updated_by', cleanIds);
      } catch (candErr) {
        console.warn('Non-fatal: failed to update candidates status_updated_by:', candErr.message);
      }

      const { data, error } = await supabase
        .from('users')
        .delete()
        .in('user_id', cleanIds)
        .select('user_id');

      if (error) throw error;

      for (const u of existingUsers) {
        invalidateUserSessionCache(u.user_id);
        revokeAllUserTokens(u.user_id);
        logAuditEvent({
          serviceName: 'user_service',
          tableName: 'users',
          tablePrimaryKeyId: u.user_id,
          eventName: 'USER_DELETED',
          performedBy: performerId,
          oldValue: sanitizeUserRecord(u),
          newValue: null,
        });
      }

      res.json({
        message: `${data ? data.length : 0} user account(s) deleted successfully`,
        deletedCount: data ? data.length : 0,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete user accounts');
    }
  },
};

module.exports = userController;
