const analyticsRepository = require('../repositories/analyticsRepository');

const getOverview = async () => {
  const [
    active_users,
    total_reports,
    pending_reports,
    assigned_reports,
    completed_reports,
    verified_reports,
    area_wise_reports,
  ] = await Promise.all([
    analyticsRepository.countAllUsers(),
    analyticsRepository.countAllReports(),
    analyticsRepository.countReportsByStatus('pending'),
    analyticsRepository.countReportsByStatus('assigned'),
    analyticsRepository.countReportsByStatus('completed'),
    analyticsRepository.countReportsByStatus('verified'),
    analyticsRepository.getAreaWiseReports(),
  ]);

  return {
    active_users,
    total_reports,
    waste_collected_stats: {
      pending_reports,
      assigned_reports,
      completed_reports,
      verified_reports,
    },
    area_wise_reports,
  };
};

module.exports = {
  getOverview,
};
