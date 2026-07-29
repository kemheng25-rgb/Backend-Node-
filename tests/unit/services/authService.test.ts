import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import authService from '../../../src/services/authService';
import { prisma } from '../../../src/config/database';
import otpService from '../../../src/services/otpService';

jest.mock('../../../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
  },
}));
jest.mock('../../../src/services/otpService');
jest.mock('jsonwebtoken');
jest.mock('bcryptjs');

const mockedPrisma = prisma as unknown as { user: { findUnique: jest.Mock } };
const mockedOtpService = otpService as jest.Mocked<typeof otpService>;
const mockedJwt = jwt as jest.Mocked<typeof jwt>;
const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  const mockUser = {
    id: 1,
    email: 'alice@example.com',
    password: 'hashed-password',
    name: 'Alice',
    phone: '+123',
    age: 30,
    status: 'ACTIVE',
    emailVerified: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('login()', () => {
    test('should send a login OTP and report otpRequired on valid, verified credentials', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      (mockedBcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockedOtpService.createAndSend.mockResolvedValue();

      const result = await authService.login('alice@example.com', 'password123');

      expect(mockedBcrypt.compare).toHaveBeenCalledWith('password123', 'hashed-password');
      expect(mockedOtpService.createAndSend).toHaveBeenCalledWith('alice@example.com', 'LOGIN');
      expect(result).toEqual({ otpRequired: true, message: expect.any(String) });
    });

    test('should throw 401 when the user does not exist', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.login('nobody@example.com', 'password123')).rejects.toMatchObject({
        statusCode: httpStatus.UNAUTHORIZED,
      });
    });

    test('should throw 401 when the password is wrong', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      (mockedBcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(authService.login('alice@example.com', 'wrong')).rejects.toMatchObject({
        statusCode: httpStatus.UNAUTHORIZED,
      });
    });

    test('should throw 403 when the email is not verified', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ ...mockUser, emailVerified: false });
      (mockedBcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(authService.login('alice@example.com', 'password123')).rejects.toMatchObject({
        statusCode: httpStatus.FORBIDDEN,
      });
      expect(mockedOtpService.createAndSend).not.toHaveBeenCalled();
    });
  });

  describe('verifyLoginOtp()', () => {
    test('should return a token and the user on a valid code', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedOtpService.verify.mockResolvedValue();
      (mockedJwt.sign as jest.Mock).mockReturnValue('signed.jwt.token');

      const result = await authService.verifyLoginOtp('alice@example.com', '123456');

      expect(mockedOtpService.verify).toHaveBeenCalledWith('alice@example.com', 'LOGIN', '123456');
      expect(result.token).toBe('signed.jwt.token');
      expect(result.user).not.toHaveProperty('password');
    });

    test('should throw 401 when the user does not exist', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(authService.verifyLoginOtp('nobody@example.com', '123456')).rejects.toMatchObject({
        statusCode: httpStatus.UNAUTHORIZED,
      });
      expect(mockedOtpService.verify).not.toHaveBeenCalled();
    });

    test('should propagate the error when the code is invalid', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      const error = Object.assign(new Error('Invalid code'), { statusCode: httpStatus.UNAUTHORIZED });
      mockedOtpService.verify.mockRejectedValue(error);

      await expect(authService.verifyLoginOtp('alice@example.com', '000000')).rejects.toThrow('Invalid code');
    });
  });
});
