/**
 * @file orderRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Đặt hàng, Thanh toán & Quản lý Đơn hàng (`/api/orders/*`, `/api/admin/orders/*`)
 *
 * Vai trò:
 * - Xử lý luồng đặt hàng (tính giá từ DB, trừ tồn kho nguyên tử, áp voucher, tạo Payment & Notification),
 *   xem lịch sử đơn hàng và hủy đơn của Khách hàng.
 * - Cung cấp màn hình điều phối đơn hàng và cập nhật trạng thái đơn / trạng thái thanh toán cho Admin.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  createOrder,
  getMyOrders,
  getMyOrderById,
  cancelMyOrder,
  adminGetOrders,
  adminGetOrderById,
  adminUpdateOrderStatus,
  adminUpdatePaymentStatus,
} = require('../controllers/orderController');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Khách hàng
// POST /api/orders — Tạo đơn hàng mới (Checkout) | Quyền: Customer | Middleware: protect, verifyCsrf
router.post('/orders', protect, verifyCsrf, createOrder);
// GET /api/orders/my — Lấy danh sách đơn hàng của chính khách hàng đang đăng nhập | Quyền: Customer | Middleware: protect
router.get('/orders/my', protect, getMyOrders);
// GET /api/orders/:id — Xem chi tiết 1 đơn hàng thuộc sở hữu của khách hàng (chống IDOR) | Quyền: Customer | Middleware: protect
router.get('/orders/:id', protect, getMyOrderById);
// PATCH /api/orders/:id/cancel — Khách hàng hủy đơn đang ở trạng thái chờ/chưa giao (hoàn tồn kho) | Quyền: Customer | Middleware: protect, verifyCsrf
router.patch('/orders/:id/cancel', protect, verifyCsrf, cancelMyOrder);

// Quản trị viên
// GET /api/admin/orders — Lấy danh sách toàn bộ đơn hàng kèm lọc trạng thái/tìm kiếm/phân trang | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/orders', protectAdmin, requireAdmin, adminGetOrders);
// GET /api/admin/orders/:id — Xem chi tiết đơn hàng, các dòng OrderDetail và Payment | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/orders/:id', protectAdmin, requireAdmin, adminGetOrderById);
// PATCH /api/admin/orders/:id/status — Cập nhật trạng thái đơn hàng theo quy trình chuyển trạng thái hợp lệ | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/orders/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateOrderStatus);
// PATCH /api/admin/orders/:id/payment — Xác nhận/cập nhật trạng thái thanh toán (`paid`, `unpaid`, `failed`, `refunded`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/orders/:id/payment', protectAdmin, requireAdmin, verifyCsrf, adminUpdatePaymentStatus);

module.exports = router;
