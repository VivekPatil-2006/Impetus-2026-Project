const express = require('express');
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { assignReportsSchema, assignCollectionSpotRouteSchema, assignExistingRouteSchema } = require('../validations/reportValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin', 'ulb_operator'));
router.get('/reports', adminController.getAllReports);
router.post('/assign', validateRequest(assignReportsSchema), adminController.assignReports);
router.post('/assign-ai', adminController.assignReportWithAI);
router.get('/spot-routes', adminController.listCollectionSpotRoutes);
router.post('/spot-routes', validateRequest(assignCollectionSpotRouteSchema), adminController.createCollectionSpotRoute);
router.post('/routes/assign', validateRequest(assignExistingRouteSchema), adminController.assignExistingRoute);

module.exports = router;
