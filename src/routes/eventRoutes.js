const express = require('express');
const eventController = require('../controllers/eventController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { createEventSchema } = require('../validations/eventValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin', 'ulb_operator', 'state_analyst'));

router.get('/', eventController.listEvents);
router.post('/', validateRequest(createEventSchema), eventController.createEvent);
router.delete('/:id', eventController.deleteEvent);

module.exports = router;
