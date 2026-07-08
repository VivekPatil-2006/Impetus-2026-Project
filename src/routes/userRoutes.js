const express = require('express');
const userController = require('../controllers/userController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { roleUpdateSchema } = require('../validations/userValidation');

const router = express.Router();

router.get('/me', authMiddleware, userController.getMe);
router.get('/', authMiddleware, authorizeRoles('admin'), userController.getAllUsers);
router.get('/drivers', authMiddleware, authorizeRoles('admin', 'ulb_operator'), userController.getAllDrivers);
router.get(
  '/champions',
  authMiddleware,
  authorizeRoles('admin', 'ulb_operator', 'state_analyst', 'green_champion'),
  userController.getAllGreenChampions,
);
router.patch(
  '/:id/role',
  authMiddleware,
  authorizeRoles('admin'),
  validateRequest(roleUpdateSchema),
  userController.updateRole,
);

module.exports = router;
