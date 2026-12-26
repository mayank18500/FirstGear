const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/apiResponse');

const createLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      return sendError(res, {
        statusCode: 429,
        code: 'TOO_MANY_REQUESTS',
        message,
      });
    },
  });

const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Too many requests from this IP. Please try again later.',
});

// Stricter limiter for login & registration brute-force protection
const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

// Higher allowance for silent refresh calls across reloads/tabs
const refreshLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: 'Too many session refresh requests. Please sign in again.',
});

module.exports = {
  apiLimiter,
  authLimiter,
  refreshLimiter,
};
