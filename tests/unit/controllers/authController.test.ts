import httpStatus from 'http-status';
import { Request, Response, NextFunction } from 'express';
import authService from '../../../src/services/authService';
import authController from '../../../src/controllers/authController';

jest.mock('../../../src/services/authService');

const mockedAuthService = authService as jest.Mocked<typeof authService>;

describe('AuthController', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: { email: 'alice@e.com', password: 'password123' } };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  test('should return 200 with token and user on success', async () => {
    const result = {
      token: 'signed.jwt.token',
      user: {
        id: 1,
        name: 'Alice',
        email: 'alice@e.com',
        phone: '+123',
        age: 30,
        status: 'ACTIVE' as const,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    };
    mockedAuthService.login.mockResolvedValue(result);

    await authController.login(req as Request, res as Response, next);

    expect(mockedAuthService.login).toHaveBeenCalledWith('alice@e.com', 'password123');
    expect(res.status).toHaveBeenCalledWith(httpStatus.OK);
    expect(res.json).toHaveBeenCalledWith({ data: result });
  });

  test('should call next on invalid credentials error', async () => {
    const error = new Error('Invalid email or password');
    mockedAuthService.login.mockRejectedValue(error);

    await authController.login(req as Request, res as Response, next);

    expect(next).toHaveBeenCalledWith(error);
  });
});
