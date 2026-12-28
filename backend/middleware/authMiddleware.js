const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { getConfig } = require('../config/env');

const extractBearerToken = (authHeader) => {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }
  return parts[1];
};

const protect = async (req, _res, next) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw new AppError('Authentication required. Please provide a valid Bearer token.', 401, 'NO_TOKEN');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getConfig().jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Your session has expired. Please log in again.', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid authentication token.', 401, 'INVALID_TOKEN');
  }

  if (!decoded || !decoded.id) {
    throw new AppError('Invalid authentication token payload.', 401, 'INVALID_TOKEN');
  }

  const user = await User.findById(decoded.id).populate('department', 'name code isActive');
  if (!user) {
    throw new AppError('The account associated with this token no longer exists.', 401, 'USER_NOT_FOUND');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DEACTIVATED');
  }

  if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new AppError('Your session is no longer valid. Please log in again.', 401, 'TOKEN_REVOKED');
  }

  if (decoded.iat && user.changedPasswordAfter(decoded.iat)) {
    throw new AppError('Password was recently changed. Please log in again.', 401, 'PASSWORD_CHANGED');
  }

  req.user = user;
  next();
};

const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'NO_TOKEN');
  }
  if (!allowedRoles.includes(req.user.role)) {
    throw new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN');
  }
  next();
};

module.exports = { protect, authorize, extractBearerToken };
