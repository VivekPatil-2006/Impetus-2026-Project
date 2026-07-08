const supabase = require('../config/supabaseClient');

const createListing = async (payload) => {
  const { data, error } = await supabase
    .from('marketplace_items')
    .insert({
      seller_id: payload.seller_id,
      title: payload.product_name || payload.title,
      description: payload.description,
      category: payload.category || null,
      price: payload.price,
      quantity: payload.quantity ?? 1,
      image_url: payload.image_url || null,
      status: payload.status || 'available',
      latitude: payload.latitude || null,
      longitude: payload.longitude || null,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data;
};

const listListings = async () => {
  const { data, error } = await supabase
    .from('marketplace_items')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data;
};

const getListingById = async (id) => {
  const { data, error } = await supabase.from('marketplace_items').select('*').eq('id', id).maybeSingle();

  if (error) throw error;
  return data;
};

const markSold = async (id, buyer_id) => {
  const { data, error } = await supabase
    .from('marketplace_items')
    .update({ status: 'sold' })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw error;
  return data;
};

module.exports = {
  createListing,
  listListings,
  getListingById,
  markSold,
};
