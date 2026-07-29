import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import User from '../../../src/models/User';
import authService from '../../../src/services/authService';

jest.mock('../../../src/models/User');
jest.mock('jsonwebtoken');

const MockedUser = User as jest.MockedClass<typeof User>;
const mockedJwt = jwt as jest.Mocked<typeof jwt>;

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('should return a token and the user on valid credentials', async () => {
    const mockUser = {
      id: 1,
      email: 'alice@example.com',
      comparePassword: jest.fn().mockResolvedValue(true),
      toJSON: () => ({ id: 1, email: 'alice@example.com' }),
    };
    (MockedUser.findOne as jest.Mock).mockResolvedValue(mockUser);
    (mockedJwt.sign as jest.Mock).mockReturnValue('signed.jwt.token');

    const result = await authService.login('alice@example.com', 'password123');

    expect(mockUser.comparePassword).toHaveBeenCalledWith('password123');
    expect(result).toEqual({ token: 'signed.jwt.token', user: { id: 1, email: 'alice@example.com' } });
  });

  test('should throw 401 when the user does not exist', async () => {
    (MockedUser.findOne as jest.Mock).mockResolvedValue(null);

    await expect(authService.login('nobody@example.com', 'password123')).rejects.toMatchObject({
      statusCode: httpStatus.UNAUTHORIZED,
    });
  });

  test('should throw 401 when the password is wrong', async () => {
    const mockUser = {
      id: 1,
      email: 'alice@example.com',
      comparePassword: jest.fn().mockResolvedValue(false),
    };
    (MockedUser.findOne as jest.Mock).mockResolvedValue(mockUser);

    await expect(authService.login('alice@example.com', 'wrong')).rejects.toMatchObject({
      statusCode: httpStatus.UNAUTHORIZED,
    });
  });
});
