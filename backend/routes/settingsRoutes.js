const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settingsController');
const { verifyToken, allowRoles } = require('../middleware/authMiddleware');

// GET settings (Public)
router.get('/', settingsController.getSettings);

// POST settings (Explicit allowlist: ADMIN and MANAGER only)
router.post('/', verifyToken, allowRoles('ADMIN', 'MANAGER'), settingsController.updateSettings);

module.exports = router;
