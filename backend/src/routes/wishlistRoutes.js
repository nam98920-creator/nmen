/**
 * @file wishlistRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Danh sách Sản phẩm Yêu thích (`/api/wishlist/*`)
 *
 * Vai trò:
 * - Quản lý danh sách sản phẩm yêu thích (Wishlist) của khách hàng đã đăng nhập.
 * - Hỗ trợ xem danh sách, bật/tắt yêu thích (toggle) và xóa khỏi danh sách yêu thích.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getWishlist,
  toggleWishlist,
  removeWishlist,
} = require('../controllers/wishlistController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');

const router = express.Router();

// GET /api/wishlist — Lấy danh sách sản phẩm yêu thích của khách hàng hiện tại | Quyền: Customer | Middleware: protect
router.get('/wishlist', protect, getWishlist);
// POST /api/wishlist/:productId — Thêm hoặc bỏ yêu thích 1 sản phẩm (toggle) | Quyền: Customer | Middleware: protect, verifyCsrf
router.post('/wishlist/:productId', protect, verifyCsrf, toggleWishlist);
// DELETE /api/wishlist/:productId — Xóa 1 sản phẩm khỏi danh sách yêu thích | Quyền: Customer | Middleware: protect, verifyCsrf
router.delete('/wishlist/:productId', protect, verifyCsrf, removeWishlist);

module.exports = router;
