import { ErrorRequestHandler } from 'express';
import httpStatus from 'http-status';
import logger from '../utils/logger';
import ApiError from '../utils/ApiError';

const errorHandler: ErrorRequestHandler = (err: Error | ApiError, _req, res, _next) => {
  const apiErr = err as ApiError;
  const statusCode = apiErr.statusCode || httpStatus.INTERNAL_SERVER_ERROR;
  const message = apiErr.isOperational ? apiErr.message : 'Internal server error';
  const errors = apiErr.errors || [];

  if (apiErr.isOperational) {
    logger.warn(`[${statusCode}] ${message}`, { errors });
  } else {
    logger.error('Unexpected error:', err);
  }

  res.status(statusCode).json({
    status: statusCode,
    message,
    ...(errors.length > 0 && { errors }),
    timestamp: new Date().toISOString(),
  });
};

export { errorHandler };
