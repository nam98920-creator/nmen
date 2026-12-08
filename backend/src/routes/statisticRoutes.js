const express = require('express');
const { getAdminStatistics } = require('../controllers/statisticController');
const { protectAdmin } = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/roleMiddleware');

const router = express.Router();

router.get('/admin/statistics', protectAdmin, requireAdmin, getAdminStatistics);

module.exports = router;
