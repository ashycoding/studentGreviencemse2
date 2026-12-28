const statsService = require('../services/statsService');
const { sendSuccess } = require('../utils/apiResponse');

const getDashboardStats = async (req, res) => {
  const stats = await statsService.getDashboardStats(req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Dashboard statistics retrieved successfully',
    data: stats,
  });
};

const getDepartmentStats = async (req, res) => {
  const stats = await statsService.getDepartmentStats(req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department statistics retrieved successfully',
    data: stats,
  });
};

module.exports = { getDashboardStats, getDepartmentStats };
