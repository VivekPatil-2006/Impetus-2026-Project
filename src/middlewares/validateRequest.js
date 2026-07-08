const ApiError = require('../utils/ApiError');

const validateRequest = (schema, source = 'body') => (req, res, next) => {
  const parsed = schema.safeParse(req[source]);

  if (!parsed.success) {
    const details = parsed.error.flatten();
    return next(new ApiError(400, 'Validation failed', details));
  }

  req[source] = parsed.data;
  return next();
};

module.exports = validateRequest;
