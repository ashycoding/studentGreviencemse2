const express = require('express');
const grievanceController = require('../controllers/grievanceController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { ROLES } = require('../config/constants');
const {
  idParamSchema,
  createGrievanceSchema,
  updateGrievanceSchema,
  assignGrievanceSchema,
  updateStatusSchema,
  updatePrioritySchema,
  reopenGrievanceSchema,
  createCommentSchema,
  listGrievancesQuerySchema,
} = require('../validators/grievanceValidators');

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: listGrievancesQuerySchema }), grievanceController.listGrievances);

router.post(
  '/',
  authorize(ROLES.STUDENT),
  validate({ body: createGrievanceSchema }),
  grievanceController.createGrievance
);

router.get('/:id', validate({ params: idParamSchema }), grievanceController.getGrievanceById);

router.patch(
  '/:id',
  authorize(ROLES.STUDENT, ROLES.ADMIN),
  validate({ params: idParamSchema, body: updateGrievanceSchema }),
  grievanceController.updateGrievance
);

router.delete(
  '/:id',
  authorize(ROLES.STUDENT, ROLES.ADMIN),
  validate({ params: idParamSchema }),
  grievanceController.deleteGrievance
);

router.patch(
  '/:id/assign',
  authorize(ROLES.ADMIN),
  validate({ params: idParamSchema, body: assignGrievanceSchema }),
  grievanceController.assignGrievance
);

router.patch(
  '/:id/status',
  authorize(ROLES.ADMIN, ROLES.DEPARTMENT_OFFICER),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  grievanceController.updateStatus
);

router.patch(
  '/:id/priority',
  authorize(ROLES.ADMIN, ROLES.DEPARTMENT_OFFICER),
  validate({ params: idParamSchema, body: updatePrioritySchema }),
  grievanceController.updatePriority
);

router.post(
  '/:id/reopen',
  authorize(ROLES.STUDENT, ROLES.ADMIN),
  validate({ params: idParamSchema, body: reopenGrievanceSchema }),
  grievanceController.reopenGrievance
);

router.get(
  '/:id/comments',
  validate({ params: idParamSchema }),
  grievanceController.getComments
);

router.post(
  '/:id/comments',
  validate({ params: idParamSchema, body: createCommentSchema }),
  grievanceController.addComment
);

module.exports = router;
