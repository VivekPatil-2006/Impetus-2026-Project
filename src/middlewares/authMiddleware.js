const ApiError = require('../utils/ApiError');
const { verifyJwt } = require('../utils/jwt');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Unauthorized: Missing token'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = verifyJwt(token);
    req.user = payload;
    return next();
  } catch (error) {
    return next(new ApiError(401, 'Unauthorized: Invalid or expired token'));
  }
};

module.exports = authMiddleware;
