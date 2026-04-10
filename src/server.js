const app = require('./app');
const config = require('./config');
const db = require('./config/database');

const PORT = config.port;

// Verify database connection before starting
db.raw('SELECT 1')
  .then(() => {
    console.log('✅ Database connected successfully');

    app.listen(PORT, () => {
      console.log(`
╔══════════════════════════════════════════════╗
║         Wallet API v1.0.0            ║
╠══════════════════════════════════════════════╣
║  Server:    http://localhost:${PORT}             ║
║  API Base:  http://localhost:${PORT}/api/v1      ║
║  API Docs:  http://localhost:${PORT}/api-docs    ║
║  Health:    http://localhost:${PORT}/api/v1/health║
║  Env:       ${config.env.padEnd(33)}║
╚══════════════════════════════════════════════╝
      `);
    });
  })
  .catch((err) => {
    console.error('❌ Database connection failed:', err.message);
    process.exit(1);
  });

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  await db.destroy();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received. Shutting down gracefully...');
  await db.destroy();
  process.exit(0);
});
