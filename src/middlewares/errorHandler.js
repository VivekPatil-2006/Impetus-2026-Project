const ApiError = require('../utils/ApiError');

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal server error';

  if (err instanceof ApiError) {
    return res.status(statusCode).json({
      success: false,
      message,
      details: err.details,
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    return res.status(statusCode).json({
      success: false,
      message,
      stack: err.stack,
    });
  }

  return res.status(statusCode).json({
    success: false,
    message,
  });
};

module.exports = errorHandler;
