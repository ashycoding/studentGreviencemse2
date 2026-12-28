const AppError = require('../utils/AppError');
const { sendError } = require('../utils/apiResponse');
const logger = require('../utils/logger');

const notFound = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 404, 'NOT_FOUND'));
};

const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let code = err.code || 'INTERNAL_ERROR';
  let details = err.details;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON payload';
    code = 'INVALID_JSON';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds size limit';
    code = 'PAYLOAD_TOO_LARGE';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier for field "${err.path}"`;
    code = 'INVALID_ID';
  } else if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || err.keyValue || {});
    const fieldLabel = duplicateFields.length ? duplicateFields.join(', ') : 'resource';
    message = `A record with that ${fieldLabel} already exists`;
    code = 'DUPLICATE_KEY';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
    code = 'INVALID_TOKEN';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token expired';
    code = 'TOKEN_EXPIRED';
  } else if (err.message === 'Not allowed by CORS') {
    statusCode = 403;
    message = 'Origin not allowed by CORS policy';
    code = 'CORS_FORBIDDEN';
  }

  const isServerError = statusCode >= 500;
  if (isServerError) {
    logger.error('unhandled_error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl ? req.originalUrl.split('?')[0] : req.path,
      error: err.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
    });
  }

  const safeMessage =
    isServerError && process.env.NODE_ENV === 'production'
      ? 'An unexpected internal error occurred'
      : message;

  return sendError(res, {
    statusCode,
    message: safeMessage,
    code,
    details,
  });
};

module.exports = { notFound, errorHandler };
