const supabase = require('../config/supabase');
const { ALL_PERMISSIONS, SYSTEM_ROLES } = require('../utils/permissions');
const { invalidateRoleCache } = require('../middleware/authMiddleware');
const { logSecurityEvent } = require('../utils/securityLogger');
const { isPositiveIntId, sendSafeError } = require('../utils/security');

const ROLE_NAME_REGEX = /^[A-Z0-9_]{2,40}$/;

const roleController = {
  // GET /api/roles - Fetch all roles (System + Custom)
  getRoles: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('roles')
        .select('*')
        .order('role_id', { ascending: true });

      if (error) {
        console.warn('roles table query note:', error.message);
        return res.json(Object.values(SYSTEM_ROLES));
      }

      const existingNames = new Set((data || []).map((r) => r.role_name.toUpperCase()));
      const combined = [...(data || [])];

      for (const [key, sysRole] of Object.entries(SYSTEM_ROLES)) {
        if (!existingNames.has(key)) {
          combined.push(sysRole);
        }
      }

      res.json(combined);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch roles');
    }
  },

  // GET /api/roles/:role_name - Fetch role details
  getRoleByName: async (req, res) => {
    try {
      const roleName = String(req.params.role_name || '').toUpperCase().trim();
      if (!ROLE_NAME_REGEX.test(roleName)) {
        return res.status(400).json({ error: 'Invalid role name format' });
      }

      if (SYSTEM_ROLES[roleName]) {
        return res.json(SYSTEM_ROLES[roleName]);
      }

      const { data, error } = await supabase
        .from('roles')
        .select('*')
        .eq('role_name', roleName)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Role not found' });
      }

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch role');
    }
  },

  // POST /api/roles - Create custom role (ADMIN only)
  createRole: async (req, res) => {
    try {
      const { role_name, description, permissions } = req.body;

      if (!role_name || typeof role_name !== 'string' || !role_name.trim()) {
        return res.status(400).json({ error: 'Role name is required' });
      }

      const formattedName = role_name.trim().toUpperCase().replace(/\s+/g, '_');

      if (!ROLE_NAME_REGEX.test(formattedName)) {
        return res.status(400).json({ error: 'Role name must be 2-40 characters (letters, numbers, underscores)' });
      }

      if (SYSTEM_ROLES[formattedName] || formattedName === 'MASTER') {
        return res.status(400).json({ error: `Cannot create reserved system role '${formattedName}'` });
      }

      const validPermissions = Array.isArray(permissions)
        ? permissions.filter((p) => ALL_PERMISSIONS.includes(p))
        : [];

      const newRole = {
        role_name: formattedName,
        description: typeof description === 'string' ? description.trim().slice(0, 300) : null,
        permissions: validPermissions,
        is_system: false,
      };

      const { data, error } = await supabase
        .from('roles')
        .insert([newRole])
        .select()
        .single();

      if (error) {
        if (error.code === '23505') {
          return res.status(400).json({ error: `Role '${formattedName}' already exists` });
        }
        throw error;
      }

      invalidateRoleCache(formattedName);
      logSecurityEvent('ROLE_OR_PERMISSION_CHANGED', { action: 'CREATE', role: formattedName, permissions: validPermissions }, 'HIGH', req);

      res.status(201).json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create role');
    }
  },

  // PATCH /api/roles/:role_id - Update custom role (ADMIN only)
  updateRole: async (req, res) => {
    try {
      const { role_id } = req.params;
      if (!isPositiveIntId(role_id)) {
        return res.status(400).json({ error: 'Invalid role_id format' });
      }

      const { description, permissions } = req.body;

      const { data: existingRole, error: fetchError } = await supabase
        .from('roles')
        .select('*')
        .eq('role_id', role_id)
        .single();

      if (fetchError || !existingRole) {
        return res.status(404).json({ error: 'Role not found' });
      }

      if (existingRole.is_system) {
        return res.status(403).json({ error: 'System roles cannot be modified' });
      }

      const updates = {};
      if (description !== undefined) updates.description = typeof description === 'string' ? description.trim().slice(0, 300) : null;
      if (permissions !== undefined && Array.isArray(permissions)) {
        updates.permissions = permissions.filter((p) => ALL_PERMISSIONS.includes(p));
      }

      const { data, error } = await supabase
        .from('roles')
        .update(updates)
        .eq('role_id', role_id)
        .select()
        .single();

      if (error) throw error;

      invalidateRoleCache(existingRole.role_name);
      logSecurityEvent(
        'ROLE_OR_PERMISSION_CHANGED',
        { action: 'UPDATE', role: existingRole.role_name, permissions: updates.permissions },
        'HIGH',
        req
      );

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update role');
    }
  },

  // DELETE /api/roles/:role_id - Delete custom role (ADMIN only)
  deleteRole: async (req, res) => {
    try {
      const { role_id } = req.params;
      if (!isPositiveIntId(role_id)) {
        return res.status(400).json({ error: 'Invalid role_id format' });
      }

      const { data: existingRole, error: fetchError } = await supabase
        .from('roles')
        .select('*')
        .eq('role_id', role_id)
        .single();

      if (fetchError || !existingRole) {
        return res.status(404).json({ error: 'Role not found' });
      }

      if (existingRole.is_system) {
        return res.status(403).json({ error: 'System roles cannot be deleted' });
      }

      const { data: usersWithRole } = await supabase
        .from('users')
        .select('user_id')
        .eq('user_role', existingRole.role_name);

      if (usersWithRole && usersWithRole.length > 0) {
        return res.status(400).json({
          error: `Cannot delete role '${existingRole.role_name}'. ${usersWithRole.length} user(s) are currently assigned to this role.`,
        });
      }

      const { error } = await supabase
        .from('roles')
        .delete()
        .eq('role_id', role_id);

      if (error) throw error;

      invalidateRoleCache(existingRole.role_name);
      logSecurityEvent('ROLE_OR_PERMISSION_CHANGED', { action: 'DELETE', role: existingRole.role_name }, 'HIGH', req);

      res.json({ message: `Role '${existingRole.role_name}' deleted successfully` });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete role');
    }
  },
};

module.exports = roleController;
