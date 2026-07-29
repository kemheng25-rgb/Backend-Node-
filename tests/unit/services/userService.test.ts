import httpStatus from 'http-status';
import User from '../../../src/models/User';
import userService from '../../../src/services/userService';

jest.mock('../../../src/models/User');

const MockedUser = User as jest.MockedClass<typeof User>;

describe('UserService', () => {
  const mockUserData = {
    name: 'Alice',
    email: 'alice@example.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE' as const,
    password: 'password123',
  };

  const mockUser = {
    id: 1,
    ...mockUserData,
    email: mockUserData.email,
    toJSON: () => {
      const { password, ...rest } = { id: 1, ...mockUserData };
      return rest;
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('create()', () => {
    test('should create a user successfully', async () => {
      (MockedUser.findOne as jest.Mock).mockResolvedValue(null);
      (MockedUser.create as jest.Mock).mockResolvedValue(mockUser);

      const result = await userService.create(mockUserData);

      expect(MockedUser.findOne).toHaveBeenCalledWith({ where: { email: mockUserData.email } });
      expect(MockedUser.create).toHaveBeenCalledWith(mockUserData);
      expect(result).not.toHaveProperty('password');
      expect(result.email).toBe(mockUserData.email);
    });

    test('should throw 409 when email already exists', async () => {
      (MockedUser.findOne as jest.Mock).mockResolvedValue(mockUser);

      await expect(userService.create(mockUserData)).rejects.toMatchObject({
        statusCode: httpStatus.CONFLICT,
        message: expect.stringContaining('already exists'),
      });
    });
  });

  describe('findAll()', () => {
    test('should return a paginated result with defaults', async () => {
      (MockedUser.findAndCountAll as jest.Mock).mockResolvedValue({ rows: [mockUser], count: 1 });

      const result = await userService.findAll();

      expect(MockedUser.findAndCountAll).toHaveBeenCalledWith({
        where: {},
        order: [['createdAt', 'DESC']],
        limit: 20,
        offset: 0,
      });
      expect(result).toEqual({ items: [mockUser.toJSON()], total: 1, page: 1, limit: 20, totalPages: 1 });
    });

    test('should filter by status and apply pagination offset', async () => {
      (MockedUser.findAndCountAll as jest.Mock).mockResolvedValue({ rows: [mockUser], count: 25 });

      const result = await userService.findAll('ACTIVE', { page: 2, limit: 10 });

      expect(MockedUser.findAndCountAll).toHaveBeenCalledWith({
        where: { status: 'ACTIVE' },
        order: [['createdAt', 'DESC']],
        limit: 10,
        offset: 10,
      });
      expect(result.totalPages).toBe(3);
    });
  });

  describe('findById()', () => {
    test('should return user when found', async () => {
      (MockedUser.findByPk as jest.Mock).mockResolvedValue(mockUser);

      const result = await userService.findById(1);

      expect(MockedUser.findByPk).toHaveBeenCalledWith(1);
      expect(result).not.toHaveProperty('password');
    });

    test('should throw 404 when not found', async () => {
      (MockedUser.findByPk as jest.Mock).mockResolvedValue(null);

      await expect(userService.findById(99)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('update()', () => {
    test('should update user successfully when email unchanged', async () => {
      const updateData = { name: 'Bob' };
      const existingUser = {
        ...mockUser,
        update: jest.fn().mockResolvedValue(undefined),
      };

      (MockedUser.findByPk as jest.Mock).mockResolvedValue(existingUser);

      await userService.update(1, updateData);

      expect(MockedUser.findByPk).toHaveBeenCalledWith(1);
      expect(existingUser.update).toHaveBeenCalledWith(updateData);
      expect(MockedUser.findOne).not.toHaveBeenCalled();
    });

    test('should throw 409 when changing email to one already in use', async () => {
      const existingUser = {
        ...mockUser,
        update: jest.fn(),
      };
      (MockedUser.findByPk as jest.Mock).mockResolvedValue(existingUser);
      (MockedUser.findOne as jest.Mock).mockResolvedValue({ id: 2, email: 'taken@example.com' });

      await expect(userService.update(1, { email: 'taken@example.com' })).rejects.toMatchObject({
        statusCode: httpStatus.CONFLICT,
      });
      expect(existingUser.update).not.toHaveBeenCalled();
    });

    test('should throw 404 when updating non-existent user', async () => {
      (MockedUser.findByPk as jest.Mock).mockResolvedValue(null);

      await expect(userService.update(99, mockUserData)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });

  describe('delete()', () => {
    test('should delete user successfully', async () => {
      const mockDestroy = jest.fn();
      (MockedUser.findByPk as jest.Mock).mockResolvedValue({ ...mockUser, destroy: mockDestroy });

      await userService.delete(1);

      expect(mockDestroy).toHaveBeenCalled();
    });

    test('should throw 404 when deleting non-existent user', async () => {
      (MockedUser.findByPk as jest.Mock).mockResolvedValue(null);

      await expect(userService.delete(99)).rejects.toMatchObject({
        statusCode: httpStatus.NOT_FOUND,
      });
    });
  });
});
