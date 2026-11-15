import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export interface WorkerHandle {
  stop: (signal?: string) => Promise<{
    jobsCompleted: boolean;
    remainingJobs: number;
    dbDisconnected: boolean;
  }>;
  loopPromise: Promise<void>;
}

/**
 * Start the standalone AI background worker loop with interruptible sleep,
 * active-job draining on SIGINT/SIGTERM, and idempotent shutdown handling.
 */
export async function startAIWorker(options?: {
  pollIntervalMs?: number;
  shutdownTimeoutMs?: number;
  connectDb?: boolean;
  disconnectDbOnStop?: boolean;
  exitProcessOnStop?: boolean;
  registerSignalHandlers?: boolean;
}): Promise<WorkerHandle> {
  const pollIntervalMs = options?.pollIntervalMs ?? env.WORKER_POLL_INTERVAL_MS ?? 2000;
  const shutdownTimeoutMs = options?.shutdownTimeoutMs ?? env.SHUTDOWN_TIMEOUT_MS ?? 15000;
  const shouldConnectDb = options?.connectDb ?? true;
  const shouldDisconnectDb = options?.disconnectDbOnStop ?? true;
  const shouldExitProcess = options?.exitProcessOnStop ?? true;
  const shouldRegisterSignals = options?.registerSignalHandlers ?? true;

  console.log('🤖 AI StudyMate Background AI Worker starting...');

  if (shouldConnectDb) {
    await connectDatabase();
  }

  AIJobProcessorService.resetShutdownState();
  console.log('⚡ AI Worker connected to MongoDB. Polling for pending jobs...\n');

  let isRunning = true;
  let wakeSleep: (() => void) | null = null;
  let shutdownPromise: Promise<{
    jobsCompleted: boolean;
    remainingJobs: number;
    dbDisconnected: boolean;
  }> | null = null;

  function interruptibleSleep(ms: number): Promise<void> {
    if (!isRunning) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        wakeSleep = null;
        resolve();
      }, ms);
      timer.unref?.();
      wakeSleep = () => {
        clearTimeout(timer);
        wakeSleep = null;
        resolve();
      };
    });
  }

  const loopPromise = (async () => {
    while (isRunning && !AIJobProcessorService.isShuttingDown()) {
      try {
        const processed = await AIJobProcessorService.pollAndProcessNextJob();
        if (!isRunning || AIJobProcessorService.isShuttingDown()) {
          break;
        }
        if (!processed) {
          await interruptibleSleep(pollIntervalMs);
        } else {
          await interruptibleSleep(100);
        }
      } catch (err) {
        console.error('⚠️ Error in worker loop:', sanitizeErrorMessage(err));
        if (isRunning && !AIJobProcessorService.isShuttingDown()) {
          await interruptibleSleep(Math.min(3000, pollIntervalMs));
        }
      }
    }
  })();

  const stop = (
    signal = 'SIGTERM'
  ): Promise<{
    jobsCompleted: boolean;
    remainingJobs: number;
    dbDisconnected: boolean;
  }> => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      console.log(`\n🛑 Received ${signal}. Shutting down AI Worker gracefully...`);
      isRunning = false;
      if (wakeSleep) {
        wakeSleep();
      }

      // Wait for active jobs to finish within bounded shutdown period
      const drainResult = await AIJobProcessorService.gracefulShutdown({
        timeoutMs: shutdownTimeoutMs,
      });

      // Wait for the polling loop to exit if all jobs completed
      if (drainResult.completed) {
        await loopPromise.catch(() => {});
      } else {
        console.warn(
          `⚠️ Worker shutdown timeout (${shutdownTimeoutMs}ms) reached with ${drainResult.remainingJobs} active job(s) remaining. Leases preserved for recovery.`
        );
      }

      let dbDisconnected = false;
      if (shouldDisconnectDb) {
        try {
          await disconnectDatabase();
          dbDisconnected = true;
        } catch (err) {
          console.error(
            '⚠️ Error disconnecting database during worker shutdown:',
            sanitizeErrorMessage(err)
          );
        }
      }

      console.log('👋 AI Worker exited cleanly.');

      if (shouldExitProcess) {
        process.exit(drainResult.completed ? 0 : 1);
      }

      return {
        jobsCompleted: drainResult.completed,
        remainingJobs: drainResult.remainingJobs,
        dbDisconnected,
      };
    })();

    return shutdownPromise;
  };

  if (shouldRegisterSignals) {
    process.on('SIGINT', () => {
      void stop('SIGINT');
    });
    process.on('SIGTERM', () => {
      void stop('SIGTERM');
    });
  }

  return {
    stop,
    loopPromise,
  };
}

const isWorkerMainEntry =
  process.argv[1] &&
  (process.argv[1].endsWith('aiWorker.ts') || process.argv[1].endsWith('aiWorker.js'));

if (isWorkerMainEntry) {
  startAIWorker().catch((err) => {
    console.error('❌ Fatal AI Worker startup error:', sanitizeErrorMessage(err));
    process.exit(1);
  });
}
