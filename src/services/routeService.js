const ApiError = require('../utils/ApiError');
const reportRepository = require('../repositories/reportRepository');
const routeRepository = require('../repositories/routeRepository');
const rewardRepository = require('../repositories/rewardRepository');
const userRepository = require('../repositories/userRepository');
const collectionSpotRepository = require('../repositories/collectionSpotRepository');
const { findNearestDriver } = require('../utils/distance');

const areSameIds = (first, second) => {
  if (!Array.isArray(first) || !Array.isArray(second)) return false;
  if (first.length !== second.length) return false;

  const firstSet = new Set(first);
  const secondSet = new Set(second);

  if (firstSet.size !== first.length || secondSet.size !== second.length) {
    return false;
  }

  for (const id of firstSet) {
    if (!secondSet.has(id)) return false;
  }

  return true;
};

const assignReportsToDriver = async ({ driver_id, report_ids, route_meta }) => {
  const driver = await userRepository.findById(driver_id);
  if (!driver || driver.role !== 'driver') {
    throw new ApiError(400, 'Invalid driver selected');
  }

  if (new Set(report_ids).size !== report_ids.length) {
    throw new ApiError(400, 'Duplicate report IDs are not allowed');
  }

  const optimizedOrder = route_meta?.optimized_order || report_ids;
  if (!areSameIds(report_ids, optimizedOrder)) {
    throw new ApiError(400, 'optimized_order must contain exactly the same report IDs');
  }

  const orderedReportIds = optimizedOrder;

  const pendingReports = [];
  for (const reportId of orderedReportIds) {
    const report = await reportRepository.getReportById(reportId);
    if (!report) throw new ApiError(404, `Report ${reportId} not found`);
    if (report.status !== 'pending') throw new ApiError(400, `Report ${reportId} is not pending`);
    pendingReports.push(report);
  }

  const route = await routeRepository.createRoute({
    driver_id,
    assigned_reports: orderedReportIds,
    status: 'assigned',
    start_location: route_meta?.start_location,
    total_distance_meters: route_meta?.total_distance_meters,
    total_duration_seconds: route_meta?.total_duration_seconds,
    overview_polyline: route_meta?.overview_polyline,
    path_coordinates: route_meta?.path_coordinates,
    created_by: route_meta?.created_by,
  });

  await reportRepository.updateReportsStatusByIds(orderedReportIds, 'assigned');

  return route;
};

const createRouteFromCollectionSpots = async ({ driver_id, collection_spot_ids, route_meta }) => {
  if (new Set(collection_spot_ids).size !== collection_spot_ids.length) {
    throw new ApiError(400, 'Duplicate collection spot IDs are not allowed');
  }

  const optimizedOrder = route_meta?.optimized_order || collection_spot_ids;
  if (!areSameIds(collection_spot_ids, optimizedOrder)) {
    throw new ApiError(400, 'optimized_order must contain exactly the same collection spot IDs');
  }

  if (driver_id) {
    const driver = await userRepository.findById(driver_id);
    if (!driver || driver.role !== 'driver') {
      throw new ApiError(400, 'Invalid driver selected');
    }
  }

  const orderedSpots = await collectionSpotRepository.getCollectionSpotsByIds(optimizedOrder);
  if (orderedSpots.length !== optimizedOrder.length) {
    throw new ApiError(404, 'One or more collection spots were not found');
  }

  const firstSpot = orderedSpots[0];
  const lastSpot = orderedSpots[orderedSpots.length - 1];

  const startLocation = route_meta?.start_location || {
    lat: Number(firstSpot.latitude),
    lng: Number(firstSpot.longitude),
  };
  const endLocation = route_meta?.end_location || {
    lat: Number(lastSpot.latitude),
    lng: Number(lastSpot.longitude),
  };

  return routeRepository.createRoute({
    driver_id,
    assigned_spots: optimizedOrder,
    status: 'assigned',
    start_location: startLocation,
    end_location: endLocation,
    total_distance_meters: route_meta?.total_distance_meters,
    total_duration_seconds: route_meta?.total_duration_seconds,
    overview_polyline: route_meta?.overview_polyline,
    path_coordinates: route_meta?.path_coordinates,
    frequency: route_meta?.frequency,
    scheduled_time: route_meta?.scheduled_time,
    created_by: route_meta?.created_by,
    route_name: route_meta?.route_name,
  });
};

const assignExistingRouteToDriver = async ({ route_id, driver_id }) => {
  const driver = await userRepository.findById(driver_id);
  if (!driver || driver.role !== 'driver') {
    throw new ApiError(400, 'Invalid driver selected');
  }

  const route = await routeRepository.getRouteById(route_id);
  if (!route) {
    throw new ApiError(404, 'Route not found');
  }

  if (route.status === 'completed') {
    throw new ApiError(400, 'Completed routes cannot be reassigned');
  }

  const assignment = await routeRepository.upsertRouteAssignmentByRoute(route_id, driver_id, 'assigned');
  await routeRepository.updateRouteStatus(route_id, 'assigned');

  return {
    route_id,
    driver_id,
    assignment_id: assignment?.id,
    status: 'assigned',
  };
};

const getDriverAssignedRoutes = async (driverId) => {
  return routeRepository.listRoutesByDriver(driverId);
};

const getCollectionSpotRoutes = async () => {
  return routeRepository.listCollectionSpotRoutes();
};

