import mongoose from 'mongoose';
import { Server } from 'http';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { AIJob } from '../models/AIJob.js';
import { Note } from '../models/NoteAndSummary.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { AIProviderService } from '../services/aiProvider.service.js';
import { generateToken, AUTH_COOKIE_NAME } from '../utils/token.js';
import { env, validateEnvConfig } from '../config/env.js';
import { createServerShutdownHandler } from '../server.js';
import { startAIWorker } from '../workers/aiWorker.js';

interface TestResult {
  scenario: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function recordResult(scenario: string, passed: boolean, details?: string) {
  results.push({ scenario, passed, details });
}

async function runJobReliabilityTests() {
  console.log('🧪 Starting Task 1D Background Job Reliability & Atomic Claiming Tests...\n');

  env.AI_MOCK_MODE = true;
  await connectDatabase();

  // Sync indexes so partial unique indexes on sourceJobId and AIJob indexes are active
  await Promise.all([
    AIJob.syncIndexes(),
    Note.syncIndexes(),
  ]);

  const app = createApp();
  const TEST_PORT = 5097;
  const server: Server = app.listen(TEST_PORT);
  const baseUrl = `http://127.0.0.1:${TEST_PORT}/api`;

  await Student.deleteMany({ email: /job_rel_test_.*@example\.com/ });

  try {
    const studentA = await Student.create({
      name: 'Reliability Student A',
      email: `job_rel_test_a_${Date.now()}@example.com`,
      password: 'hashed_password_placeholder',
      onboardingCompleted: true,
      targetExams: ['ssc'],
      dailyStudyGoal: 60,
    });
    const tokenA = generateToken(studentA._id.toString());
    const cookieA = `${AUTH_COOKIE_NAME}=${tokenA}`;

    const studentB = await Student.create({
      name: 'Reliability Student B',
      email: `job_rel_test_b_${Date.now()}@example.com`,
      password: 'hashed_password_placeholder',
      onboardingCompleted: true,
      targetExams: ['upsc'],
      dailyStudyGoal: 60,
    });
    const tokenB = generateToken(studentB._id.toString());
    const cookieB = `${AUTH_COOKIE_NAME}=${tokenB}`;

    const docA = await DocumentModel.create({
      studentId: studentA._id,
      originalFileName: 'Atomic_Claim_Study_Material.pdf',
      storedFileName: `doc_rel_${Date.now()}_a.pdf`,
      storagePath: 'dummy/path/atomic_a.pdf',
      fileSize: 2048,
      pageCount: 2,
      extractedText:
        'Fundamental Rights in the Indian Constitution are enshrined in Part III (Articles 12 to 35). They guarantee civil liberties to all citizens.',
      pageMetadata: [
        { pageNumber: 1, wordCount: 22, charCount: 140, previewText: 'Fundamental Rights Part III' },
        { pageNumber: 2, wordCount: 18, charCount: 110, previewText: 'Constitutional Remedies Article 32' },
      ],
      mimeType: 'application/pdf',
      processingStatus: 'ready',
      contentHash: `hash_rel_${Date.now()}`,
    });

    // =========================================================================
    // Scenario 1: A single worker successfully claiming a pending job
    // =========================================================================
    {
      const job = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const claimed = await AIJobProcessorService.claimJob(job._id.toString(), {
        workerId: 'worker-alpha',
      });

      const passed =
        claimed !== null &&
        claimed.job.status === 'processing' &&
        claimed.job.claimedBy === 'worker-alpha' &&
        typeof claimed.claimToken === 'string' &&
        claimed.claimToken.length > 10 &&
        claimed.job.attempts === 1 &&
        claimed.job.claimedAt instanceof Date &&
        claimed.job.processingStartedAt instanceof Date &&
        claimed.job.leaseExpiresAt instanceof Date &&
        claimed.job.leaseExpiresAt.getTime() > Date.now();

      recordResult(
        '1. Single worker atomically claims a pending job and records claim metadata',
        passed,
        `status=${claimed?.job.status}, claimedBy=${claimed?.job.claimedBy}, attempts=${claimed?.job.attempts}`
      );
    }

    // =========================================================================
    // Scenario 2 & 3: Two concurrent workers competing for one job & only one winning
    // =========================================================================
    {
      const contestedJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'detailed' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      // Fire two concurrent claim requests against MongoDB simultaneously
      const [claim1, claim2] = await Promise.all([
        AIJobProcessorService.claimJob(contestedJob._id.toString(), { workerId: 'worker-1' }),
        AIJobProcessorService.claimJob(contestedJob._id.toString(), { workerId: 'worker-2' }),
      ]);

      const winners = [claim1, claim2].filter((c) => c !== null);
      const losers = [claim1, claim2].filter((c) => c === null);

      const dbJob = await AIJob.findById(contestedJob._id);

      const bothCompeted = winners.length + losers.length === 2;
      const singleWinner =
        winners.length === 1 &&
        losers.length === 1 &&
        dbJob?.status === 'processing' &&
        dbJob?.attempts === 1 &&
        dbJob?.claimedBy === winners[0]!.workerId &&
        dbJob?.claimToken === winners[0]!.claimToken;

      recordResult(
        '2. Two concurrent workers compete simultaneously for the same pending job',
        bothCompeted && singleWinner,
        `Workers raced concurrently; DB attempts incremented exactly once (attempts=${dbJob?.attempts})`
      );

      recordResult(
        '3. Only one worker wins the atomic claim while the second receives null',
        singleWinner,
        `Winner: ${winners[0]?.workerId} (token=${winners[0]?.claimToken.slice(0, 8)}...), Losers: ${losers.length}`
      );
    }

    // =========================================================================
    // Scenario 4: A worker is unable to complete or modify a job it does not own
    // =========================================================================
    {
      const job = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'summary',
        configuration: { summaryType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const realOwner = await AIJobProcessorService.claimJob(job._id.toString(), {
        workerId: 'owner-worker',
      });

      // Stale/rogue worker attempts to update progress and complete using a wrong claimToken
      const rogueProgress = await AIJobProcessorService.updateJobProgressWithOwnership(
        job._id.toString(),
        'stale-or-forged-token-999',
        95
      );

      const rogueCompletion = await AIJobProcessorService.completeJobWithOwnership({
        jobId: job._id.toString(),
        claimToken: 'stale-or-forged-token-999',
        resultId: new mongoose.Types.ObjectId(),
        usage: { inputTokens: 100, outputTokens: 100, estimatedCost: 0.001 },
      });

      const dbJobAfterRogue = await AIJob.findById(job._id);

      // Now real owner completes with valid claimToken
      const realResultId = new mongoose.Types.ObjectId();
      const validCompletion = await AIJobProcessorService.completeJobWithOwnership({
        jobId: job._id.toString(),
        claimToken: realOwner!.claimToken,
        resultId: realResultId,
        usage: { inputTokens: 250, outputTokens: 120, estimatedCost: 0.0002 },
      });

      const passed =
        rogueProgress === null &&
        rogueCompletion === null &&
        dbJobAfterRogue?.status === 'processing' &&
        dbJobAfterRogue?.progressPercentage === 20 &&
        validCompletion !== null &&
        validCompletion.status === 'completed' &&
        validCompletion.resultId?.toString() === realResultId.toString();

      recordResult(
        '4. Worker cannot modify or complete a job without the active claimToken',
        passed,
        `Rogue update=${rogueProgress}, Rogue complete=${rogueCompletion}, Valid owner complete=${validCompletion?.status}`
      );
    }

    // =========================================================================
    // Scenario 5: Retryable failures transition back to pending with backoff
    // =========================================================================
    {
      const retryJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      // Temporarily mock AIProviderService.generateNotes to throw a transient 503 error once
      const origGenerateNotes = AIProviderService.generateNotes;
      let callCount = 0;
      AIProviderService.generateNotes = async (params) => {
        callCount++;
        if (callCount === 1) {
          const transientErr: any = new Error('503 Service Unavailable: Model is currently overloaded.');
          transientErr.status = 503;
          throw transientErr;
        }
        return origGenerateNotes.call(AIProviderService, params);
      };

      try {
        // 1st attempt -> fails transiently and transitions back to pending
        const afterAttempt1 = await AIJobProcessorService.processJob(retryJob._id.toString());
        const inPendingForRetry =
          afterAttempt1?.status === 'pending' &&
          afterAttempt1?.attempts === 1 &&
          afterAttempt1?.lastErrorCategory === 'retryable' &&
          afterAttempt1?.claimToken === null &&
          afterAttempt1?.nextRetryAt instanceof Date &&
          afterAttempt1?.errorMessage?.includes('Attempt 1 failed');

        // 2nd attempt -> succeeds and transitions to completed
        const afterAttempt2 = await AIJobProcessorService.processJob(retryJob._id.toString());
        const completedOnRetry =
          afterAttempt2?.status === 'completed' &&
          afterAttempt2?.attempts === 2 &&
          !!afterAttempt2?.resultId;

        const passed = inPendingForRetry && completedOnRetry;
        recordResult(
          '5. Retryable failure returns job to pending with backoff and succeeds on retry',
          passed,
          `Attempt 1 status=${afterAttempt1?.status} (category=${afterAttempt1?.lastErrorCategory}), Attempt 2 status=${afterAttempt2?.status}`
        );
      } finally {
        AIProviderService.generateNotes = origGenerateNotes;
      }
    }

    // =========================================================================
    // Scenario 6: Permanent failures fail immediately without wasting retries
    // =========================================================================
    {
      const emptyDoc = await DocumentModel.create({
        studentId: studentA._id,
        originalFileName: 'Empty_Permanent_Fail.pdf',
        storedFileName: `doc_empty_perm_${Date.now()}.pdf`,
        storagePath: 'dummy/path/empty.pdf',
        fileSize: 120,
        pageCount: 1,
        extractedText: '   ', // empty text -> permanent error
        pageMetadata: [],
        mimeType: 'application/pdf',
        processingStatus: 'ready',
        contentHash: `hash_empty_${Date.now()}`,
      });

      const permJob = await AIJob.create({
        studentId: studentA._id,
        documentId: emptyDoc._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const processed = await AIJobProcessorService.processJob(permJob._id.toString());
      // Try claiming again -> should return null because it is permanently failed
      const secondClaim = await AIJobProcessorService.claimJob(permJob._id.toString());

      const passed =
        processed?.status === 'failed' &&
        processed?.attempts === 1 &&
        processed?.lastErrorCategory === 'permanent' &&
        secondClaim === null;

      await DocumentModel.deleteOne({ _id: emptyDoc._id });

      recordResult(
        '6. Permanent failure marks job failed immediately on attempt 1 without retrying',
        passed,
        `status=${processed?.status}, attempts=${processed?.attempts}/${processed?.maxAttempts}, category=${processed?.lastErrorCategory}`
      );
    }

    // =========================================================================
    // Scenario 7: Maximum retry enforcement
    // =========================================================================
    {
      const maxRetryJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 2,
      });

      const origGenerateNotes = AIProviderService.generateNotes;
      AIProviderService.generateNotes = async () => {
        const err: any = new Error('503 Transient upstream timeout');
        err.status = 503;
        throw err;
      };

      try {
        const attempt1 = await AIJobProcessorService.processJob(maxRetryJob._id.toString());
        const attempt2 = await AIJobProcessorService.processJob(maxRetryJob._id.toString());
        const attempt3 = await AIJobProcessorService.processJob(maxRetryJob._id.toString());

        const passed =
          attempt1?.status === 'pending' &&
          attempt1?.attempts === 1 &&
          attempt2?.status === 'failed' &&
          attempt2?.attempts === 2 &&
          attempt3 === null;

        recordResult(
          '7. Maximum retry limit is strictly enforced and transitions job to terminal failed state',
          passed,
          `Attempt 1=${attempt1?.status}, Attempt 2=${attempt2?.status} (attempts=${attempt2?.attempts}/2), Attempt 3 claim=${attempt3}`
        );
      } finally {
        AIProviderService.generateNotes = origGenerateNotes;
      }
    }

    // =========================================================================
    // Scenario 8: Stale job recovery (expired processing lease)
    // =========================================================================
    {
      const pastDate = new Date(Date.now() - 5 * 60 * 1000); // 5 mins ago
      const expiredLease = new Date(Date.now() - 10 * 1000); // expired 10s ago

      const stalledJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'processing',
        progressPercentage: 50,
        attempts: 1,
        maxAttempts: 3,
        claimedBy: 'crashed-worker-pid-111',
        claimToken: 'expired-token-abc',
        claimedAt: pastDate,
        processingStartedAt: pastDate,
        leaseExpiresAt: expiredLease,
      });

      // Run two concurrent recovery sweeps to verify atomic single recovery
      const [rec1, rec2] = await Promise.all([
        AIJobProcessorService.recoverStaleJobs(),
        AIJobProcessorService.recoverStaleJobs(),
      ]);

      const totalReclaimed = rec1.reclaimedToPending + rec2.reclaimedToPending;
      const recoveredJob = await AIJob.findById(stalledJob._id);

      // Now a healthy worker can claim and complete the recovered job
      const completedAfterRecovery = await AIJobProcessorService.processJob(stalledJob._id.toString());

      const passed =
        totalReclaimed >= 1 &&
        recoveredJob?.status === 'pending' &&
        recoveredJob?.claimToken === null &&
        completedAfterRecovery?.status === 'completed' &&
        completedAfterRecovery?.attempts === 2;

      recordResult(
        '8. Stale job with expired lease is atomically recovered to pending and completed by live worker',
        passed,
        `Recovered status=${recoveredJob?.status}, Final status=${completedAfterRecovery?.status} (attempts=${completedAfterRecovery?.attempts})`
      );
    }

    // =========================================================================
    // Scenario 9: Active jobs are NOT incorrectly reclaimed
    // =========================================================================
    {
      const activeJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'quiz',
        configuration: { numQuestions: 5, difficulty: 'easy' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      // Claim with a valid 3-minute lease
      const activeClaim = await AIJobProcessorService.claimJob(activeJob._id.toString(), {
        workerId: 'healthy-active-worker',
        leaseDurationMs: 180000,
      });

      // Run stale job recovery while this job is actively processing
      await AIJobProcessorService.recoverStaleJobs();

      const jobAfterSweep = await AIJob.findById(activeJob._id);

      const passed =
        jobAfterSweep?.status === 'processing' &&
        jobAfterSweep?.claimedBy === 'healthy-active-worker' &&
        jobAfterSweep?.claimToken === activeClaim?.claimToken;

      // Clean up active test job
      await AIJob.deleteOne({ _id: activeJob._id });

      recordResult(
        '9. Active job with valid lease is never stolen or reset by stale job recovery',
        passed,
        `status=${jobAfterSweep?.status}, owner=${jobAfterSweep?.claimedBy}, tokenPreserved=${jobAfterSweep?.claimToken === activeClaim?.claimToken}`
      );
    }

    // =========================================================================
    // Scenario 10: Duplicate resource prevention under concurrent processing
    // =========================================================================
    {
      const raceJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'key_points' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      // Three workers attempt to process the same job concurrently
      const [res1, res2, res3] = await Promise.all([
        AIJobProcessorService.processJob(raceJob._id.toString(), { workerId: 'race-worker-1' }),
        AIJobProcessorService.processJob(raceJob._id.toString(), { workerId: 'race-worker-2' }),
        AIJobProcessorService.processJob(raceJob._id.toString(), { workerId: 'race-worker-3' }),
      ]);

      const completedResults = [res1, res2, res3].filter((r) => r !== null);
      const notesCreatedForJob = await Note.countDocuments({ sourceJobId: raceJob._id });

      const passed =
        completedResults.length === 1 &&
        completedResults[0]?.status === 'completed' &&
        notesCreatedForJob === 1;

      recordResult(
        '10. Concurrent workers processing the same job create exactly 1 Note resource (0 duplicates)',
        passed,
        `Workers succeeded=${completedResults.length}/3, Notes created for sourceJobId=${notesCreatedForJob}`
      );
    }

    // =========================================================================
    // Scenario 11: Document ownership and student isolation preserved
    // =========================================================================
    {
      // Student B tries to generate notes on Student A's document
      const crossDocRes = await fetch(`${baseUrl}/ai/notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookieB,
        },
        body: JSON.stringify({
          documentId: docA._id.toString(),
          noteType: 'short',
        }),
      });

      const passed = crossDocRes.status === 404;
      recordResult(
        '11. Document ownership and cross-student isolation remain strictly enforced (HTTP 404)',
        passed,
        `Cross-student generation status=${crossDocRes.status}`
      );
    }

    // =========================================================================
    // Scenario 12: Daily AI quota behavior preserved
    // =========================================================================
    {
      const oldLimit = env.DAILY_AI_JOB_LIMIT;
      const usedToday = await AIJobProcessorService.getDailyUsageCount(studentA._id.toString());
      (env as any).DAILY_AI_JOB_LIMIT = usedToday; // Set limit to current usage

      try {
        const quotaRes = await fetch(`${baseUrl}/ai/Summaries/generate`.toLowerCase(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookieA,
          },
          body: JSON.stringify({
            documentId: docA._id.toString(),
            summaryType: 'short',
          }),
        });
        const quotaBody: any = await quotaRes.json();
        const passed =
          quotaRes.status === 429 &&
          quotaBody.error?.message?.includes('Daily AI generation limit reached');

        recordResult(
          '12. Existing DAILY_AI_JOB_LIMIT quota enforcement remains intact (HTTP 429)',
          passed,
          `Status=${quotaRes.status}, message="${quotaBody.error?.message}"`
        );
      } finally {
        (env as any).DAILY_AI_JOB_LIMIT = oldLimit;
      }
    }

    // =========================================================================
    // Scenario 13: Disabled inline-worker mode (ENABLE_INLINE_WORKER=false) does not start inline worker or immediate processing
    // =========================================================================
    let pendingJobForStandaloneWorkerId = '';
    {
      const prevInline = env.ENABLE_INLINE_WORKER;
      const prevLimit = env.DAILY_AI_JOB_LIMIT;
      (env as any).ENABLE_INLINE_WORKER = false;
      (env as any).DAILY_AI_JOB_LIMIT = 100;
      AIJobProcessorService.stopBackgroundQueue();
      AIJobProcessorService.resetShutdownState();

      try {
        const parsedEnvFalse = validateEnvConfig({
          NODE_ENV: 'development',
          ENABLE_INLINE_WORKER: 'false',
        });
        const parsedEnvTrue = validateEnvConfig({
          NODE_ENV: 'development',
          ENABLE_INLINE_WORKER: 'true',
        });

        const startedQueue = AIJobProcessorService.startBackgroundQueue(500);
        const queueRunning = AIJobProcessorService.isBackgroundQueueRunning();

        const { job } = await AIJobProcessorService.submitJob({
          studentId: studentA._id.toString(),
          documentId: docA._id.toString(),
          jobType: 'summary',
          configuration: { summaryType: 'short' },
        });
        pendingJobForStandaloneWorkerId = job._id.toString();

        // Wait 80ms to verify setImmediate did NOT claim or process the job
        await new Promise((r) => setTimeout(r, 80));
        const dbJob = await AIJob.findById(job._id);

        const passed =
          parsedEnvFalse.data?.ENABLE_INLINE_WORKER === false &&
          parsedEnvTrue.data?.ENABLE_INLINE_WORKER === true &&
          startedQueue === false &&
          queueRunning === false &&
          dbJob?.status === 'pending' &&
          dbJob?.attempts === 0 &&
          dbJob?.claimedBy === null;

        recordResult(
          '13. Disabled inline-worker mode (ENABLE_INLINE_WORKER=false) prevents queue startup and immediate processing',
          passed,
          `startedQueue=${startedQueue}, status=${dbJob?.status}, attempts=${dbJob?.attempts}`
        );
      } finally {
        (env as any).ENABLE_INLINE_WORKER = prevInline;
        (env as any).DAILY_AI_JOB_LIMIT = prevLimit;
      }
    }

    // =========================================================================
    // Scenario 14: Standalone AI Worker processes pending jobs when inline worker is disabled
    // =========================================================================
    {
      const prevInline = env.ENABLE_INLINE_WORKER;
      (env as any).ENABLE_INLINE_WORKER = false;

      try {
        const workerHandle = await startAIWorker({
          pollIntervalMs: 100,
          shutdownTimeoutMs: 5000,
          connectDb: false,
          disconnectDbOnStop: false,
          exitProcessOnStop: false,
          registerSignalHandlers: false,
        });

        // Wait for standalone worker to pick up and complete the pending job
        let completedJob = await AIJob.findById(pendingJobForStandaloneWorkerId);
        for (let i = 0; i < 25 && completedJob?.status !== 'completed'; i++) {
          await new Promise((r) => setTimeout(r, 60));
          completedJob = await AIJob.findById(pendingJobForStandaloneWorkerId);
        }

        const stopRes = await workerHandle.stop('SIGTERM');

        const passed =
          completedJob?.status === 'completed' &&
          completedJob?.attempts === 1 &&
          !!completedJob?.resultId &&
          stopRes.jobsCompleted === true &&
          stopRes.remainingJobs === 0;

        recordResult(
          '14. Standalone AI worker claims and completes pending jobs independently',
          passed,
          `jobStatus=${completedJob?.status}, attempts=${completedJob?.attempts}, workerStoppedCleanly=${stopRes.jobsCompleted}`
        );
      } finally {
        (env as any).ENABLE_INLINE_WORKER = prevInline;
        AIJobProcessorService.resetShutdownState();
      }
    }

    // =========================================================================
    // Scenario 15: Periodic lease heartbeat renewal prevents active slow job from being reclaimed as stale
    // =========================================================================
    {
      AIJobProcessorService.resetShutdownState();
      const heartbeatJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      let sweepReclaimedDuringActiveRun = 0;
      const completed = await AIJobProcessorService.processJob(heartbeatJob._id.toString(), {
        workerId: 'heartbeat-worker',
        leaseDurationMs: 220, // short 220ms initial lease
        heartbeatIntervalMs: 60, // renew every 60ms
        enableHeartbeat: true,
        onBeforeComplete: async () => {
          // Wait 320ms (longer than initial 220ms lease) while heartbeat keeps renewing leaseExpiresAt
          await new Promise((r) => setTimeout(r, 320));
          const sweep = await AIJobProcessorService.recoverStaleJobs(220);
          sweepReclaimedDuringActiveRun = sweep.reclaimedToPending + sweep.markedFailed;
        },
      });

      const passed =
        completed !== null &&
        completed.status === 'completed' &&
        completed.attempts === 1 &&
        sweepReclaimedDuringActiveRun === 0;

      recordResult(
        '15. Periodic lease heartbeat extends active job lease and prevents premature stale recovery',
        passed,
        `status=${completed?.status}, attempts=${completed?.attempts}, reclaimedWhileActive=${sweepReclaimedDuringActiveRun}`
      );
    }

    // =========================================================================
    // Scenario 16: Provider timeout helper aborts stalled upstream request with retryable 504 error
    // =========================================================================
    {
      let caughtErr: any = null;
      const stalledPromise = new Promise<string>((resolve) => {
        const t = setTimeout(() => resolve('too late'), 5000);
        t.unref?.();
      });

      try {
        await AIProviderService.withProviderTimeout(stalledPromise, 120, 'Gemini Test');
      } catch (err) {
        caughtErr = err;
      }

      const category = AIJobProcessorService.classifyJobError(
        caughtErr,
        caughtErr?.message || ''
      );
      const passed =
        caughtErr !== null &&
        caughtErr.status === 504 &&
        caughtErr.isRetryable === true &&
        category === 'retryable' &&
        caughtErr.message.includes('timed out');

      recordResult(
        '16. Bounded provider timeout aborts hung LLM request with retryable 504 timeout error',
        passed,
        `status=${caughtErr?.status}, category=${category}, message="${caughtErr?.message}"`
      );
    }

    // =========================================================================
    // Scenario 17: Graceful shutdown waits for active job to persist before disconnecting MongoDB & prevents duplicate execution
    // =========================================================================
    {
      AIJobProcessorService.resetShutdownState();
      const shutdownJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'notes',
        configuration: { noteType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      const events: string[] = [];
      let dbDisconnectCallCount = 0;

      const tempApp = createApp();
      const tempServer = tempApp.listen(0);
      const shutdownHandler = createServerShutdownHandler(tempServer, {
        timeoutMs: 5000,
        exitProcess: false,
        disconnectDb: async () => {
          dbDisconnectCallCount += 1;
          events.push('db_disconnected');
        },
      });

      // Start an active job that takes 200ms before completing
      const jobPromise = AIJobProcessorService.processJob(shutdownJob._id.toString(), {
        workerId: 'shutdown-drain-worker',
        onBeforeComplete: async () => {
          events.push('job_in_flight');
          await new Promise((r) => setTimeout(r, 200));
          events.push('job_persisting');
        },
      });

      // Wait 40ms so the job is claimed and in-flight, then trigger duplicate SIGTERM + SIGINT signals
      await new Promise((r) => setTimeout(r, 40));
      const activeCountAtSignal = AIJobProcessorService.getActiveJobCount();

      const [sigtermRes, sigintRes, finishedJob] = await Promise.all([
        shutdownHandler('SIGTERM'),
        shutdownHandler('SIGINT'),
        jobPromise,
      ]);

      const persistIdx = events.indexOf('job_persisting');
      const dbDisconnectIdx = events.indexOf('db_disconnected');

      const passed =
        activeCountAtSignal >= 1 &&
        finishedJob?.status === 'completed' &&
        !!finishedJob?.resultId &&
        sigtermRes.jobsCompleted === true &&
        sigtermRes.remainingJobs === 0 &&
        sigtermRes.dbDisconnected === true &&
        sigintRes === sigtermRes &&
        dbDisconnectCallCount === 1 &&
        persistIdx !== -1 &&
        dbDisconnectIdx > persistIdx;

      AIJobProcessorService.resetShutdownState();

      recordResult(
        '17. Graceful shutdown drains active job before disconnecting DB and deduplicates repeated signals',
        passed,
        `activeAtSignal=${activeCountAtSignal}, jobStatus=${finishedJob?.status}, dbDisconnectCalls=${dbDisconnectCallCount}, order=[${events.join(' -> ')}]`
      );
    }

    // =========================================================================
    // Scenario 18: Bounded shutdown timeout preserves lease & claimToken for later recovery if job cannot finish in time
    // =========================================================================
    {
      AIJobProcessorService.resetShutdownState();
      const slowJob = await AIJob.create({
        studentId: studentA._id,
        documentId: docA._id,
        jobType: 'summary',
        configuration: { summaryType: 'short' },
        status: 'pending',
        attempts: 0,
        maxAttempts: 3,
      });

      let releaseSlowJob!: () => void;
      const gatePromise = new Promise<void>((resolve) => {
        releaseSlowJob = resolve;
      });

      const slowJobPromise = AIJobProcessorService.processJob(slowJob._id.toString(), {
        workerId: 'slow-shutdown-worker',
        enableHeartbeat: false,
        leaseDurationMs: 60000,
        onBeforeComplete: async () => {
          await gatePromise;
        },
      });

      // Wait 40ms for job to be claimed
      await new Promise((r) => setTimeout(r, 40));

      // Trigger gracefulShutdown with a short 100ms timeout while job is blocked on gatePromise
      const drainRes = await AIJobProcessorService.gracefulShutdown({ timeoutMs: 100 });
      const jobDuringTimeout = await AIJob.findById(slowJob._id);

      // Now simulate lease expiration and stale recovery while old worker is still blocked
      await AIJob.updateOne(
        { _id: slowJob._id },
        { $set: { leaseExpiresAt: new Date(Date.now() - 1000) } }
      );
      await AIJobProcessorService.recoverStaleJobs();

      // Release old worker -> fencing token must prevent it from completing the reclaimed job
      releaseSlowJob();
      const oldWorkerResult = await slowJobPromise;
      const jobAfterOldWorker = await AIJob.findById(slowJob._id);

      AIJobProcessorService.resetShutdownState();
      // New worker processes the recovered job to completion
      const recoveredCompletion = await AIJobProcessorService.processJob(slowJob._id.toString());

      const passed =
        drainRes.completed === false &&
        drainRes.remainingJobs >= 1 &&
        jobDuringTimeout?.status === 'processing' &&
        typeof jobDuringTimeout?.claimToken === 'string' &&
        oldWorkerResult === null &&
        jobAfterOldWorker?.status === 'pending' &&
        recoveredCompletion?.status === 'completed' &&
        recoveredCompletion?.attempts === 2;

      recordResult(
        '18. Bounded shutdown timeout preserves lease & fencing token so timed-out job is safely recovered without overwrite',
        passed,
        `drainCompleted=${drainRes.completed}, oldWorkerOverwrite=${oldWorkerResult}, recoveredStatus=${recoveredCompletion?.status} (attempts=${recoveredCompletion?.attempts})`
      );
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await Student.deleteMany({ email: /job_rel_test_.*@example\.com/ });
    await disconnectDatabase();
  }

  // =========================================================================
  // SUMMARY REPORT
  // =========================================================================
  console.log('\n======================================================');
  console.log('   TASK 1D JOB RELIABILITY & ATOMIC CLAIM RESULTS     ');
  console.log('======================================================');
  let passedCount = 0;
  for (const r of results) {
    const symbol = r.passed ? '✅ PASS' : '❌ FAIL';
    if (r.passed) passedCount++;
    console.log(`${symbol} | ${r.scenario}`);
    if (r.details) {
      console.log(`       ↳ ${r.details}`);
    }
  }
  console.log('======================================================');
  console.log(`Total: ${passedCount}/${results.length} scenarios passed.`);
  console.log('======================================================\n');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runJobReliabilityTests().catch((err) => {
  console.error('Fatal job reliability test runner error:', err);
  process.exit(1);
});
