const httpStatus = require('http-status');
const userService = require('../services/userService');

class UserController {

  async create(req, res, next) {
    try {
      const user = await userService.create(req.body);
      return res.status(httpStatus.CREATED).json(user);
    } catch (err) {
      next(err);
    }
  }

  async findAll(req, res, next) {
    try {
      const { status } = req.query;
      const users = await userService.findAll(status);
      return res.status(httpStatus.OK).json(users);
    } catch (err) {
      next(err);
    }
  }

  async findById(req, res, next) {
    try {
      const user = await userService.findById(req.params.id);
      return res.status(httpStatus.OK).json(user);
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    try {
      const user = await userService.update(req.params.id, req.body);
      return res.status(httpStatus.OK).json(user);
    } catch (err) {
      next(err);
    }
  }

  async delete(req, res, next) {
    try {
      await userService.delete(req.params.id);
      return res.status(httpStatus.NO_CONTENT).send();
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new UserController();
