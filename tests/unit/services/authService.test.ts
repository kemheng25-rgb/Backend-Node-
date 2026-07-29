import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import authService from '../../../src/services/authService';
import { prisma } from '../../../src/config/database';

jest.mock('../../../src/config/database', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
    },
  },
}));
jest.mock('jsonwebtoken');
jest.mock('bcryptjs');

const mockedPrisma = prisma as unknown as { user: { findUnique: jest.Mock } };
const mockedJwt = jwt as jest.Mocked<typeof jwt>;
const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should return a token and the user on valid credentials', async () => {
    const mockUser = {
      id: 1,
      email: 'alice@example.com',
      password: 'hashed-password',
      name: 'Alice',
      phone: '+123',
      age: 30,
      status: 'ACTIVE',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };
    mockedPrisma.user.findUnique.mockResolvedValue(mockUser);
    (mockedBcrypt.compare as jest.Mock).mockResolvedValue(true);
    (mockedJwt.sign as jest.Mock).mockReturnValue('signed.jwt.token');

    const result = await authService.login('alice@example.com', 'password123');

    expect(mockedBcrypt.compare).toHaveBeenCalledWith('password123', 'hashed-password');
    expect(result.token).toBe('signed.jwt.token');
    expect(result.user).not.toHaveProperty('password');
  });

  test('should throw 401 when the user does not exist', async () => {
    mockedPrisma.user.findUnique.mockResolvedValue(null);

    await expect(authService.login('nobody@example.com', 'password123')).rejects.toMatchObject({
      statusCode: httpStatus.UNAUTHORIZED,
    });
  });

  test('should throw 401 when the password is wrong', async () => {
    mockedPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'alice@example.com',
      password: 'hashed-password',
    });
    (mockedBcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(authService.login('alice@example.com', 'wrong')).rejects.toMatchObject({
      statusCode: httpStatus.UNAUTHORIZED,
    });
  });
});
