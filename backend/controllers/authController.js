const authService = require('../services/authService');
const { sendSuccess } = require('../utils/apiResponse');

const register = async (req, res) => {
  const result = await authService.register(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account registered successfully',
    data: result,
  });
};

const login = async (req, res) => {
  const result = await authService.login(req.validated.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login successful',
    data: result,
  });
};

const getMe = async (req, res) => {
  const profile = await authService.getProfile(req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile retrieved successfully',
    data: profile,
  });
};

const updateMe = async (req, res) => {
  const profile = await authService.updateProfile(req.user._id, req.validated.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile updated successfully',
    data: profile,
  });
};

const changePassword = async (req, res) => {
  const result = await authService.changePassword(req.user._id, req.validated.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password changed successfully',
    data: result,
  });
};

module.exports = { register, login, getMe, updateMe, changePassword };
