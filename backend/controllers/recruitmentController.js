const supabase = require('../config/supabase');
const { logAuditEvent } = require('../utils/auditLogger');
const { logSecurityEvent } = require('../utils/securityLogger');
const {
  isPlainString,
  isUuid,
  isPositiveIntId,
  pickAllowedFields,
  sendSafeError,
} = require('../utils/security');

const CANDIDATE_UPDATABLE_FIELDS = [
  'candidate_name',
  'candidate_class',
  'candidate_crn',
  'candidate_urn',
  'candidate_email',
  'candidate_mobile_no',
  'interested_department',
  'candidate_description',
  'candidate_why_eligible',
  'candidate_comment',
  'custom_answers',
];

const QUESTION_UPDATABLE_FIELDS = [
  'question_label',
  'question_type',
  'options',
  'placeholder',
  'is_required',
  'order_index',
  'is_active',
];

function normalizeClubDepartment(rawDept) {
  if (!rawDept || typeof rawDept !== 'string') return null;
  let dept = rawDept.toUpperCase().trim();
  if (dept === 'ALL') return 'ALL';
  if (dept === 'CREATIVE & PHOTOGRAPHY' || dept === 'CREATIVE AND PHOTOGRAPHY') dept = 'CREATIVE_&_PHOTOGRAPHY';
  if (dept === 'EVENT MANAGEMENT') dept = 'EVENT_MANAGEMENT';
  if (dept === 'FINANCE & MARKET RELATIONS') dept = 'FINANCE_&_MARKET_RELATIONS';
  return dept;
}

async function getInterviewerDepartment(user) {
  if (!user || String(user.user_role || '').toUpperCase() !== 'INTERVIEWEE') return null;
  const { data: userData } = await supabase
    .from('users')
    .select('members:members!users_member_id_fkey(member_club_department)')
    .eq('user_id', user.user_id)
    .single();
  return normalizeClubDepartment(userData?.members?.member_club_department);
}

async function isResultsEnabled() {
  if (!supabase) return false;
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('results_active')
      .eq('id', 1)
      .single();

    if (error) {
      console.error('Supabase results setting read error:', error.message);
      return false;
    }

    return data?.results_active === true;
  } catch (error) {
    console.error('Results availability check failed:', error.message);
    return false;
  }
}

