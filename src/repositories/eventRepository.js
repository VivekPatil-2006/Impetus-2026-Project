const supabase = require('../config/supabaseClient');

const listEvents = async () => {
  const { data, error } = await supabase
    .from('events')
    .select('id, title, description, location, start_date, end_date, created_by, status, created_at')
    .order('start_date', { ascending: true });

  if (error) throw error;
  return data || [];
};

const createEvent = async (payload) => {
  const insertPayload = {
    title: payload.title,
    description: payload.description || null,
    location: payload.location,
    start_date: payload.start_date,
    end_date: payload.end_date,
    created_by: payload.created_by,
  };

  if (payload.status) {
    insertPayload.status = payload.status;
  }

  const { data, error } = await supabase
    .from('events')
    .insert(insertPayload)
    .select('id, title, description, location, start_date, end_date, created_by, status, created_at')
    .single();

  if (error) throw error;
  return data;
};

const deleteEvent = async (id) => {
  const { data, error } = await supabase
    .from('events')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  return data;
};

module.exports = {
  listEvents,
  createEvent,
  deleteEvent,
};
