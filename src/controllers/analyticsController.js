const asyncHandler = require('../utils/asyncHandler');
const analyticsService = require('../services/analyticsService');
const reportService = require('../services/reportService');

const overview = asyncHandler(async (req, res) => {
  const data = await analyticsService.getOverview();
  res.status(200).json({ success: true, data });
});

const reports = asyncHandler(async (req, res) => {
  const data = await reportService.getAllReports();
  res.status(200).json({ success: true, data });
});

module.exports = {
  overview,
  reports,
};
