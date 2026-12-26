const prisma = require('../config/prisma');
const { verifyAccessToken } = require('../utils/token');
const { sendError } = require('../utils/apiResponse');
const { withDbRetry } = require('../utils/dbRetry');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Authentication token is missing.',
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      const expired = err && err.name === 'TokenExpiredError';
      return sendError(res, {
        statusCode: 401,
        code: expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
        message: expired ? 'Access token expired.' : 'Invalid authentication token.',
      });
    }

    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          role: {
            select: {
              id: true,
              name: true,
            },
          },
          learner: { select: { id: true, learnerCode: true, status: true } },
          instructor: { select: { id: true, employeeCode: true, isActive: true } },
          staff: { select: { id: true, employeeCode: true, designation: true } },
        },
      })
    );

    if (!user || !user.isActive) {
      return sendError(res, {
        statusCode: 401,
        code: 'ACCOUNT_DISABLED',
        message: 'Account not found or deactivated.',
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
};

const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !req.user.role) {
    return sendError(res, {
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required.',
    });
  }

  if (!allowedRoles.includes(req.user.role.name)) {
    return sendError(res, {
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission to access this resource.',
    });
  }

  return next();
};

module.exports = {
  authenticate,
  authorize,
};
