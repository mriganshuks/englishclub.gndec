const supabase = require('../config/supabase');
const { isPositiveIntId, sendSafeError } = require('../utils/security');

const isValidRating = (val) => {
  const n = Number(val);
  return Number.isInteger(n) && n >= 1 && n <= 5;
};

const feedbackController = {
  // POST /api/feedback - Submit feedback for an event
  submitFeedback: async (req, res) => {
    try {
      const {
        event_id,
        overall_rating,
        organization_rating,
        content_quality_rating,
        highlights,
        improvements,
        additional_comments,
        would_recommend,
      } = req.body;

      if (!event_id || !isPositiveIntId(event_id)) {
        return res.status(400).json({ error: 'Valid event_id is required' });
      }

      if (!isValidRating(overall_rating)) {
        return res.status(400).json({ error: 'overall_rating is required and must be an integer between 1 and 5' });
      }

      if (organization_rating !== undefined && organization_rating !== null && !isValidRating(organization_rating)) {
        return res.status(400).json({ error: 'organization_rating must be an integer between 1 and 5' });
      }

      if (content_quality_rating !== undefined && content_quality_rating !== null && !isValidRating(content_quality_rating)) {
        return res.status(400).json({ error: 'content_quality_rating must be an integer between 1 and 5' });
      }

      const { data, error } = await supabase
        .from('feedback')
        .insert([
          {
            event_id: Number(event_id),
            overall_rating: Number(overall_rating),
            organization_rating: organization_rating ? Number(organization_rating) : null,
            content_quality_rating: content_quality_rating ? Number(content_quality_rating) : null,
            highlights: typeof highlights === 'string' ? highlights.trim().slice(0, 2000) : null,
            improvements: typeof improvements === 'string' ? improvements.trim().slice(0, 2000) : null,
            additional_comments: typeof additional_comments === 'string' ? additional_comments.trim().slice(0, 2000) : null,
            would_recommend: would_recommend !== undefined ? Boolean(would_recommend) : true,
          },
        ])
        .select();

      if (error) throw error;

      res.status(201).json({
        message: 'Feedback submitted successfully',
        feedback: data[0],
      });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to submit feedback');
    }
  },

  // GET /api/feedback/event/:event_id - Admin-only feedback analytics and entries for an event
  getEventFeedback: async (req, res) => {
    try {
      const { event_id } = req.params;
      if (!isPositiveIntId(event_id)) {
        return res.status(400).json({ error: 'Invalid event_id format' });
      }

      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .eq('event_id', event_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const totalResponses = data.length;

      if (totalResponses === 0) {
        return res.json({
          totalResponses: 0,
          avgOverallRating: 0,
          avgOrganizationRating: 0,
          avgContentQualityRating: 0,
          recommendationRate: 0,
          feedbacks: [],
        });
      }

      const sumOverall = data.reduce((acc, curr) => acc + (curr.overall_rating || 0), 0);

      const orgRatings = data.filter((d) => d.organization_rating != null);
      const sumOrg = orgRatings.reduce((acc, curr) => acc + curr.organization_rating, 0);

      const contentRatings = data.filter((d) => d.content_quality_rating != null);
      const sumContent = contentRatings.reduce((acc, curr) => acc + curr.content_quality_rating, 0);

      const recommendedCount = data.filter((d) => d.would_recommend === true).length;

      const stats = {
        totalResponses,
        avgOverallRating: Number((sumOverall / totalResponses).toFixed(1)),
        avgOrganizationRating: orgRatings.length > 0 ? Number((sumOrg / orgRatings.length).toFixed(1)) : 0,
        avgContentQualityRating: contentRatings.length > 0 ? Number((sumContent / contentRatings.length).toFixed(1)) : 0,
        recommendationRate: Math.round((recommendedCount / totalResponses) * 100),
        feedbacks: data,
      };

      res.json(stats);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch event feedback');
    }
  },
};

module.exports = feedbackController;
