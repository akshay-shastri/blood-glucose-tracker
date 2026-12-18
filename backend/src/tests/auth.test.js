const request = require('supertest');
const app = require('../app');
const { pool, query } = require('../config/db');
const migrate = require('../db/migrate');

describe('Auth API Endpoints', () => {
  beforeAll(async () => {
    await migrate();
  });

  afterAll(async () => {
    // Clean up test users
    await query("DELETE FROM users WHERE email LIKE '%@testauth.com'");
    await pool.end();
  });

  const testUser = {
    name: 'Test Auth User',
    email: 'auth_test_user@testauth.com',
    password: 'Password123!',
  };

  it('should register a new user successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user).toHaveProperty('id');
    expect(res.body.user.email).toBe(testUser.email.toLowerCase());
  });

  it('should reject registration with duplicate email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(testUser);

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('already exists');
  });

  it('should reject login with incorrect password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testUser.email, password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.error).toContain('Invalid email or password');
  });

  it('should log in successfully with valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: testUser.email, password: testUser.password });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe(testUser.email.toLowerCase());
  });

  it('should protect routes from unauthenticated access', async () => {
    const res = await request(app).get('/api/readings');
    expect(res.status).toBe(401);
    expect(res.body.error).toContain('Authentication required');
  });
});
