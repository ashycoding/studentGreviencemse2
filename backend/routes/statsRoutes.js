const express = require('express');
const statsController = require('../controllers/statsController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(protect);
router.get('/dashboard', statsController.getDashboardStats);
router.get(
  '/departments',
  authorize(ROLES.ADMIN, ROLES.DEPARTMENT_OFFICER),
  statsController.getDepartmentStats
);

module.exports = router;
