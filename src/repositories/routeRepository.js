const supabase = require('../config/supabaseClient');

const createRoute = async ({
  driver_id,
  assigned_reports,
  assigned_spots,
  status,
  start_location,
  end_location,
  total_distance_meters,
  total_duration_seconds,
  overview_polyline,
  path_coordinates,
  frequency,
  scheduled_time,
  created_by,
  route_name,
}) => {
  const startLocationLabel = start_location
    ? `${start_location.lat ?? ''},${start_location.lng ?? ''}`.replace(/^,|,$/g, '')
    : null;
  const endLocationLabel = end_location
    ? `${end_location.lat ?? ''},${end_location.lng ?? ''}`.replace(/^,|,$/g, '')
    : startLocationLabel;

  const { data, error } = await supabase
    .from('routes')
    .insert({
      route_name: route_name || `Route ${new Date().toLocaleDateString()}`,
      start_location: startLocationLabel,
      end_location: endLocationLabel,
      total_distance: total_distance_meters ?? null,
      total_duration: total_duration_seconds ?? null,
      overview_polyline: overview_polyline || null,
      path_coordinates: Array.isArray(path_coordinates) ? path_coordinates : null,
      frequency: frequency || null,
      scheduled_time: scheduled_time || null,
      status,
      created_by: created_by || null,
    })
    .select('*')
    .single();

  if (error) throw error;

  const routeId = data.id;

  if (driver_id) {
    const { error: assignmentError } = await supabase.from('route_assignments').insert({
      route_id: routeId,
      worker_id: driver_id,
      status: status === 'in_progress' ? 'active' : 'assigned',
    });

    if (assignmentError) throw assignmentError;
  }

  if (assigned_reports?.length) {
    const routeReports = assigned_reports.map((reportId) => ({
      route_id: routeId,
      report_id: reportId,
    }));

    const { error: routeReportsError } = await supabase.from('route_reports').insert(routeReports);
    if (routeReportsError) throw routeReportsError;
  }

  if (assigned_spots?.length) {
    const routeSpots = assigned_spots.map((spotId, index) => ({
      route_id: routeId,
      collection_spot_id: spotId,
      sequence: index + 1,
    }));

    const { error: routeSpotsError } = await supabase.from('route_collection_spots').insert(routeSpots);
    if (routeSpotsError) throw routeSpotsError;
  }

  return {
    ...data,
    driver_id,
    assigned_reports,
    assigned_spots,
  };
};

const listCollectionSpotRoutes = async () => {
  const { data: routeSpotMappings, error: routeSpotError } = await supabase
    .from('route_collection_spots')
    .select('route_id, collection_spot_id, sequence, collection_spots(id, name, address, latitude, longitude, area, status)')
    .order('sequence', { ascending: true });

  if (routeSpotError) throw routeSpotError;

  const routeIds = [...new Set((routeSpotMappings || []).map((item) => item.route_id).filter(Boolean))];
  if (!routeIds.length) return [];

  const { data: routes, error: routesError } = await supabase
    .from('routes')
    .select('*')
    .in('id', routeIds)
    .order('created_at', { ascending: false });

  if (routesError) throw routesError;

  const { data: assignments, error: assignmentsError } = await supabase
    .from('route_assignments')
    .select('id, route_id, worker_id, status, assigned_at')
    .in('route_id', routeIds)
    .order('assigned_at', { ascending: false });

  if (assignmentsError) throw assignmentsError;

  const latestAssignmentByRoute = new Map();
  for (const assignment of assignments || []) {
    if (!latestAssignmentByRoute.has(assignment.route_id)) {
      latestAssignmentByRoute.set(assignment.route_id, assignment);
    }
  }

  const spotMappingsByRoute = new Map();
  for (const mapping of routeSpotMappings || []) {
    if (!spotMappingsByRoute.has(mapping.route_id)) {
      spotMappingsByRoute.set(mapping.route_id, []);
    }

    spotMappingsByRoute.get(mapping.route_id).push({
      collection_spot_id: mapping.collection_spot_id,
      sequence: mapping.sequence,
      spot: mapping.collection_spots || null,
    });
  }

  return (routes || []).map((route) => {
    const spotRows = (spotMappingsByRoute.get(route.id) || []).sort((a, b) => (a.sequence || 0) - (b.sequence || 0));
    const assignment = latestAssignmentByRoute.get(route.id) || null;

    return {
      ...route,
      assigned_spots: spotRows.map((row) => row.collection_spot_id),
      spot_count: spotRows.length,
      spots: spotRows,
      assignment: assignment
        ? {
            id: assignment.id,
            driver_id: assignment.worker_id,
            status: assignment.status,
            assigned_at: assignment.assigned_at,
          }
        : null,
    };
  });
};

