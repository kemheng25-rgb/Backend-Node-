import httpStatus from 'http-status';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { Prisma, UserStatus } from '../generated/prisma/client';
import ApiError from '../utils/ApiError';
import { toUserResponse, UserResponse } from '../utils/toUserResponse';
import otpService from './otpService';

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

const SALT_ROUNDS = 10;

class UserService {

  async create(data: Prisma.UserCreateInput): Promise<UserResponse> {
    // TEMPORARY for testing — re-register with an existing email overwrites the
    // old row instead of returning 409, so the same test address can be reused
    // freely. Revert to the 409-on-duplicate check before any real use.
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      await prisma.user.delete({ where: { email: data.email } });
    }

    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
    const user = await prisma.user.create({
      data: { ...data, password: hashedPassword, emailVerified: false },
    });

    await otpService.createAndSend(user.email, 'EMAIL_VERIFICATION');

    return toUserResponse(user);
  }

  async verifyEmail(email: string, code: string): Promise<UserResponse> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, 'No account found for this email');
    }
    if (user.emailVerified) {
      return toUserResponse(user);
    }

    await otpService.verify(email, 'EMAIL_VERIFICATION', code);

    const updated = await prisma.user.update({ where: { email }, data: { emailVerified: true } });
    return toUserResponse(updated);
  }

  async resendVerification(email: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, 'No account found for this email');
    }
    if (user.emailVerified) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email is already verified');
    }

    await otpService.createAndSend(email, 'EMAIL_VERIFICATION');
  }

  async findAll(
    status?: UserStatus,
    { page = 1, limit = 20 }: PaginationOptions = {}
  ): Promise<PaginatedResult<UserResponse>> {
    const where = status ? { status } : {};

    const [rows, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      items: rows.map(toUserResponse),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 0,
    };
  }

  async findById(id: number): Promise<UserResponse> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    return toUserResponse(user);
  }

  async update(id: number, data: Prisma.UserUpdateInput): Promise<UserResponse> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }

    // If email changed, check uniqueness
    if (typeof data.email === 'string' && data.email !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        throw new ApiError(httpStatus.CONFLICT, 'Email already in use');
      }
    }

    const updateData: Prisma.UserUpdateInput = { ...data };
    if (typeof updateData.password === 'string') {
      updateData.password = await bcrypt.hash(updateData.password, SALT_ROUNDS);
    }

    const updated = await prisma.user.update({ where: { id }, data: updateData });
    return toUserResponse(updated);
  }

  async delete(id: number): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new ApiError(httpStatus.NOT_FOUND, `User not found with id: ${id}`);
    }
    await prisma.user.delete({ where: { id } });
  }
}

export default new UserService();
