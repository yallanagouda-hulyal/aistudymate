import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';

let isRunning = true;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startAIWorker(): Promise<void> {
  console.log('🤖 AI StudyMate Background AI Worker starting...');

  await connectDatabase();
  console.log('⚡ AI Worker connected to MongoDB. Polling for pending jobs...\n');

  const shutdown = async (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Shutting down AI Worker gracefully...`);
    isRunning = false;
    await sleep(500);
    await disconnectDatabase();
    console.log('👋 AI Worker exited cleanly.');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  while (isRunning) {
    try {
      const processed = await AIJobProcessorService.pollAndProcessNextJob();
      if (!processed) {
        // Sleep for 2 seconds if queue is empty
        await sleep(2000);
      } else {
        // Yield briefly before checking for more
        await sleep(100);
      }
    } catch (err) {
      console.error('⚠️ Error in worker loop:', err);
      await sleep(3000);
    }
  }
}

startAIWorker().catch((err) => {
  console.error('❌ Fatal AI Worker startup error:', err);
  process.exit(1);
});
