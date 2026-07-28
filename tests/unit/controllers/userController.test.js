const httpStatus = require('http-status');
const userService = require('../../../src/services/userService');
const userController = require('../../../src/controllers/userController');

// Mock the service
jest.mock('../../../src/services/userService');

describe('UserController', () => {
  let req, res, next;

  const mockUser = {
    id: 1,
    name: 'Alice',
    email: 'alice@e.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    req = { body: {}, params: {}, query: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  // ── create ──────────────────────────────────────
  describe('create()', () => {
    test('should return 201 and created user', async () => {
      req.body = mockUser;
      userService.create.mockResolvedValue(mockUser);

      await userController.create(req, res, next);

      expect(userService.create).toHaveBeenCalledWith(mockUser);
      expect(res.status).toHaveBeenCalledWith(httpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith(mockUser);
    });

    test('should call next on error', async () => {
      const error = new Error('DB error');
      userService.create.mockRejectedValue(error);

      await userController.create(req, res, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  // ── findAll ─────────────────────────────────────
  describe('findAll()', () => {
    test('should return 200 and users list', async () => {
      userService.findAll.mockResolvedValue([mockUser]);

      await userController.findAll(req, res, next);

      expect(res.status).toHaveBeenCalledWith(httpStatus.OK);
      expect(res.json).toHaveBeenCalledWith([mockUser]);
    });

    test('should pass status query param to service', async () => {
      req.query.status = 'ACTIVE';
      userService.findAll.mockResolvedValue([mockUser]);

      await userController.findAll(req, res, next);

      expect(userService.findAll).toHaveBeenCalledWith('ACTIVE');
    });
  });

  // ── findById ────────────────────────────────────
  describe('findById()', () => {
    test('should return 200 and user', async () => {
      req.params.id = '1';
      userService.findById.mockResolvedValue(mockUser);

      await userController.findById(req, res, next);

      expect(userService.findById).toHaveBeenCalledWith('1');
      expect(res.json).toHaveBeenCalledWith(mockUser);
    });
  });

  // ── update ──────────────────────────────────────
  describe('update()', () => {
    test('should return 200 and updated user', async () => {
      req.params.id = '1';
      req.body = { name: 'Bob' };
      const updated = { ...mockUser, name: 'Bob' };
      userService.update.mockResolvedValue(updated);

      await userController.update(req, res, next);

      expect(userService.update).toHaveBeenCalledWith('1', { name: 'Bob' });
      expect(res.json).toHaveBeenCalledWith(updated);
    });
  });

  // ── delete ──────────────────────────────────────
  describe('delete()', () => {
    test('should return 204', async () => {
      req.params.id = '1';
      userService.delete.mockResolvedValue();

      await userController.delete(req, res, next);

      expect(userService.delete).toHaveBeenCalledWith('1');
      expect(res.status).toHaveBeenCalledWith(httpStatus.NO_CONTENT);
      expect(res.send).toHaveBeenCalled();
    });
  });
});
