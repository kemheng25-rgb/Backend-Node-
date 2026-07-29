import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET environment variable is required in production');
  }
  // Dev/test convenience only: tokens won't survive a restart, which is fine outside production.
  jwtSecret = crypto.randomBytes(32).toString('hex');
}

// SMTP is required for real OTP delivery in dev/prod. Under test, the mailer
// module is always mocked (no real network calls), so placeholders are fine —
// they just need to exist so config loading itself doesn't throw.
function requireSmtpVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    if (nodeEnv === 'test') return `test-${name.toLowerCase()}`;
    throw new Error(`${name} environment variable is required to send OTP emails`);
  }
  return value;
}

export interface Config {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwt: {
    secret: string;
    expiresIn: string;
  };
  rateLimit: {
    windowMs: number;
    max: number;
    authMax: number;
  };
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
  };
  otp: {
    expiryMinutes: number;
    maxAttempts: number;
  };
}

const config: Config = {
  port: parseInt(process.env.PORT || '', 10) || 3000,
  nodeEnv,
  databaseUrl,

  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '', 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX || '', 10) || 100,
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '', 10) || 10,
  },

  smtp: {
    host: requireSmtpVar('SMTP_HOST'),
    port: parseInt(process.env.SMTP_PORT || '', 10) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: requireSmtpVar('SMTP_USER'),
    pass: requireSmtpVar('SMTP_PASS'),
    from: process.env.SMTP_FROM || 'Demo API <no-reply@example.com>',
  },

  otp: {
    expiryMinutes: parseInt(process.env.OTP_EXPIRY_MINUTES || '', 10) || 10,
    maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS || '', 10) || 5,
  },
};

export default config;
