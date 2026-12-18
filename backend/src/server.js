const app = require('./app');
const migrate = require('./db/migrate');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Run migrations on startup to ensure database schema is ready
    await migrate();
    app.listen(PORT, () => {
      console.log(`Sweety API server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
