const ApiError = require('../utils/ApiError');
const { signJwt } = require('../utils/jwt');
const authRepository = require('../repositories/authRepository');

const sanitizeUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  created_at: user.created_at,
});

const register = async (payload) => {
  const existingUser = await authRepository.findUserByEmail(payload.email);

  if (existingUser) {
    throw new ApiError(409, 'Email is already registered');
  }

  let user;
  try {
    user = await authRepository.createUser({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: payload.role,
      password: payload.password,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    const message = error?.message || '';
    
    if (message.toLowerCase().includes('duplicate') || message.toLowerCase().includes('already')) {
      throw new ApiError(409, 'Email is already registered');
    }

    throw new ApiError(400, error?.message || 'Unable to register user');
  }

  const token = signJwt({ id: user.id, role: user.role, email: user.email });

  return {
    token,
    user: sanitizeUser(user),
  };
};

const login = async (payload) => {
  try {
    const user = await authRepository.verifyPasswordAndGetUser(payload.email, payload.password);
    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const token = signJwt({ id: user.id, role: user.role, email: user.email });

    return {
      token,
      user: sanitizeUser(user),
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(400, error?.message || 'Login failed');
  }
};

module.exports = {
  register,
  login,
};
