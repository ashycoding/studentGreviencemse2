const bcrypt = require('bcrypt');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const generateToken = require('../utils/generateToken');
const { getConfig } = require('../config/env');
const { ROLES } = require('../config/constants');

// Pre-computed dummy hash for constant-time comparison when an email does not exist
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u9pZ2xQ6J8Y1q3z7uX8cK6l4m2n0O';

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  studentId: user.studentId || null,
  department: user.department || null,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const register = async ({ name, email, password, studentId }) => {
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_TAKEN');
  }

  const { bcryptSaltRounds } = getConfig();
  const hashedPassword = await bcrypt.hash(password, bcryptSaltRounds);

  // Force student role regardless of payload to prevent privilege escalation
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    role: ROLES.STUDENT,
    ...(studentId ? { studentId } : {}),
  });

  const token = generateToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+password').populate('department', 'name code isActive');

  const passwordHash = user ? user.password : DUMMY_HASH;
  const isMatch = await bcrypt.compare(password, passwordHash);

  if (!user || !isMatch) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DEACTIVATED');
  }

  const token = generateToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
};

const getProfile = async (userId) => {
  const user = await User.findById(userId).populate('department', 'name code isActive');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return sanitizeUser(user);
};

const updateProfile = async (userId, updates) => {
  const allowedUpdates = {};
  if (updates.name !== undefined) allowedUpdates.name = updates.name;
  if (updates.studentId !== undefined) {
    allowedUpdates.studentId = updates.studentId === null ? undefined : updates.studentId;
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (allowedUpdates.name !== undefined) user.name = allowedUpdates.name;
  if (updates.studentId !== undefined) {
    user.studentId = updates.studentId === null ? undefined : updates.studentId;
  }

  await user.save();
  await user.populate('department', 'name code isActive');
  return sanitizeUser(user);
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password').populate('department', 'name code isActive');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CURRENT_PASSWORD');
  }

  const { bcryptSaltRounds } = getConfig();
  user.password = await bcrypt.hash(newPassword, bcryptSaltRounds);
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  const token = generateToken(user);
  return {
    user: sanitizeUser(user),
    token,
  };
};

module.exports = {
  sanitizeUser,
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
