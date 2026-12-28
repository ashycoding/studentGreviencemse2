const User = require('../models/User');
const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { sendSuccess } = require('../utils/apiResponse');
const { ROLES } = require('../config/constants');
const { sanitizeUser } = require('../services/authService');

const listUsers = async (req, res) => {
  const { role, department, search, isActive, page, limit } = req.validated.query;
  const filter = {};

  if (role) filter.role = role;
  if (department) filter.department = department;
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }, { studentId: safeRegex }];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('department', 'name code isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Users retrieved successfully',
    data: users.map(sanitizeUser),
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
};

const listOfficers = async (req, res) => {
  const filter = {
    role: ROLES.DEPARTMENT_OFFICER,
    isActive: true,
  };
  if (req.query.department && /^[0-9a-fA-F]{24}$/.test(req.query.department)) {
    filter.department = req.query.department;
  }

  const officers = await User.find(filter)
    .select('name email role department')
    .populate('department', 'name code')
    .sort({ name: 1 })
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department officers retrieved successfully',
    data: officers,
  });
};

const updateUserAdmin = async (req, res) => {
  const { id } = req.validated.params;
  const { role, department, isActive } = req.validated.body;

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  // Prevent an admin from accidentally locking themselves out
  if (user._id.toString() === req.user._id.toString() && isActive === false) {
    throw new AppError('You cannot deactivate your own admin account', 400, 'SELF_DEACTIVATION');
  }

  const nextRole = role !== undefined ? role : user.role;
  const nextDepartment = department !== undefined ? department : user.department;

  if (nextRole === ROLES.DEPARTMENT_OFFICER && !nextDepartment) {
    throw new AppError(
      'A department must be assigned to a department officer',
      400,
      'DEPARTMENT_REQUIRED'
    );
  }

  if (department) {
    const deptDoc = await Department.findOne({ _id: department, isActive: true }).lean();
    if (!deptDoc) {
      throw new AppError('Active department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
  }

  if (role !== undefined) user.role = role;
  if (department !== undefined) user.department = department;
  if (isActive !== undefined) user.isActive = isActive;

  await user.save();
  await user.populate('department', 'name code isActive');

  return sendSuccess(res, {
    statusCode: 200,
    message: 'User updated successfully',
    data: sanitizeUser(user),
  });
};

module.exports = { listUsers, listOfficers, updateUserAdmin };
