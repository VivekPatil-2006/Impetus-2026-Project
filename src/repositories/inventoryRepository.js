const supabase = require('../config/supabaseClient');

const listItems = async () => {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('id, title, description, stock, image_url, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

const createItem = async (payload) => {
  const { data, error } = await supabase
    .from('inventory_items')
    .insert({
      title: payload.title,
      description: payload.description,
      stock: payload.stock,
      image_url: payload.image_url || null,
    })
    .select('id, title, description, stock, image_url, created_at')
    .single();

  if (error) throw error;
  return data;
};

const deleteItem = async (id) => {
  const { data, error } = await supabase
    .from('inventory_items')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  return data;
};

module.exports = {
  listItems,
  createItem,
  deleteItem,
};
