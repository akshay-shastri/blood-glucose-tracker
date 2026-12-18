const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL;
const isLocalUrl =
  connectionString &&
  (connectionString.includes('localhost') || connectionString.includes('127.0.0.1'));

const pool = new Pool(
  connectionString
    ? {
      connectionString,
      ...(isLocalUrl ? {} : { ssl: { rejectUnauthorized: false } }),
    }
    : {
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'sweety_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    }
);

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};