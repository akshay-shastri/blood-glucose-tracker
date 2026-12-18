const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const migrate = require('./migrate');

const DEMO_EMAIL = 'demo@sweety.app';
const DEMO_PASSWORD = 'Password123!';
const DEMO_NAME = 'Alex Morgan (Demo)';

const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getGlucoseValue(slot) {
  if (slot === 'Morning (fasting)') {
    return Math.floor(82 + Math.random() * 28); // 82–109
  }
  if (slot === 'After breakfast') {
    return Math.floor(115 + Math.random() * 40); // 115–154
  }
  if (slot === 'After lunch') {
    return Math.floor(122 + Math.random() * 50); // 122–171
  }
  return Math.floor(110 + Math.random() * 45); // 110–154
}

function addReadingsForDate(targetMap, dateStr, maxCount) {
  if (targetMap.has(dateStr)) return;
  const entries = [];
  for (let s = 0; s < maxCount; s++) {
    entries.push({
      date: dateStr,
      slot: SLOTS[s],
      value: getGlucoseValue(SLOTS[s]),
    });
  }
  targetMap.set(dateStr, entries);
}

async function seed() {
  await migrate();
  const client = await pool.connect();

  try {
    console.log('Seeding demo data...');
    await client.query('BEGIN');

    // Remove previous demo accounts (including legacy demo@kenpath.com if present)
    await client.query('DELETE FROM users WHERE email = ANY($1)', [
      [DEMO_EMAIL, 'demo@kenpath.com'],
    ]);

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const userRes = await client.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [DEMO_NAME, DEMO_EMAIL, passwordHash]
    );
    const userId = userRes.rows[0].id;
    console.log(`Created demo user: ${DEMO_EMAIL} (User ID: ${userId})`);

    const readingsByDate = new Map();
    const today = new Date();
    const todayStr = formatDate(today);

    // 1. Seed previous calendar month + current month up to today (live dashboard data)
    const prevMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const cursor = new Date(prevMonthStart);
    while (formatDate(cursor) <= todayStr) {
      const ds = formatDate(cursor);
      const count = ds === todayStr ? 3 : Math.random() > 0.15 ? 4 : 3;
      addReadingsForDate(readingsByDate, ds, count);
      cursor.setDate(cursor.getDate() + 1);
    }

    // 2. Also seed Sep 2026 & Oct 1–15, 2026 so the assignment example date (15 Oct 2026) always works
    if (todayStr >= '2026-10-15') {
      for (let day = 1; day <= 30; day++) {
        const ds = `2026-09-${String(day).padStart(2, '0')}`;
        addReadingsForDate(readingsByDate, ds, Math.random() > 0.15 ? 4 : 3);
      }
      for (let day = 1; day <= 15; day++) {
        const ds = `2026-10-${String(day).padStart(2, '0')}`;
        addReadingsForDate(readingsByDate, ds, day === 15 ? 4 : Math.random() > 0.15 ? 4 : 3);
      }
    }

    const allReadings = Array.from(readingsByDate.values()).flat();

    for (const r of allReadings) {
      await client.query(
        `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, time_slot) DO UPDATE
         SET glucose_value = EXCLUDED.glucose_value`,
        [userId, r.date, r.slot, r.value]
      );
    }

    await client.query('COMMIT');
    console.log(`Successfully seeded ${allReadings.length} readings for ${DEMO_EMAIL}!`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seeding failed:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = seed;
