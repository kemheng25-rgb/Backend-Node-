import rateLimit, { Options } from 'express-rate-limit';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import config from '../config/environment';

const limitHandler: Options['handler'] = (_req: Request, res: Response) => {
  res.status(httpStatus.TOO_MANY_REQUESTS).json({
    status: httpStatus.TOO_MANY_REQUESTS,
    message: 'Too many requests, please try again later',
    timestamp: new Date().toISOString(),
  });
};

const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler,
});

// Stricter limit on login to slow down credential-stuffing/brute-force attempts.
const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: limitHandler,
});

export { apiLimiter, authLimiter };
