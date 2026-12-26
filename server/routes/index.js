const express = require('express');
const healthRoutes = require('./health.routes');
const { sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', (req, res) => {
  return sendSuccess(res, {
    message: 'Welcome to the FirstGear Driving School Management API',
    data: {
      name: 'FirstGear API',
      version: '1.0.0',
      healthEndpoint: '/api/health',
    },
  });
});

router.use('/health', healthRoutes);

module.exports = router;
