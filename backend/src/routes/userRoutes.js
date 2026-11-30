const express = require('express');
const {
  updateProfile,
  changePassword,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  adminGetUsers,
  adminCreateUser,
  adminUpdateUserStatus,
  adminUpdateUserRole,
} = require('../controllers/userController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Tài khoản & Thông báo cá nhân
router.put('/profile', protect, verifyCsrf, updateProfile);
router.patch('/profile/password', protect, verifyCsrf, changePassword);
router.get('/notifications', protect, getMyNotifications);
router.patch('/notifications/read-all', protect, verifyCsrf, markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, verifyCsrf, markNotificationRead);

// Quản trị người dùng
router.get('/admin/users', protect, requireAdmin, adminGetUsers);
router.post('/admin/users', protect, requireAdmin, verifyCsrf, adminCreateUser);
router.patch('/admin/users/:id/status', protect, requireAdmin, verifyCsrf, adminUpdateUserStatus);
router.patch('/admin/users/:id/role', protect, requireAdmin, verifyCsrf, adminUpdateUserRole);

module.exports = router;