const listRoutesByDriver = async (driverId) => {
  const { data, error } = await supabase
    .from('route_assignments')
    .select('id, route_id, worker_id, status, assigned_at, routes(id, route_name, start_location, end_location, total_distance, total_duration, overview_polyline, path_coordinates, frequency, scheduled_time, status, created_at)')
    .eq('worker_id', driverId)
    .order('assigned_at', { ascending: false });

  if (error) throw error;

  const routeIds = [...new Set((data || []).map((item) => item.route_id).filter(Boolean))];
  let reportMappings = [];

  if (routeIds.length) {
    const { data: routeReports, error: routeReportsError } = await supabase
      .from('route_reports')
      .select('route_id, report_id')
      .in('route_id', routeIds);

    if (routeReportsError) throw routeReportsError;
    reportMappings = routeReports || [];
  }

  return (data || []).map((assignment) => ({
    ...(assignment.routes || {}),
    assignment_id: assignment.id,
    route_id: assignment.route_id,
    driver_id: assignment.worker_id,
    status: assignment.status === 'active' ? 'in_progress' : assignment.status,
    assigned_reports: reportMappings
      .filter((mapping) => mapping.route_id === assignment.route_id)
      .map((mapping) => mapping.report_id),
    assigned_at: assignment.assigned_at,
  }));
};

const getRouteByReport = async (reportId) => {
  const { data, error } = await supabase
    .from('route_reports')
    .select('route_id')
    .eq('report_id', reportId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const getRouteById = async (routeId) => {
  const { data, error } = await supabase
    .from('routes')
    .select('*')
    .eq('id', routeId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const getRouteAssignmentByRouteId = async (routeId) => {
  const { data, error } = await supabase
    .from('route_assignments')
    .select('*')
    .eq('route_id', routeId)
    .order('assigned_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const upsertRouteAssignmentByRoute = async (routeId, workerId, status = 'assigned') => {
  const existing = await getRouteAssignmentByRouteId(routeId);

  if (existing?.id) {
    const { data, error } = await supabase
      .from('route_assignments')
      .update({
        worker_id: workerId,
        status,
        assigned_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  const { data, error } = await supabase
    .from('route_assignments')
    .insert({
      route_id: routeId,
      worker_id: workerId,
      status,
    })
    .select('*')
    .maybeSingle();

  if (error) throw error;
  return data;
};

const getRouteAssignment = async (routeId, workerId) => {
  const { data, error } = await supabase
    .from('route_assignments')
    .select('*')
    .eq('route_id', routeId)
    .eq('worker_id', workerId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const updateRouteAssignmentStatus = async (routeId, workerId, status) => {
  const { data, error } = await supabase
    .from('route_assignments')
    .update({ status })
    .eq('route_id', routeId)
    .eq('worker_id', workerId)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  return data;
};

const getRouteReportIds = async (routeId) => {
  const { data, error } = await supabase
    .from('route_reports')
    .select('report_id')
    .eq('route_id', routeId);

  if (error) throw error;
  return (data || []).map((item) => item.report_id);
};

const createRouteReport = async (routeId, reportId) => {
  const { data, error } = await supabase
    .from('route_reports')
    .insert({
      route_id: routeId,
      report_id: reportId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
};

const assignDriverToRoute = async (routeId, driverId) => {
  // First check if an assignment already exists for this route
  const { data: existing, error: checkError } = await supabase
    .from('route_assignments')
    .select('id')
    .eq('route_id', routeId)
    .maybeSingle();

  if (checkError) throw checkError;

  if (existing) {
    // Update existing assignment
    const { data, error } = await supabase
      .from('route_assignments')
      .update({
        worker_id: driverId,
        status: 'assigned',
        assigned_at: new Date().toISOString(),
      })
      .eq('route_id', routeId)
      .select('*')
      .single();

    if (error) throw error;
    return data;
  } else {
    // Create new assignment
    const { data, error } = await supabase
      .from('route_assignments')
      .insert({
        route_id: routeId,
        worker_id: driverId,
        status: 'assigned',
      })
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }
};

const updateRouteStatus = async (routeId, status) => {
  const { data, error } = await supabase
    .from('routes')
    .update({ status })
    .eq('id', routeId)
    .select('*')
    .maybeSingle();

  if (error) throw error;
  return data;
};

module.exports = {
  createRoute,
  listCollectionSpotRoutes,
  listRoutesByDriver,
  getRouteByReport,
  getRouteById,
  getRouteAssignmentByRouteId,
  upsertRouteAssignmentByRoute,
  getRouteAssignment,
  updateRouteAssignmentStatus,
  getRouteReportIds,
  createRouteReport,
  assignDriverToRoute,
  updateRouteStatus,
};
