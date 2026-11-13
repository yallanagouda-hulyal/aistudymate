import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { AIJobProcessorService } from './services/aiJobProcessor.service.js';

async function bootstrap() {
  try {
    console.log('🔄 Initializing AI StudyMate Server...');

    // Connect to MongoDB
    await connectDatabase();

    // Start background AI queue processor
    AIJobProcessorService.startBackgroundQueue(10000);

    const app = createApp();

    const server = app.listen(env.PORT, () => {
      console.log(`🚀 AI StudyMate backend listening on port ${env.PORT} (${env.NODE_ENV})`);
      console.log(`🩺 Health check ready at http://localhost:${env.PORT}/api/health`);
    });

    const shutdown = async (signal: string) => {
      console.log(`\n🛑 Received ${signal}. Gracefully shutting down...`);
      AIJobProcessorService.stopBackgroundQueue();
      server.close(async () => {
        console.log('HTTP server closed.');
        await disconnectDatabase();
        process.exit(0);
      });

      // Force close after 10s timeout
      setTimeout(() => {
        console.error('⚠️ Could not close connections in time, forcefully shutting down');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Fatal error during server startup:', error);
    process.exit(1);
  }
}

bootstrap();
