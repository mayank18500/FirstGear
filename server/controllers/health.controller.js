const { getHealthStatus } = require('../services/health.service');
const { sendSuccess } = require('../utils/apiResponse');

const getHealth = async (req, res, next) => {
  try {
    const health = await getHealthStatus();
    const isHealthy = health.status === 'healthy';

    return sendSuccess(res, {
      statusCode: isHealthy ? 200 : 503,
      message: isHealthy
        ? 'API and database are healthy'
        : 'API is running, but database connection needs attention',
      data: health,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getHealth,
};
