const express = require('express');
const rewardsController = require('../controllers/rewardsController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/my', authMiddleware, rewardsController.myRewards);

module.exports = router;
