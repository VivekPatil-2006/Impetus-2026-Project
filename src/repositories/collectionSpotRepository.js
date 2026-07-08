const supabase = require('../config/supabaseClient');

const listCollectionSpots = async () => {
  const { data, error } = await supabase
    .from('collection_spots')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

const createCollectionSpot = async ({
  name,
  address,
  latitude,
  longitude,
  area,
  status,
  created_by,
}) => {
  const { data, error } = await supabase
    .from('collection_spots')
    .insert({
      name,
      address,
      latitude,
      longitude,
      area,
      status,
      created_by,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
};

const getCollectionSpotsByIds = async (spotIds) => {
  const { data, error } = await supabase
    .from('collection_spots')
    .select('*')
    .in('id', spotIds);

  if (error) throw error;

  const spotMap = new Map((data || []).map((spot) => [spot.id, spot]));
  return spotIds.map((id) => spotMap.get(id)).filter(Boolean);
};

module.exports = {
  listCollectionSpots,
  createCollectionSpot,
  getCollectionSpotsByIds,
};
