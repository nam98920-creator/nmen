/**
 * @file contentRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Nội dung & CMS (`/api/banners`, `/api/posts`, `/api/contacts`, `/api/admin/*`)
 *
 * Vai trò:
 * - Phục vụ dữ liệu Banner, Bài viết/Tin tức và tiếp nhận Liên hệ khách hàng trên Storefront.
 * - Cung cấp chức năng quản trị CMS (CRUD Banner, CRUD Post, xem & phản hồi Contact) cho Admin.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getBanners,
  adminGetBanners,
  adminCreateBanner,
  adminUpdateBanner,
  adminDeleteBanner,
  getPosts,
  getPostBySlug,
  adminGetPosts,
  adminCreatePost,
  adminUpdatePost,
  adminDeletePost,
  createContact,
  adminGetContacts,
  adminReplyContact,
} = require('../controllers/contentController');
const { protectAdmin, optionalAuth, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Storefront
// GET /api/banners — Lấy danh sách banner đang hoạt động cho Storefront | Quyền: Public | Middleware: Không
router.get('/banners', getBanners);
// GET /api/posts — Lấy danh sách bài viết đã xuất bản (`published`) | Quyền: Public | Middleware: Không
router.get('/posts', getPosts);
// GET /api/posts/:slug — Xem chi tiết bài viết theo `slug` (tăng lượt xem `view_count`) | Quyền: Public | Middleware: Không
router.get('/posts/:slug', getPostBySlug);
// POST /api/contacts — Gửi biểu mẫu liên hệ (tự động gắn `user_id` nếu đã đăng nhập) | Quyền: Public (tùy chọn phiên Customer) | Middleware: optionalAuth, verifyCsrf
router.post('/contacts', optionalAuth, verifyCsrf, createContact);

// Admin CMS
// GET /api/admin/banners — Lấy toàn bộ banner để quản lý | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/banners', protectAdmin, requireAdmin, adminGetBanners);
// POST /api/admin/banners — Tạo banner mới | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/banners', protectAdmin, requireAdmin, verifyCsrf, adminCreateBanner);
// PUT /api/admin/banners/:id — Cập nhật banner theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/banners/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateBanner);
// DELETE /api/admin/banners/:id — Xóa banner theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/banners/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteBanner);

// GET /api/admin/posts — Lấy danh sách bài viết (cả `published` và `draft`) | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/posts', protectAdmin, requireAdmin, adminGetPosts);
// POST /api/admin/posts — Tạo bài viết mới | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/posts', protectAdmin, requireAdmin, verifyCsrf, adminCreatePost);
// PUT /api/admin/posts/:id — Cập nhật bài viết theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/posts/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdatePost);
// DELETE /api/admin/posts/:id — Xóa bài viết theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/posts/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeletePost);

// GET /api/admin/contacts — Lấy danh sách liên hệ gửi từ khách hàng | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/contacts', protectAdmin, requireAdmin, adminGetContacts);
// PATCH /api/admin/contacts/:id — Phản hồi và cập nhật trạng thái xử lý liên hệ | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.patch('/admin/contacts/:id', protectAdmin, requireAdmin, verifyCsrf, adminReplyContact);

module.exports = router;
