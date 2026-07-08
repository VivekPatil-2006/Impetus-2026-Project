const asyncHandler = require('../utils/asyncHandler');
const reportService = require('../services/reportService');

const createReport = asyncHandler(async (req, res) => {
  const data = await reportService.createWasteReport({
    userId: req.user.id,
    payload: req.body,
    file: req.file,
  });

  res.status(201).json({ success: true, message: 'Waste report submitted', data });
});

const myReports = asyncHandler(async (req, res) => {
  const data = await reportService.getMyReports(req.user.id);
  res.status(200).json({ success: true, data });
});

const reportStatus = asyncHandler(async (req, res) => {
  const data = await reportService.getReportStatus(req.params.id, req.user);
  res.status(200).json({ success: true, data });
});

module.exports = {
  createReport,
  myReports,
  reportStatus,
};
