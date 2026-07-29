import request from 'supertest';
import app from '../../src/index';

describe('App-level behaviors', () => {
  test('GET /health returns 200 OK with a timestamp', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body).toHaveProperty('timestamp');
  });

  test('unmatched routes fall through to the central error handler as a 404', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.message).toContain('not found');
  });

  test('GET /swagger.json exposes the OpenAPI spec', async () => {
    const res = await request(app).get('/swagger.json');

    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.0');
  });
});
