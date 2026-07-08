const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const supabase = require('../config/supabaseClient');

const normalizeOperatorRole = (operator) => {
  if (!operator) return 'ulb_operator';
  return operator.department === 'state_analyst' ? 'state_analyst' : 'ulb_operator';
};

const mapProfileToUser = (profile, role) => {
  if (!profile) return null;

  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email,
    phone: profile.phone,
    role,
    created_at: profile.created_at,
  };
};

const findUserByEmail = async (email) => {
  const [operatorRes, workerRes, citizenRes, championRes] = await Promise.all([
    supabase
      .from('ulb_operators')
      .select('id, full_name, email, phone, department, created_at, password')
      .eq('email', email)
      .maybeSingle(),
    supabase
      .from('workers')
      .select('id, full_name, email, phone, created_at, password')
      .eq('email', email)
      .maybeSingle(),
    supabase
      .from('citizens')
      .select('id, full_name, email, phone, created_at, password')
      .eq('email', email)
      .maybeSingle(),
    supabase
      .from('green_champions')
      .select('id, full_name, email, phone, created_at, password')
      .eq('email', email)
      .maybeSingle(),
  ]);

  if (operatorRes.error) throw operatorRes.error;
  if (workerRes.error) throw workerRes.error;
  if (citizenRes.error) throw citizenRes.error;
  if (championRes.error) throw championRes.error;

  if (operatorRes.data) {
    return { profile: operatorRes.data, role: normalizeOperatorRole(operatorRes.data) };
  }
  if (workerRes.data) return { profile: workerRes.data, role: 'driver' };
  if (citizenRes.data) return { profile: citizenRes.data, role: 'citizen' };
  if (championRes.data) return { profile: championRes.data, role: 'green_champion' };

  return null;
};

const createUser = async (payload) => {
  const userId = uuidv4();
  const passwordHash = await bcrypt.hash(payload.password, 10);

  let table = null;
  let profilePayload = null;

  if (payload.role === 'ulb_operator' || payload.role === 'state_analyst') {
    table = 'ulb_operators';
    profilePayload = {
      id: userId,
      full_name: payload.name,
      email: payload.email,
      phone: payload.phone,
      department: payload.role === 'state_analyst' ? 'state_analyst' : null,
      password: passwordHash,
    };
  } else if (payload.role === 'driver') {
    table = 'workers';
    profilePayload = {
      id: userId,
      full_name: payload.name,
      email: payload.email,
      phone: payload.phone,
      password: passwordHash,
    };
  } else if (payload.role === 'citizen') {
    table = 'citizens';
    profilePayload = {
      id: userId,
      full_name: payload.name,
      email: payload.email,
      phone: payload.phone,
      password: passwordHash,
    };
  } else if (payload.role === 'green_champion') {
    table = 'green_champions';
    profilePayload = {
      id: userId,
      full_name: payload.name,
      email: payload.email,
      phone: payload.phone,
      password: passwordHash,
    };
  } else {
    throw new Error(`Unsupported role for registration: ${payload.role}`);
  }

  const { data, error } = await supabase.from(table).insert(profilePayload).select('*').single();

  if (error) throw error;
  const role = table === 'ulb_operators' ? normalizeOperatorRole(data) : payload.role;

  return mapProfileToUser(data, role);
};

const findUserByAuthId = async (userId) => {
  const [operatorRes, workerRes, citizenRes, championRes] = await Promise.all([
    supabase
      .from('ulb_operators')
      .select('id, full_name, email, phone, department, created_at')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('workers').select('id, full_name, email, phone, created_at').eq('id', userId).maybeSingle(),
    supabase.from('citizens').select('id, full_name, email, phone, created_at').eq('id', userId).maybeSingle(),
    supabase
      .from('green_champions')
      .select('id, full_name, email, phone, created_at')
      .eq('id', userId)
      .maybeSingle(),
  ]);

  if (operatorRes.error) throw operatorRes.error;
  if (workerRes.error) throw workerRes.error;
  if (citizenRes.error) throw citizenRes.error;
  if (championRes.error) throw championRes.error;

  if (operatorRes.data) {
    return mapProfileToUser(operatorRes.data, normalizeOperatorRole(operatorRes.data));
  }
  if (workerRes.data) return mapProfileToUser(workerRes.data, 'driver');
  if (citizenRes.data) return mapProfileToUser(citizenRes.data, 'citizen');
  if (championRes.data) return mapProfileToUser(championRes.data, 'green_champion');

  return null;
};

const verifyPasswordAndGetUser = async (email, plainPassword) => {
  const result = await findUserByEmail(email);
  if (!result) {
    return null;
  }

  const { profile, role } = result;
  const passwordMatches = await bcrypt.compare(plainPassword, profile.password);

  if (!passwordMatches) {
    return null;
  }

  return mapProfileToUser(profile, role);
};

module.exports = {
  findUserByEmail,
  createUser,
  findUserByAuthId,
  verifyPasswordAndGetUser,
};
