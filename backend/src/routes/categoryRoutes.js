const express = require('express');
const {
  getCategories,
  getCategoryBySlug,
  adminGetCategories,
  adminCreateCategory,
  adminUpdateCategory,
  adminDeleteCategory,
} = require('../controllers/categoryController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/categories', getCategories);
router.get('/categories/:slug', getCategoryBySlug);

router.get('/admin/categories', protect, requireAdmin, adminGetCategories);
router.post('/admin/categories', protect, requireAdmin, verifyCsrf, adminCreateCategory);
router.put('/admin/categories/:id', protect, requireAdmin, verifyCsrf, adminUpdateCategory);
router.delete('/admin/categories/:id', protect, requireAdmin, verifyCsrf, adminDeleteCategory);

module.exports = router;
