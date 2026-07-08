const asyncHandler = require('../utils/asyncHandler');
const rewardsService = require('../services/rewardsService');

const myRewards = asyncHandler(async (req, res) => {
  const data = await rewardsService.getMyRewards(req.user.id);
  res.status(200).json({ success: true, data });
});

module.exports = {
  myRewards,
};
