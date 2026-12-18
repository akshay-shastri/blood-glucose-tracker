const request = require('supertest');
const app = require('../app');
const { pool, query } = require('../config/db');
const migrate = require('../db/migrate');

describe('Readings API & Validation Rules', () => {
  let user1Token;
  let user2Token;

  const testDate = '2026-10-15';
  const secondDate = '2026-10-14';

  beforeAll(async () => {
    await migrate();

    await query("DELETE FROM users WHERE email LIKE '%@testreadings.com'");

    const res1 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Patient One',
        email: 'patient1@testreadings.com',
        password: 'Password123!',
      });
    user1Token = res1.body.token;

    const res2 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Patient Two',
        email: 'patient2@testreadings.com',
        password: 'Password123!',
      });
    user2Token = res2.body.token;
  });

  afterAll(async () => {
    await query("DELETE FROM users WHERE email LIKE '%@testreadings.com'");
    await pool.end();
  });

  // Rule 1: Value is required
  it('Rule 1: should return "Please enter a glucose value." when value is missing', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Please enter a glucose value.');
  });

  // Rule 2: Value must be a whole number between 40 and 600
  it('Rule 2: should return "Value must be between 40 and 600 mg/dl." when value < 40', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 35,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  it('Rule 2: should return "Value must be between 40 and 600 mg/dl." when value > 600', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 650,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  it('Rule 2: should return "Value must be between 40 and 600 mg/dl." when value is not a whole number', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 120.5,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
  });

  // Rule 5: Date cannot be in the future
  it('Rule 5: should return "Date cannot be in the future." when date is tomorrow or beyond', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 5);
    const futureDate = tomorrow.toISOString().split('T')[0];

    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: futureDate,
        time_slot: 'Morning (fasting)',
        value: 100,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Date cannot be in the future.');
  });

  it('should reject impossible calendar dates like 2026-02-31', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: '2026-02-31',
        time_slot: 'Morning (fasting)',
        value: 100,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('valid date');
  });

  // Successfully create reading 1
  let createdReadingId;
  it('should successfully create a valid reading', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 95,
      });

    expect(res.status).toBe(201);
    expect(res.body.reading).toHaveProperty('id');
    expect(res.body.reading.glucose_value).toBe(95);
    createdReadingId = res.body.reading.id;
  });

  // Rule 3: Only one reading per slot per day
  it('Rule 3: should return "You already have a Morning (fasting) reading for this date." when duplicate slot', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 105,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('You already have a Morning (fasting) reading for this date.');
  });

  // Add 3 more slots: After breakfast, After lunch, After dinner
  it('should allow adding the remaining 3 slots for the day', async () => {
    const res2 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: testDate, time_slot: 'After breakfast', value: 130 });
    expect(res2.status).toBe(201);

    const res3 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: testDate, time_slot: 'After lunch', value: 145 });
    expect(res3.status).toBe(201);

    const res4 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: testDate, time_slot: 'After dinner', value: 120 });
    expect(res4.status).toBe(201);
  });

  // Rule 4: Maximum 4 readings per day
  it('Rule 4: should return "You can add only 4 readings per day." when attempting a 5th reading', async () => {
    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        date: testDate,
        time_slot: 'Morning (fasting)',
        value: 110,
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('You can add only 4 readings per day.');
  });

  // Pagination check
  it('should support pagination on GET /api/readings?page=1&limit=2', async () => {
    const res = await request(app)
      .get('/api/readings?page=1&limit=2')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.readings.length).toBe(2);
    expect(res.body.pagination.total).toBe(4);
    expect(res.body.pagination.totalPages).toBe(2);
  });

  // User isolation
  it('User Isolation: User 2 should NOT see User 1 readings', async () => {
    const res = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${user2Token}`);

    expect(res.status).toBe(200);
    expect(res.body.readings.length).toBe(0);
  });

  it('User Isolation: User 2 should NOT be able to view User 1 reading by ID', async () => {
    const res = await request(app)
      .get(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user2Token}`);

    expect(res.status).toBe(404);
  });

  it('User Isolation: User 2 should NOT be able to edit User 1 reading', async () => {
    const res = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ value: 200 });

    expect(res.status).toBe(404);
  });

  it('User Isolation: User 2 should NOT be able to delete User 1 reading', async () => {
    const res = await request(app)
      .delete(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user2Token}`);

    expect(res.status).toBe(404);
  });

  // Invalid ID validation
  it('should return 400 for non-numeric reading ID', async () => {
    const res = await request(app)
      .put('/api/readings/not-an-id')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ value: 110 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid reading ID.');
  });

  // Update validation rules
  it('PUT validation: should reject invalid value, future date, invalid date format, and duplicate slot', async () => {
    const badVal = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ value: 650 });
    expect(badVal.status).toBe(400);
    expect(badVal.body.error).toBe('Value must be between 40 and 600 mg/dl.');

    const decimalVal = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ value: 110.5 });
    expect(decimalVal.status).toBe(400);
    expect(decimalVal.body.error).toBe('Value must be between 40 and 600 mg/dl.');

    const future = new Date();
    future.setDate(future.getDate() + 3);
    const futureRes = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: future.toISOString().split('T')[0], value: 110 });
    expect(futureRes.status).toBe(400);
    expect(futureRes.body.error).toBe('Date cannot be in the future.');

    const badDate = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: '2026-02-31', value: 110 });
    expect(badDate.status).toBe(400);

    const dupSlot = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ time_slot: 'After lunch', value: 110 });
    expect(dupSlot.status).toBe(400);
    expect(dupSlot.body.error).toBe('You already have an After lunch reading for this date.');
  });

  // Update moving to a full day (Rule 4)
  it('PUT validation: should reject moving a reading to a day that already has 4 readings', async () => {
    const extraRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: secondDate, time_slot: 'Morning (fasting)', value: 92 });
    expect(extraRes.status).toBe(201);

    const moveRes = await request(app)
      .put(`/api/readings/${extraRes.body.reading.id}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ date: testDate, time_slot: 'Morning (fasting)', value: 99 });
    expect(moveRes.status).toBe(400);
    expect(moveRes.body.error).toBe('You can add only 4 readings per day.');
  });

  // Update reading
  it('should allow User 1 to edit their own reading', async () => {
    const res = await request(app)
      .put(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ value: 98 });

    expect(res.status).toBe(200);
    expect(res.body.reading.glucose_value).toBe(98);
  });

  // Delete reading
  it('should allow User 1 to delete their reading', async () => {
    const res = await request(app)
      .delete(`/api/readings/${createdReadingId}`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toContain('deleted successfully');
  });
});
