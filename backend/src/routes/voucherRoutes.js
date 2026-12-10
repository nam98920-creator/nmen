/**
 * @file voucherRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Mã giảm giá / Voucher (`/api/vouchers/*`, `/api/admin/vouchers/*`)
 *
 * Vai trò:
 * - Cho phép Khách hàng xem các mã giảm giá công khai còn hiệu lực và kiểm tra/áp dụng mã tại trang thanh toán.
 * - Cho phép Admin tạo, chỉnh sửa, bật/tắt trạng thái và xóa Voucher.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getPublicVouchers,
  applyVoucher,
  adminGetVouchers,
  adminCreateVoucher,
  adminUpdateVoucher,
  adminUpdateVoucherStatus,
  adminDeleteVoucher,
} = require('../controllers/voucherController');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// === Nhóm API Storefront ===
// GET /api/vouchers/public — Lấy danh sách voucher công khai đang `active` và còn hạn/lượt sử dụng | Quyền: Public | Middleware: Không
router.get('/vouchers/public', getPublicVouchers);
// POST /api/vouchers/apply — Kiểm tra hợp lệ và tính thử số tiền giảm của mã voucher theo giá trị đơn hàng | Quyền: Customer | Middleware: protect, verifyCsrf
router.post('/vouchers/apply', protect, verifyCsrf, applyVoucher);

// === Nhóm API Quản trị viên (Admin) ===
// GET /api/admin/vouchers — Lấy danh sách toàn bộ voucher trong hệ thống | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/vouchers', protectAdmin, requireAdmin, adminGetVouchers);
// POST /api/admin/vouchers — Tạo voucher mới | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/vouchers', protectAdmin, requireAdmin, verifyCsrf, adminCreateVoucher);
// PUT /api/admin/vouchers/:id — Cập nhật thông tin chi tiết voucher theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/vouchers/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVoucher);
// PATCH /api/admin/vouchers/:id/status — Cập nhật trạng thái voucher (`active`, `expired`, `disabled`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/vouchers/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVoucherStatus);
// DELETE /api/admin/vouchers/:id — Xóa voucher theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/vouchers/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteVoucher);

module.exports = router;
