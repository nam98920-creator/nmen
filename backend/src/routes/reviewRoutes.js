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

router.get('/reviews/product/:productId', getProductReviews);
router.post('/reviews', protect, verifyCsrf, createReview);

router.get('/admin/reviews', protectAdmin, requireAdmin, adminGetReviews);
router.patch('/admin/reviews/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateReviewStatus);
router.delete('/admin/reviews/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteReview);

module.exports = router;
