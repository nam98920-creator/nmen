/**
 * @file productRoutes.js
 * @module Route (Định tuyến Express)
 * @apiGroup Cụm API Sản phẩm, Biến thể SKU & Kiểm tra Giỏ hàng (`/api/products/*`, `/api/admin/products/*`)
 *
 * Vai trò:
 * - Cung cấp API tìm kiếm, lọc, xem sản phẩm nổi bật, chi tiết sản phẩm theo `slug` và kiểm tra giỏ hàng từ DB.
 * - Cung cấp API quản trị sản phẩm và biến thể SKU (Size/Màu/Giá/Tồn kho) cho Admin.
 * - Gắn vào `server.js` dưới tiền tố `/api`.
 */
const express = require('express');
const {
  getProducts,
  getFeaturedProducts,
  getProductFilters,
  validateCart,
  getProductBySlug,
  adminGetProducts,
  adminGetProductById,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminAddVariant,
  adminUpdateVariant,
  adminDeleteVariant,
} = require('../controllers/productController');
const { protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Storefront
// GET /api/products — Lấy danh sách sản phẩm công khai (hỗ trợ tìm kiếm, lọc danh mục/giá/size/màu, phân trang) | Quyền: Public | Middleware: Không
router.get('/products', getProducts);
// GET /api/products/featured — Lấy danh sách sản phẩm nổi bật/bán chạy | Quyền: Public | Middleware: Không
router.get('/products/featured', getFeaturedProducts);
// GET /api/products/filters — Lấy tập giá trị bộ lọc (size, màu sắc, khoảng giá...) cho trang sản phẩm | Quyền: Public | Middleware: Không
router.get('/products/filters', getProductFilters);
// POST /api/products/validate-cart — Đối chiếu danh sách item trong giỏ hàng với giá & tồn kho thực tế từ DB | Quyền: Public | Middleware: verifyCsrf
router.post('/products/validate-cart', verifyCsrf, validateCart);
// POST /api/cart/validate — Alias tương thích kiểm tra giỏ hàng theo giá & tồn kho từ DB | Quyền: Public | Middleware: verifyCsrf
router.post('/cart/validate', verifyCsrf, validateCart);
// GET /api/products/:slug — Lấy chi tiết sản phẩm kèm các biến thể SKU theo `slug` | Quyền: Public | Middleware: Không
router.get('/products/:slug', getProductBySlug);

// Admin
// GET /api/admin/products — Lấy danh sách toàn bộ sản phẩm cho trang quản trị | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/products', protectAdmin, requireAdmin, adminGetProducts);
// GET /api/admin/products/:id — Lấy chi tiết sản phẩm và toàn bộ biến thể theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin
router.get('/admin/products/:id', protectAdmin, requireAdmin, adminGetProductById);
// POST /api/admin/products — Tạo mới sản phẩm (kèm danh sách biến thể ban đầu nếu có) | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/products', protectAdmin, requireAdmin, verifyCsrf, adminCreateProduct);
// PUT /api/admin/products/:id — Cập nhật thông tin sản phẩm theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/products/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateProduct);
// DELETE /api/admin/products/:id — Xóa hoặc ẩn sản phẩm theo ID | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/products/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteProduct);

// POST /api/admin/products/:id/variants — Thêm biến thể SKU mới cho sản phẩm | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.post('/admin/products/:id/variants', protectAdmin, requireAdmin, verifyCsrf, adminAddVariant);
// PUT /api/admin/products/:id/variants/:variantId — Cập nhật thông tin/giá/tồn kho biến thể | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.put('/admin/products/:id/variants/:variantId', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVariant);
// DELETE /api/admin/products/:id/variants/:variantId — Xóa biến thể của sản phẩm | Quyền: Admin | Middleware: protectAdmin, requireAdmin, verifyCsrf
router.delete('/admin/products/:id/variants/:variantId', protectAdmin, requireAdmin, verifyCsrf, adminDeleteVariant);

module.exports = router;
