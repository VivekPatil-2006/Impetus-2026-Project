const rewardRepository = require('../repositories/rewardRepository');

const addReward = async (payload) => {
  return rewardRepository.addReward(payload);
};

const getMyRewards = async (userId) => {
  const [history, totalPoints] = await Promise.all([
    rewardRepository.listRewardsByUser(userId),
    rewardRepository.totalPointsByUser(userId),
  ]);

  return {
    total_points: totalPoints,
    history,
  };
};

module.exports = {
  addReward,
  getMyRewards,
};
