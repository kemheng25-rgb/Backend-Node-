import httpStatus from 'http-status';
import User, { UserCreationAttributes, UserResponse, UserStatus } from '../models/User';
import ApiError from '../utils/ApiError';

interface PaginationOptions {
  page?: number;
  limit?: number;
}

interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

class UserService {

  async create(userData: UserCreationAttributes): Promise<UserResponse> {
    const existing = await User.findOne({ where: { email: userData.email } });
    if (existing) {
      throw new ApiError(httpStatus.CONFLICT, 'User already exists with this email');
    }
    const user = await User.create(userData);
    return user.toJSON();
  }

  async findAll(
    status?: UserStatus,
    { page = 1, limit = 20 }: PaginationOptions = {}
  ): Promise<PaginatedResult<UserResponse>> {
    const where = status ? { status } : {};
    const offset = (page - 1) * limit;

    const { rows, count } = await User.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map((u) => u.toJSON()),
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit) || 0,
    };
  }

  async findById(id: number): Promise<UserResponse> {
    const user = await User.findByPk(id);
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    return user.toJSON();
  }

  async update(id: number, userData: Partial<UserCreationAttributes>): Promise<UserResponse> {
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

  async delete(id: number): Promise<void> {
    const user = await User.findByPk(id);
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    await user.destroy();
  }
}

export default new UserService();
