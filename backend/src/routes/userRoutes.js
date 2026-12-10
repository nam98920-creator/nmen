/**
 * @file userRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Hồ sơ Cá nhân, Thông báo & Quản trị Người dùng (`/api/profile`, `/api/notifications`, `/api/admin/users`)
 *
 * Vai trò:
 * - Cho phép Khách hàng cập nhật thông tin cá nhân, đổi mật khẩu và đọc thông báo đơn hàng.
 * - Cho phép Admin quản lý danh sách người dùng, tạo tài khoản mới, khóa/mở khóa (`status`) và phân quyền (`role`).
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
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
// PUT /api/profile — Cập nhật thông tin hồ sơ cá nhân của chính khách hàng | Quyền: Customer | Middleware: protect, verifyCsrf
router.put('/profile', protect, verifyCsrf, updateProfile);
// PATCH /api/profile/password — Đổi mật khẩu (yêu cầu mật khẩu cũ đúng) | Quyền: Customer | Middleware: protect, verifyCsrf
router.patch('/profile/password', protect, verifyCsrf, changePassword);
// GET /api/notifications — Lấy danh sách thông báo cá nhân & số thông báo chưa đọc | Quyền: Customer | Middleware: protect
router.get('/notifications', protect, getMyNotifications);
// PATCH /api/notifications/read-all — Đánh dấu toàn bộ thông báo của bản thân là đã đọc | Quyền: Customer | Middleware: protect, verifyCsrf
router.patch('/notifications/read-all', protect, verifyCsrf, markAllNotificationsRead);
// PATCH /api/notifications/:id/read — Đánh dấu 1 thông báo cụ thể đã đọc | Quyền: Customer | Middleware: protect, verifyCsrf
router.patch('/notifications/:id/read', protect, verifyCsrf, markNotificationRead);

// Quản trị người dùng
// GET /api/admin/users — Lấy danh sách tài khoản người dùng (có tìm kiếm/lọc role & status) | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/users', protectAdmin, requireAdmin, adminGetUsers);
// POST /api/admin/users — Tạo tài khoản người dùng/admin mới từ trang quản trị | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/users', protectAdmin, requireAdmin, verifyCsrf, adminCreateUser);
// PATCH /api/admin/users/:id/status — Khóa hoặc mở khóa tài khoản (`active` / `locked`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/users/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateUserStatus);
// PATCH /api/admin/users/:id/role — Thay đổi vai trò tài khoản (`customer` / `admin`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/users/:id/role', protectAdmin, requireAdmin, verifyCsrf, adminUpdateUserRole);

module.exports = router;
