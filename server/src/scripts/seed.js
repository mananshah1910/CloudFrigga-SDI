import { connectDB, disconnectDB } from '../config/db.js';
import { DEMO_CREDENTIALS, seedDatabase } from './seedData.js';

async function runSeed() {
  try {
    await connectDB();
    const summary = await seedDatabase({ reset: true });
    console.log('[Seed] Database seeded successfully:', summary);
    console.log(`[Seed] Demo Login -> ${DEMO_CREDENTIALS.email} / ${DEMO_CREDENTIALS.password}`);
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runSeed();
