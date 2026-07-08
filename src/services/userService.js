const ApiError = require('../utils/ApiError');
const userRepository = require('../repositories/userRepository');

const getMe = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    created_at: user.created_at,
  };
};

const getAllUsers = async () => {
  return userRepository.listUsers();
};

const changeUserRole = async (id, role) => {
  return userRepository.updateUserRole(id, role);
};

const getAllDrivers = async () => {
  return userRepository.listDrivers();
};

const getAllGreenChampions = async () => {
  return userRepository.listGreenChampions();
};

module.exports = {
  getMe,
  getAllUsers,
  changeUserRole,
  getAllDrivers,
  getAllGreenChampions,
};
