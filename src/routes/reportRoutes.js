const express = require('express');
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const validateRequest = require('../middlewares/validateRequest');
const upload = require('../middlewares/uploadMiddleware');
const { createReportSchema } = require('../validations/reportValidation');

const router = express.Router();

router.post(
  '/',
  authMiddleware,
  authorizeRoles('citizen'),
  upload.single('image'),
  validateRequest(createReportSchema),
  reportController.createReport,
);
router.get('/my', authMiddleware, reportController.myReports);
router.get('/:id', authMiddleware, reportController.reportStatus);

module.exports = router;
