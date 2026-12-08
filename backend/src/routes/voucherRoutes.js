const express = require('express');
const {
  getPublicVouchers,
  applyVoucher,
  adminGetVouchers,
  adminCreateVoucher,
  adminUpdateVoucher,
  adminUpdateVoucherStatus,
  adminDeleteVoucher,
} = require('../controllers/voucherController');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/vouchers/public', getPublicVouchers);
router.post('/vouchers/apply', protect, verifyCsrf, applyVoucher);

router.get('/admin/vouchers', protectAdmin, requireAdmin, adminGetVouchers);
router.post('/admin/vouchers', protectAdmin, requireAdmin, verifyCsrf, adminCreateVoucher);
router.put('/admin/vouchers/:id', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVoucher);
router.patch('/admin/vouchers/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateVoucherStatus);
router.delete('/admin/vouchers/:id', protectAdmin, requireAdmin, verifyCsrf, adminDeleteVoucher);

module.exports = router;
