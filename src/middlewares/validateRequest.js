const httpStatus = require('http-status');
const ApiError = require('../utils/ApiError');

function validateRequest(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((detail) => detail.message);
      return next(new ApiError(httpStatus.BAD_REQUEST, 'Validation failed', messages));
    }

    req.body = value; // sanitized body
    next();
  };
}

module.exports = { validateRequest };
