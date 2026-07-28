const logger = require('./logger');

class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
    logger.error(`[${statusCode}] ${message}`, { errors });
  }
}

module.exports = ApiError;
