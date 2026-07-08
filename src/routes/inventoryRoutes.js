const express = require('express');
const inventoryController = require('../controllers/inventoryController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { createInventoryItemSchema } = require('../validations/inventoryValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin', 'ulb_operator', 'state_analyst'));

router.get('/', inventoryController.listItems);
router.post('/', validateRequest(createInventoryItemSchema), inventoryController.createItem);
router.delete('/:id', inventoryController.deleteItem);

module.exports = router;
