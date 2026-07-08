const express = require('express');
const championController = require('../controllers/championController');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('green_champion'));
router.patch('/verify/:reportId', championController.verifyWasteCollection);

module.exports = router;
