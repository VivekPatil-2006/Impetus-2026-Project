const express = require('express');

const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const reportRoutes = require('./reportRoutes');
const adminRoutes = require('./adminRoutes');
const driverRoutes = require('./driverRoutes');
const championRoutes = require('./championRoutes');
const rewardRoutes = require('./rewardRoutes');
const marketplaceRoutes = require('./marketplaceRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const collectionSpotRoutes = require('./collectionSpotRoutes');
const inventoryRoutes = require('./inventoryRoutes');
const eventRoutes = require('./eventRoutes');
const trainingRoutes = require('./trainingRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/reports', reportRoutes);
router.use('/admin', adminRoutes);
router.use('/driver', driverRoutes);
router.use('/champion', championRoutes);
router.use('/rewards', rewardRoutes);
router.use('/marketplace', marketplaceRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/collection-spots', collectionSpotRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/events', eventRoutes);
router.use('/trainings', trainingRoutes);

module.exports = router;
