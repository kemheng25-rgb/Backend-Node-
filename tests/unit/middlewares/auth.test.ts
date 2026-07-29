import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { authenticate } from '../../../src/middlewares/auth';

describe('authenticate middleware', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    req = { headers: {} };
    res = {};
    next = jest.fn();
  });

  test('should reject when Authorization header is missing', () => {
    authenticate(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: httpStatus.UNAUTHORIZED }));
  });

  test('should reject when Authorization header is not a Bearer token', () => {
    req.headers = { authorization: 'Basic abc123' };

    authenticate(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: httpStatus.UNAUTHORIZED }));
  });

  test('should reject an invalid/expired token', () => {
    req.headers = { authorization: 'Bearer not-a-real-token' };

    authenticate(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: httpStatus.UNAUTHORIZED }));
  });

  test('should attach the decoded payload to req.user and call next() on a valid token', () => {
    const config = require('../../../src/config/environment').default;
    const token = jwt.sign({ sub: '1', email: 'alice@example.com' }, config.jwt.secret);
    req.headers = { authorization: `Bearer ${token}` };

    authenticate(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toMatchObject({ sub: '1', email: 'alice@example.com' });
  });
});
