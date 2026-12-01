import crypto from 'crypto';
import mongoose from 'mongoose';
import { AIJob, IAIJob, AIJobType, IAIJobConfiguration, AIErrorCategory } from '../models/AIJob.js';
import { DocumentModel } from '../models/Document.js';
import { Note, Summary, MindMap, Flashcard, MindMapType } from '../models/NoteAndSummary.js';
import { Quiz } from '../models/Quiz.js';
import { AIProviderService } from './aiProvider.service.js';
import { DocumentProcessingService } from './document.service.js';
import { env } from '../config/env.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export interface ClaimJobOptions {
  workerId?: string;
  claimToken?: string;
  leaseDurationMs?: number;
  ignoreRetrySchedule?: boolean;
}

export interface ClaimedJobContext {
  job: IAIJob;
  claimToken: string;
  workerId: string;
}

export interface ProcessJobOptions extends ClaimJobOptions {
  /**
   * Optional hook invoked after claiming and before final completion (used in concurrency tests)
   */
  onBeforeComplete?: (ctx: ClaimedJobContext) => Promise<void>;
  /**
   * Whether to run periodic lease heartbeat renewal while executing the job (default: true)
   */
  enableHeartbeat?: boolean;
  /**
   * Optional custom heartbeat interval in milliseconds
   */
  heartbeatIntervalMs?: number;
}

export class AIJobProcessorService {
  private static readonly DEFAULT_WORKER_ID = `worker-${process.pid}-${crypto.randomUUID().slice(0, 8)}`;
  private static activeJobPromises = new Map<string, Promise<IAIJob | null>>();
  private static scheduledRetryTimers = new Set<NodeJS.Timeout>();
  private static shuttingDown = false;
  private static activeShutdownPromise: Promise<{ completed: boolean; remainingJobs: number }> | null = null;

  /**
   * Returns whether inline worker execution inside the web process is enabled
   */
  public static isInlineWorkerEnabled(): boolean {
    return Boolean(env.ENABLE_INLINE_WORKER);
  }

  /**
   * Reconciled lease & stale-recovery timeout in milliseconds (default: 180,000 ms / 3 minutes).
   * Guarantees lease duration is always consistent across claim, progress, heartbeat, and stale recovery.
   */
  public static getEffectiveLeaseDurationMs(customLeaseMs?: number): number {
    if (typeof customLeaseMs === 'number' && customLeaseMs > 0) {
      return customLeaseMs;
    }
    const configured = env.AI_JOB_LEASE_DURATION_MS ?? env.AI_JOB_STALE_TIMEOUT_MS ?? 180000;
    return Math.max(1000, configured);
  }

  /**
   * Compute safe heartbeat interval (strictly shorter than lease duration, default 30,000 ms or lease / 3)
   */
  public static getEffectiveHeartbeatIntervalMs(
    leaseDurationMs?: number,
    customHeartbeatMs?: number
  ): number {
    if (typeof customHeartbeatMs === 'number' && customHeartbeatMs > 0) {
      return customHeartbeatMs;
    }
    const leaseMs = this.getEffectiveLeaseDurationMs(leaseDurationMs);
    const configuredHeartbeat = env.AI_JOB_HEARTBEAT_INTERVAL_MS || 30000;
    return Math.max(50, Math.min(configuredHeartbeat, Math.floor(leaseMs / 3)));
  }

  /**
   * Return the number of currently active in-flight jobs in this process
   */
  public static getActiveJobCount(): number {
    return this.activeJobPromises.size;
  }

  /**
   * Return whether this processor is currently in graceful shutdown mode
   */
  public static isShuttingDown(): boolean {
    return this.shuttingDown;
  }

  /**
   * Reset shutdown state (used by test suites to verify multiple lifecycle transitions)
   */
  public static resetShutdownState(): void {
    this.shuttingDown = false;
    this.activeShutdownPromise = null;
  }

  /**
   * Classify an error into 'permanent' (do not retry) vs 'retryable' (transient failure)
   */
  public static classifyJobError(err: unknown, sanitizedMessage: string): AIErrorCategory {
    if (err && typeof err === 'object') {
      if ((err as any).isPermanent === true || (err as any).retryable === false) {
        return 'permanent';
      }
      if ((err as any).isRetryable === true || (err as any).retryable === true) {
        return 'retryable';
      }

      const status = (err as any).status ?? (err as any).statusCode;
      if (status === 400 || status === 401 || status === 403 || status === 404 || status === 422) {
        return 'permanent';
      }
      if (status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
        return 'retryable';
      }
    }

    const permanentPatterns = [
      'OpenAI API key is not configured',
      'Gemini API key is not configured',
      'Associated study document no longer exists',
      'Job cancelled because the associated study document was deleted',
      'No selectable text found in the selected page range',
      'Insufficient source content to generate accurate',
      'Invalid question count',
      'Unsupported AI job type',
      'API_KEY_INVALID',
      'PERMISSION_DENIED',
      'INVALID_ARGUMENT',
      'Invalid page range',
    ];

    for (const pattern of permanentPatterns) {
      if (sanitizedMessage.includes(pattern)) {
        return 'permanent';
      }
    }

    return 'retryable';
  }

  /**
   * Compute controlled exponential backoff delay in milliseconds for retry attempt
   */
  public static getRetryDelayMs(attemptNumber: number): number {
    const baseDelayMs = env.AI_MOCK_MODE ? 200 : 2000;
    return Math.min(30000, baseDelayMs * Math.max(1, attemptNumber));
  }

