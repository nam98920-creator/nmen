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
const { protect, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/vouchers/public', getPublicVouchers);
router.post('/vouchers/apply', protect, verifyCsrf, applyVoucher);

router.get('/admin/vouchers', protect, requireAdmin, adminGetVouchers);
router.post('/admin/vouchers', protect, requireAdmin, verifyCsrf, adminCreateVoucher);
router.put('/admin/vouchers/:id', protect, requireAdmin, verifyCsrf, adminUpdateVoucher);
router.patch('/admin/vouchers/:id/status', protect, requireAdmin, verifyCsrf, adminUpdateVoucherStatus);
router.delete('/admin/vouchers/:id', protect, requireAdmin, verifyCsrf, adminDeleteVoucher);

module.exports = router;
