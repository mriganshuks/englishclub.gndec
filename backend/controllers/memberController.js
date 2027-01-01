const supabase = require('../config/supabase');
const { logAuditEvent } = require('../utils/auditLogger');
const {
  isPlainString,
  isUuid,
  isSafeStorageKey,
  pickAllowedFields,
  sendSafeError,
} = require('../utils/security');

const VALID_POSITIONS = [
  'CONVENOR',
  'CO-CONVENOR',
  'TECHNICAL_HEAD',
  'CO-TECHNICAL_HEAD',
  'FINANCE_&_AI_HEAD',
  'CO-FINANCE_&_AI_HEAD',
  'DISCIPLINE_HEAD',
  'CO-DISCIPLINE_HEAD',
  'DOCUMENTATION_HEAD',
  'CO-DOCUMENTATION_HEAD',
  'EVENT_MANAGEMENT_HEAD',
  'CO-EVENT_MANAGEMENT_HEAD',
  'CREATIVE_HEAD',
  'CO-CREATIVE_HEAD',
  'PROMOTION_HEAD',
  'CO-PROMOTION_HEAD',
  'SOCIAL_MEDIA_HEAD',
  'CO-SOCIAL_MEDIA_HEAD',
  'ANCHORING_HEAD',
  'CO-ANCHORING_HEAD',
  'PHOTOGRAPHY_&_VIDEOGRAPHY_HEAD',
  'CO-PHOTOGRAPHY_&_VIDEOGRAPHY_HEAD',
  'EXECUTIVE_MEMBER',
  'ACTIVE_MEMBER',
];

const VALID_DEPARTMENTS = ['IT', 'CSE', 'RAI', 'ECE', 'CE', 'EE', 'ME', 'BBA', 'BCA'];

const MEMBER_UPDATABLE_FIELDS = [
  'member_name',
  'member_postion',
  'member_profile_picture_key',
  'member_crn',
  'member_urn',
  'member_email',
  'member_department',
  'member_semester',
  'member_club_department',
  'socials',
];

