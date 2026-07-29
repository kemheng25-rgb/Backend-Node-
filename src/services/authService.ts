import jwt from 'jsonwebtoken';
import httpStatus from 'http-status';
import User, { UserResponse } from '../models/User';
import ApiError from '../utils/ApiError';
import config from '../config/environment';

interface LoginResult {
  token: string;
  user: UserResponse;
}

class AuthService {

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await User.findOne({ where: { email } });
    if (!user || !(await user.comparePassword(password))) {
      throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
    }

    const token = jwt.sign({ sub: String(user.id), email: user.email }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    } as jwt.SignOptions);

    return { token, user: user.toJSON() };
  }
}

export default new AuthService();
