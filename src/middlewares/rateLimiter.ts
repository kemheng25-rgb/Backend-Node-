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

// Skipped under test: rate limiting lives here (the single source of truth)
// rather than at each call site, so no route wiring can forget to gate it off
// and start throttling an automated test run.
const skipInTest = (): boolean => config.nodeEnv === 'test';

const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  handler: limitHandler,
});

// Stricter limit on login/OTP endpoints to slow down credential-stuffing/OTP-guessing attacks.
const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  handler: limitHandler,
});

export { apiLimiter, authLimiter };
