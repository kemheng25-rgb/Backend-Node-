import request from 'supertest';
import express, { Express } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler';

// We test the full stack using an in-memory SQLite
// and a lightweight express app with real middleware.
// Config-dependent modules are require()'d inside beforeAll (after env vars are
// set) rather than statically imported, so they pick up the test DB/env.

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

  async function registerAndLogin(overrides: Record<string, unknown> = {}) {
    const email = (overrides.email as string) || `user${Date.now()}${Math.random()}@test.com`;
    const password = (overrides.password as string) || 'password123';
    const create = await request(app)
      .post('/api/v1/users')
      .send(newUser({ ...overrides, email, password }));

    const login = await request(app).post('/api/v1/auth/login').send({ email, password });

    return { user: create.body.data, token: login.body.data.token };
  }

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DB_STORAGE = ':memory:';

    app = express();
    app.use(express.json());

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { connectDatabase, sequelize } = require('../../src/config/database');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const registerRoutes = require('../../src/routes').default;

    await connectDatabase();
    await sequelize.sync({ force: true });
    registerRoutes(app);
    app.use(errorHandler);
  });

  afterAll(async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { sequelize } = require('../../src/config/database');
    await sequelize.close();
  });

  describe('POST /api/v1/users', () => {
    test('should create a user and return 201 wrapped in data, without the password', async () => {
      const res = await request(app).post('/api/v1/users').send(newUser());

      expect(res.status).toBe(201);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.name).toBe('Alice');
      expect(res.body.data.email).toBe('alice@test.com');
      expect(res.body.data).not.toHaveProperty('password');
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
      const { user, token } = await registerAndLogin({ email: 'charlie@test.com' });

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
      const { user, token } = await registerAndLogin({ email: 'empty@test.com' });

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
      const { user, token } = await registerAndLogin({ email: 'delete@test.com' });

      const res = await request(app)
        .delete(`/api/v1/users/${user.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/api/v1/users/${user.id}`);
      expect(getRes.status).toBe(404);
    });
  });
});
