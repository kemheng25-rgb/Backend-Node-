import request from 'supertest';
import express, { Express } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { sendMail } from '../../src/utils/mailer';

jest.mock('../../src/utils/mailer');

const mockedSendMail = sendMail as jest.Mock;

function lastOtpCodeFor(email: string): string {
  const calls = mockedSendMail.mock.calls.filter(([opts]) => opts.to === email);
  const lastCall = calls[calls.length - 1];
  const match = /\b(\d{6})\b/.exec(lastCall[0].text);
  if (!match) throw new Error(`No OTP code found in email sent to ${email}`);
  return match[1];
}

describe('Auth API Integration', () => {
  let app: Express;
  const email = 'alice@example.com';
  const password = 'password123';

  beforeAll(async () => {
    app = express();
    app.use(express.json());

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { connectDatabase, prisma } = require('../../src/config/database');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const registerRoutes = require('../../src/routes').default;

    await connectDatabase();
    await prisma.otp.deleteMany();
    await prisma.user.deleteMany();
    registerRoutes(app);
    app.use(errorHandler);

    await request(app).post('/api/v1/users').send({
      name: 'Alice',
      email,
      phone: '+123456789',
      age: 30,
      status: 'ACTIVE',
      password,
    });
    await request(app).post('/api/v1/auth/verify-email').send({ email, code: lastOtpCodeFor(email) });
  });

  afterAll(async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { prisma } = require('../../src/config/database');
    await prisma.$disconnect();
  });

  describe('POST /api/v1/auth/login (step 1: credentials -> OTP)', () => {
    test('should accept valid, verified credentials and report otpRequired', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });

      expect(res.status).toBe(200);
      expect(res.body.data.otpRequired).toBe(true);
      expect(mockedSendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: email, subject: expect.stringMatching(/login/i) })
      );
    });

    test('should return 401 for a wrong password', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'wrong-password' });

      expect(res.status).toBe(401);
    });

    test('should return 401 for an unknown email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.com', password });

      expect(res.status).toBe(401);
    });

    test('should return 403 for an unverified account', async () => {
      const unverifiedEmail = 'unverified@example.com';
      await request(app).post('/api/v1/users').send({
        name: 'Unverified',
        email: unverifiedEmail,
        phone: '+123456789',
        age: 25,
        status: 'ACTIVE',
        password,
      });

      const res = await request(app).post('/api/v1/auth/login').send({ email: unverifiedEmail, password });

      expect(res.status).toBe(403);
    });

    test('should return 400 when the body fails validation', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/v1/auth/verify-login-otp (step 2: OTP -> token)', () => {
    test('should issue a token for a valid code', async () => {
      await request(app).post('/api/v1/auth/login').send({ email, password });

      const res = await request(app)
        .post('/api/v1/auth/verify-login-otp')
        .send({ email, code: lastOtpCodeFor(email) });

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data.user.email).toBe(email);
      expect(res.body.data.user).not.toHaveProperty('password');
    });

    test('should return 400/401 for a wrong code', async () => {
      await request(app).post('/api/v1/auth/login').send({ email, password });

      const res = await request(app).post('/api/v1/auth/verify-login-otp').send({ email, code: '000000' });

      expect([400, 401]).toContain(res.status);
    });
  });
});
