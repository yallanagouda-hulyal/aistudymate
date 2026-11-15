import { Server } from 'http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { AIJobProcessorService } from './services/aiJobProcessor.service.js';
import { sanitizeErrorMessage } from './utils/sanitizer.js';

export interface GracefulShutdownOptions {
  timeoutMs?: number;
  exitProcess?: boolean;
  disconnectDb?: () => Promise<void>;
}

export interface GracefulShutdownResult {
  signal: string;
  httpClosed: boolean;
  jobsCompleted: boolean;
  remainingJobs: number;
  dbDisconnected: boolean;
}

/**
 * Creates an idempotent graceful shutdown handler for the HTTP server and inline AI worker.
 * Ensures:
 * 1. Duplicate SIGTERM/SIGINT signals share the same in-flight shutdown promise.
 * 2. New HTTP requests and new background queue polls are stopped immediately.
 * 3. Active in-flight AI jobs are allowed to finish and persist before MongoDB disconnects.
 * 4. MongoDB disconnects cleanly only after active work settles (or bounded timeout expires).
 */
export function createServerShutdownHandler(
  server: Server,
  options?: GracefulShutdownOptions
): (signal: string) => Promise<GracefulShutdownResult> {
  let shutdownPromise: Promise<GracefulShutdownResult> | null = null;

  return (signal: string): Promise<GracefulShutdownResult> => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    const timeoutMs = options?.timeoutMs ?? env.SHUTDOWN_TIMEOUT_MS ?? 15000;
    const shouldExit = options?.exitProcess ?? true;
    const disconnectFn = options?.disconnectDb ?? disconnectDatabase;

    shutdownPromise = (async (): Promise<GracefulShutdownResult> => {
      console.log(`\n🛑 Received ${signal}. Gracefully shutting down server...`);

      // 1. Stop background queue polling immediately
      AIJobProcessorService.stopBackgroundQueue();

      // 2. Stop accepting new HTTP connections
      const httpClosePromise = new Promise<boolean>((resolve) => {
        if (!server.listening) {
          resolve(true);
          return;
        }
        server.close((err) => {
          if (err) {
            console.warn('[Server] HTTP server close warning:', sanitizeErrorMessage(err));
            resolve(false);
            return;
          }
          console.log('HTTP server closed.');
          resolve(true);
        });
      });

      let httpTimeoutHandle: NodeJS.Timeout | null = null;
      const boundedHttpClose = Promise.race([
        httpClosePromise,
        new Promise<boolean>((resolve) => {
          httpTimeoutHandle = setTimeout(() => resolve(false), timeoutMs);
          httpTimeoutHandle.unref?.();
        }),
      ]).finally(() => {
        if (httpTimeoutHandle) {
          clearTimeout(httpTimeoutHandle);
        }
      });

      // 3. Wait for active AI jobs to complete within bounded timeout BEFORE disconnecting MongoDB
      const [httpClosed, jobDrainResult] = await Promise.all([
        boundedHttpClose,
        AIJobProcessorService.gracefulShutdown({ timeoutMs }),
      ]);

      if (!jobDrainResult.completed) {
        console.warn(
          `⚠️ Bounded shutdown timeout (${timeoutMs}ms) reached with ${jobDrainResult.remainingJobs} active job(s) still running. Leases preserved for stale recovery.`
        );
      }

      // 4. Close MongoDB connection cleanly after active jobs have settled or timed out
      let dbDisconnected = false;
      try {
        await disconnectFn();
        dbDisconnected = true;
      } catch (err) {
        console.error('⚠️ Error disconnecting database during shutdown:', sanitizeErrorMessage(err));
      }

      const result: GracefulShutdownResult = {
        signal,
        httpClosed,
        jobsCompleted: jobDrainResult.completed,
        remainingJobs: jobDrainResult.remainingJobs,
        dbDisconnected,
      };

      if (shouldExit) {
        process.exit(httpClosed && jobDrainResult.completed ? 0 : 1);
      }

      return result;
    })();

    return shutdownPromise;
  };
}

export async function bootstrap(): Promise<Server> {
  try {
    console.log('🔄 Initializing AI StudyMate Server...');

    // Connect to MongoDB
    await connectDatabase();

    // Start inline background AI queue processor only when ENABLE_INLINE_WORKER is true
    if (AIJobProcessorService.isInlineWorkerEnabled()) {
      AIJobProcessorService.startBackgroundQueue(10000);
      console.log('⚡ Inline AI background queue enabled (ENABLE_INLINE_WORKER=true).');
    } else {
      console.log('⏸️ Inline AI background queue disabled (ENABLE_INLINE_WORKER=false).');
    }

    const app = createApp();

    const server = app.listen(env.PORT, () => {
      console.log(`🚀 AI StudyMate backend listening on port ${env.PORT} (${env.NODE_ENV})`);
      console.log(`🩺 Health check ready at http://localhost:${env.PORT}/api/health`);
    });

    const shutdown = createServerShutdownHandler(server, {
      timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
      exitProcess: true,
    });

    process.on('SIGTERM', () => {
      void shutdown('SIGTERM');
    });
    process.on('SIGINT', () => {
      void shutdown('SIGINT');
    });

    return server;
  } catch (error) {
    console.error('❌ Fatal error during server startup:', sanitizeErrorMessage(error));
    process.exit(1);
  }
}

const isMainEntry =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isMainEntry) {
  void bootstrap();
}
