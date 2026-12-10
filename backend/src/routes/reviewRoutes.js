/**
 * @file reviewRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Đánh giá Sản phẩm (`/api/reviews/*`, `/api/admin/reviews/*`)
 *
 * Vai trò:
 * - Hiển thị danh sách đánh giá hợp lệ (`visible`) theo sản phẩm trên Storefront và cho phép khách đã mua hàng gửi đánh giá.
 * - Cho phép Admin kiểm duyệt (ẩn/hiện hoặc xóa) các đánh giá trong trang quản trị.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getProductReviews,
  createReview,
  adminGetReviews,
  adminUpdateReviewStatus,
  adminDeleteReview,
} = require('../controllers/reviewController');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// === Nhóm API Storefront ===
// GET /api/reviews/product/:productId — Lấy danh sách đánh giá công khai & điểm sao trung bình của sản phẩm | Quyền: Public | Middleware: Không
router.get('/reviews/product/:productId', getProductReviews);
// POST /api/reviews — Khách hàng gửi đánh giá cho sản phẩm đã mua (đơn hàng phải `completed`) | Quyền: Customer | Middleware: protect, verifyCsrf
router.post('/reviews', protect, verifyCsrf, createReview);

// === Nhóm API Quản trị viên (Admin) ===
// GET /api/admin/reviews — Lấy danh sách toàn bộ đánh giá để kiểm duyệt | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/reviews', protectAdmin, requireAdmin, adminGetReviews);
// PATCH /api/admin/reviews/:id/status — Ẩn/hiện đánh giá (`visible` / `hidden`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/reviews/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateReviewStatus);
// DELETE /api/admin/reviews/:id — Xóa đánh giá vi phạm | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/reviews/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteReview);

module.exports = router;
