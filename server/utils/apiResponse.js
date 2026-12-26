const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null } = {}) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString(),
  });
};

const sendError = (
  res,
  { statusCode = 500, message = 'Internal server error', code = 'INTERNAL_ERROR', details = null } = {}
) => {
  const payload = {
    success: false,
    message,
    error: {
      code,
      ...(details ? { details } : {}),
    },
    timestamp: new Date().toISOString(),
  };

  return res.status(statusCode).json(payload);
};

module.exports = {
  sendSuccess,
  sendError,
};
