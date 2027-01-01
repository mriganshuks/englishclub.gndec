const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');
const { verifyToken, requirePermission } = require('../middleware/authMiddleware');
const { publicWriteLimiter } = require('../middleware/securityMiddleware');

// Submit feedback for an event (Public, rate limited)
router.post('/', publicWriteLimiter, feedbackController.submitFeedback);

// Get feedback & statistics for an event (Protected: requires READ_EVENTS permission)
router.get('/event/:event_id', verifyToken, requirePermission('READ_EVENTS'), feedbackController.getEventFeedback);

module.exports = router;
