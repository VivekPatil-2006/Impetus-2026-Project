const asyncHandler = require('../utils/asyncHandler');
const routeService = require('../services/routeService');

const verifyWasteCollection = asyncHandler(async (req, res) => {
  const data = await routeService.verifyCollection(req.params.reportId);
  res.status(200).json({ success: true, message: 'Waste collection verified', data });
});

module.exports = {
  verifyWasteCollection,
};
