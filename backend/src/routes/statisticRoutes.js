const express = require('express');
const { getAdminStatistics } = require('../controllers/statisticController');
const { protect } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/admin/statistics', protect, requireAdmin, getAdminStatistics);

module.exports = router;
