import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedDatabaseIfEmpty } from './scripts/seedData.js';

async function startServer() {
  await connectDB();

  if (env.useMemoryDb) {
    await seedDatabaseIfEmpty();
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[API] IncidentPulse server running on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[API] Failed to start server:', err);
  process.exit(1);
});
