const express = require('express');
const {
  getWishlist,
  toggleWishlist,
  removeWishlist,
} = require('../controllers/wishlistController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/wishlist', protect, getWishlist);
router.post('/wishlist/:productId', protect, verifyCsrf, toggleWishlist);
router.delete('/wishlist/:productId', protect, verifyCsrf, removeWishlist);

module.exports = router;
