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
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Storefront
router.get('/products', getProducts);
router.get('/products/featured', getFeaturedProducts);
router.get('/products/filters', getProductFilters);
router.post('/products/validate-cart', verifyCsrf, validateCart);
router.post('/cart/validate', verifyCsrf, validateCart);
router.get('/products/:slug', getProductBySlug);

// Admin
router.get('/admin/products', protect, requireAdmin, adminGetProducts);
router.get('/admin/products/:id', protect, requireAdmin, adminGetProductById);
router.post('/admin/products', protect, requireAdmin, verifyCsrf, adminCreateProduct);
router.put('/admin/products/:id', protect, requireAdmin, verifyCsrf, adminUpdateProduct);
router.delete('/admin/products/:id', protect, requireAdmin, verifyCsrf, adminDeleteProduct);

router.post('/admin/products/:id/variants', protect, requireAdmin, verifyCsrf, adminAddVariant);
router.put('/admin/products/:id/variants/:variantId', protect, requireAdmin, verifyCsrf, adminUpdateVariant);
router.delete('/admin/products/:id/variants/:variantId', protect, requireAdmin, verifyCsrf, adminDeleteVariant);

module.exports = router;
