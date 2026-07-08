const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/userService');

const getMe = asyncHandler(async (req, res) => {
  const data = await userService.getMe(req.user.id);
  res.status(200).json({ success: true, data });
});

const getAllUsers = asyncHandler(async (req, res) => {
  const data = await userService.getAllUsers();
  res.status(200).json({ success: true, data });
});

const updateRole = asyncHandler(async (req, res) => {
  const data = await userService.changeUserRole(req.params.id, req.body.role);
  res.status(200).json({ success: true, message: 'User role updated', data });
});

const getAllDrivers = asyncHandler(async (req, res) => {
  const data = await userService.getAllDrivers();
  res.status(200).json({ success: true, data });
});

const getAllGreenChampions = asyncHandler(async (req, res) => {
  const data = await userService.getAllGreenChampions();
  res.status(200).json({ success: true, data });
});

module.exports = {
  getMe,
  getAllUsers,
  updateRole,
  getAllDrivers,
  getAllGreenChampions,
};
