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

router.get('/categories', getCategories);
router.get('/categories/:slug', getCategoryBySlug);

router.get('/admin/categories', protectAdmin, requireAdmin, adminGetCategories);
router.post('/admin/categories', protectAdmin, requireAdmin, verifyCsrf, adminCreateCategory);
router.put('/admin/categories/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateCategory);
router.delete('/admin/categories/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteCategory);

module.exports = router;
