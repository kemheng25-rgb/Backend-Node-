import httpStatus from 'http-status';
import userService from '../../../src/services/userService';
import { prisma } from '../../../src/config/database';
import otpService from '../../../src/services/otpService';

jest.mock('../../../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));
jest.mock('../../../src/services/otpService');

const mockedPrisma = prisma as unknown as {
  user: {
    findUnique: jest.Mock;
    findMany: jest.Mock;
    count: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
};
const mockedOtpService = otpService as jest.Mocked<typeof otpService>;

describe('UserService', () => {
  const mockUserData = {
    name: 'Alice',
    email: 'alice@example.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE' as const,
    password: 'password123',
  };

  const now = new Date('2026-01-01T00:00:00.000Z');
  const mockUser = { id: 1, ...mockUserData, emailVerified: false, createdAt: now, updatedAt: now };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedOtpService.createAndSend.mockResolvedValue();
    mockedOtpService.verify.mockResolvedValue();
  });

  describe('create()', () => {
    test('should create a user successfully', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);
      mockedPrisma.user.create.mockResolvedValue(mockUser);

      const result = await userService.create(mockUserData);

      expect(mockedPrisma.user.findUnique).toHaveBeenCalledWith({ where: { email: mockUserData.email } });
      expect(mockedPrisma.user.create).toHaveBeenCalled();
      expect(result).not.toHaveProperty('password');
      expect(result.email).toBe(mockUserData.email);
    });

    test('should send an email-verification OTP after creating the user', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);
      mockedPrisma.user.create.mockResolvedValue(mockUser);

      await userService.create(mockUserData);

      expect(mockedOtpService.createAndSend).toHaveBeenCalledWith(mockUserData.email, 'EMAIL_VERIFICATION');
    });

    test('should hash the password before storing it', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);
      mockedPrisma.user.create.mockResolvedValue(mockUser);

      await userService.create(mockUserData);

      const createArgs = mockedPrisma.user.create.mock.calls[0][0];
      expect(createArgs.data.password).not.toBe(mockUserData.password);
    });

    test('should throw 409 when email already exists', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(userService.create(mockUserData)).rejects.toMatchObject({
        statusCode: httpStatus.CONFLICT,
        message: expect.stringContaining('already exists'),
      });
    });
  });

  describe('findAll()', () => {
    test('should return a paginated result with defaults', async () => {
      mockedPrisma.user.findMany.mockResolvedValue([mockUser]);
      mockedPrisma.user.count.mockResolvedValue(1);

      const result = await userService.findAll();

      expect(mockedPrisma.user.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 20,
      });
      expect(result.total).toBe(1);
      expect(result.items[0]).not.toHaveProperty('password');
    });

    test('should filter by status and apply pagination offset', async () => {
      mockedPrisma.user.findMany.mockResolvedValue([mockUser]);
      mockedPrisma.user.count.mockResolvedValue(25);

      const result = await userService.findAll('ACTIVE', { page: 2, limit: 10 });

      expect(mockedPrisma.user.findMany).toHaveBeenCalledWith({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        skip: 10,
        take: 10,
      });
      expect(result.totalPages).toBe(3);
    });
  });

  describe('findById()', () => {
    test('should return user when found', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);

      const result = await userService.findById(1);

      expect(mockedPrisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result).not.toHaveProperty('password');
    });

    test('should throw 404 when not found', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.findById(99)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('update()', () => {
    test('should update user successfully when email unchanged', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedPrisma.user.update.mockResolvedValue({ ...mockUser, name: 'Bob' });

      await userService.update(1, { name: 'Bob' });

      expect(mockedPrisma.user.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { name: 'Bob' } });
    });

    test('should throw 409 when changing email to one already in use', async () => {
      mockedPrisma.user.findUnique
        .mockResolvedValueOnce(mockUser)
        .mockResolvedValueOnce({ ...mockUser, id: 2, email: 'taken@example.com' });

      await expect(userService.update(1, { email: 'taken@example.com' })).rejects.toMatchObject({
        statusCode: httpStatus.CONFLICT,
      });
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });

    test('should throw 404 when updating non-existent user', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.update(99, mockUserData)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('delete()', () => {
    test('should delete user successfully', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedPrisma.user.delete.mockResolvedValue(mockUser);

      await userService.delete(1);

      expect(mockedPrisma.user.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    test('should throw 404 when deleting non-existent user', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.delete(99)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('verifyEmail()', () => {
    test('should verify the OTP and mark the user as verified', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
      mockedPrisma.user.update.mockResolvedValue({ ...mockUser, emailVerified: true });

      const result = await userService.verifyEmail(mockUser.email, '123456');

      expect(mockedOtpService.verify).toHaveBeenCalledWith(mockUser.email, 'EMAIL_VERIFICATION', '123456');
      expect(mockedPrisma.user.update).toHaveBeenCalledWith({
        where: { email: mockUser.email },
        data: { emailVerified: true },
      });
      expect(result.emailVerified).toBe(true);
    });

    test('should short-circuit without re-verifying when already verified', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ ...mockUser, emailVerified: true });

      await userService.verifyEmail(mockUser.email, '123456');

      expect(mockedOtpService.verify).not.toHaveBeenCalled();
      expect(mockedPrisma.user.update).not.toHaveBeenCalled();
    });

    test('should throw 404 for an unknown email', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.verifyEmail('nobody@example.com', '123456')).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('resendVerification()', () => {
    test('should send a new verification OTP for an unverified account', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(mockUser);

      await userService.resendVerification(mockUser.email);

      expect(mockedOtpService.createAndSend).toHaveBeenCalledWith(mockUser.email, 'EMAIL_VERIFICATION');
    });

    test('should throw 400 when already verified', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue({ ...mockUser, emailVerified: true });

      await expect(userService.resendVerification(mockUser.email)).rejects.toMatchObject({
        statusCode: httpStatus.BAD_REQUEST,
      });
    });

    test('should throw 404 for an unknown email', async () => {
      mockedPrisma.user.findUnique.mockResolvedValue(null);

      await expect(userService.resendVerification('nobody@example.com')).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });
});
