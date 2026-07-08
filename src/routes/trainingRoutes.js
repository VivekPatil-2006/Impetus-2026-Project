const express = require('express');
const trainingController = require('../controllers/trainingController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const { createTrainingSchema } = require('../validations/trainingValidation');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin', 'ulb_operator', 'state_analyst'));

router.get('/', trainingController.listCourses);
router.post('/', validateRequest(createTrainingSchema), trainingController.createCourse);
router.delete('/:id', trainingController.deleteCourse);

module.exports = router;
