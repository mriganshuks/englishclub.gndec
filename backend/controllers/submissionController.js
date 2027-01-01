const crypto = require('crypto');
const supabase = require('../config/supabase');
const { sendRequestChangesEmail, sendRejectionEmail } = require('../services/emailService');
const { validateLegitEmail } = require('../utils/emailValidator');
const {
  isPlainString,
  isUuid,
  isSafeHttpUrl,
  sanitizeRichHtml,
  sendSafeError,
} = require('../utils/security');

const PUBLIC_SUBMISSION_COLUMNS =
  'submission_id, student_name, student_class, title, description, body, image_url, status, tags, submitted_at';

const sanitizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((t) => typeof t === 'string' && t.trim().length > 0)
    .slice(0, 12)
    .map((t) => t.trim().slice(0, 40));
};

const submissionController = {
  // POST /
  createSubmission: async (req, res) => {
    try {
      const {
        student_name,
        student_class,
        student_urn,
        student_crn,
        student_email,
        title,
        description,
        body,
        image_url,
        tags,
      } = req.body;

      if (
        !isPlainString(student_name, { min: 1, max: 120 }) ||
        !isPlainString(student_class, { min: 1, max: 40 }) ||
        !student_urn ||
        !isPlainString(student_email, { min: 3, max: 254 }) ||
        !isPlainString(title, { min: 1, max: 240 }) ||
        !isPlainString(description, { min: 1, max: 1000 }) ||
        !isPlainString(body, { min: 1, max: 250000 })
      ) {
        return res.status(400).json({ error: 'Required fields are missing or exceed allowed length' });
      }

      if (image_url && !isSafeHttpUrl(image_url, { allowRelative: true })) {
        return res.status(400).json({ error: 'Invalid cover image URL' });
      }

      const emailCheck = await validateLegitEmail(student_email);
      if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.reason });
      }

      // Server-side HTML sanitization prevents Stored XSS in Admin preview and public reader
      const sanitizedBody = sanitizeRichHtml(body);

      const { data, error } = await supabase
        .from('submissions')
        .insert([
          {
            student_name: student_name.trim(),
            student_class: student_class.trim(),
            student_urn,
            student_crn: student_crn || null,
            student_email: student_email.trim().toLowerCase(),
            title: title.trim(),
            description: description.trim(),
            body: sanitizedBody,
            image_url: image_url ? image_url.trim() : null,
            tags: sanitizeTags(tags),
            status: 'PENDING',
          },
        ])
        .select(PUBLIC_SUBMISSION_COLUMNS);

      if (error) throw error;

      res.status(201).json({
        message: 'Blog submitted successfully',
        submission: data[0],
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create submission');
    }
  },

  // PATCH /:submissionId/:userId (Admin protected)
  updateSubmissionStatus: async (req, res) => {
    try {
      const { submissionId } = req.params;
      if (!isUuid(submissionId)) {
        return res.status(400).json({ error: 'Invalid submissionId format' });
      }

      const { status, rejection_reason, edit_token } = req.body;

      const validStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'DELETED', 'REQUESTED_CHANGE'];
      if (status && (typeof status !== 'string' || !validStatuses.includes(status.toUpperCase()))) {
        return res.status(400).json({ error: 'Invalid status value' });
      }

      const statusUpper = status ? status.toUpperCase() : null;

      // Always attribute reviewer to verified JWT session user
      const updates = {};
      if (statusUpper) {
        updates.status = statusUpper;
        updates.reviewed_at = new Date().toISOString();
        updates.reviewed_by = req.user?.user_id;
      }
      if (rejection_reason !== undefined) {
        updates.rejection_reason =
          statusUpper === 'REJECTED' || statusUpper === 'REQUESTED_CHANGE'
            ? typeof rejection_reason === 'string'
              ? rejection_reason.slice(0, 2000)
              : null
            : null;
      }
      if (edit_token !== undefined) {
        if (!isUuid(edit_token)) {
          return res.status(400).json({ error: 'Invalid edit_token format' });
        }
        updates.edit_token = edit_token;
      } else if (statusUpper === 'REQUESTED_CHANGE') {
        // Rotate edit_token whenever changes are requested so stale tokens cannot be reused
        updates.edit_token = crypto.randomUUID();
      }

      const { data, error } = await supabase
        .from('submissions')
        .update(updates)
        .eq('submission_id', submissionId)
        .select();

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Submission not found' });
      }

      const updatedSubmission = data[0];

      if (statusUpper === 'REQUESTED_CHANGE') {
        sendRequestChangesEmail({
          toEmail: updatedSubmission.student_email,
          studentName: updatedSubmission.student_name,
          title: updatedSubmission.title,
          feedback: rejection_reason || updatedSubmission.rejection_reason,
          submissionId: updatedSubmission.submission_id,
          editToken: updatedSubmission.edit_token,
        }).catch((emailErr) => {
          console.error('Non-blocking error sending email:', emailErr.message || emailErr);
        });
      } else if (statusUpper === 'REJECTED') {
        sendRejectionEmail({
          toEmail: updatedSubmission.student_email,
          studentName: updatedSubmission.student_name,
          title: updatedSubmission.title,
          rejectionReason: rejection_reason || updatedSubmission.rejection_reason,
          isAutoRejected: false,
        }).catch((emailErr) => {
          console.error('Non-blocking error sending rejection email:', emailErr.message || emailErr);
        });
      }

      res.json({
        message: 'Submission status updated successfully',
        submission: updatedSubmission,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update submission status');
    }
  },

  // GET / (Admin protected)
  getAllSubmissions: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('submissions')
        .select('*')
        .order('submitted_at', { ascending: false });

      if (error) throw error;

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch submissions');
    }
  },

  // GET /approved (Public feed — never expose edit_token or private student identifiers!)
  getApprovedSubmissions: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('submissions')
        .select(PUBLIC_SUBMISSION_COLUMNS)
        .eq('status', 'APPROVED')
        .order('submitted_at', { ascending: false });

      if (error) throw error;

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch approved submissions');
    }
  },

  // DELETE /:submissionId (Admin protected)
  deleteSubmission: async (req, res) => {
    try {
      const { submissionId } = req.params;
      if (!isUuid(submissionId)) {
        return res.status(400).json({ error: 'Invalid submissionId format' });
      }

      const { data, error } = await supabase
        .from('submissions')
        .delete()
        .eq('submission_id', submissionId)
        .select('submission_id');

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Submission not found' });
      }

      res.json({
        message: 'Submission deleted successfully',
        deletedCount: data.length,
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete submission');
    }
  },

  // PATCH /:submissionId/:edit_token (Student revision with one-time edit token)
  editSubmissionByStudent: async (req, res) => {
    try {
      const { submissionId, edit_token } = req.params;
      if (!isUuid(submissionId) || !isUuid(edit_token)) {
        return res.status(400).json({ error: 'Invalid submission ID or edit token' });
      }

      const {
        student_name,
        student_class,
        student_urn,
        student_crn,
        student_email,
        title,
        description,
        body,
        image_url,
        tags,
      } = req.body;

      if (
        !isPlainString(student_name, { min: 1, max: 120 }) ||
        !isPlainString(student_class, { min: 1, max: 40 }) ||
        !student_urn ||
        !isPlainString(student_email, { min: 3, max: 254 }) ||
        !isPlainString(title, { min: 1, max: 240 }) ||
        !isPlainString(description, { min: 1, max: 1000 }) ||
        !isPlainString(body, { min: 1, max: 250000 })
      ) {
        return res.status(400).json({ error: 'Required fields are missing or exceed allowed length' });
      }

      if (image_url && !isSafeHttpUrl(image_url, { allowRelative: true })) {
        return res.status(400).json({ error: 'Invalid cover image URL' });
      }

      const emailCheck = await validateLegitEmail(student_email);
      if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.reason });
      }

      // Verify submission_id, edit_token, AND that revisions were actually requested
      const { data: existing, error: verifyError } = await supabase
        .from('submissions')
        .select('submission_id, status')
        .eq('submission_id', submissionId)
        .eq('edit_token', edit_token)
        .single();

      if (verifyError || !existing) {
        return res.status(404).json({ error: 'Invalid submission ID or edit token' });
      }

      if (existing.status !== 'REQUESTED_CHANGE') {
        return res.status(403).json({ error: 'This submission is no longer open for editing' });
      }

      // Rotate edit_token upon submission so the link cannot be replayed
      const { data, error } = await supabase
        .from('submissions')
        .update({
          student_name: student_name.trim(),
          student_class: student_class.trim(),
          student_urn,
          student_crn: student_crn || null,
          student_email: student_email.trim().toLowerCase(),
          title: title.trim(),
          description: description.trim(),
          body: sanitizeRichHtml(body),
          image_url: image_url ? image_url.trim() : null,
          tags: sanitizeTags(tags),
          status: 'PENDING',
          rejection_reason: null,
          reviewed_by: null,
          reviewed_at: null,
          edit_token: crypto.randomUUID(),
        })
        .eq('submission_id', submissionId)
        .select(PUBLIC_SUBMISSION_COLUMNS);

      if (error) throw error;

      res.json({
        message: 'Submission updated and resubmitted successfully',
        submission: data[0],
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update submission');
    }
  },

  // GET /:submissionId/:edit_token
  getSubmissionByEditToken: async (req, res) => {
    try {
      const { submissionId, edit_token } = req.params;
      if (!isUuid(submissionId) || !isUuid(edit_token)) {
        return res.status(400).json({ error: 'Invalid submission ID or edit token' });
      }

      const { data, error } = await supabase
        .from('submissions')
        .select(
          'submission_id, student_name, student_class, student_urn, student_crn, student_email, title, description, body, image_url, status, rejection_reason, tags, submitted_at'
        )
        .eq('submission_id', submissionId)
        .eq('edit_token', edit_token)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Submission not found or invalid token' });
      }

      if (data.status !== 'REQUESTED_CHANGE') {
        return res.status(403).json({ error: 'This edit link is no longer active' });
      }

      res.json(data);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch submission');
    }
  },

  // POST /validate-email
  validateEmail: async (req, res) => {
    try {
      const { email } = req.body;
      const result = await validateLegitEmail(email);
      if (!result.valid) {
        return res.status(400).json({ valid: false, error: result.reason });
      }
      res.json({ valid: true });
    } catch {
      res.status(500).json({ valid: false, error: 'Failed to validate email address' });
    }
  },
};

module.exports = submissionController;
