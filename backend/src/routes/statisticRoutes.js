/**
 * @file statisticRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Thống kê & Báo cáo Dashboard (`/api/admin/statistics`)
 *
 * Vai trò:
 * - Cung cấp số liệu tổng hợp doanh thu, đơn hàng, khách hàng, sản phẩm bán chạy cho trang Dashboard Admin.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const { getAdminStatistics } = require('../controllers/statisticController');
const { protectAdmin } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// GET /api/admin/statistics — Thống kê tổng quan & biểu đồ doanh thu cho Dashboard Quản trị | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/statistics', protectAdmin, requireAdmin, getAdminStatistics);

module.exports = router;
