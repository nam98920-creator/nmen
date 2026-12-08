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
router.get('/products', getProducts);
router.get('/products/featured', getFeaturedProducts);
router.get('/products/filters', getProductFilters);
router.post('/products/validate-cart', verifyCsrf, validateCart);
router.post('/cart/validate', verifyCsrf, validateCart);
router.get('/products/:slug', getProductBySlug);

// Admin
router.get('/admin/products', protectAdmin, requireAdmin, adminGetProducts);
router.get('/admin/products/:id', protectAdmin, requireAdmin, adminGetProductById);
router.post('/admin/products', protectAdmin, requireAdmin, verifyCsrf, adminCreateProduct);
router.put('/admin/products/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateProduct);
router.delete('/admin/products/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteProduct);

router.post('/admin/products/:id/variants', protectAdmin, requireAdmin, verifyCsrf, adminAddVariant);
router.put('/admin/products/:id/variants/:variantId', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVariant);
router.delete('/admin/products/:id/variants/:variantId', protectAdmin, requireAdmin, verifyCsrf, adminDeleteVariant);

module.exports = router;
