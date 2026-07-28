const httpStatus = require('http-status');
const User = require('../../../src/models/User');
const userService = require('../../../src/services/userService');

// Mock the User model
jest.mock('../../../src/models/User');

describe('UserService', () => {
  const mockUserData = {
    name: 'Alice',
    email: 'alice@example.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE',
  };

  const mockUser = {
    id: 1,
    ...mockUserData,
    toJSON: () => ({ id: 1, ...mockUserData }),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ── create ──────────────────────────────────────
  describe('create()', () => {
    test('should create a user successfully', async () => {
      User.findOne.mockResolvedValue(null);
      User.create.mockResolvedValue(mockUser);

      const result = await userService.create(mockUserData);

      expect(User.findOne).toHaveBeenCalledWith({ where: { email: mockUserData.email } });
      expect(User.create).toHaveBeenCalledWith(mockUserData);
      expect(result).toEqual({ id: 1, ...mockUserData });
    });

    test('should throw 409 when email already exists', async () => {
      User.findOne.mockResolvedValue(mockUser);

      await expect(userService.create(mockUserData)).rejects.toMatchObject({
        statusCode: httpStatus.CONFLICT,
        message: expect.stringContaining('already exists'),
      });
    });
  });

  // ── findAll ─────────────────────────────────────
  describe('findAll()', () => {
    test('should return all users', async () => {
      User.findAll.mockResolvedValue([mockUser]);

      const result = await userService.findAll();

      expect(User.findAll).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });

    test('should filter by status when provided', async () => {
      User.findAll.mockResolvedValue([mockUser]);

      await userService.findAll('ACTIVE');

      expect(User.findAll).toHaveBeenCalledWith({
        where: { status: 'ACTIVE' },
        order: [['createdAt', 'DESC']],
      });
    });
  });

  // ── findById ────────────────────────────────────
  describe('findById()', () => {
    test('should return user when found', async () => {
      User.findByPk.mockResolvedValue(mockUser);

      const result = await userService.findById(1);

      expect(User.findByPk).toHaveBeenCalledWith(1);
      expect(result).toEqual({ id: 1, ...mockUserData });
    });

    test('should throw 404 when not found', async () => {
      User.findByPk.mockResolvedValue(null);

      await expect(userService.findById(99)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  // ── update ──────────────────────────────────────
  describe('update()', () => {
    test('should update user successfully', async () => {
      const updateData = { name: 'Bob', email: 'bob@example.com' };
      const existingUser = {
        ...mockUser,
        email: 'alice@example.com', // same as original
        update: jest.fn().mockResolvedValue({
          ...mockUser,
          name: 'Bob',
          email: 'bob@example.com',
          toJSON: () => ({ id: 1, ...mockUser, ...updateData }),
        }),
      };

      User.findByPk.mockResolvedValue(existingUser);
      User.findOne.mockResolvedValue(null);

      const result = await userService.update(1, updateData);

      expect(User.findByPk).toHaveBeenCalledWith(1);
      expect(existingUser.update).toHaveBeenCalledWith(updateData);
    });

    test('should throw 404 when updating non-existent user', async () => {
      User.findByPk.mockResolvedValue(null);

      await expect(userService.update(99, mockUserData)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  // ── delete ──────────────────────────────────────
  describe('delete()', () => {
    test('should delete user successfully', async () => {
      const mockDestroy = jest.fn();
      User.findByPk.mockResolvedValue({ ...mockUser, destroy: mockDestroy });

      await userService.delete(1);

      expect(mockDestroy).toHaveBeenCalled();
    });

    test('should throw 404 when deleting non-existent user', async () => {
      User.findByPk.mockResolvedValue(null);

      await expect(userService.delete(99)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });
});
