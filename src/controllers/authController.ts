import { RequestHandler } from 'express';
import httpStatus from 'http-status';
import authService from '../services/authService';
import userService from '../services/userService';

class AuthController {

  login: RequestHandler = async (req, res, next) => {
    try {
      const { email, password } = req.body as { email: string; password: string };
      const result = await authService.login(email, password);
      res.status(httpStatus.OK).json({ data: result });
    } catch (err) {
      next(err);
    }
  };

  verifyLoginOtp: RequestHandler = async (req, res, next) => {
    try {
      const { email, code } = req.body as { email: string; code: string };
      const result = await authService.verifyLoginOtp(email, code);
      res.status(httpStatus.OK).json({ data: result });
    } catch (err) {
      next(err);
    }
  };

  verifyEmail: RequestHandler = async (req, res, next) => {
    try {
      const { email, code } = req.body as { email: string; code: string };
      const user = await userService.verifyEmail(email, code);
      res.status(httpStatus.OK).json({ data: user });
    } catch (err) {
      next(err);
    }
  };

  resendVerification: RequestHandler = async (req, res, next) => {
    try {
      const { email } = req.body as { email: string };
      await userService.resendVerification(email);
      res.status(httpStatus.OK).json({ data: { message: 'Verification code resent' } });
    } catch (err) {
      next(err);
    }
  };
}

export default new AuthController();
