const request = require('supertest');
const app = require('../app');
const { pool, query } = require('../config/db');
const migrate = require('../db/migrate');

describe('Reports API Endpoints', () => {
  let token;
  let emptyUserToken;

  beforeAll(async () => {
    await migrate();

    await query("DELETE FROM users WHERE email LIKE '%@testreports.com'");

    const res1 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Report Test User',
        email: 'reports_user@testreports.com',
        password: 'Password123!',
      });
    token = res1.body.token;
    const userId = res1.body.user.id;

    const res2 = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Empty Report User',
        email: 'empty_user@testreports.com',
        password: 'Password123!',
      });
    emptyUserToken = res2.body.token;

    await query(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
       VALUES 
       ($1, '2026-10-15', 'Morning (fasting)', 95),
       ($1, '2026-10-15', 'After breakfast', 110),
       ($1, '2026-10-15', 'After lunch', 120),
       ($1, '2026-10-05', 'Morning (fasting)', 100),
       ($1, '2026-09-20', 'Morning (fasting)', 110),
       ($1, '2026-09-25', 'After dinner', 150),
       ($1, '2025-12-10', 'Morning (fasting)', 88),
       ($1, '2025-12-20', 'After lunch', 142)`,
      [userId]
    );
  });

  afterAll(async () => {
    await query("DELETE FROM users WHERE email LIKE '%@testreports.com'");
    await pool.end();
  });

  it('should return correct Daily, Month-to-date, and Monthly reports with 1-decimal avg and readable labels', async () => {
    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { daily, monthToDate, monthly } = res.body.reports;

    // Daily: 95, 110, 120 -> sum 325 / 3 = 108.333... -> 108.3
    expect(daily.summary.count).toBe(3);
    expect(daily.summary.highest).toBe(120);
    expect(daily.summary.lowest).toBe(95);
    expect(daily.summary.average).toBe(108.3);
    expect(daily.readings.length).toBe(3);
    expect(daily.dateRange.start).toBe('2026-10-15');
    expect(daily.dateRange.end).toBe('2026-10-15');
    expect(daily.dateRange.label).toBe('15 Oct 2026');

    // Month-to-date: 95, 110, 120, 100 -> sum 425 / 4 = 106.25 -> 106.3
    expect(monthToDate.summary.count).toBe(4);
    expect(monthToDate.summary.highest).toBe(120);
    expect(monthToDate.summary.lowest).toBe(95);
    expect(monthToDate.summary.average).toBe(106.3);
    expect(monthToDate.dateRange.start).toBe('2026-10-01');
    expect(monthToDate.dateRange.end).toBe('2026-10-15');
    expect(monthToDate.dateRange.label).toBe('1 Oct – 15 Oct 2026');

    // Monthly: previous month (Sep 2026) -> 110, 150 -> avg 130
    expect(monthly.summary.count).toBe(2);
    expect(monthly.summary.highest).toBe(150);
    expect(monthly.summary.lowest).toBe(110);
    expect(monthly.summary.average).toBe(130);
    expect(monthly.dateRange.start).toBe('2026-09-01');
    expect(monthly.dateRange.end).toBe('2026-09-30');
    expect(monthly.dateRange.label).toBe('1 Sep – 30 Sep 2026');
  });

  it('should handle January → December previous year rollover correctly', async () => {
    const res = await request(app)
      .get('/api/reports?date=2026-01-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const { monthly } = res.body.reports;
    expect(monthly.dateRange.start).toBe('2025-12-01');
    expect(monthly.dateRange.end).toBe('2025-12-31');
    expect(monthly.dateRange.label).toBe('1 Dec – 31 Dec 2025');
    expect(monthly.summary.count).toBe(2);
    expect(monthly.summary.lowest).toBe(88);
    expect(monthly.summary.highest).toBe(142);
    expect(monthly.summary.average).toBe(115);
  });

  it('should return nulls and count 0 when no readings exist in range (empty state)', async () => {
    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${emptyUserToken}`);

    expect(res.status).toBe(200);
    const { daily, monthToDate, monthly } = res.body.reports;

    expect(daily.summary.count).toBe(0);
    expect(daily.summary.highest).toBeNull();
    expect(daily.summary.lowest).toBeNull();
    expect(daily.summary.average).toBeNull();
    expect(daily.readings.length).toBe(0);

    expect(monthToDate.summary.count).toBe(0);
    expect(monthly.summary.count).toBe(0);
  });

  it('should reject invalid report date strings', async () => {
    const res = await request(app)
      .get('/api/reports?date=2026-02-31')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
  });
});
