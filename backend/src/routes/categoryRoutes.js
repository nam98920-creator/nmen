/**
 * @file categoryRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Quản lý Danh mục Sản phẩm (`/api/categories`, `/api/admin/categories`)
 *
 * Vai trò:
 * - Cung cấp API đọc danh mục công khai cho Storefront (menu, trang chủ, lọc sản phẩm).
 * - Cung cấp API CRUD đầy đủ cho Admin quản lý danh mục (hỗ trợ danh mục cha - con).
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getCategories,
  getCategoryBySlug,
  adminGetCategories,
  adminCreateCategory,
  adminUpdateCategory,
  adminDeleteCategory,
} = require('../controllers/categoryController');
const { protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// === Nhóm API Storefront (Công khai) ===
// GET /api/categories — Lấy danh sách danh mục đang hoạt động (`active`) | Quyền: Public | Middleware: Không
router.get('/categories', getCategories);
// GET /api/categories/:slug — Lấy chi tiết danh mục theo `slug` | Quyền: Public | Middleware: Không
router.get('/categories/:slug', getCategoryBySlug);

// === Nhóm API Quản trị viên (Admin) ===
// GET /api/admin/categories — Lấy toàn bộ danh mục (kể cả `hidden`) kèm bộ lọc/tìm kiếm | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/categories', protectAdmin, requireAdmin, adminGetCategories);
// POST /api/admin/categories — Tạo danh mục sản phẩm mới | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/categories', protectAdmin, requireAdmin, verifyCsrf, adminCreateCategory);
// PUT /api/admin/categories/:id — Cập nhật thông tin danh mục theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/categories/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateCategory);
// DELETE /api/admin/categories/:id — Xóa danh mục theo ID (kiểm tra ràng buộc danh mục con/sản phẩm) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/categories/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteCategory);

module.exports = router;
