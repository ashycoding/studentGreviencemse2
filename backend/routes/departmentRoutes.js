const express = require('express');
const departmentController = require('../controllers/departmentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/grievanceValidators');
const { createDepartmentSchema, updateDepartmentSchema } = require('../validators/adminValidators');

const router = express.Router();

router.use(protect);
router.get('/', departmentController.listDepartments);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createDepartmentSchema }),
  departmentController.createDepartment
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema, body: updateDepartmentSchema }),
  departmentController.updateDepartment
);

router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema }),
  departmentController.deleteDepartment
);

module.exports = router;
