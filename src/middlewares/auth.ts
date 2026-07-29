import { RequestHandler } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import httpStatus from 'http-status';
import config from '../config/environment';
import ApiError from '../utils/ApiError';

export interface AuthTokenPayload extends JwtPayload {
  email: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthTokenPayload;
  }
}

const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new ApiError(httpStatus.UNAUTHORIZED, 'Missing or invalid Authorization header'));
  }

  const token = header.slice('Bearer '.length);

  try {
    req.user = jwt.verify(token, config.jwt.secret) as unknown as AuthTokenPayload;
    next();
  } catch (_err) {
    next(new ApiError(httpStatus.UNAUTHORIZED, 'Invalid or expired token'));
  }
};

export { authenticate };
