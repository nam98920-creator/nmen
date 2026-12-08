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
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Tài khoản & Thông báo cá nhân
router.put('/profile', protect, verifyCsrf, updateProfile);
router.patch('/profile/password', protect, verifyCsrf, changePassword);
router.get('/notifications', protect, getMyNotifications);
router.patch('/notifications/read-all', protect, verifyCsrf, markAllNotificationsRead);
router.patch('/notifications/:id/read', protect, verifyCsrf, markNotificationRead);

// Quản trị người dùng
router.get('/admin/users', protectAdmin, requireAdmin, adminGetUsers);
router.post('/admin/users', protectAdmin, requireAdmin, verifyCsrf, adminCreateUser);
router.patch('/admin/users/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateUserStatus);
router.patch('/admin/users/:id/role', protectAdmin, requireAdmin, verifyCsrf, adminUpdateUserRole);

module.exports = router;
