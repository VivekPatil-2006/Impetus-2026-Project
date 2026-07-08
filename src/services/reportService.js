const { v4: uuidv4 } = require('uuid');
const supabase = require('../config/supabaseClient');
const ApiError = require('../utils/ApiError');
const reportRepository = require('../repositories/reportRepository');
const rewardRepository = require('../repositories/rewardRepository');

const uploadReportImage = async (file) => {
  if (!file) {
    throw new ApiError(400, 'Report image is required');
  }

  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'waste-reports';
  const extension = file.originalname.split('.').pop() || 'jpg';
  const filePath = `reports/${Date.now()}-${uuidv4()}.${extension}`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });

  if (error) {
    throw new ApiError(500, `Image upload failed: ${error.message}`);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return publicUrl;
};

const createWasteReport = async ({ userId, payload, file }) => {
  const image_url = await uploadReportImage(file);

  const report = await reportRepository.createReport({
    user_id: userId,
    location: { lat: payload.lat, lng: payload.lng },
    waste_type: payload.waste_type,
    description: payload.description,
    address: payload.address,
    image_url,
    status: 'pending',
  });

  await rewardRepository.addReward({
    user_id: userId,
    points: 10,
    activity_type: 'report_waste',
  });

  return report;
};

const getMyReports = async (userId) => {
  return reportRepository.listReportsByUser(userId);
};

const getReportStatus = async (reportId, user) => {
  const report = await reportRepository.getReportById(reportId);

  if (!report) throw new ApiError(404, 'Report not found');

  if (user.role === 'citizen' && report.user_id !== user.id) {
    throw new ApiError(403, 'You can only view your own reports');
  }

  return report;
};

const getAllReports = async () => {
  return reportRepository.listAllReports();
};

module.exports = {
  createWasteReport,
  getMyReports,
  getReportStatus,
  getAllReports,
};
