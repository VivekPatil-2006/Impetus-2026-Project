const supabase = require('../config/supabaseClient');

const countAllUsers = async () => {
  const [citizens, workers, operators, champions] = await Promise.all([
    supabase.from('citizens').select('*', { count: 'exact', head: true }),
    supabase.from('workers').select('*', { count: 'exact', head: true }),
    supabase.from('ulb_operators').select('*', { count: 'exact', head: true }),
    supabase.from('green_champions').select('*', { count: 'exact', head: true }),
  ]);

  if (citizens.error) throw citizens.error;
  if (workers.error) throw workers.error;
  if (operators.error) throw operators.error;
  if (champions.error) throw champions.error;

  return (citizens.count || 0) + (workers.count || 0) + (operators.count || 0) + (champions.count || 0);
};

const countAllReports = async () => {
  const { count, error } = await supabase
    .from('waste_reports')
    .select('*', { count: 'exact', head: true });

  if (error) throw error;
  return count || 0;
};

const countReportsByStatus = async (status) => {
  const { count, error } = await supabase
    .from('waste_reports')
    .select('*', { count: 'exact', head: true })
    .eq('status', status);

  if (error) throw error;
  return count || 0;
};

const getAreaWiseReports = async () => {
  const { data, error } = await supabase.from('waste_reports').select('latitude, longitude');

  if (error) throw error;

  const bucket = {};
  for (const row of data || []) {
    const lat = Number(row.latitude || 0).toFixed(2);
    const lng = Number(row.longitude || 0).toFixed(2);
    const key = `${lat},${lng}`;
    bucket[key] = (bucket[key] || 0) + 1;
  }

  return Object.entries(bucket).map(([area, report_count]) => ({ area, report_count }));
};

module.exports = {
  countAllUsers,
  countAllReports,
  countReportsByStatus,
  getAreaWiseReports,
};
