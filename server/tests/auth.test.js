import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { clearTestDB, closeTestDB, connectTestDB, createApp } from './setup.js';

const app = createApp();

describe('Health & Authentication API', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('GET /api/v1/health returns service and database status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('registers a user, logs in, and retrieves current profile', async () => {
    const registerRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Manan Shah',
      email: 'manan@incidentpulse.dev',
      password: 'SecurePassword123',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.data.token).toBeTruthy();
    expect(registerRes.body.data.user.email).toBe('manan@incidentpulse.dev');
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();

    // Duplicate email rejected with 409
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate User',
      email: 'manan@incidentpulse.dev',
      password: 'SecurePassword123',
    });
    expect(dupRes.status).toBe(409);

    // Login succeeds
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'manan@incidentpulse.dev',
      password: 'SecurePassword123',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;

    // Protected /me succeeds with token
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.name).toBe('Manan Shah');
  });

  it('rejects invalid payloads and unauthorized requests', async () => {
    const badReg = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(badReg.status).toBe(400);
    expect(badReg.body.error.details.length).toBeGreaterThanOrEqual(2);

    const noToken = await request(app).get('/api/v1/auth/me');
    expect(noToken.status).toBe(401);

    const badToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badToken.status).toBe(401);
  });
});
