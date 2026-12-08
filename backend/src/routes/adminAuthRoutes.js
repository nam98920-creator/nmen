const express = require('express');
const {
  adminLogin,
  adminLogout,
  adminGetMe,
} = require('../controllers/authController');
const { protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Cụm API xác thực riêng cho Quản trị viên (dùng cookie nmen_admin_token, độc lập với Khách hàng)
router.post('/admin/auth/login', verifyCsrf, adminLogin);
router.post('/admin/auth/logout', verifyCsrf, adminLogout);
router.get('/admin/auth/me', protectAdmin, requireAdmin, adminGetMe);

module.exports = router;
