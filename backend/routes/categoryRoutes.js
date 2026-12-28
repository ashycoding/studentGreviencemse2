const express = require('express');
const categoryController = require('../controllers/categoryController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/grievanceValidators');
const { createCategorySchema, updateCategorySchema } = require('../validators/adminValidators');

const router = express.Router();

router.use(protect);
router.get('/', categoryController.listCategories);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createCategorySchema }),
  categoryController.createCategory
);

router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categoryController.updateCategory
);

router.delete(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema }),
  categoryController.deleteCategory
);

module.exports = router;
