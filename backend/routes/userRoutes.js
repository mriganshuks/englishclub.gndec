const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { verifyToken, allowRoles, allowAdminOrSelf } = require('../middleware/authMiddleware');
const { loginRateLimiter, refreshRateLimiter } = require('../middleware/securityMiddleware');

// Public route: Login (rate limited + account lockout protected)
// Path: /api/user/login
router.post('/login', loginRateLimiter, userController.login);

// Public route: Refresh access token using rotating refresh token
// Path: /api/user/refresh
router.post('/refresh', refreshRateLimiter, userController.refreshSession);

// Logout (revokes access + refresh tokens and clears cookies)
// Path: /api/user/logout
router.post('/logout', userController.logout);

// Protected route: Get current user session
// Path: /api/user/me
router.get('/me', verifyToken, userController.getMe);

// Protected route: DELETE multiple users (ADMIN only)
// Path: /api/user/deleteMultiple
router.delete('/deleteMultiple', verifyToken, allowRoles('ADMIN'), userController.deleteMultipleUsers);

// Protected route: GET all users (ADMIN only)
// Path: /api/user/:user_id/getUsers
router.get('/:user_id/getUsers', verifyToken, allowRoles('ADMIN'), userController.getUsers);

// Protected route: POST create user (ADMIN only)
// Path: /api/user/:user_id/createUser
router.post('/:user_id/createUser', verifyToken, allowRoles('ADMIN'), userController.createUser);

// Protected route: PATCH update user details (ADMIN or own profile username)
// Path: /api/user/:user_id/updateUser
router.patch('/:user_id/updateUser', verifyToken, allowAdminOrSelf, userController.updateUser);

// Protected route: PATCH update user password (ADMIN or own password)
// Path: /api/user/:user_id/updatePassword
router.patch('/:user_id/updatePassword', verifyToken, allowAdminOrSelf, userController.updatePassword);

// Protected route: GET user and member details by member_id (ADMIN only)
// Path: /api/user/:member_id/getUserByMemberId
router.get('/:member_id/getUserByMemberId', verifyToken, allowRoles('ADMIN'), userController.getUserByMemberId);

// Protected route: DELETE multiple users (ADMIN only)
// Path: /api/user/:user_id/deleteMultipleUsers
router.delete('/:user_id/deleteMultipleUsers', verifyToken, allowRoles('ADMIN'), userController.deleteMultipleUsers);

// Protected route: GET specific user (ADMIN or own profile)
// Path: /api/user/:user_id
router.get('/:user_id', verifyToken, allowAdminOrSelf, userController.getUserById);

// Protected route: DELETE user (ADMIN only)
// Path: /api/user/:user_id
router.delete('/:user_id', verifyToken, allowRoles('ADMIN'), userController.deleteUser);

module.exports = router;
