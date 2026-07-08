const supabase = require('../config/supabaseClient');

const listCourses = async () => {
  const { data, error } = await supabase
    .from('training_courses')
    .select('id, title, description, video_url, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
};

const createCourse = async (payload) => {
  const { data, error } = await supabase
    .from('training_courses')
    .insert({
      title: payload.title,
      description: payload.description,
      video_url: payload.video_url || null,
    })
    .select('id, title, description, video_url, created_at')
    .single();

  if (error) throw error;
  return data;
};

const deleteCourse = async (id) => {
  const { data, error } = await supabase
    .from('training_courses')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  return data;
};

module.exports = {
  listCourses,
  createCourse,
  deleteCourse,
};
