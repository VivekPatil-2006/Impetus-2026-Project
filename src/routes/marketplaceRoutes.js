const express = require('express');
const marketplaceController = require('../controllers/marketplaceController');
const authMiddleware = require('../middlewares/authMiddleware');
const validateRequest = require('../middlewares/validateRequest');
const { createListingSchema } = require('../validations/marketplaceValidation');

const router = express.Router();

router.get('/', marketplaceController.listListings);
router.post('/', authMiddleware, validateRequest(createListingSchema), marketplaceController.createListing);
router.post('/:id/buy', authMiddleware, marketplaceController.buyListing);

module.exports = router;
