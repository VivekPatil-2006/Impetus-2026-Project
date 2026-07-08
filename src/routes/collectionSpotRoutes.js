const express = require('express');
const collectionSpotController = require('../controllers/collectionSpotController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { createCollectionSpotSchema } = require('../validations/collectionSpotValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin', 'ulb_operator'));
router.get('/', collectionSpotController.listCollectionSpots);
router.post('/', validateRequest(createCollectionSpotSchema), collectionSpotController.createCollectionSpot);

module.exports = router;
