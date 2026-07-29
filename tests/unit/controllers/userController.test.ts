import httpStatus from 'http-status';
import { Request, Response, NextFunction } from 'express';
import userService from '../../../src/services/userService';
import userController from '../../../src/controllers/userController';

jest.mock('../../../src/services/userService');

const mockedUserService = userService as jest.Mocked<typeof userService>;

describe('UserController', () => {
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: NextFunction;

  const mockUser = {
    id: 1,
    name: 'Alice',
    email: 'alice@e.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE' as const,
    emailVerified: false,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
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

  describe('create()', () => {
    test('should return 201 and created user wrapped in data', async () => {
      req.body = mockUser;
      mockedUserService.create.mockResolvedValue(mockUser);

      await userController.create(req as Request, res as Response, next);

      expect(mockedUserService.create).toHaveBeenCalledWith(mockUser);
      expect(res.status).toHaveBeenCalledWith(httpStatus.CREATED);
      expect(res.json).toHaveBeenCalledWith({ data: mockUser });
    });

    test('should call next on error', async () => {
      const error = new Error('DB error');
      mockedUserService.create.mockRejectedValue(error);

      await userController.create(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('findAll()', () => {
    test('should return 200 with paginated envelope', async () => {
      mockedUserService.findAll.mockResolvedValue({
        items: [mockUser],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      await userController.findAll(req as Request, res as Response, next);

      expect(res.status).toHaveBeenCalledWith(httpStatus.OK);
      expect(res.json).toHaveBeenCalledWith({
        data: [mockUser],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    });

    test('should pass status/page/limit query params to service', async () => {
      req.query = { status: 'ACTIVE', page: 2, limit: 10 } as unknown as Request['query'];
      mockedUserService.findAll.mockResolvedValue({
        items: [mockUser],
        total: 1,
        page: 2,
        limit: 10,
        totalPages: 1,
      });

      await userController.findAll(req as Request, res as Response, next);

      expect(mockedUserService.findAll).toHaveBeenCalledWith('ACTIVE', { page: 2, limit: 10 });
    });

    test('should call next on error', async () => {
      const error = new Error('DB error');
      mockedUserService.findAll.mockRejectedValue(error);

      await userController.findAll(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('findById()', () => {
    test('should return 200 and user wrapped in data', async () => {
      req.params = { id: '1' };
      mockedUserService.findById.mockResolvedValue(mockUser);

      await userController.findById(req as Request, res as Response, next);

      expect(mockedUserService.findById).toHaveBeenCalledWith(1);
      expect(res.json).toHaveBeenCalledWith({ data: mockUser });
    });
  });

  describe('update()', () => {
    test('should return 200 and updated user', async () => {
      req.params = { id: '1' };
      req.body = { name: 'Bob' };
      const updated = { ...mockUser, name: 'Bob' };
      mockedUserService.update.mockResolvedValue(updated);

      await userController.update(req as Request, res as Response, next);

      expect(mockedUserService.update).toHaveBeenCalledWith(1, { name: 'Bob' });
      expect(res.json).toHaveBeenCalledWith({ data: updated });
    });

    test('should call next on error', async () => {
      req.params = { id: '1' };
      const error = new Error('DB error');
      mockedUserService.update.mockRejectedValue(error);

      await userController.update(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe('delete()', () => {
    test('should return 204', async () => {
      req.params = { id: '1' };
      mockedUserService.delete.mockResolvedValue();

      await userController.delete(req as Request, res as Response, next);

      expect(mockedUserService.delete).toHaveBeenCalledWith(1);
      expect(res.status).toHaveBeenCalledWith(httpStatus.NO_CONTENT);
      expect(res.send).toHaveBeenCalled();
    });

    test('should call next on error', async () => {
      req.params = { id: '1' };
      const error = new Error('DB error');
      mockedUserService.delete.mockRejectedValue(error);

      await userController.delete(req as Request, res as Response, next);

      expect(next).toHaveBeenCalledWith(error);
    });
  });
});
