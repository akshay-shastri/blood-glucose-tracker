const { pool } = require('../config/db');

async function migrate() {
  const client = await pool.connect();
  try {
    console.log('Running database migrations...');
    await client.query('BEGIN');

    // Create users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create readings table
    await client.query(`
      CREATE TABLE IF NOT EXISTS readings (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reading_date DATE NOT NULL,
        time_slot VARCHAR(50) NOT NULL,
        glucose_value INTEGER NOT NULL CHECK (glucose_value >= 40 AND glucose_value <= 600),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT valid_slot CHECK (time_slot IN (
          'Morning (fasting)',
          'After breakfast',
          'After lunch',
          'After dinner'
        )),
        CONSTRAINT unique_user_date_slot UNIQUE (user_id, reading_date, time_slot)
      );
    `);

    // Create index for performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_readings_user_date 
      ON readings(user_id, reading_date DESC);
    `);

    await client.query('COMMIT');
    console.log('Database migrations completed successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = migrate;