const recruitmentController = {
  // POST /createCandidate
  createCandidate: async (req, res) => {
    try {
      const {
        candidate_name,
        candidate_class,
        candidate_crn,
        candidate_urn,
        candidate_email,
        candidate_mobile_no,
        interested_department,
        candidate_description,
        candidate_why_eligible,
        custom_answers,
      } = req.body;

      if (
        !isPlainString(candidate_name, { min: 1, max: 150 }) ||
        !isPlainString(candidate_class, { min: 1, max: 60 }) ||
        !candidate_crn ||
        !isPlainString(candidate_email, { min: 3, max: 254 }) ||
        !isPlainString(interested_department, { min: 1, max: 100 })
      ) {
        return res.status(400).json({ error: 'Required fields (name, class, CRN, email, department) must be provided' });
      }

      if (candidate_crn && Number(candidate_crn) !== 123 && Number(candidate_crn) !== 0) {
        const { data: existingCrn } = await supabase
          .from('candidates')
          .select('candidate_id')
          .eq('candidate_crn', candidate_crn)
          .maybeSingle();

        if (existingCrn) {
          return res.status(400).json({
            error: `CRN ${candidate_crn} is already registered. Enter 123 if you haven't received your official CRN yet.`,
          });
        }
      }

      if (candidate_urn && Number(candidate_urn) !== 123 && Number(candidate_urn) !== 0) {
        const { data: existingUrn } = await supabase
          .from('candidates')
          .select('candidate_id')
          .eq('candidate_urn', candidate_urn)
          .maybeSingle();

        if (existingUrn) {
          return res.status(400).json({
            error: `URN ${candidate_urn} is already registered. Enter 123 if you haven't received your official URN yet.`,
          });
        }
      }

      const insertData = {
        candidate_name: candidate_name.trim(),
        candidate_class: candidate_class.trim(),
        candidate_crn,
        candidate_urn,
        candidate_email: candidate_email.trim().toLowerCase(),
        candidate_mobile_no: typeof candidate_mobile_no === 'string' ? candidate_mobile_no.trim().slice(0, 20) : '',
        interested_department: interested_department.trim(),
        candidate_description: typeof candidate_description === 'string' ? candidate_description.slice(0, 3000) : '',
        candidate_why_eligible: typeof candidate_why_eligible === 'string' ? candidate_why_eligible.slice(0, 3000) : '',
        custom_answers: custom_answers && typeof custom_answers === 'object' ? custom_answers : {},
      };

      const { data, error } = await supabase
        .from('candidates')
        .insert([insertData])
        .select();

      if (error) throw error;

      res.status(201).json({ message: 'Candidate created successfully', candidate: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to submit application');
    }
  },

  // GET /:user_id/getAllCandidates
  getAllCandidates: async (req, res) => {
    try {
      let query = supabase.from('candidates').select('*');

      const dept = await getInterviewerDepartment(req.user);
      if (dept && dept !== 'ALL') {
        query = query.eq('interested_department', dept);
      }

      const { data, error } = await query.order('created_at', { ascending: true });
      if (error) throw error;

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch candidates');
    }
  },

  // GET /:userId/:candidate_id/getCandidateById
  getCandidateById: async (req, res) => {
    try {
      const { candidate_id } = req.params;
      if (!isUuid(candidate_id)) {
        return res.status(400).json({ error: 'Invalid candidate_id format' });
      }

      const { data, error } = await supabase
        .from('candidates')
        .select('*')
        .eq('candidate_id', candidate_id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      // Enforce department scope for INTERVIEWEE role (blocks cross-department IDOR)
      const dept = await getInterviewerDepartment(req.user);
      if (dept && dept !== 'ALL' && String(data.interested_department || '').toUpperCase().trim() !== dept) {
        logSecurityEvent('PERMISSION_DENIED', { candidateId: candidate_id, reason: 'Interviewer cross-department IDOR blocked' }, 'HIGH', req);
        return res.status(403).json({ error: 'Forbidden: Candidate belongs to another department' });
      }

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch candidate');
    }
  },

  // PATCH /:candidate_id/updateCandidateById
  updateCandidateById: async (req, res) => {
    try {
      const { candidate_id } = req.params;
      if (!isUuid(candidate_id)) {
        return res.status(400).json({ error: 'Invalid candidate_id format' });
      }

      const updateData = pickAllowedFields(req.body, CANDIDATE_UPDATABLE_FIELDS);
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid update data provided' });
      }

      const { data: existingCandidate } = await supabase
        .from('candidates')
        .select('*')
        .eq('candidate_id', candidate_id)
        .maybeSingle();

      if (!existingCandidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      const dept = await getInterviewerDepartment(req.user);
      if (dept && dept !== 'ALL' && String(existingCandidate.interested_department || '').toUpperCase().trim() !== dept) {
        logSecurityEvent('PERMISSION_DENIED', { candidateId: candidate_id, reason: 'Interviewer cross-department update blocked' }, 'HIGH', req);
        return res.status(403).json({ error: 'Forbidden: Candidate belongs to another department' });
      }

      updateData.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('candidates')
        .update(updateData)
        .eq('candidate_id', candidate_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      logAuditEvent({
        serviceName: 'candidate_service',
        tableName: 'candidates',
        tablePrimaryKeyId: candidate_id,
        eventName: 'CANDIDATE_UPDATED',
        performedBy: req.user?.user_id,
        oldValue: existingCandidate,
        newValue: data[0],
      });

      res.json({ message: 'Candidate updated successfully', candidate: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update candidate');
    }
  },

  // PATCH /:user_id/:candidate_id/updateCandidateStatusById
  updateCandidateStatusById: async (req, res) => {
    try {
      const { candidate_id } = req.params;
      if (!isUuid(candidate_id)) {
        return res.status(400).json({ error: 'Invalid candidate_id format' });
      }

      const { candidate_status, candidate_comment, candidate_mobile_no } = req.body;
      const actorId = req.user?.user_id;

      if (!candidate_status || !actorId) {
        return res.status(400).json({ error: 'candidate_status is required' });
      }

      const { data: settingsData, error: settingsError } = await supabase
        .from('settings')
        .select('recruitments_active, recruitment_started')
        .eq('id', 1)
        .single();

      const isRecruitmentActive = Boolean(settingsData?.recruitments_active || settingsData?.recruitment_started);
      if (settingsError || !isRecruitmentActive) {
        return res.status(403).json({
          error: 'Recruitment is currently inactive. Status updates are disabled until recruitment is turned on.',
        });
      }

      const { data: existingCandidate } = await supabase
        .from('candidates')
        .select('*')
        .eq('candidate_id', candidate_id)
        .maybeSingle();

      if (!existingCandidate) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      const dept = await getInterviewerDepartment(req.user);
      if (dept && dept !== 'ALL' && String(existingCandidate.interested_department || '').toUpperCase().trim() !== dept) {
        logSecurityEvent('PERMISSION_DENIED', { candidateId: candidate_id, reason: 'Interviewer cross-department status update blocked' }, 'HIGH', req);
        return res.status(403).json({ error: 'Forbidden: Candidate belongs to another department' });
      }

      const updateData = {
        candidate_status,
        status_updated_by: actorId,
        updated_at: new Date().toISOString(),
      };

      if (candidate_comment !== undefined) {
        updateData.candidate_comment = typeof candidate_comment === 'string' ? candidate_comment.slice(0, 2000) : null;
      }

      if (candidate_mobile_no !== undefined) {
        updateData.candidate_mobile_no = typeof candidate_mobile_no === 'string' ? candidate_mobile_no.trim().slice(0, 20) : '';
      }

      const { data, error } = await supabase
        .from('candidates')
        .update(updateData)
        .eq('candidate_id', candidate_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      logAuditEvent({
        serviceName: 'candidate_service',
        tableName: 'candidates',
        tablePrimaryKeyId: candidate_id,
        eventName: 'CANDIDATE_STATUS_UPDATED',
        performedBy: actorId,
        oldValue: existingCandidate,
        newValue: data[0],
      });

      res.json({ message: 'Candidate status updated successfully', candidate: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update candidate status');
    }
  },

  // DELETE /:user_id/:candidate_id/deleteCandidateById
  deleteCandidateById: async (req, res) => {
    try {
      const { candidate_id } = req.params;
      if (!isUuid(candidate_id)) {
        return res.status(400).json({ error: 'Invalid candidate_id format' });
      }

      const { data: existingCandidate } = await supabase
        .from('candidates')
        .select('*')
        .eq('candidate_id', candidate_id)
        .maybeSingle();

      const { data, error } = await supabase
        .from('candidates')
        .delete()
        .eq('candidate_id', candidate_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Candidate not found' });
      }

      logAuditEvent({
        serviceName: 'candidate_service',
        tableName: 'candidates',
        tablePrimaryKeyId: candidate_id,
        eventName: 'CANDIDATE_DELETED',
        performedBy: req.user?.user_id,
        oldValue: existingCandidate,
        newValue: null,
      });

      res.json({ message: 'Candidate deleted successfully', candidate: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete candidate');
    }
  },

  // DELETE /:user_id/deleteMultipleCandidates
  deleteMultipleCandidates: async (req, res) => {
    try {
      const { candidate_ids } = req.body;

      if (!candidate_ids || !Array.isArray(candidate_ids) || candidate_ids.length === 0 || candidate_ids.length > 200) {
        return res.status(400).json({ error: 'candidate_ids array (1-200 items) is required' });
      }

      if (!candidate_ids.every((id) => isUuid(id))) {
        return res.status(400).json({ error: 'All candidate_ids must be valid UUIDs' });
      }

      const { data: existingCandidates } = await supabase
        .from('candidates')
        .select('*')
        .in('candidate_id', candidate_ids);

      const { data, error } = await supabase
        .from('candidates')
        .delete()
        .in('candidate_id', candidate_ids)
        .select();

      if (error) throw error;

      if (existingCandidates && Array.isArray(existingCandidates)) {
        for (const candidate of existingCandidates) {
          logAuditEvent({
            serviceName: 'candidate_service',
            tableName: 'candidates',
            tablePrimaryKeyId: candidate.candidate_id,
            eventName: 'CANDIDATE_DELETED',
            performedBy: req.user?.user_id,
            oldValue: candidate,
            newValue: null,
          });
        }
      }

      res.json({ message: `${data ? data.length : 0} candidates deleted successfully`, count: data ? data.length : 0 });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete candidates');
    }
  },

  // DELETE /:user_id/archiveAllData
  archiveAllData: async (req, res) => {
    try {
      const { recruitment_date } = req.body;

      if (!isPlainString(recruitment_date, { min: 4, max: 40 })) {
        return res.status(400).json({ error: 'recruitment_date is required' });
      }

      const { data: candidates, error: fetchError } = await supabase
        .from('candidates')
        .select('*');

      if (fetchError) throw fetchError;

      if (!candidates || candidates.length === 0) {
        return res.status(400).json({ error: 'No candidate data to archive' });
      }

      const { error: insertError } = await supabase
        .from('recruitment_history')
        .insert([
          {
            recruitment_date: recruitment_date.trim(),
            recruitment_participants_history: candidates,
          },
        ]);

      if (insertError) throw insertError;

      const { error: deleteError } = await supabase
        .from('candidates')
        .delete()
        .not('candidate_id', 'is', null);

      if (deleteError) throw deleteError;

      logAuditEvent({
        serviceName: 'candidate_service',
        tableName: 'candidates',
        tablePrimaryKeyId: 'ALL',
        eventName: 'CANDIDATES_ARCHIVED',
        performedBy: req.user?.user_id,
        oldValue: { count: candidates.length, recruitment_date },
        newValue: null,
      });

      res.json({
        message: 'All recruitment data archived and candidates table cleared successfully',
        archivedCount: candidates.length,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to archive recruitment data');
    }
  },

  // GET /questions
  getPublicQuestions: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('recruitment_questions')
        .select('*')
        .eq('is_active', true)
        .order('order_index', { ascending: true });

      if (error) throw error;
      res.json(data || []);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch questions');
    }
  },

  // GET /:user_id/adminQuestions
  getAdminQuestions: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('recruitment_questions')
        .select('*')
        .order('order_index', { ascending: true });

      if (error) throw error;
      res.json(data || []);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch admin questions');
    }
  },

  // POST /:user_id/createQuestion
  createQuestion: async (req, res) => {
    try {
      const { question_label, question_type, options, placeholder, is_required, order_index, is_active } = req.body;

      if (!isPlainString(question_label, { min: 1, max: 500 }) || !isPlainString(question_type, { min: 1, max: 40 })) {
        return res.status(400).json({ error: 'question_label and question_type are required' });
      }

      const { data, error } = await supabase
        .from('recruitment_questions')
        .insert([
          {
            question_label: question_label.trim(),
            question_type: question_type.trim(),
            options: Array.isArray(options) ? options : [],
            placeholder: typeof placeholder === 'string' ? placeholder.slice(0, 250) : '',
            is_required: is_required !== undefined ? Boolean(is_required) : true,
            order_index: order_index !== undefined ? Number(order_index) : 0,
            is_active: is_active !== undefined ? Boolean(is_active) : true,
          },
        ])
        .select();

      if (error) throw error;

      res.status(201).json({ message: 'Question created successfully', question: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create question');
    }
  },

  // PATCH /:user_id/:question_id/updateQuestion
  updateQuestion: async (req, res) => {
    try {
      const { question_id } = req.params;
      if (!isUuid(question_id) && !isPositiveIntId(question_id)) {
        return res.status(400).json({ error: 'Invalid question_id format' });
      }

      const updateData = pickAllowedFields(req.body, QUESTION_UPDATABLE_FIELDS);
      if (Object.keys(updateData).length === 0) {
        return res.status(400).json({ error: 'No valid update data provided' });
      }

      updateData.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('recruitment_questions')
        .update(updateData)
        .eq('question_id', question_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Question not found' });
      }

      res.json({ message: 'Question updated successfully', question: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update question');
    }
  },

  // DELETE /:user_id/:question_id/deleteQuestion
  deleteQuestion: async (req, res) => {
    try {
      const { question_id } = req.params;
      if (!isUuid(question_id) && !isPositiveIntId(question_id)) {
        return res.status(400).json({ error: 'Invalid question_id format' });
      }

      const { data, error } = await supabase
        .from('recruitment_questions')
        .delete()
        .eq('question_id', question_id)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Question not found' });
      }

      res.json({ message: 'Question deleted successfully', question: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete question');
    }
  },

  // GET /results
  getPublicResults: async (req, res) => {
    try {
      const resultsEnabled = await isResultsEnabled();
      const isAdminUser = Boolean(
        req.user && ['ADMIN', 'MANAGER', 'INTERVIEWEE'].includes(String(req.user.user_role || '').toUpperCase())
      );

      if (!resultsEnabled && !isAdminUser) {
        return res.status(403).json({ error: 'Results are currently unavailable' });
      }

      const { data, error } = await supabase
        .from('candidates')
        .select('candidate_id, candidate_name, candidate_class, candidate_crn, candidate_urn, candidate_email, interested_department, candidate_status, candidate_description, custom_answers, created_at')
        .eq('candidate_status', 'SELECTED')
        .order('interested_department', { ascending: true })
        .order('candidate_name', { ascending: true });

      if (error) throw error;
      res.json(data || []);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch recruitment results');
    }
  },

  // POST /interview-feedback
  createInterviewFeedback: async (req, res) => {
    try {
      const {
        candidate_name,
        branch_section,
        crn,
        phone_number,
        email_id,
        overall_experience,
        issues_faced,
        rating_process,
        comfortable_organized,
        liked_aspects,
        suggestions,
        excitement_level,
        understanding_gained,
        additional_thoughts,
        future_interest,
      } = req.body;

      if (
        !isPlainString(candidate_name, { min: 1, max: 150 }) ||
        !isPlainString(branch_section, { min: 1, max: 80 }) ||
        !isPlainString(phone_number, { min: 7, max: 20 }) ||
        !isPlainString(email_id, { min: 3, max: 254 })
      ) {
        return res.status(400).json({ error: 'Candidate details (Name, Branch & Section, Phone, Email) are required' });
      }

      const insertPayload = {
        candidate_name: candidate_name.trim(),
        branch_section: branch_section.trim(),
        crn: crn || null,
        phone_number: phone_number.trim(),
        email_id: email_id.trim().toLowerCase(),
        overall_experience: typeof overall_experience === 'string' ? overall_experience.slice(0, 2000) : '',
        issues_faced: typeof issues_faced === 'string' ? issues_faced.slice(0, 2000) : '',
        rating_process: rating_process ? Number(rating_process) : null,
        comfortable_organized: typeof comfortable_organized === 'string' ? comfortable_organized.slice(0, 200) : '',
        liked_aspects: typeof liked_aspects === 'string' ? liked_aspects.slice(0, 2000) : '',
        suggestions: typeof suggestions === 'string' ? suggestions.slice(0, 2000) : '',
        excitement_level: excitement_level ? Number(excitement_level) : null,
        understanding_gained: typeof understanding_gained === 'string' ? understanding_gained.slice(0, 2000) : '',
        additional_thoughts: typeof additional_thoughts === 'string' ? additional_thoughts.slice(0, 2000) : '',
        future_interest: typeof future_interest === 'string' ? future_interest.slice(0, 200) : '',
      };

      const { data, error } = await supabase
        .from('interview_feedback')
        .insert([insertPayload])
        .select();

      if (error) throw error;

      res.status(201).json({ message: 'Interview feedback submitted successfully', feedback: data[0] });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to submit interview feedback');
    }
  },

  // GET /:user_id/interview-feedback
  getAllInterviewFeedback: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('interview_feedback')
        .select('feedback_id, candidate_name, branch_section, crn, phone_number, email_id, rating_process, excitement_level, comfortable_organized, future_interest, overall_experience, issues_faced, liked_aspects, suggestions, additional_thoughts, created_at, updated_at')
        .order('created_at', { ascending: false });

      if (error) {
        if (error.code === '42P01' || error.message.includes('does not exist')) {
          return res.json([]);
        }
        throw error;
      }

      res.json(data || []);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch interview feedback');
    }
  },

  // DELETE /:user_id/interview-feedback/:feedback_id
  deleteInterviewFeedbackById: async (req, res) => {
    try {
      const { feedback_id } = req.params;
      if (!isUuid(feedback_id) && !isPositiveIntId(feedback_id)) {
        return res.status(400).json({ error: 'Invalid feedback_id format' });
      }

      const { data, error } = await supabase
        .from('interview_feedback')
        .delete()
        .eq('feedback_id', feedback_id)
        .select();

      if (error) throw error;
      res.json({ message: 'Interview feedback deleted successfully', data });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete interview feedback');
    }
  },

  // DELETE /:user_id/interview-feedback/clear-all
  clearAllInterviewFeedback: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('interview_feedback')
        .delete()
        .not('feedback_id', 'is', null)
        .select();

      if (error) throw error;
      res.json({ message: 'All interview feedback cleared successfully', count: data ? data.length : 0 });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to clear interview feedback');
    }
  },
};

module.exports = recruitmentController;
