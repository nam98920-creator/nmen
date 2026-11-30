const express = require('express');
const {
  getCsrfToken,
  register,
  login,
  logout,
  getMe,
} = require('../controllers/authController');
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/csrf', getCsrfToken);
router.post('/register', verifyCsrf, register);
router.post('/login', verifyCsrf, login);
router.post('/logout', verifyCsrf, logout);
router.get('/me', protect, getMe);

module.exports = router;
