const supabase = require('../config/supabaseClient');

const normalizeReport = (row) => {
  if (!row) return row;

  return {
    ...row,
    user_id: row.citizen_id,
    waste_type: row.category,
    location: {
      lat: row.latitude,
      lng: row.longitude,
    },
  };
};

const enrichReportsWithAssignments = async (reports) => {
  if (!Array.isArray(reports) || reports.length === 0) return reports;

  const reportIds = reports.map((report) => report.id).filter(Boolean);
  if (reportIds.length === 0) return reports;

  const { data: routeReports, error: routeReportsError } = await supabase
    .from('route_reports')
    .select('report_id, route_id, routes(created_at)')
    .in('report_id', reportIds);

  if (routeReportsError) throw routeReportsError;

  const latestRouteByReportId = new Map();
  const latestRouteCreatedAtByReportId = new Map();
  for (const mapping of routeReports || []) {
    if (!mapping?.report_id || !mapping?.route_id) continue;

    const routeCreatedAtRaw = mapping.routes?.created_at;
    const routeCreatedAt = routeCreatedAtRaw ? Date.parse(routeCreatedAtRaw) : NaN;
    const currentLatest = latestRouteCreatedAtByReportId.get(mapping.report_id);

    if (!latestRouteByReportId.has(mapping.report_id)) {
      latestRouteByReportId.set(mapping.report_id, mapping.route_id);
      latestRouteCreatedAtByReportId.set(
        mapping.report_id,
        Number.isFinite(routeCreatedAt) ? routeCreatedAt : Number.NEGATIVE_INFINITY,
      );
      continue;
    }

    if (Number.isFinite(routeCreatedAt) && routeCreatedAt > currentLatest) {
      latestRouteByReportId.set(mapping.report_id, mapping.route_id);
      latestRouteCreatedAtByReportId.set(mapping.report_id, routeCreatedAt);
    }
  }

  const routeIds = [...new Set([...latestRouteByReportId.values()])];
  if (routeIds.length === 0) return reports;

  const { data: routeAssignments, error: routeAssignmentsError } = await supabase
    .from('route_assignments')
    .select('route_id, worker_id, assigned_at')
    .in('route_id', routeIds)
    .order('assigned_at', { ascending: false });

  if (routeAssignmentsError) throw routeAssignmentsError;

  const latestDriverByRouteId = new Map();
  for (const assignment of routeAssignments || []) {
    if (!assignment?.route_id || !assignment?.worker_id) continue;
    if (!latestDriverByRouteId.has(assignment.route_id)) {
      latestDriverByRouteId.set(assignment.route_id, assignment.worker_id);
    }
  }

  return reports.map((report) => {
    const assignedRouteId = latestRouteByReportId.get(report.id);
    const assignedDriverId = assignedRouteId ? latestDriverByRouteId.get(assignedRouteId) : null;

    return {
      ...report,
      assigned_route_id: assignedRouteId || report.assigned_route_id || null,
      assigned_driver_id: assignedDriverId || report.assigned_driver_id || null,
    };
  });
};

const createReport = async (payload) => {
  const insertPayload = {
    citizen_id: payload.user_id,
    category: payload.waste_type,
    description: payload.description || null,
    image_url: payload.image_url,
    latitude: payload.location?.lat,
    longitude: payload.location?.lng,
    address: payload.address || null,
    status: payload.status || 'pending',
  };

  const { data, error } = await supabase.from('waste_reports').insert(insertPayload).select('*').single();

  if (error) throw error;
  return normalizeReport(data);
};

const listAllReports = async () => {
  const { data, error } = await supabase
    .from('waste_reports')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  const normalizedReports = (data || []).map(normalizeReport);
  return enrichReportsWithAssignments(normalizedReports);
};

const listReportsByUser = async (userId) => {
  const { data, error } = await supabase
    .from('waste_reports')
    .select('*')
    .eq('citizen_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(normalizeReport);
};

const getReportById = async (id) => {
  const { data, error } = await supabase.from('waste_reports').select('*').eq('id', id).maybeSingle();

  if (error) throw error;
  return normalizeReport(data);
};

const updateReportStatus = async (id, status) => {
  const { data, error } = await supabase
    .from('waste_reports')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return normalizeReport(data);
};

const updateReportsStatusByIds = async (ids, status) => {
  const { data, error } = await supabase
    .from('waste_reports')
    .update({ status, updated_at: new Date().toISOString() })
    .in('id', ids)
    .select('*');

  if (error) throw error;
  return (data || []).map(normalizeReport);
};

const listReportsByStatus = async (status) => {
  const { data, error } = await supabase
    .from('waste_reports')
    .select('*')
    .eq('status', status)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(normalizeReport);
};

module.exports = {
  createReport,
  listAllReports,
  listReportsByUser,
  getReportById,
  updateReportStatus,
  updateReportsStatusByIds,
  listReportsByStatus,
};
