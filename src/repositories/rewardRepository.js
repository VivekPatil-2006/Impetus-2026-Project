const supabase = require('../config/supabaseClient');

const addReward = async ({ user_id, points, activity_type }) => {
  const { data: citizen, error: citizenError } = await supabase
    .from('citizens')
    .select('id, green_coins')
    .eq('id', user_id)
    .maybeSingle();

  if (citizenError) throw citizenError;
  if (!citizen) {
    return {
      user_id,
      points,
      activity_type,
      skipped: true,
    };
  }

  const nextCoins = Number(citizen.green_coins || 0) + Number(points || 0);
  const { error: updateError } = await supabase
    .from('citizens')
    .update({ green_coins: nextCoins })
    .eq('id', user_id);

  if (updateError) throw updateError;

  return {
    user_id,
    points,
    activity_type,
    total_points: nextCoins,
  };
};

const listRewardsByUser = async (userId) => {
  return [];
};

const totalPointsByUser = async (userId) => {
  const { data, error } = await supabase
    .from('citizens')
    .select('green_coins')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  return Number(data?.green_coins || 0);
};

module.exports = {
  addReward,
  listRewardsByUser,
  totalPointsByUser,
};
