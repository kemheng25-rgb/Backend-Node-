import { RequestHandler } from 'express';
import httpStatus from 'http-status';
import userService from '../services/userService';
import { UserCreationAttributes, UserStatus } from '../models/User';

class UserController {

  create: RequestHandler = async (req, res, next) => {
    try {
      const user = await userService.create(req.body as UserCreationAttributes);
      res.status(httpStatus.CREATED).json({ data: user });
    } catch (err) {
      next(err);
    }
  };

  findAll: RequestHandler = async (req, res, next) => {
    try {
      const { status, page, limit } = req.query as { status?: UserStatus; page?: number; limit?: number };
      const { items, total, page: p, limit: l, totalPages } = await userService.findAll(status, { page, limit });
      res.status(httpStatus.OK).json({
        data: items,
        meta: { page: p, limit: l, total, totalPages },
      });
    } catch (err) {
      next(err);
    }
  };

  findById: RequestHandler = async (req, res, next) => {
    try {
      const user = await userService.findById(Number(req.params.id));
      res.status(httpStatus.OK).json({ data: user });
    } catch (err) {
      next(err);
    }
  };

  update: RequestHandler = async (req, res, next) => {
    try {
      const user = await userService.update(Number(req.params.id), req.body as Partial<UserCreationAttributes>);
      res.status(httpStatus.OK).json({ data: user });
    } catch (err) {
      next(err);
    }
  };

  delete: RequestHandler = async (req, res, next) => {
    try {
      await userService.delete(Number(req.params.id));
      res.status(httpStatus.NO_CONTENT).send();
    } catch (err) {
      next(err);
    }
  };
}

export default new UserController();
