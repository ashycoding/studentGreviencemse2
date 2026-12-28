const { rateLimit } = require('express-rate-limit');
const { getConfig } = require('../config/env');

const createLimiter = ({ windowMs, max, message, code }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => process.env.DISABLE_RATE_LIMIT === 'true',
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
        code,
      });
    },
  });

const buildLimiters = () => {
  const { rateLimitWindowMs, rateLimitMax, authRateLimitMax } = getConfig();

  return {
    apiLimiter: createLimiter({
      windowMs: rateLimitWindowMs,
      max: rateLimitMax,
      message: 'Too many requests from this IP. Please try again later.',
      code: 'RATE_LIMIT_EXCEEDED',
    }),
    authLimiter: createLimiter({
      windowMs: rateLimitWindowMs,
      max: authRateLimitMax,
      message: 'Too many authentication attempts. Please try again later.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
    }),
  };
};

module.exports = { buildLimiters };
