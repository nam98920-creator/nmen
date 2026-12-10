/**
 * @file adminAuthRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Xác thực Quản trị viên (`/api/admin/auth/*`)
 *
 * Vai trò:
 * - Định nghĩa các endpoint đăng nhập, đăng xuất và lấy thông tin phiên Quản trị viên.
 * - Phiên Admin sử dụng HttpOnly Cookie riêng `nmen_admin_token` (Path=/api/admin, scope='admin'),
 *   tách biệt hoàn toàn với phiên Khách hàng (`nmen_token`) để tránh xung đột khi mở cả Storefront và Admin trên cùng trình duyệt.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  adminLogin,
  adminLogout,
  adminGetMe,
} = require('../controllers/authController');
const { protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Cụm API xác thực riêng cho Quản trị viên (dùng cookie nmen_admin_token, độc lập với Khách hàng)
// POST /api/admin/auth/login — Đăng nhập cổng Quản trị viên | Quyền: Public (chỉ tài khoản role='admin' hợp lệ mới cấp cookie) | Middleware: verifyCsrf
router.post('/admin/auth/login', verifyCsrf, adminLogin);
// POST /api/admin/auth/logout — Đăng xuất cổng Quản trị viên (xóa cookie nmen_admin_token) | Quyền: Public (phiên Admin) | Middleware: verifyCsrf
router.post('/admin/auth/logout', verifyCsrf, adminLogout);
// GET /api/admin/auth/me — Lấy thông tin tài khoản Admin đang đăng nhập | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/auth/me', protectAdmin, requireAdmin, adminGetMe);

module.exports = router;
