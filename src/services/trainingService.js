const ApiError = require('../utils/ApiError');
const trainingRepository = require('../repositories/trainingRepository');

const getCourses = async () => {
  return trainingRepository.listCourses();
};

const addCourse = async (payload) => {
  return trainingRepository.createCourse({
    title: payload.title,
    description: payload.description,
    video_url: payload.video_url,
  });
};

const removeCourse = async (id) => {
  const deleted = await trainingRepository.deleteCourse(id);
  if (!deleted) throw new ApiError(404, 'Training course not found');
  return deleted;
};

module.exports = {
  getCourses,
  addCourse,
  removeCourse,
};