const memberController = {
  // POST /:user_id/createMember
  createMember: async (req, res) => {
    try {
      const {
        member_name,
        member_postion,
        member_profile_picture_key,
        member_crn,
        member_urn,
        member_email,
        member_department,
        member_semester,
        member_club_department,
        socials,
      } = req.body;

      // Always derive creator identity from verified JWT session, never from untrusted client input
      const creatorId = req.user?.user_id;

      if (!isPlainString(member_name, { min: 1, max: 150 }) || !member_postion || !member_urn || !isPlainString(member_email, { min: 3, max: 254 }) || !member_department || member_semester === undefined || !creatorId) {
        return res.status(400).json({ error: 'All required fields must be provided' });
      }

      if (!VALID_POSITIONS.includes(member_postion)) {
        return res.status(400).json({ error: 'Invalid member position' });
      }

      if (!VALID_DEPARTMENTS.includes(member_department)) {
        return res.status(400).json({ error: 'Invalid member department' });
      }

      const sem = Number(member_semester);
      if (!Number.isInteger(sem) || sem < 0 || sem > 8) {
        return res.status(400).json({ error: 'Semester must be an integer between 0 and 8' });
      }

      if (member_profile_picture_key && !isSafeStorageKey(member_profile_picture_key)) {
        return res.status(400).json({ error: 'Invalid profile picture key' });
      }

      const { data, error } = await supabase
        .from('members')
        .insert([
          {
            member_name: member_name.trim(),
            member_postion,
            member_profile_picture_key: member_profile_picture_key || null,
            member_crn: member_crn ? Number(member_crn) : null,
            member_urn: Number(member_urn),
            member_email: member_email.trim(),
            member_department,
            member_semester: sem,
            member_club_department: member_club_department || null,
            socials: socials && typeof socials === 'object' ? socials : {},
            created_by: creatorId,
          },
        ])
        .select();

      if (error) throw error;

      res.status(201).json({ message: 'Member created successfully', member: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create member');
    }
  },

  // GET /getAllMembers (Public team-card data only)
  getAllMembers: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('members')
        .select('member_id, member_name, member_postion, member_profile_picture_key, member_email, member_club_department, socials')
        .order('created_at', { ascending: true });

      if (error) throw error;

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch members');
    }
  },

  // GET /:user_id/getAllMembers (Admin-only full member records)
  getAdminMembers: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch admin members');
    }
  },

  // GET /:user_id/:member_id/getMemberById
  getMemberById: async (req, res) => {
    try {
      const { member_id } = req.params;
      if (!isUuid(member_id)) {
        return res.status(400).json({ error: 'Invalid member_id format' });
      }

      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('member_id', member_id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Member not found' });
      }

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch member');
    }
  },

  // PATCH /:user_id/:member_id/updateMemberById
  updateMemberById: async (req, res) => {
    try {
      const { member_id } = req.params;
      if (!isUuid(member_id)) {
        return res.status(400).json({ error: 'Invalid member_id format' });
      }

      // Allowlist updatable fields to prevent mass assignment
      const updateData = pickAllowedFields(req.body, MEMBER_UPDATABLE_FIELDS);

      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid update data provided' });
      }

      if (updateData.member_postion !== undefined && !VALID_POSITIONS.includes(updateData.member_postion)) {
        return res.status(400).json({ error: 'Invalid member position' });
      }

      if (updateData.member_department !== undefined && !VALID_DEPARTMENTS.includes(updateData.member_department)) {
        return res.status(400).json({ error: 'Invalid member department' });
      }

      if (updateData.member_semester !== undefined) {
        const sem = Number(updateData.member_semester);
        if (!Number.isInteger(sem) || sem < 0 || sem > 8) {
          return res.status(400).json({ error: 'Semester must be between 0 and 8' });
        }
        updateData.member_semester = sem;
      }

      if (
        updateData.member_profile_picture_key &&
        !isSafeStorageKey(updateData.member_profile_picture_key)
      ) {
        return res.status(400).json({ error: 'Invalid profile picture key' });
      }

      const { data: existingMember } = await supabase
        .from('members')
        .select('*')
        .eq('member_id', member_id)
        .maybeSingle();

      updateData.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('members')
        .update(updateData)
        .eq('member_id', member_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Member not found' });
      }

      logAuditEvent({
        serviceName: 'member_service',
        tableName: 'members',
        tablePrimaryKeyId: member_id,
        eventName: 'MEMBER_UPDATED',
        performedBy: req.user?.user_id,
        oldValue: existingMember,
        newValue: data[0],
      });

      res.json({ message: 'Member updated successfully', member: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update member');
    }
  },

  // DELETE /:user_id/deleteMembersById
  deleteMembersById: async (req, res) => {
    try {
      const { member_ids } = req.body;

      if (!member_ids || !Array.isArray(member_ids) || member_ids.length === 0 || member_ids.length > 200) {
        return res.status(400).json({ error: 'An array of 1-200 member_ids is required' });
      }

      if (!member_ids.every((id) => isUuid(id))) {
        return res.status(400).json({ error: 'All member_ids must be valid UUIDs' });
      }

      const { data: members, error: fetchError } = await supabase
        .from('members')
        .select('*')
        .in('member_id', member_ids);

      if (fetchError) throw fetchError;

      const keysToDelete = (members || [])
        .map((m) => m.member_profile_picture_key)
        .filter((key) => key && isSafeStorageKey(key));

      if (keysToDelete.length > 0) {
        const { error: storageError } = await supabase
          .storage
          .from('profile_pictures')
          .remove(keysToDelete);

        if (storageError) {
          console.error('Failed to delete profile pictures from storage:', storageError.message);
        }
      }

      const { data, error } = await supabase
        .from('members')
        .delete()
        .in('member_id', member_ids)
        .select();

      if (error) throw error;

      if (members && Array.isArray(members)) {
        for (const deletedMember of members) {
          logAuditEvent({
            serviceName: 'member_service',
            tableName: 'members',
            tablePrimaryKeyId: deletedMember.member_id,
            eventName: 'MEMBER_DELETED',
            performedBy: req.user?.user_id,
            oldValue: deletedMember,
            newValue: null,
          });
        }
      }

      res.json({ message: `${data.length} member(s) deleted successfully`, deletedCount: data.length });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete members');
    }
  },

  // POST /:user_id/createMultipleMembers
  createMultipleMembers: async (req, res) => {
    try {
      const creatorId = req.user?.user_id;
      let membersList = req.body;
      if (!Array.isArray(membersList) && req.body && Array.isArray(req.body.members)) {
        membersList = req.body.members;
      }

      if (!membersList || !Array.isArray(membersList) || membersList.length === 0 || membersList.length > 300) {
        return res.status(400).json({ error: 'An array of 1-300 members is required' });
      }

      const formattedMembers = [];
      for (let i = 0; i < membersList.length; i++) {
        const m = membersList[i];
        if (!m || typeof m !== 'object') {
          return res.status(400).json({ error: `Member at index ${i} is invalid` });
        }

        const {
          member_name,
          member_postion,
          member_profile_picture_key,
          member_crn,
          member_urn,
          member_email,
          member_department,
          member_semester,
          member_club_department,
          socials,
        } = m;

        if (!isPlainString(member_name, { min: 1, max: 150 })) {
          return res.status(400).json({ error: `Member at index ${i} is missing a valid member_name` });
        }
        if (!member_postion || !VALID_POSITIONS.includes(member_postion)) {
          return res.status(400).json({ error: `Member at index ${i} has invalid position` });
        }
        if (!member_urn || Number.isNaN(Number(member_urn))) {
          return res.status(400).json({ error: `Member at index ${i} is missing a valid member_urn` });
        }
        if (!isPlainString(member_email, { min: 3, max: 254 })) {
          return res.status(400).json({ error: `Member at index ${i} is missing a valid member_email` });
        }
        if (!member_department || !VALID_DEPARTMENTS.includes(member_department)) {
          return res.status(400).json({ error: `Member at index ${i} has invalid department` });
        }
        if (member_semester === undefined || member_semester === null) {
          return res.status(400).json({ error: `Member at index ${i} is missing member_semester` });
        }
        const sem = Number(member_semester);
        if (!Number.isInteger(sem) || sem < 0 || sem > 8) {
          return res.status(400).json({ error: `Member at index ${i} has invalid semester (must be 0-8)` });
        }
        if (member_profile_picture_key && !isSafeStorageKey(member_profile_picture_key)) {
          return res.status(400).json({ error: `Member at index ${i} has invalid profile picture key` });
        }

        formattedMembers.push({
          member_name: member_name.trim(),
          member_postion,
          member_profile_picture_key: member_profile_picture_key || null,
          member_crn: member_crn ? Number(member_crn) : null,
          member_urn: Number(member_urn),
          member_email: member_email.trim(),
          member_department,
          member_semester: sem,
          member_club_department: member_club_department || null,
          socials: socials && typeof socials === 'object' ? socials : {},
          created_by: Number(creatorId),
        });
      }

      const { data, error } = await supabase
        .from('members')
        .insert(formattedMembers)
        .select();

      if (error) throw error;

      res.status(201).json({ message: 'Members created successfully', members: data });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create members');
    }
  },
};

module.exports = memberController;
