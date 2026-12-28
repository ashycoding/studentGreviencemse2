const AppError = require('../utils/AppError');

const formatZodIssues = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));

const validate = (schemas = {}) => (req, _res, next) => {
  req.validated = req.validated || {};

  if (schemas.params) {
    const result = schemas.params.safeParse(req.params);
    if (!result.success) {
      throw new AppError('Invalid route parameters', 400, 'VALIDATION_ERROR', formatZodIssues(result.error.issues));
    }
    req.validated.params = result.data;
  }

  if (schemas.query) {
    const result = schemas.query.safeParse(req.query);
    if (!result.success) {
      throw new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', formatZodIssues(result.error.issues));
    }
    req.validated.query = result.data;
  }

  if (schemas.body) {
    const bodyInput = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const result = schemas.body.safeParse(bodyInput);
    if (!result.success) {
      throw new AppError('Validation failed', 400, 'VALIDATION_ERROR', formatZodIssues(result.error.issues));
    }
    req.validated.body = result.data;
  }

  next();
};

module.exports = validate;
