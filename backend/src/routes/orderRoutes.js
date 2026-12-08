const express = require('express');
const {
  createOrder,
  getMyOrders,
  getMyOrderById,
  cancelMyOrder,
  adminGetOrders,
  adminGetOrderById,
  adminUpdateOrderStatus,
  adminUpdatePaymentStatus,
} = require('../controllers/orderController');
const { protect, protectAdmin, verifyCsrf } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

// Khách hàng
router.post('/orders', protect, verifyCsrf, createOrder);
router.get('/orders/my', protect, getMyOrders);
router.get('/orders/:id', protect, getMyOrderById);
router.patch('/orders/:id/cancel', protect, verifyCsrf, cancelMyOrder);

// Quản trị viên
router.get('/admin/orders', protectAdmin, requireAdmin, adminGetOrders);
router.get('/admin/orders/:id', protectAdmin, requireAdmin, adminGetOrderById);
router.patch('/admin/orders/:id/status', protectAdmin, requireAdmin, verifyCsrf, adminUpdateOrderStatus);
router.patch('/admin/orders/:id/payment', protectAdmin, requireAdmin, verifyCsrf, adminUpdatePaymentStatus);

module.exports = router;
