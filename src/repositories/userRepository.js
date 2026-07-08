const supabase = require('../config/supabaseClient');

const normalizeWorker = (worker) => ({
  id: worker.id,
  name: worker.full_name,
  email: worker.email,
  phone: worker.phone,
  role: 'driver',
  vehicle_number: worker.vehicle_number,
  vehicle_type: worker.vehicle_type,
  status: worker.status,
  // Support multiple DB naming conventions for live coordinates.
  lat: worker.lat ?? worker.latitude ?? worker.current_lat ?? worker.currentLatitude ?? null,
  lng: worker.lng ?? worker.longitude ?? worker.current_lng ?? worker.currentLongitude ?? null,
  current_speed: worker.current_speed ?? worker.speed ?? worker.speed_kmh ?? null,
  created_at: worker.created_at,
});

const normalizeOperatorRole = (operator) =>
  operator?.department === 'state_analyst' ? 'state_analyst' : 'ulb_operator';

const normalizeChampion = (champion) => ({
  id: champion.id,
  name: champion.full_name,
  full_name: champion.full_name,
  email: champion.email,
  phone: champion.phone,
  role: 'green_champion',
  age: champion.age ?? null,
  points: champion.points ?? 0,
  zone: champion.zone ?? 'N/A',
  latitude: champion.latitude ?? null,
  longitude: champion.longitude ?? null,
  created_at: champion.created_at,
});

const findById = async (id) => {
  const [workerRes, operatorRes, citizenRes, championRes] = await Promise.all([
    supabase.from('workers').select('*').eq('id', id).maybeSingle(),
    supabase.from('ulb_operators').select('*').eq('id', id).maybeSingle(),
    supabase.from('citizens').select('*').eq('id', id).maybeSingle(),
    supabase.from('green_champions').select('*').eq('id', id).maybeSingle(),
  ]);

  if (workerRes.error) throw workerRes.error;
  if (operatorRes.error) throw operatorRes.error;
  if (citizenRes.error) throw citizenRes.error;
  if (championRes.error) throw championRes.error;

  if (workerRes.data) return normalizeWorker(workerRes.data);
  if (operatorRes.data) {
    return {
      id: operatorRes.data.id,
      name: operatorRes.data.full_name,
      email: operatorRes.data.email,
      phone: operatorRes.data.phone,
      role: normalizeOperatorRole(operatorRes.data),
      created_at: operatorRes.data.created_at,
    };
  }
  if (citizenRes.data) {
    return {
      id: citizenRes.data.id,
      name: citizenRes.data.full_name,
      email: citizenRes.data.email,
      phone: citizenRes.data.phone,
      role: 'citizen',
      created_at: citizenRes.data.created_at,
    };
  }
  if (championRes.data) {
    return {
      id: championRes.data.id,
      name: championRes.data.full_name,
      email: championRes.data.email,
      phone: championRes.data.phone,
      role: 'green_champion',
      created_at: championRes.data.created_at,
    };
  }

  return null;
};

const listUsers = async () => {
  const [operatorsRes, workersRes, citizensRes, championsRes] = await Promise.all([
    supabase.from('ulb_operators').select('id, full_name, email, phone, created_at'),
    supabase.from('workers').select('id, full_name, email, phone, created_at, vehicle_number, vehicle_type, status'),
    supabase.from('citizens').select('id, full_name, email, phone, created_at'),
    supabase.from('green_champions').select('id, full_name, email, phone, created_at'),
  ]);

  if (operatorsRes.error) throw operatorsRes.error;
  if (workersRes.error) throw workersRes.error;
  if (citizensRes.error) throw citizensRes.error;
  if (championsRes.error) throw championsRes.error;

  const users = [
    ...(operatorsRes.data || []).map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: normalizeOperatorRole(row),
      created_at: row.created_at,
    })),
    ...(workersRes.data || []).map(normalizeWorker),
    ...(citizensRes.data || []).map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: 'citizen',
      created_at: row.created_at,
    })),
    ...(championsRes.data || []).map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: 'green_champion',
      created_at: row.created_at,
    })),
  ];

  return users.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
};

const updateUserRole = async (id, role) => {
  const user = await findById(id);
  if (!user) return null;

  return {
    ...user,
    role,
  };
};

const listDrivers = async () => {
  const { data, error } = await supabase
    .from('workers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map(normalizeWorker);
};

const listGreenChampions = async () => {
  const { data, error } = await supabase
    .from('green_champions')
    .select('id, full_name, email, phone, age, points, zone, latitude, longitude, created_at')
    .order('points', { ascending: false });

  if (error) throw error;
  return (data || []).map(normalizeChampion);
};

module.exports = {
  findById,
  listUsers,
  updateUserRole,
  listDrivers,
  listGreenChampions,
};
