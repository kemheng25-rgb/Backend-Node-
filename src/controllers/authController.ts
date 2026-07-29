import { RequestHandler } from 'express';
import httpStatus from 'http-status';
import authService from '../services/authService';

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
}

export default new AuthController();
