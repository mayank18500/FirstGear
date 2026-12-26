const env = require('../config/env');
const { sendError } = require('../utils/apiResponse');
const { isTransientConnectionError } = require('../utils/dbRetry');

const notFoundHandler = (req, res) => {
  return sendError(res, {
    statusCode: 404,
    code: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || err.status || 500;
  let code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  let message =
    statusCode === 500 && env.nodeEnv === 'production'
      ? 'An unexpected error occurred'
      : err.message || 'Internal server error';
  let details = err.details || null;

  // Map common Prisma known request errors cleanly
  if (err && err.code === 'P2002') {
    statusCode = 409;
    code = 'DUPLICATE_ENTRY';
    message = 'A record with the provided unique value already exists.';
  } else if (err && err.code === 'P2025') {
    statusCode = 404;
    code = 'NOT_FOUND';
    message = 'Requested record was not found.';
  } else if (err && err.code === 'P2003') {
    statusCode = 400;
    code = 'INVALID_REFERENCE';
    message = 'Referenced record does not exist.';
  } else if (isTransientConnectionError(err)) {
    statusCode = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'Database is waking up or temporarily unreachable. Please retry in a moment.';
  } else if (
    err &&
    typeof err.message === 'string' &&
    (err.message.includes('lessons_no_instructor_overlap') ||
      err.message.includes('lessons_no_vehicle_overlap') ||
      err.message.includes('23P01'))
  ) {
    statusCode = 409;
    code = 'SLOT_CONFLICT';
    message = err.message.includes('lessons_no_instructor_overlap')
      ? 'This instructor already has a lesson overlapping the selected time slot.'
      : 'This vehicle is already booked during the selected time slot.';
  }

  if (env.nodeEnv !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.originalUrl} ->`, err.message);
  }

  return sendError(res, {
    statusCode,
    code,
    message,
    ...(details
      ? { details }
      : env.nodeEnv === 'development' && statusCode === 500
        ? { details: err.stack }
        : {}),
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
