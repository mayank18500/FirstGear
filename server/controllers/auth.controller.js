const env = require('../config/env');
const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/apiResponse');
const { getRefreshCookieOptions, getClearRefreshCookieOptions } = require('../utils/token');

const getRequestMeta = (req) => ({
  userAgent: req.get('user-agent') || null,
  ipAddress: req.ip || null,
});

const register = async (req, res, next) => {
  try {
    const { user, accessToken, rawRefreshToken } = await authService.registerLearner({
      payload: req.body,
      ...getRequestMeta(req),
    });

    res.cookie(env.refreshCookieName, rawRefreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Learner account created successfully.',
      data: { user, accessToken },
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { user, accessToken, rawRefreshToken } = await authService.loginUser({
      email: req.body.email,
      password: req.body.password,
      ...getRequestMeta(req),
    });

    res.cookie(env.refreshCookieName, rawRefreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully.',
      data: { user, accessToken },
    });
  } catch (err) {
    return next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[env.refreshCookieName];
    const { user, accessToken, rawRefreshToken: nextRefreshToken } =
      await authService.refreshUserSession({
        rawRefreshToken,
        ...getRequestMeta(req),
      });

    res.cookie(env.refreshCookieName, nextRefreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session refreshed.',
      data: { user, accessToken },
    });
  } catch (err) {
    res.clearCookie(env.refreshCookieName, getClearRefreshCookieOptions());
    return next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[env.refreshCookieName];
    await authService.logoutSession({
      rawRefreshToken,
      ipAddress: req.ip || null,
    });

    res.clearCookie(env.refreshCookieName, getClearRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed out successfully.',
    });
  } catch (err) {
    return next(err);
  }
};

const logoutAll = async (req, res, next) => {
  try {
    await authService.logoutAllSessions({
      userId: req.user.id,
      ipAddress: req.ip || null,
    });

    res.clearCookie(env.refreshCookieName, getClearRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'All active sessions have been signed out.',
    });
  } catch (err) {
    return next(err);
  }
};

const me = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUserProfile(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Authenticated user profile retrieved.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  me,
};
