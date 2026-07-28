const httpStatus = require('http-status');
const logger = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || httpStatus.INTERNAL_SERVER_ERROR;
  const message = err.isOperational ? err.message : 'Internal server error';
  const errors = err.errors || [];

  if (!err.isOperational) {
    logger.error('Unexpected error:', err);
  }

  res.status(statusCode).json({
    status: statusCode,
    message,
    ...(errors.length > 0 && { errors }),
    timestamp: new Date().toISOString(),
  });
}

module.exports = { errorHandler };
