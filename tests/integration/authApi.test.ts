import request from 'supertest';
import express, { Express } from 'express';
import { errorHandler } from '../../src/middlewares/errorHandler';

describe('Auth API Integration', () => {
  let app: Express;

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

    await request(app).post('/api/v1/users').send({
      name: 'Alice',
      email: 'alice@example.com',
      phone: '+123456789',
      age: 30,
      status: 'ACTIVE',
      password: 'password123',
    });
  });

  afterAll(async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { sequelize } = require('../../src/config/database');
    await sequelize.close();
  });

  test('should log in with valid credentials and return a token', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('token');
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user).not.toHaveProperty('password');
  });

  test('should return 401 for a wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  test('should return 401 for an unknown email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(res.status).toBe(401);
  });

  test('should return 400 when the body fails validation', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' });

    expect(res.status).toBe(400);
  });
});
