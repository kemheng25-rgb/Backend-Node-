const httpStatus = require('http-status');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

class UserService {

  async create(userData) {
    const existing = await User.findOne({ where: { email: userData.email } });
    if (existing) {
      throw new ApiError(httpStatus.CONFLICT, 'User already exists with this email');
    }
    const user = await User.create(userData);
    return user.toJSON();
  }

  async findAll(status) {
    const where = status ? { status } : {};
    const users = await User.findAll({ where, order: [['createdAt', 'DESC']] });
    return users.map((u) => u.toJSON());
  }

  async findById(id) {
    const user = await User.findByPk(id);
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    return user.toJSON();
  }

  async update(id, userData) {
    const user = await User.findByPk(id);
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }

    // If email changed, check uniqueness
    if (userData.email && userData.email !== user.email) {
      const existing = await User.findOne({ where: { email: userData.email } });
      if (existing) {
        throw new ApiError(httpStatus.CONFLICT, 'Email already in use');
      }
    }

    await user.update(userData);
    return user.toJSON();
  }

  async delete(id) {
    const user = await User.findByPk(id);
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    await user.destroy();
  }
}

module.exports = new UserService();
