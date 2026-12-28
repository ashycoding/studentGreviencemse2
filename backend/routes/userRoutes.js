const express = require('express');
const userController = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const { idParamSchema } = require('../validators/grievanceValidators');
const { listUsersQuerySchema, updateUserAdminSchema } = require('../validators/adminValidators');

const router = express.Router();

router.use(protect);
router.use(authorize(ROLES.ADMIN));

router.get('/', validate({ query: listUsersQuerySchema }), userController.listUsers);
router.get('/officers', userController.listOfficers);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateUserAdminSchema }),
  userController.updateUserAdmin
);

module.exports = router;
