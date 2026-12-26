const { sendError } = require('../utils/apiResponse');

const formatIssues = (issues = []) =>
  issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Please correct the highlighted fields and try again.',
      details: formatIssues(result.error.issues),
    });
  }

  req[source] = result.data;
  return next();
};

module.exports = {
  validate,
};
