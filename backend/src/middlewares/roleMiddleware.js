/**
 * @file roleMiddleware.js
 * @module Middleware (Phân quyền theo vai trò — RBAC)
 *
 * Vai trò:
 * - Cung cấp middleware `requireAdmin` đặt ngay sau `protectAdmin` trên các route `/api/admin/*`
 *   để đảm bảo chỉ tài khoản có `role === 'admin'` mới được phép thực thi nghiệp vụ quản trị.
 */

/**
 * Kiểm tra quyền Quản trị viên (RBAC) sau bước xác thực JWT.
 * Nếu `req.user` chưa được gắn hoặc vai trò khác `'admin'`, trả về HTTP 403 Forbidden.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền thực hiện chức năng quản trị này',
    });
  }
  next();
}

module.exports = { requireAdmin };
