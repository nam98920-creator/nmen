/**
 * @file authRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Xác thực Khách hàng & CSRF (`/api/auth/*`)
 *
 * Vai trò:
 * - Cung cấp endpoint cấp CSRF token (`nmen_csrf`) phục vụ cơ chế Double Submit Cookie.
 * - Xử lý đăng ký, đăng nhập, đăng xuất và kiểm tra phiên đăng nhập của Khách hàng trên Storefront (`nmen_token`).
 * - Lưu ý: Route này được mount tại `/api/auth` trong `server.js`.
 */
const express = require('express');
const {
  getCsrfToken,
  register,
  login,
  logout,
  getMe,
} = require('../controllers/authController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');

const router = express.Router();

// GET /api/auth/csrf — Khởi tạo/lấy CSRF token (gắn cookie `nmen_csrf` và trả về client) | Quyền: Public | Middleware: Không
router.get('/csrf', getCsrfToken);
// POST /api/auth/register — Đăng ký tài khoản khách hàng mới | Quyền: Public | Middleware: verifyCsrf
router.post('/register', verifyCsrf, register);
// POST /api/auth/login — Đăng nhập tài khoản Storefront (cấp HttpOnly cookie `nmen_token`) | Quyền: Public | Middleware: verifyCsrf
router.post('/login', verifyCsrf, login);
// POST /api/auth/logout — Đăng xuất tài khoản Storefront (xóa cookie `nmen_token`) | Quyền: Public | Middleware: verifyCsrf
router.post('/logout', verifyCsrf, logout);
// GET /api/auth/me — Lấy thông tin hồ sơ người dùng hiện tại từ JWT | Quyền: Customer | Middleware: protect
router.get('/me', protect, getMe);

module.exports = router;