  /**
   * Check daily usage limit for a student (within current calendar day)
   */
  public static async getDailyUsageCount(studentId: string): Promise<number> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return AIJob.countDocuments({
      studentId: new mongoose.Types.ObjectId(studentId),
      createdAt: { $gte: startOfToday },
    });
  }

  /**
   * Submit an AI Job with daily limit enforcement, stale recovery, and duplicate protection
   */
  public static async submitJob(params: {
    studentId: string;
    documentId: string;
    jobType: AIJobType;
    configuration: IAIJobConfiguration;
  }): Promise<{ job: IAIJob; isDuplicate: boolean }> {
    const { studentId, documentId, jobType, configuration } = params;

    // 1. Verify Document exists, is not being deleted, and belongs to this student
    const document = await DocumentModel.findOne({
      _id: documentId,
      studentId,
      isDeleting: { $ne: true },
    }).select('_id pageCount originalFileName');

    if (!document) {
      const err: any = new Error('Document not found or you do not have permission to access it.');
      err.statusCode = 404;
      throw err;
    }

    if (configuration?.pageRange) {
      const { startPage, endPage } = configuration.pageRange;
      if (startPage && startPage > document.pageCount) {
        const err: any = new Error(
          `Start page (${startPage}) cannot exceed document page count (${document.pageCount}).`
        );
        err.statusCode = 400;
        throw err;
      }
      if (endPage && endPage > document.pageCount) {
        const err: any = new Error(
          `End page (${endPage}) cannot exceed document page count (${document.pageCount}).`
        );
        err.statusCode = 400;
        throw err;
      }
    }

    // 2. Enforce Daily AI generation limit
    const dailyCount = await this.getDailyUsageCount(studentId);
    if (dailyCount >= env.DAILY_AI_JOB_LIMIT) {
      const err: any = new Error(
        `Daily AI generation limit reached (${env.DAILY_AI_JOB_LIMIT}/${env.DAILY_AI_JOB_LIMIT} jobs used today). Your quota resets at midnight.`
      );
      err.statusCode = 429;
      throw err;
    }

    // 3. Recover any expired stale jobs before checking for existing active jobs
    await this.recoverStaleJobs();
    await DocumentProcessingService.recoverInterruptedDeletions().catch((err) => {
      console.warn(
        '[AIJobProcessor] Interrupted document deletion recovery warning:',
        sanitizeErrorMessage(err)
      );
    });

    // 4. Prevent duplicate active jobs for identical student, document and jobType
    const existingActive = await AIJob.findOne({
      studentId,
      documentId,
      jobType,
      status: { $in: ['pending', 'processing'] },
    });

    if (existingActive) {
      // If the job is pending and inline worker mode is enabled, ensure processing is triggered asynchronously
      if (existingActive.status === 'pending' && this.isInlineWorkerEnabled() && !this.shuttingDown) {
        setImmediate(() => {
          if (!this.isInlineWorkerEnabled() || this.shuttingDown) return;
          this.processJob(existingActive._id.toString()).catch((err) => {
            console.error(`[AIJobProcessor] Resuming pending job ${existingActive._id}:`, sanitizeErrorMessage(err));
          });
        });
      }

      return { job: existingActive, isDuplicate: true };
    }

    // 5. Create persistent AIJob record
    const job = await AIJob.create({
      studentId,
      documentId,
      jobType,
      configuration,
      status: 'pending',
      progressPercentage: 5,
      attempts: 0,
      maxAttempts: env.AI_JOB_MAX_ATTEMPTS || 3,
      claimedBy: null,
      claimToken: null,
      claimedAt: null,
      processingStartedAt: null,
      leaseExpiresAt: null,
      nextRetryAt: null,
    });

    // 6. Asynchronously trigger inline worker only when ENABLE_INLINE_WORKER is true
    if (this.isInlineWorkerEnabled() && !this.shuttingDown) {
      setImmediate(() => {
        if (!this.isInlineWorkerEnabled() || this.shuttingDown) return;
        this.processJob(job._id.toString()).catch((err) => {
          console.error(`[AIJobProcessor] Job ${job._id} async processing failed:`, sanitizeErrorMessage(err));
        });
      });
    }

    return { job, isDuplicate: false };
  }

  /**
   * Atomically claim a specific pending job by ID.
   * Guarantees that at most ONE competing worker can win the claim.
   */
  public static async claimJob(
    jobId: string,
    options?: ClaimJobOptions
  ): Promise<ClaimedJobContext | null> {
    const workerId = options?.workerId || this.DEFAULT_WORKER_ID;
    const claimToken = options?.claimToken || crypto.randomUUID();
    const now = new Date();
    const leaseDurationMs = this.getEffectiveLeaseDurationMs(options?.leaseDurationMs);
    const leaseExpiresAt = new Date(now.getTime() + leaseDurationMs);

    const filter: Record<string, unknown> = {
      _id: jobId,
      status: 'pending',
      resultId: null,
      $expr: { $lt: ['$attempts', '$maxAttempts'] },
    };

    if (!options?.ignoreRetrySchedule) {
      filter.$or = [
        { nextRetryAt: null },
        { nextRetryAt: { $exists: false } },
        { nextRetryAt: { $lte: now } },
      ];
    }

    const claimedJob = await AIJob.findOneAndUpdate(
      filter,
      {
        $set: {
          status: 'processing',
          claimedBy: workerId,
          claimToken,
          claimedAt: now,
          processingStartedAt: now,
          leaseExpiresAt,
          progressPercentage: 20,
          nextRetryAt: null,
        },
        $inc: { attempts: 1 },
      },
      { new: true }
    );

    if (!claimedJob) {
      return null;
    }

    return {
      job: claimedJob,
      claimToken,
      workerId,
    };
  }

  /**
   * Atomically claim the oldest eligible pending job in the queue.
   */
  public static async claimNextPendingJob(
    options?: ClaimJobOptions
  ): Promise<ClaimedJobContext | null> {
    const workerId = options?.workerId || this.DEFAULT_WORKER_ID;
    const claimToken = options?.claimToken || crypto.randomUUID();
    const now = new Date();
    const leaseDurationMs = this.getEffectiveLeaseDurationMs(options?.leaseDurationMs);
    const leaseExpiresAt = new Date(now.getTime() + leaseDurationMs);

    const claimedJob = await AIJob.findOneAndUpdate(
      {
        status: 'pending',
        resultId: null,
        $expr: { $lt: ['$attempts', '$maxAttempts'] },
        $or: [
          { nextRetryAt: null },
          { nextRetryAt: { $exists: false } },
          { nextRetryAt: { $lte: now } },
        ],
      },
      {
        $set: {
          status: 'processing',
          claimedBy: workerId,
          claimToken,
          claimedAt: now,
          processingStartedAt: now,
          leaseExpiresAt,
          progressPercentage: 20,
          nextRetryAt: null,
        },
        $inc: { attempts: 1 },
      },
      {
        sort: { createdAt: 1 },
        new: true,
      }
    );

    if (!claimedJob) {
      return null;
    }

    return {
      job: claimedJob,
      claimToken,
      workerId,
    };
  }

  /**
   * Update job progress only if the caller still holds the active claimToken.
   * Also refreshes the lease expiration timestamp.
   */
  public static async updateJobProgressWithOwnership(
    jobId: string,
    claimToken: string,
    progressPercentage: number,
    leaseDurationMs?: number
  ): Promise<IAIJob | null> {
    const now = new Date();
    const duration = this.getEffectiveLeaseDurationMs(leaseDurationMs);
    const leaseExpiresAt = new Date(now.getTime() + duration);

    return AIJob.findOneAndUpdate(
      {
        _id: jobId,
        status: 'processing',
        claimToken,
      },
      {
        $set: {
          progressPercentage,
          leaseExpiresAt,
        },
      },
      { new: true }
    );
  }

  /**
   * Heartbeat renewal: extends leaseExpiresAt ONLY if the caller still holds the active claimToken.
   * Ensures long-running active jobs are never mistaken for stale crashed jobs.
   */
  public static async refreshJobLeaseWithOwnership(
    jobId: string,
    claimToken: string,
    leaseDurationMs?: number
  ): Promise<IAIJob | null> {
    const now = new Date();
    const duration = this.getEffectiveLeaseDurationMs(leaseDurationMs);
    const leaseExpiresAt = new Date(now.getTime() + duration);

    return AIJob.findOneAndUpdate(
      {
        _id: jobId,
        status: 'processing',
        claimToken,
      },
      {
        $set: {
          leaseExpiresAt,
        },
      },
      { new: true }
    );
  }

  /**
   * Atomically mark a job as completed ONLY if the caller still owns the active claimToken.
   * Prevents a stale or preempted worker from overwriting a job it no longer owns.
   */
  public static async completeJobWithOwnership(params: {
    jobId: string;
    claimToken: string;
    resultId: mongoose.Types.ObjectId;
    usage: {
      inputTokens: number;
      outputTokens: number;
      estimatedCost: number;
    };
  }): Promise<IAIJob | null> {
    const { jobId, claimToken, resultId, usage } = params;

    return AIJob.findOneAndUpdate(
      {
        _id: jobId,
        status: 'processing',
        claimToken,
      },
      {
        $set: {
          status: 'completed',
          resultId,
          estimatedInputTokens: usage.inputTokens,
          estimatedOutputTokens: usage.outputTokens,
          estimatedCost: usage.estimatedCost,
          progressPercentage: 100,
          completedAt: new Date(),
          errorMessage: null,
          lastErrorCategory: null,
          leaseExpiresAt: null,
          nextRetryAt: null,
        },
      },
      { new: true }
    );
  }

  /**
   * Atomically transition a failed job attempt to either 'pending' (for retryable errors with attempts remaining)
   * or 'failed' (for permanent errors or exhausted retries), guarded by claimToken ownership.
   */
  public static async failOrRetryJobWithOwnership(params: {
    job: IAIJob;
    claimToken: string;
    error: unknown;
  }): Promise<IAIJob | null> {
    const { job, claimToken, error } = params;
    const sanitizedMsg = sanitizeErrorMessage(error);
    const errorCategory = this.classifyJobError(error, sanitizedMsg);

    const canRetry = errorCategory === 'retryable' && job.attempts < job.maxAttempts;

    if (canRetry) {
      const retryDelayMs = this.getRetryDelayMs(job.attempts);
      const nextRetryAt = new Date(Date.now() + retryDelayMs);

      const updatedJob = await AIJob.findOneAndUpdate(
        {
          _id: job._id,
          status: 'processing',
          claimToken,
        },
        {
          $set: {
            status: 'pending',
            progressPercentage: 10,
            errorMessage: `Attempt ${job.attempts} failed: ${sanitizedMsg}. Will retry.`,
            lastErrorCategory: 'retryable',
            claimedBy: null,
            claimToken: null,
            leaseExpiresAt: null,
            nextRetryAt,
          },
        },
        { new: true }
      );

      if (updatedJob && this.isInlineWorkerEnabled() && !this.shuttingDown) {
        const timer = setTimeout(() => {
          this.scheduledRetryTimers.delete(timer);
          if (this.shuttingDown || !this.isInlineWorkerEnabled() || mongoose.connection.readyState !== 1) return;
          AIJobProcessorService.processJob(job._id.toString()).catch((err) => {
            console.error(`[AIJobProcessor] Scheduled retry for job ${job._id} failed:`, sanitizeErrorMessage(err));
          });
        }, retryDelayMs);
        timer.unref?.();
        this.scheduledRetryTimers.add(timer);
      }

      return updatedJob;
    }

    // Terminal failure (either permanent error or maxAttempts reached)
    return AIJob.findOneAndUpdate(
      {
        _id: job._id,
        status: 'processing',
        claimToken,
      },
      {
        $set: {
          status: 'failed',
          errorMessage: sanitizedMsg,
          lastErrorCategory: errorCategory,
          claimedBy: null,
          claimToken: null,
          leaseExpiresAt: null,
          nextRetryAt: null,
        },
      },
      { new: true }
    );
  }

  /**
   * Recover stale jobs that have been stuck in 'processing' beyond their lease expiration.
   * Uses atomic conditional updates per job so multiple workers cannot double-recover
   * the same job or steal a job from an active worker whose lease is still valid.
   */
  public static async recoverStaleJobs(
    staleTimeoutMs?: number
  ): Promise<{ reclaimedToPending: number; markedFailed: number }> {
    const effectiveTimeoutMs = this.getEffectiveLeaseDurationMs(staleTimeoutMs);
    const now = new Date();
    const legacyCutoff = new Date(now.getTime() - effectiveTimeoutMs);

    const expiredFilter = {
      status: 'processing' as const,
      $or: [
        { leaseExpiresAt: { $ne: null, $lte: now } },
        {
          leaseExpiresAt: null,
          processingStartedAt: { $ne: null, $lte: legacyCutoff },
        },
        {
          leaseExpiresAt: null,
          processingStartedAt: null,
          updatedAt: { $lte: legacyCutoff },
        },
      ],
    };

    const staleCandidates = await AIJob.find(expiredFilter).limit(50);

    let reclaimedToPending = 0;
    let markedFailed = 0;

    for (const candidate of staleCandidates) {
      const canRetry = candidate.attempts < candidate.maxAttempts;

      // Match the exact status, claimToken, and expired lease condition atomically
      const atomicFilter: Record<string, unknown> = {
        _id: candidate._id,
        status: 'processing',
        claimToken: candidate.claimToken ?? null,
        $or: expiredFilter.$or,
      };

      if (canRetry) {
        const reclaimed = await AIJob.findOneAndUpdate(
          atomicFilter,
          {
            $set: {
              status: 'pending',
              progressPercentage: 10,
              errorMessage: `Attempt ${candidate.attempts} timed out in processing. Reclaimed for retry.`,
              lastErrorCategory: 'retryable',
              claimedBy: null,
              claimToken: null,
              leaseExpiresAt: null,
              nextRetryAt: now,
            },
          },
          { new: true }
        );

        if (reclaimed) {
          reclaimedToPending += 1;
        }
      } else {
        const failed = await AIJob.findOneAndUpdate(
          atomicFilter,
          {
            $set: {
              status: 'failed',
              errorMessage: `Job timed out in processing after ${candidate.attempts} attempt(s) and reached maximum retry limit.`,
              lastErrorCategory: 'retryable',
              claimedBy: null,
              claimToken: null,
              leaseExpiresAt: null,
              nextRetryAt: null,
            },
          },
          { new: true }
        );

        if (failed) {
          markedFailed += 1;
        }
      }
    }

    return { reclaimedToPending, markedFailed };
  }

  /**
   * Process a single AI Job by ID (claims it atomically first, then executes)
   */
  public static async processJob(
    jobId: string,
    options?: ProcessJobOptions
  ): Promise<IAIJob | null> {
    const claimed = await this.claimJob(jobId, {
      ...options,
      // Explicit processJob(jobId) calls can claim immediately if pending
      ignoreRetrySchedule: options?.ignoreRetrySchedule ?? true,
    });

    if (!claimed) {
      return null;
    }

    return this.executeClaimedJob(claimed, options);
  }

  /**
   * Execute an already-claimed job context with strict claimToken ownership verification,
   * periodic lease heartbeat renewal, active-job lifecycle tracking, and idempotent resource persistence.
   */
  public static async executeClaimedJob(
    claimed: ClaimedJobContext,
    options?: ProcessJobOptions
  ): Promise<IAIJob | null> {
    const executionKey = `${claimed.job._id.toString()}:${claimed.claimToken}`;
    const executionPromise = this.runClaimedJobInternal(claimed, options);
    this.activeJobPromises.set(executionKey, executionPromise);

    try {
      return await executionPromise;
    } finally {
      this.activeJobPromises.delete(executionKey);
    }
  }

  /**
   * Verify immediately before persisting a generated resource that:
   * 1. The worker still holds the active `claimToken` and the job is in `'processing'` state.
   * 2. The source `Document` still exists for this student and is not marked `isDeleting: true`.
   * If the document was deleted while the worker was executing, atomically cancel the job and abort persistence.
   */
  public static async verifyJobAndDocumentForPersistence(params: {
    jobId: string | mongoose.Types.ObjectId;
    claimToken: string;
    documentId: string | mongoose.Types.ObjectId;
    studentId: string | mongoose.Types.ObjectId;
  }): Promise<boolean> {
    const { jobId, claimToken, documentId, studentId } = params;

    const currentJobState = await AIJob.findOne({
      _id: jobId,
      status: 'processing',
      claimToken,
    })
      .select('_id')
      .lean();

    if (!currentJobState) {
      return false;
    }

    const activeDocument = await DocumentModel.findOne({
      _id: documentId,
      studentId,
      isDeleting: { $ne: true },
    })
      .select('_id')
      .lean();

    if (!activeDocument) {
      await AIJob.findOneAndUpdate(
        {
          _id: jobId,
          status: 'processing',
          claimToken,
        },
        {
          $set: {
            status: 'failed',
            lastErrorCategory: 'permanent',
            errorMessage: 'Job cancelled because the associated study document was deleted.',
            claimedBy: null,
            claimToken: null,
            leaseExpiresAt: null,
            nextRetryAt: null,
          },
        }
      );
      return false;
    }

    return true;
  }

  /**
   * Complete a job after persisting its resource while guarding against concurrent document deletion
   * during the upsert window. If the source document was deleted before job completion, rolls back
   * the newly created uncommitted resource and ensures the job is not marked completed.
   */
  private static async finalizePersistedResourceWithDocumentGuard(params: {
    jobId: string;
    claimToken: string;
    documentId: mongoose.Types.ObjectId;
    studentId: mongoose.Types.ObjectId;
    resourceId: mongoose.Types.ObjectId;
    rollbackResource: () => Promise<unknown>;
    usage: {
      inputTokens: number;
      outputTokens: number;
      estimatedCost: number;
    };
  }): Promise<IAIJob | null> {
    const {
      jobId,
      claimToken,
      documentId,
      studentId,
      resourceId,
      rollbackResource,
      usage,
    } = params;

    const docBeforeComplete = await DocumentModel.findOne({
      _id: documentId,
      studentId,
      isDeleting: { $ne: true },
    })
      .select('_id')
      .lean();

    if (!docBeforeComplete) {
      await rollbackResource();
      await AIJob.findOneAndUpdate(
        {
          _id: jobId,
          status: 'processing',
          claimToken,
        },
        {
          $set: {
            status: 'failed',
            lastErrorCategory: 'permanent',
            errorMessage: 'Job cancelled because the associated study document was deleted.',
            claimedBy: null,
            claimToken: null,
            leaseExpiresAt: null,
            nextRetryAt: null,
          },
        }
      );
      return null;
    }

    const completedJob = await this.completeJobWithOwnership({
      jobId,
      claimToken,
      resultId: resourceId,
      usage,
    });

    if (!completedJob) {
      // Check if completion failed because the document was deleted concurrently
      const docStillExists = await DocumentModel.findOne({
        _id: documentId,
        studentId,
        isDeleting: { $ne: true },
      })
        .select('_id')
        .lean();

      if (!docStillExists) {
        await rollbackResource();
      }
      return null;
    }

    return completedJob;
  }

  private static async runClaimedJobInternal(
    claimed: ClaimedJobContext,
    options?: ProcessJobOptions
  ): Promise<IAIJob | null> {
    const { job, claimToken } = claimed;
    const jobId = job._id.toString();

    const shouldHeartbeat = options?.enableHeartbeat !== false;
    let heartbeatTimer: NodeJS.Timeout | null = null;

    if (shouldHeartbeat) {
      const heartbeatMs = this.getEffectiveHeartbeatIntervalMs(
        options?.leaseDurationMs,
        options?.heartbeatIntervalMs
      );
      heartbeatTimer = setInterval(() => {
        if (mongoose.connection.readyState !== 1) return;
        this.refreshJobLeaseWithOwnership(jobId, claimToken, options?.leaseDurationMs).catch(
          (err) => {
            console.warn(
              `[AIJobProcessor] Lease heartbeat warning for job ${jobId}:`,
              sanitizeErrorMessage(err)
            );
          }
        );
      }, heartbeatMs);
      heartbeatTimer.unref?.();
    }

    try {
      // 1. Fetch document metadata without loading duplicate full-document extractedText into memory
      const document = await DocumentModel.findOne({
        _id: job.documentId,
        studentId: job.studentId,
        isDeleting: { $ne: true },
      }).select('-extractedText');

      if (!document) {
        const notFoundErr: any = new Error('Associated study document no longer exists.');
        notFoundErr.isPermanent = true;
        throw notFoundErr;
      }

      // 2. Read canonical cleaned page text chunks (`DocumentPage.cleanedText`)
      const pages = await DocumentProcessingService.getCanonicalPagesForAI({
        documentId: document._id,
        pageCount: document.pageCount,
        pageRange: job.configuration.pageRange,
      });

      if (pages.length === 0 || pages.every((p) => !p.text || p.text.trim().length === 0)) {
        const emptyErr: any = new Error('No selectable text found in the selected page range.');
        emptyErr.isPermanent = true;
        throw emptyErr;
      }

      // Validate minimum source text sufficiency before calling LLM provider
      AIProviderService.validateSourcePagesSufficiency(pages, job.jobType);

      // Verify ownership before invoking external LLM provider
      const stillOwnedBeforeLLM = await this.updateJobProgressWithOwnership(
        jobId,
        claimToken,
        50,
        options?.leaseDurationMs
      );
      if (!stillOwnedBeforeLLM) {
        return null;
      }

      // 3. Dispatch to AI Provider Service and persist idempotently with document-existence & claimToken guards
      if (job.jobType === 'notes') {
        const noteType = job.configuration.noteType || 'detailed';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';

        const { output, usage } = await AIProviderService.generateNotes({
          documentTitle: document.originalFileName,
          pages,
          noteType,
          targetExam,
          customFocus: job.configuration.customFocus,
        });

        const stillOwnedAfterLLM = await this.updateJobProgressWithOwnership(
          jobId,
          claimToken,
          80,
          options?.leaseDurationMs
        );
        if (!stillOwnedAfterLLM) {
          return null;
        }

        if (options?.onBeforeComplete) {
          await options.onBeforeComplete(claimed);
        }

        // Verify ownership AND source document existence right before creating the Note document
        const canPersist = await this.verifyJobAndDocumentForPersistence({
          jobId: job._id,
          claimToken,
          documentId: document._id,
          studentId: job.studentId,
        });
        if (!canPersist) {
          return null;
        }

        // Idempotent upsert keyed by sourceJobId to prevent duplicate Note creation for the same job
        const note = await Note.findOneAndUpdate(
          { sourceJobId: job._id },
          {
            $setOnInsert: {
              studentId: job.studentId,
              documentId: document._id,
              sourceJobId: job._id,
              title: output.title,
              noteType,
              content: output.content,
              contentMarkdown: output.content,
              keyPoints: output.keyPoints,
              definitions: output.definitions,
              formulas: output.formulas,
              pageReferences: output.pageReferences,
              sourcePageReferences: output.pageReferences,
            },
          },
          { upsert: true, new: true }
        );

        return await this.finalizePersistedResourceWithDocumentGuard({
          jobId,
          claimToken,
          documentId: document._id as mongoose.Types.ObjectId,
          studentId: job.studentId,
          resourceId: note._id as mongoose.Types.ObjectId,
          rollbackResource: () => Note.deleteOne({ _id: note._id, sourceJobId: job._id }),
          usage,
        });
      } else if (job.jobType === 'summary') {
        const summaryType = job.configuration.summaryType || 'short';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';

        const { output, usage } = await AIProviderService.generateSummary({
          documentTitle: document.originalFileName,
          pages,
          summaryType,
          targetExam,
        });

        const stillOwnedAfterLLM = await this.updateJobProgressWithOwnership(
          jobId,
          claimToken,
          80,
          options?.leaseDurationMs
        );
        if (!stillOwnedAfterLLM) {
          return null;
        }

        if (options?.onBeforeComplete) {
          await options.onBeforeComplete(claimed);
        }

        const canPersist = await this.verifyJobAndDocumentForPersistence({
          jobId: job._id,
          claimToken,
          documentId: document._id,
          studentId: job.studentId,
        });
        if (!canPersist) {
          return null;
        }

        // Idempotent upsert keyed by sourceJobId to prevent duplicate Summary creation for the same job
        const summary = await Summary.findOneAndUpdate(
          { sourceJobId: job._id },
          {
            $setOnInsert: {
              studentId: job.studentId,
              documentId: document._id,
              sourceJobId: job._id,
              title: output.title,
              summaryType,
              content: output.content,
              summaryText: output.content,
              keyTakeaways: output.keyTakeaways,
              pageReferences: output.pageReferences,
              sourcePageReferences: output.pageReferences,
            },
          },
          { upsert: true, new: true }
        );

        return await this.finalizePersistedResourceWithDocumentGuard({
          jobId,
          claimToken,
          documentId: document._id as mongoose.Types.ObjectId,
          studentId: job.studentId,
          resourceId: summary._id as mongoose.Types.ObjectId,
          rollbackResource: () => Summary.deleteOne({ _id: summary._id, sourceJobId: job._id }),
          usage,
        });
      } else if (job.jobType === 'quiz') {
        const numQuestions = (job.configuration.numQuestions as 5 | 10 | 15 | 20 | 25 | 30) || 10;
        const difficulty = job.configuration.difficulty || 'medium';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';

        const { output, usage } = await AIProviderService.generateQuiz({
          documentTitle: document.originalFileName,
          pages,
          numQuestions,
          difficulty,
          targetExam,
          customFocus: job.configuration.customFocus,
        });

        const stillOwnedAfterLLM = await this.updateJobProgressWithOwnership(
          jobId,
          claimToken,
          80,
          options?.leaseDurationMs
        );
        if (!stillOwnedAfterLLM) {
          return null;
        }

        if (options?.onBeforeComplete) {
          await options.onBeforeComplete(claimed);
        }

        const canPersist = await this.verifyJobAndDocumentForPersistence({
          jobId: job._id,
          claimToken,
          documentId: document._id,
          studentId: job.studentId,
        });
        if (!canPersist) {
          return null;
        }

        // Idempotent upsert keyed by sourceJobId to prevent duplicate Quiz creation for the same job
        const quiz = await Quiz.findOneAndUpdate(
          { sourceJobId: job._id },
          {
            $setOnInsert: {
              studentId: job.studentId,
              documentId: document._id,
              sourceJobId: job._id,
              title: output.title,
              numQuestions: output.questions.length,
              difficulty,
              testType: (job.configuration.testType as 'practice_quiz' | 'mock_test') || 'practice_quiz',
              durationMinutes: typeof job.configuration.durationMinutes === 'number' ? job.configuration.durationMinutes : null,
              marksPerCorrect: typeof job.configuration.marksPerCorrect === 'number' ? job.configuration.marksPerCorrect : 1,
              negativeMarksPerIncorrect: typeof job.configuration.negativeMarksPerIncorrect === 'number' ? job.configuration.negativeMarksPerIncorrect : 0,
              cutoffScore: typeof job.configuration.cutoffScore === 'number' ? job.configuration.cutoffScore : null,
              targetExam,
              customFocus: job.configuration.customFocus,
              pageRange: job.configuration.pageRange || { allPages: true },
              questions: output.questions,
              totalAttemptsCount: 0,
              highestScore: 0,
            },
          },
          { upsert: true, new: true }
        );

        return await this.finalizePersistedResourceWithDocumentGuard({
          jobId,
          claimToken,
          documentId: document._id as mongoose.Types.ObjectId,
          studentId: job.studentId,
          resourceId: quiz._id as mongoose.Types.ObjectId,
          rollbackResource: () => Quiz.deleteOne({ _id: quiz._id, sourceJobId: job._id }),
          usage,
        });
      } else if (job.jobType === 'mindmap') {
        const mapType = (job.configuration.mindMapType as MindMapType) || 'comprehensive';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';
        const maxDepth = typeof job.configuration.maxDepth === 'number' ? job.configuration.maxDepth : 3;

        const { output, usage } = await AIProviderService.generateMindMap({
          documentTitle: document.originalFileName,
          pages,
          mapType,
          targetExam,
          customFocus: job.configuration.customFocus as string | undefined,
          maxDepth,
        });

        const stillOwnedAfterLLM = await this.updateJobProgressWithOwnership(
          jobId,
          claimToken,
          80,
          options?.leaseDurationMs
        );
        if (!stillOwnedAfterLLM) {
          return null;
        }

        if (options?.onBeforeComplete) {
          await options.onBeforeComplete(claimed);
        }

        // Verify ownership AND source document existence right before creating the MindMap document
        const canPersist = await this.verifyJobAndDocumentForPersistence({
          jobId: job._id,
          claimToken,
          documentId: document._id,
          studentId: job.studentId,
        });
        if (!canPersist) {
          return null;
        }

        // Idempotent upsert keyed by sourceJobId to prevent duplicate MindMap creation for the same job
        const mindMap = await MindMap.findOneAndUpdate(
          { sourceJobId: job._id },
          {
            $setOnInsert: {
              studentId: job.studentId,
              documentId: document._id,
              sourceJobId: job._id,
              title: output.title,
              centralTheme: output.centralTheme,
              mapType: output.mapType,
              examCode: targetExam || 'ssc',
              language: 'en',
              rootNodeId: output.rootNodeId,
              nodes: output.nodes,
              edges: output.edges,
              sourcePageReferences: output.sourcePageReferences,
            },
          },
          { upsert: true, new: true }
        );

        return await this.finalizePersistedResourceWithDocumentGuard({
          jobId,
          claimToken,
          documentId: document._id as mongoose.Types.ObjectId,
          studentId: job.studentId,
          resourceId: mindMap._id as mongoose.Types.ObjectId,
          rollbackResource: () => MindMap.deleteOne({ _id: mindMap._id, sourceJobId: job._id }),
          usage,
        });
      } else if (job.jobType === 'flashcards') {
        const deckName =
          (job.configuration.deckName as string | undefined) ||
          `${document.originalFileName} Flashcards`;
        const cardCount =
          typeof job.configuration.cardCount === 'number'
            ? job.configuration.cardCount
            : 10;
        const difficulty = (job.configuration.difficulty as any) || 'mixed';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';

        const { output, usage } = await AIProviderService.generateFlashcards({
          documentTitle: document.originalFileName,
          pages,
          deckName,
          cardCount,
          difficulty,
          chapter: job.configuration.chapter as string | undefined,
          topic: job.configuration.topic as string | undefined,
          targetExam,
          customFocus: job.configuration.customFocus as string | undefined,
        });

        const stillOwnedAfterLLM = await this.updateJobProgressWithOwnership(
          jobId,
          claimToken,
          80,
          options?.leaseDurationMs
        );
        if (!stillOwnedAfterLLM) {
          return null;
        }

        if (options?.onBeforeComplete) {
          await options.onBeforeComplete(claimed);
        }

        // Verify ownership AND source document existence right before creating Flashcard documents
        const canPersist = await this.verifyJobAndDocumentForPersistence({
          jobId: job._id,
          claimToken,
          documentId: document._id,
          studentId: job.studentId,
        });
        if (!canPersist) {
          return null;
        }

        // Idempotent: delete any previous flashcards created for this sourceJobId (in case of retry)
        await Flashcard.deleteMany({ sourceJobId: job._id });

        const cardsToInsert = output.flashcards.map((c) => ({
          studentId: job.studentId,
          documentId: document._id,
          sourceJobId: job._id,
          deckName: output.deckName,
          chapter: job.configuration.chapter as string | undefined,
          topic: c.topic || (job.configuration.topic as string | undefined),
          frontQuestion: c.frontQuestion,
          backAnswer: c.backAnswer,
          explanation: c.explanation,
          language: 'en' as const,
          difficulty: c.difficulty,
          pageReferences: c.pageReferences,
          sourcePageReferences: output.sourcePageReferences,
          intervalDays: 1,
          easeFactor: 2.5,
          repetition: 0,
          reviewCount: 0,
          lapses: 0,
          state: 'new' as const,
          nextReviewDate: new Date(),
          isBookmarked: false,
        }));

        const insertedCards = await Flashcard.insertMany(cardsToInsert);
        const representativeId = insertedCards[0]._id as mongoose.Types.ObjectId;

        return await this.finalizePersistedResourceWithDocumentGuard({
          jobId,
          claimToken,
          documentId: document._id as mongoose.Types.ObjectId,
          studentId: job.studentId,
          resourceId: representativeId,
          rollbackResource: () => Flashcard.deleteMany({ sourceJobId: job._id }),
          usage,
        });
      }

      const unsupportedErr: any = new Error(`Unsupported AI job type: ${job.jobType}`);
      unsupportedErr.isPermanent = true;
      throw unsupportedErr;
    } catch (err: unknown) {
      return this.failOrRetryJobWithOwnership({
        job,
        claimToken,
        error: err,
      });
    } finally {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
      }
    }
  }

  private static queueIntervalId: NodeJS.Timeout | null = null;
  private static isQueuePolling = false;

  /**
   * Returns whether the standing background queue interval is currently active
   */
  public static isBackgroundQueueRunning(): boolean {
    return this.queueIntervalId !== null;
  }

  /**
   * Start standing background queue processor that periodically recovers stale jobs and processes pending jobs.
   * Respects `ENABLE_INLINE_WORKER`: if inline worker mode is disabled, this is a no-op unless `{ force: true }` is passed.
   */
  public static startBackgroundQueue(
    intervalMs = 10000,
    options?: { force?: boolean }
  ): boolean {
    if (!options?.force && (!this.isInlineWorkerEnabled() || this.shuttingDown)) {
      return false;
    }

    if (this.queueIntervalId) {
      return true;
    }

    this.queueIntervalId = setInterval(async () => {
      if (this.shuttingDown || this.isQueuePolling) return;
      this.isQueuePolling = true;
      try {
        if (mongoose.connection.readyState !== 1) return;
        await this.pollAndProcessNextJob();
      } catch (err) {
        console.error('[AIJobProcessor] Background queue poll error:', sanitizeErrorMessage(err));
      } finally {
        this.isQueuePolling = false;
      }
    }, intervalMs);
    this.queueIntervalId.unref?.();

    // Initial check right away
    setImmediate(async () => {
      if (this.shuttingDown || this.isQueuePolling) return;
      this.isQueuePolling = true;
      try {
        if (mongoose.connection.readyState !== 1) return;
        await this.pollAndProcessNextJob();
      } catch (err) {
        console.error('[AIJobProcessor] Initial queue check error:', sanitizeErrorMessage(err));
      } finally {
        this.isQueuePolling = false;
      }
    });

    return true;
  }

  public static stopBackgroundQueue(): void {
    if (this.queueIntervalId) {
      clearInterval(this.queueIntervalId);
      this.queueIntervalId = null;
    }
    this.isQueuePolling = false;

    for (const timer of this.scheduledRetryTimers) {
      clearTimeout(timer);
    }
    this.scheduledRetryTimers.clear();
  }

  /**
   * Wait for all currently active in-flight jobs in this process to settle within `timeoutMs`.
   */
  public static async waitForActiveJobs(
    timeoutMs: number = env.SHUTDOWN_TIMEOUT_MS
  ): Promise<{ completed: boolean; remainingJobs: number }> {
    if (this.activeJobPromises.size === 0) {
      return { completed: true, remainingJobs: 0 };
    }

    const effectiveTimeoutMs = Math.max(50, timeoutMs || 15000);
    let timeoutHandle: NodeJS.Timeout | null = null;

    const allJobsPromise = Promise.allSettled(
      Array.from(this.activeJobPromises.values())
    ).then(() => true);

    const timeoutPromise = new Promise<boolean>((resolve) => {
      timeoutHandle = setTimeout(() => resolve(false), effectiveTimeoutMs);
      timeoutHandle.unref?.();
    });

    try {
      const completed = await Promise.race([allJobsPromise, timeoutPromise]);
      return {
        completed: completed && this.activeJobPromises.size === 0,
        remainingJobs: this.activeJobPromises.size,
      };
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  /**
   * Idempotent graceful shutdown of the AIJobProcessorService:
   * 1. Marks processor as shutting down and stops accepting new background poll ticks.
   * 2. Stops the background queue interval and scheduled retry timers.
   * 3. Waits for currently active jobs to finish and persist within the bounded timeout.
   * 4. If a job exceeds the bounded timeout, its lease and fencing claimToken remain intact in MongoDB
   *    for safe stale recovery once the lease expires.
   */
  public static async gracefulShutdown(options?: {
    timeoutMs?: number;
  }): Promise<{ completed: boolean; remainingJobs: number }> {
    if (this.activeShutdownPromise) {
      return this.activeShutdownPromise;
    }

    this.shuttingDown = true;
    this.stopBackgroundQueue();

    this.activeShutdownPromise = this.waitForActiveJobs(
      options?.timeoutMs ?? env.SHUTDOWN_TIMEOUT_MS
    );

    return this.activeShutdownPromise;
  }

  /**
   * Recover any expired stale jobs and atomically claim + execute the next eligible pending job
   */
  public static async pollAndProcessNextJob(options?: ProcessJobOptions): Promise<boolean> {
    if (this.shuttingDown) {
      return false;
    }

    await this.recoverStaleJobs();
    await DocumentProcessingService.recoverInterruptedDeletions().catch((err) => {
      console.warn(
        '[AIJobProcessor] Interrupted document deletion recovery warning:',
        sanitizeErrorMessage(err)
      );
    });

    if (this.shuttingDown) {
      return false;
    }

    const claimed = await this.claimNextPendingJob(options);
    if (!claimed) {
      return false;
    }

    await this.executeClaimedJob(claimed, options);
    return true;
  }
}
