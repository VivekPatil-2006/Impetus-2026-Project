const express = require('express');
const driverController = require('../controllers/driverController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { collectionStatusSchema } = require('../validations/reportValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('driver'));
router.get('/routes', driverController.myRoutes);
router.patch(
  '/collections/:reportId',
  validateRequest(collectionStatusSchema),
  driverController.updateCollectionStatus,
);

module.exports = router;
