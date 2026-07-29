import { Express } from 'express';
import userRoutes from './userRoutes';
import authRoutes from './authRoutes';

export default (app: Express): void => {
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
};
