import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';
import { prisma } from '../config/database';
import ApiError from '../utils/ApiError';
import config from '../config/environment';
import { toUserResponse, UserResponse } from '../utils/toUserResponse';
import otpService from './otpService';

interface LoginOtpSentResult {
  otpRequired: true;
  message: string;
}

interface LoginResult {
  token: string;
  user: UserResponse;
}

class AuthService {

  // Step 1: verify credentials, then email a one-time code instead of issuing a token directly.
  async login(email: string, password: string): Promise<LoginOtpSentResult> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
    }

    if (!user.emailVerified) {
      throw new ApiError(httpStatus.FORBIDDEN, 'Email not verified. Please verify your email before logging in.');
    }

    await otpService.createAndSend(user.email, 'LOGIN');

    return { otpRequired: true, message: 'A login code has been sent to your email' };
  }

  // Step 2: verify the emailed code, then issue the JWT.
  async verifyLoginOtp(email: string, code: string): Promise<LoginResult> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid email or code');
    }

    await otpService.verify(email, 'LOGIN', code);

    const token = jwt.sign({ sub: String(user.id), email: user.email }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    } as jwt.SignOptions);

    return { token, user: toUserResponse(user) };
  }
}

export default new AuthService();
