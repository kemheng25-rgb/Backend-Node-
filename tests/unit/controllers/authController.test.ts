import httpStatus from 'http-status';
import { Request, Response, NextFunction } from 'express';
import authService from '../../../src/services/authService';
import userService from '../../../src/services/userService';
import authController from '../../../src/controllers/authController';

jest.mock('../../../src/services/authService');
jest.mock('../../../src/services/userService');

const mockedAuthService = authService as jest.Mocked<typeof authService>;
const mockedUserService = userService as jest.Mocked<typeof userService>;

describe('AuthController', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  const mockUser = {
    id: 1,
    name: 'Alice',
    email: 'alice@e.com',
    phone: '+123',
    age: 30,
    status: 'ACTIVE' as const,
    emailVerified: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  describe('login()', () => {
    test('should return 200 with otpRequired on valid credentials', async () => {
      req.body = { email: 'alice@e.com', password: 'password123' };
      const result = { otpRequired: true as const, message: 'A login code has been sent to your email' };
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

  describe('verifyLoginOtp()', () => {
    test('should return 200 with token and user on success', async () => {
      req.body = { email: 'alice@e.com', code: '123456' };
      const result = { token: 'signed.jwt.token', user: mockUser };
      mockedAuthService.verifyLoginOtp.mockResolvedValue(result);

      await authController.verifyLoginOtp(req as Request, res as Response, next);

      expect(mockedAuthService.verifyLoginOtp).toHaveBeenCalledWith('alice@e.com', '123456');
      expect(res.json).toHaveBeenCalledWith({ data: result });
    });

    test('should call next on invalid code error', async () => {
      const error = new Error('Invalid code');
      mockedAuthService.verifyLoginOtp.mockRejectedValue(error);

      await authController.verifyLoginOtp(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('verifyEmail()', () => {
    test('should return 200 with the verified user', async () => {
      req.body = { email: 'alice@e.com', code: '123456' };
      mockedUserService.verifyEmail.mockResolvedValue(mockUser);

      await authController.verifyEmail(req as Request, res as Response, next);

      expect(mockedUserService.verifyEmail).toHaveBeenCalledWith('alice@e.com', '123456');
      expect(res.json).toHaveBeenCalledWith({ data: mockUser });
    });

    test('should call next on error', async () => {
      const error = new Error('Invalid or expired code');
      mockedUserService.verifyEmail.mockRejectedValue(error);

      await authController.verifyEmail(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('resendVerification()', () => {
    test('should return 200 with a confirmation message', async () => {
      req.body = { email: 'alice@e.com' };
      mockedUserService.resendVerification.mockResolvedValue();

      await authController.resendVerification(req as Request, res as Response, next);

      expect(mockedUserService.resendVerification).toHaveBeenCalledWith('alice@e.com');
      expect(res.json).toHaveBeenCalledWith({ data: { message: 'Verification code resent' } });
    });

    test('should call next on error', async () => {
      const error = new Error('Email is already verified');
      mockedUserService.resendVerification.mockRejectedValue(error);

      await authController.resendVerification(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
