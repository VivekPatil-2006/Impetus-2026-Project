const asyncHandler = require('../utils/asyncHandler');
const trainingService = require('../services/trainingService');

const listCourses = asyncHandler(async (req, res) => {
  const data = await trainingService.getCourses();
  res.status(200).json({ success: true, data });
});

const createCourse = asyncHandler(async (req, res) => {
  const data = await trainingService.addCourse(req.body);
  res.status(201).json({ success: true, message: 'Training course created', data });
});

const deleteCourse = asyncHandler(async (req, res) => {
  const data = await trainingService.removeCourse(req.params.id);
  res.status(200).json({ success: true, message: 'Training course removed', data });
});

module.exports = {
  listCourses,
  createCourse,
  deleteCourse,
};