const updateDriverCollection = async ({ driverId, reportId, status }) => {
  if (status !== 'completed') {
    throw new ApiError(400, 'Only completed status is allowed');
  }

  const report = await reportRepository.getReportById(reportId);

  if (!report) throw new ApiError(404, 'Report not found');
  if (!['assigned', 'in_progress', 'completed'].includes(report.status)) {
    throw new ApiError(400, 'Report is not assigned for collection');
  }

  const routeRef = await routeRepository.getRouteByReport(reportId);
  if (!routeRef?.route_id) {
    throw new ApiError(400, 'Route mapping not found for report');
  }

  const assignment = await routeRepository.getRouteAssignment(routeRef.route_id, driverId);
  if (!assignment) {
    throw new ApiError(403, 'This report is not assigned to the current worker');
  }

  if (assignment.status === 'assigned') {
    await routeRepository.updateRouteAssignmentStatus(routeRef.route_id, driverId, 'active');
    await routeRepository.updateRouteStatus(routeRef.route_id, 'in_progress');
  }

  const updatedReport = await reportRepository.updateReportStatus(reportId, 'completed');

  const routeReportIds = await routeRepository.getRouteReportIds(routeRef.route_id);
  const routeReports = await Promise.all(routeReportIds.map((id) => reportRepository.getReportById(id)));
  const allDone = routeReports.every((item) => ['completed', 'verified'].includes(item?.status));

  if (allDone) {
    await routeRepository.updateRouteAssignmentStatus(routeRef.route_id, driverId, 'completed');
    await routeRepository.updateRouteStatus(routeRef.route_id, 'completed');
  }

  return updatedReport;
};

const verifyCollection = async (reportId) => {
  const report = await reportRepository.getReportById(reportId);

  if (!report) throw new ApiError(404, 'Report not found');
  if (report.status !== 'completed') throw new ApiError(400, 'Report is not completed yet');

  const verifiedReport = await reportRepository.updateReportStatus(reportId, 'verified');

  await rewardRepository.addReward({
    user_id: report.user_id,
    points: 20,
    activity_type: 'successful_recycling',
  });

  return verifiedReport;
};

// AI-based automatic assignment using external ML backend
const assignWithAI = async (reportId) => {
  // Get the report to verify it exists and is pending
  const report = await reportRepository.getReportById(reportId);
  if (!report) {
    throw new ApiError(404, 'Report not found');
  }
  if (report.status !== 'pending') {
    throw new ApiError(400, `Report is not pending (current status: ${report.status})`);
  }

  // Call external ML API to get the best route
  const mlBackendUrl = process.env.ML_BACKEND_URL || 'https://routeallocationforreport.onrender.com';
  const assignRouteUrl = `${mlBackendUrl}/assign-route`;

  let mlResponse;
  try {
    const response = await fetch(assignRouteUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ report_id: reportId }),
    });

    if (!response.ok) {
      throw new Error(`ML API returned status ${response.status}`);
    }

    mlResponse = await response.json();
  } catch (error) {
    throw new ApiError(503, `Failed to call AI service: ${error.message}`);
  }

  const bestRouteId = mlResponse?.best_route_id;
  const mlScore = mlResponse?.score;

  if (!bestRouteId) {
    throw new ApiError(400, 'AI service did not return a route allocation');
  }

  // Get the route and its assigned driver
  const route = await routeRepository.getRouteById(bestRouteId);
  if (!route) {
    throw new ApiError(400, `Allocated route ${bestRouteId} not found in system`);
  }

  // Get or assign a driver
  let driverId = route.driver_id;

  if (!driverId) {
    // No driver assigned to this route, find the nearest available driver
    const reportLat = Number(report.location?.lat ?? report.lat ?? report.latitude);
    const reportLng = Number(report.location?.lng ?? report.lng ?? report.longitude);

    if (!Number.isFinite(reportLat) || !Number.isFinite(reportLng)) {
      throw new ApiError(400, 'Report location coordinates are invalid');
    }

    // Get all available drivers
    const availableDrivers = await userRepository.listDrivers();

    if (availableDrivers.length === 0) {
      throw new ApiError(400, 'No drivers available for assignment');
    }

    // Find the nearest driver to the report location
    const nearestDriver = findNearestDriver(availableDrivers, reportLat, reportLng);

    if (!nearestDriver) {
      throw new ApiError(400, 'Could not find a suitable driver with valid location data');
    }

    driverId = nearestDriver.id;

    // Assign the nearest driver to the route
    await routeRepository.assignDriverToRoute(bestRouteId, driverId);
  }

  // Create route_reports mapping to associate report with route
  try {
    await routeRepository.createRouteReport(bestRouteId, reportId);
  } catch (error) {
    throw new ApiError(500, `Failed to assign report to route: ${error.message}`);
  }

  // Update report status to assigned
  await reportRepository.updateReportStatus(reportId, 'assigned');

  return {
    success: true,
    report_id: reportId,
    assigned_route_id: bestRouteId,
    assigned_driver_id: driverId,
    ai_score: mlScore,
    message: `Report automatically assigned to route and driver using AI (confidence: ${(mlScore * 100).toFixed(2)}%)`,
  };
};

module.exports = {
  assignReportsToDriver,
  createRouteFromCollectionSpots,
  assignExistingRouteToDriver,
  getCollectionSpotRoutes,
  getDriverAssignedRoutes,
  updateDriverCollection,
  verifyCollection,
  assignWithAI,
};
