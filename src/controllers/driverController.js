const asyncHandler = require('../utils/asyncHandler');
const routeService = require('../services/routeService');

const myRoutes = asyncHandler(async (req, res) => {
  const data = await routeService.getDriverAssignedRoutes(req.user.id);
  res.status(200).json({ success: true, data });
});

const updateCollectionStatus = asyncHandler(async (req, res) => {
  const data = await routeService.updateDriverCollection({
    driverId: req.user.id,
    reportId: req.params.reportId,
    status: req.body.status,
  });

  res.status(200).json({ success: true, message: 'Collection status updated', data });
});

module.exports = {
  myRoutes,
  updateCollectionStatus,
};
