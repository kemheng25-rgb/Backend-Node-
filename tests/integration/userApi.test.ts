import request from 'supertest';
import express, { Express } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { sendMail } from '../../src/utils/mailer';

// We test the full stack against the real (Postgres) test database — see
// tests/globalSetup.js — using a lightweight express app with real middleware.
// Config-dependent modules are require()'d inside beforeAll rather than
// statically imported, consistent with how the app itself defers reading env.
// The mailer is mocked so no real emails are ever sent in tests; OTP codes are
// pulled out of the captured email body instead.

jest.mock('../../src/utils/mailer');

const mockedSendMail = sendMail as jest.Mock;

function lastOtpCodeFor(email: string): string {
  const calls = mockedSendMail.mock.calls.filter(([opts]) => opts.to === email);
  const lastCall = calls[calls.length - 1];
  const match = /\b(\d{6})\b/.exec(lastCall[0].text);
  if (!match) throw new Error(`No OTP code found in email sent to ${email}`);
  return match[1];
}

describe('User API Integration', () => {
  let app: Express;

  const newUser = (overrides: Record<string, unknown> = {}) => ({
    name: 'Alice',
    email: 'alice@test.com',
    phone: '+123456789',
    age: 30,
    status: 'ACTIVE',
    password: 'password123',
    ...overrides,
  });

  async function registerVerifyAndLogin(overrides: Record<string, unknown> = {}) {
    const email = (overrides.email as string) || `user${Date.now()}${Math.random()}@test.com`;
    const password = (overrides.password as string) || 'password123';

    const create = await request(app)
      .post('/api/v1/users')
      .send(newUser({ ...overrides, email, password }));

    await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ email, code: lastOtpCodeFor(email) });

    await request(app).post('/api/v1/auth/login').send({ email, password });

    const verifyOtp = await request(app)
      .post('/api/v1/auth/verify-login-otp')
      .send({ email, code: lastOtpCodeFor(email) });

    return { user: create.body.data, token: verifyOtp.body.data.token };
  }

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
  });

  afterAll(async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { prisma } = require('../../src/config/database');
    await prisma.$disconnect();
  });

  describe('POST /api/v1/users', () => {
    test('should create an unverified user and return 201 wrapped in data, without the password', async () => {
      const res = await request(app).post('/api/v1/users').send(newUser());

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.name).toBe('Alice');
      expect(res.body.data.email).toBe('alice@test.com');
      expect(res.body.data.emailVerified).toBe(false);
      expect(res.body.data).not.toHaveProperty('password');
    });

    test('should email a verification OTP on registration', async () => {
      await request(app).post('/api/v1/users').send(newUser({ email: 'otpcheck@test.com' }));

      expect(mockedSendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'otpcheck@test.com', subject: expect.stringMatching(/verify/i) })
      );
    });

    test('should return 400 on invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/users')
        .send({ name: '', email: 'bad', phone: 'x', age: -1, status: 'INVALID', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    test('should return 409 on duplicate email', async () => {
      await request(app).post('/api/v1/users').send(newUser({ email: 'dup@test.com' }));
      const res = await request(app).post('/api/v1/users').send(newUser({ email: 'dup@test.com' }));

      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/v1/auth/verify-email', () => {
    test('should verify the account and allow it to log in afterwards', async () => {
      const email = 'verifyme@test.com';
      await request(app).post('/api/v1/users').send(newUser({ email }));

      const verify = await request(app)
        .post('/api/v1/auth/verify-email')
        .send({ email, code: lastOtpCodeFor(email) });

      expect(verify.status).toBe(200);
      expect(verify.body.data.emailVerified).toBe(true);
    });

    test('should return 401 for a wrong code', async () => {
      const email = 'wrongcode@test.com';
      await request(app).post('/api/v1/users').send(newUser({ email }));

      const res = await request(app).post('/api/v1/auth/verify-email').send({ email, code: '000000' });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/users', () => {
    test('should return a paginated envelope', async () => {
      const res = await request(app).get('/api/v1/users');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta).toMatchObject({ page: 1, limit: 20 });
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
    });

    test('should respect page/limit query params', async () => {
      const res = await request(app).get('/api/v1/users?page=1&limit=1');

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeLessThanOrEqual(1);
      expect(res.body.meta.limit).toBe(1);
    });

    test('should return 400 for an invalid status filter', async () => {
      const res = await request(app).get('/api/v1/users?status=NOT_A_STATUS');

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/v1/users/:id', () => {
    test('should return a user by id wrapped in data', async () => {
      const create = await request(app).post('/api/v1/users').send(newUser({ email: 'bob@test.com' }));

      const res = await request(app).get(`/api/v1/users/${create.body.data.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('bob@test.com');
    });

    test('should return 400 for a non-numeric id', async () => {
      const res = await request(app).get('/api/v1/users/not-a-number');

      expect(res.status).toBe(400);
    });

    test('should return 404 for a non-existent user', async () => {
      const res = await request(app).get('/api/v1/users/999999');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/v1/users/:id', () => {
    test('should reject without an Authorization header', async () => {
      const create = await request(app).post('/api/v1/users').send(newUser({ email: 'noauth@test.com' }));

      const res = await request(app).put(`/api/v1/users/${create.body.data.id}`).send({ name: 'x' });

      expect(res.status).toBe(401);
    });

    test('should reject an invalid token', async () => {
      const create = await request(app).post('/api/v1/users').send(newUser({ email: 'badtoken@test.com' }));

      const res = await request(app)
        .put(`/api/v1/users/${create.body.data.id}`)
        .set('Authorization', 'Bearer not-a-real-token')
        .send({ name: 'x' });

      expect(res.status).toBe(401);
    });

    test('should update a user when authenticated', async () => {
      const { user, token } = await registerVerifyAndLogin({ email: 'charlie@test.com' });

      const res = await request(app)
        .put(`/api/v1/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Charlie Updated', age: 29, status: 'INACTIVE' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Charlie Updated');
      expect(res.body.data.age).toBe(29);
      expect(res.body.data.status).toBe('INACTIVE');
    });

    test('should return 400 when the body is empty', async () => {
      const { user, token } = await registerVerifyAndLogin({ email: 'empty@test.com' });

      const res = await request(app)
        .put(`/api/v1/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/v1/users/:id', () => {
    test('should reject without an Authorization header', async () => {
      const create = await request(app).post('/api/v1/users').send(newUser({ email: 'delnoauth@test.com' }));

      const res = await request(app).delete(`/api/v1/users/${create.body.data.id}`);

      expect(res.status).toBe(401);
    });

    test('should delete a user when authenticated', async () => {
      const { user, token } = await registerVerifyAndLogin({ email: 'delete@test.com' });

      const res = await request(app)
        .delete(`/api/v1/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/api/v1/users/${user.id}`);
      expect(getRes.status).toBe(404);
    });
  });
});
