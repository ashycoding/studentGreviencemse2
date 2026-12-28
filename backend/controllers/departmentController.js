const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');

const listDepartments = async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'admin';
  const filter = includeInactive ? {} : { isActive: true };

  const departments = await Department.find(filter).sort({ name: 1 }).lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Departments retrieved successfully',
    data: departments,
  });
};

const createDepartment = async (req, res) => {
  const { name, code, description } = req.validated.body;
  const department = await Department.create({
    name,
    code,
    description: description || '',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Department created successfully',
    data: department,
  });
};

const updateDepartment = async (req, res) => {
  const { id } = req.validated.params;
  const department = await Department.findByIdAndUpdate(id, req.validated.body, {
    returnDocument: 'after',
    runValidators: true,
  });

  if (!department) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department updated successfully',
    data: department,
  });
};

const deleteDepartment = async (req, res) => {
  const { id } = req.validated.params;
  const department = await Department.findByIdAndUpdate(
    id,
    { isActive: false },
    { returnDocument: 'after' }
  );

  if (!department) {
    throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Department deactivated successfully',
    data: department,
  });
};

module.exports = { listDepartments, createDepartment, updateDepartment, deleteDepartment };
