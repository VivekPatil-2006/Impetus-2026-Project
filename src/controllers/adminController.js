const asyncHandler = require('../utils/asyncHandler');
const reportService = require('../services/reportService');
const routeService = require('../services/routeService');

const getAllReports = asyncHandler(async (req, res) => {
  const data = await reportService.getAllReports();
  res.status(200).json({ success: true, data });
});

const assignReports = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    route_meta: {
      ...(req.body.route_meta || {}),
      created_by: req.user.id,
    },
  };

  const data = await routeService.assignReportsToDriver(payload);
  res.status(201).json({ success: true, message: 'Reports assigned to driver', data });
});

const createCollectionSpotRoute = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    route_meta: {
      ...(req.body.route_meta || {}),
      created_by: req.user.id,
    },
  };

  const data = await routeService.createRouteFromCollectionSpots(payload);
  res.status(201).json({ success: true, message: 'Collection spot route created', data });
});

const listCollectionSpotRoutes = asyncHandler(async (req, res) => {
  const data = await routeService.getCollectionSpotRoutes();
  res.status(200).json({ success: true, data });
});

const assignExistingRoute = asyncHandler(async (req, res) => {
  const data = await routeService.assignExistingRouteToDriver(req.body);
  res.status(200).json({ success: true, message: 'Route assigned to driver', data });
});

const assignReportWithAI = asyncHandler(async (req, res) => {
  const { report_id } = req.body;
  
  if (!report_id) {
    return res.status(400).json({ success: false, message: 'report_id is required' });
  }
  
  const data = await routeService.assignWithAI(report_id);
  res.status(200).json({ success: true, data });
});

module.exports = {
  getAllReports,
  assignReports,
  createCollectionSpotRoute,
  listCollectionSpotRoutes,
  assignExistingRoute,
  assignReportWithAI,
};
