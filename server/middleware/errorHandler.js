const env = require('../config/env');
const { sendError } = require('../utils/apiResponse');

const notFoundHandler = (req, res) => {
  return sendError(res, {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  const message =
    statusCode === 500 && env.nodeEnv === 'production'
      ? 'An unexpected error occurred'
      : err.message || 'Internal server error';

  if (env.nodeEnv !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.originalUrl} ->`, err.message);
  }

  return sendError(res, {
    statusCode,
    code,
    message,
    ...(env.nodeEnv === 'development' && statusCode === 500 ? { details: err.stack } : {}),
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
