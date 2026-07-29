import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';
import { prisma } from '../config/database';
import ApiError from '../utils/ApiError';
import config from '../config/environment';
import { toUserResponse, UserResponse } from '../utils/toUserResponse';

interface LoginResult {
  token: string;
  user: UserResponse;
}

class AuthService {

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
    }

    const token = jwt.sign({ sub: String(user.id), email: user.email }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    } as jwt.SignOptions);

    return { token, user: toUserResponse(user) };
  }
}

export default new AuthService();
