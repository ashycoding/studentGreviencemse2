const Category = require('../models/Category');
const Department = require('../models/Department');
const AppError = require('../utils/AppError');
const { sendSuccess } = require('../utils/apiResponse');

const listCategories = async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'admin';
  const filter = includeInactive ? {} : { isActive: true };

  const categories = await Category.find(filter)
    .populate('defaultDepartment', 'name code isActive')
    .sort({ name: 1 })
    .lean();

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Categories retrieved successfully',
    data: categories,
  });
};

const createCategory = async (req, res) => {
  const { name, description, defaultDepartment } = req.validated.body;

  if (defaultDepartment) {
    const dept = await Department.findById(defaultDepartment).lean();
    if (!dept) {
      throw new AppError('Default department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
  }

  const category = await Category.create({
    name,
    description: description || '',
    defaultDepartment: defaultDepartment || null,
  });

  await category.populate('defaultDepartment', 'name code isActive');
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
};

const updateCategory = async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;

  if (updates.defaultDepartment) {
    const dept = await Department.findById(updates.defaultDepartment).lean();
    if (!dept) {
      throw new AppError('Default department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
  }

  const category = await Category.findByIdAndUpdate(id, updates, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('defaultDepartment', 'name code isActive');

  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Category updated successfully',
    data: category,
  });
};

const deleteCategory = async (req, res) => {
  const { id } = req.validated.params;
  const category = await Category.findByIdAndUpdate(
    id,
    { isActive: false },
    { returnDocument: 'after' }
  );

  if (!category) {
    throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Category deactivated successfully',
    data: category,
  });
};

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
