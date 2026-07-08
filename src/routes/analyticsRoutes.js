const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');

const router = express.Router();

router.get(
	'/overview',
	authMiddleware,
	authorizeRoles('admin', 'state_analyst'),
	analyticsController.overview,
);

router.get(
	'/reports',
	authMiddleware,
	authorizeRoles('admin', 'state_analyst'),
	analyticsController.reports,
);

module.exports = router;
