const express = require('express');
const analyticsController = require('../controllers/analytics.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Analytics & exportable reports strictly ADMIN only
router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', analyticsController.getDashboard);
router.get('/export', analyticsController.exportReport);

module.exports = router;
