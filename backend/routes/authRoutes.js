const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} = require('../validators/authValidators');

const createAuthRouter = (authLimiter) => {
  const router = express.Router();

  router.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
  router.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);

  router.use(protect);
  router.get('/me', authController.getMe);
  router.patch('/me', validate({ body: updateProfileSchema }), authController.updateMe);
  router.patch(
    '/change-password',
    authLimiter,
    validate({ body: changePasswordSchema }),
    authController.changePassword
  );

  return router;
};

module.exports = createAuthRouter;
