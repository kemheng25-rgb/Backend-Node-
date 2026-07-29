import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import type { Dialect } from 'sequelize';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production');
  }
  // Dev/test convenience only: tokens won't survive a restart, which is fine outside production.
  jwtSecret = crypto.randomBytes(32).toString('hex');
}

export interface Config {
  port: number;
  nodeEnv: string;
  db: {
    dialect: Dialect;
    storage: string;
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
  };
  rateLimit: {
    windowMs: number;
    max: number;
    authMax: number;
  };
}

const config: Config = {
  port: parseInt(process.env.PORT || '', 10) || 3000,
  nodeEnv,

  db: {
    dialect: (process.env.DB_DIALECT as Dialect) || 'sqlite',
    storage: process.env.DB_STORAGE || './data/database.sqlite',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '', 10) || 5432,
    database: process.env.DB_NAME || 'demodb',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
  },

  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '', 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX || '', 10) || 100,
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '', 10) || 10,
  },
};

export default config;
