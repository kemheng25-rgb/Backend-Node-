const request = require('supertest');
const express = require('express');
const { errorHandler } = require('../../src/middlewares/errorHandler');

// We test the full stack using an in-memory SQLite
// and a lightweight express app with real middleware

describe('User API Integration', () => {
  let app;

  beforeAll(async () => {
    // Set test environment BEFORE any imports
    process.env.NODE_ENV = 'test';
    process.env.DB_STORAGE = ':memory:';

    app = express();
    app.use(express.json());

    // Setup routes same as main app
    const { connectDatabase, sequelize } = require('../../src/config/database');
    const routes = require('../../src/routes');

    await connectDatabase();
    // Force-recreate tables to get a clean state
    await sequelize.sync({ force: true });
    routes(app);
    app.use(errorHandler);
  });

  afterAll(async () => {
    const { sequelize } = require('../../src/config/database');
    await sequelize.close();
  });

  // ── CRUD Tests ─────────────────────────────────
  describe('POST /api/v1/users', () => {
    test('should create a user and return 201', async () => {
      const res = await request(app)
        .post('/api/v1/users')
        .send({
          name: 'Alice',
          email: 'alice@test.com',
          phone: '+123456789',
          age: 30,
          status: 'ACTIVE',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe('Alice');
      expect(res.body.email).toBe('alice@test.com');
    });

    test('should return 400 on invalid input', async () => {
      const res = await request(app)
        .post('/api/v1/users')
        .send({ name: '', email: 'bad', phone: 'x', age: -1, status: 'INVALID' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
    });

    test('should return 409 on duplicate email', async () => {
      await request(app)
        .post('/api/v1/users')
        .send({ name: 'Alice', email: 'dup@test.com', phone: '+111', age: 20, status: 'ACTIVE' });

      const res = await request(app)
        .post('/api/v1/users')
        .send({ name: 'Bob', email: 'dup@test.com', phone: '+222', age: 25, status: 'ACTIVE' });

      expect(res.status).toBe(409);
    });
  });

  describe('GET /api/v1/users', () => {
    test('should return all users', async () => {
      const res = await request(app).get('/api/v1/users');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/v1/users/:id', () => {
    test('should return a user by id', async () => {
      const create = await request(app)
        .post('/api/v1/users')
        .send({ name: 'Bob', email: 'bob@test.com', phone: '+987', age: 25, status: 'ACTIVE' });

      const res = await request(app).get(`/api/v1/users/${create.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body.email).toBe('bob@test.com');
    });

    test('should return 404 for non-existent user', async () => {
      const res = await request(app).get('/api/v1/users/9999');

      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/v1/users/:id', () => {
    test('should update a user', async () => {
      const create = await request(app)
        .post('/api/v1/users')
        .send({ name: 'Charlie', email: 'charlie@test.com', phone: '+555', age: 28, status: 'ACTIVE' });

      const res = await request(app)
        .put(`/api/v1/users/${create.body.id}`)
        .send({ name: 'Charlie Updated', email: 'charlie@test.com', phone: '+555', age: 29, status: 'INACTIVE' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Charlie Updated');
      expect(res.body.age).toBe(29);
      expect(res.body.status).toBe('INACTIVE');
    });
  });

  describe('DELETE /api/v1/users/:id', () => {
    test('should delete a user', async () => {
      const create = await request(app)
        .post('/api/v1/users')
        .send({ name: 'DeleteMe', email: 'delete@test.com', phone: '+123456', age: 99, status: 'ACTIVE' });

      expect(create.status).toBe(201);
      expect(create.body).toHaveProperty('id');

      const res = await request(app).delete(`/api/v1/users/${create.body.id}`);
      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/api/v1/users/${create.body.id}`);
      expect(getRes.status).toBe(404);
    });
  });
});
