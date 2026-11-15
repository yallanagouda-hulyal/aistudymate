import crypto from 'crypto';
import mongoose from 'mongoose';
import { AIJob, IAIJob, AIJobType, IAIJobConfiguration, AIErrorCategory } from '../models/AIJob.js';
import { DocumentModel, DocumentPage } from '../models/Document.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz } from '../models/Quiz.js';
import { AIProviderService } from './aiProvider.service.js';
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

    // 1. Verify Document exists and belongs to this student
    const document = await DocumentModel.findOne({
      _id: documentId,
      studentId,
    });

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
      // 1. Fetch document and page chunks
      const document = await DocumentModel.findById(job.documentId);
      if (!document) {
        const notFoundErr: any = new Error('Associated study document no longer exists.');
        notFoundErr.isPermanent = true;
        throw notFoundErr;
      }

      // 2. Extract targeted page text chunks
      const pageQuery: Record<string, unknown> = { documentId: document._id };
      const { pageRange } = job.configuration;

      if (pageRange && !pageRange.allPages && pageRange.startPage && pageRange.endPage) {
        pageQuery.pageNumber = {
          $gte: pageRange.startPage,
          $lte: pageRange.endPage,
        };
      }

      const pageDocs = await DocumentPage.find(pageQuery).sort({ pageNumber: 1 });

      let pages: Array<{ pageNumber: number; text: string }> = [];

      if (pageDocs && pageDocs.length > 0) {
        pages = pageDocs.map((p) => ({
          pageNumber: p.pageNumber,
          text: p.cleanedText || p.rawText,
        }));
      } else if (document.extractedText) {
        if (pageRange && !pageRange.allPages && pageRange.startPage && pageRange.endPage) {
          const validStart = Math.max(1, pageRange.startPage);
          const validEnd = Math.min(document.pageCount || 1, pageRange.endPage);
          pages = [{ pageNumber: validStart, text: document.extractedText }];
          if (validEnd > validStart) {
            for (let pNum = validStart + 1; pNum <= validEnd; pNum++) {
              pages.push({ pageNumber: pNum, text: document.extractedText });
            }
          }
        } else {
          pages = [{ pageNumber: 1, text: document.extractedText }];
        }
      }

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

      // 3. Dispatch to AI Provider Service and persist idempotently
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

        // Verify ownership right before creating the Note document
        const currentJobState = await AIJob.findOne({
          _id: job._id,
          status: 'processing',
          claimToken,
        });
        if (!currentJobState) {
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

        const completedJob = await this.completeJobWithOwnership({
          jobId,
          claimToken,
          resultId: note._id as mongoose.Types.ObjectId,
          usage,
        });

        return completedJob;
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

        const currentJobState = await AIJob.findOne({
          _id: job._id,
          status: 'processing',
          claimToken,
        });
        if (!currentJobState) {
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

        const completedJob = await this.completeJobWithOwnership({
          jobId,
          claimToken,
          resultId: summary._id as mongoose.Types.ObjectId,
          usage,
        });

        return completedJob;
      } else if (job.jobType === 'quiz') {
        const numQuestions = (job.configuration.numQuestions as 5 | 10 | 15 | 20) || 10;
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

        const currentJobState = await AIJob.findOne({
          _id: job._id,
          status: 'processing',
          claimToken,
        });
        if (!currentJobState) {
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

        const completedJob = await this.completeJobWithOwnership({
          jobId,
          claimToken,
          resultId: quiz._id as mongoose.Types.ObjectId,
          usage,
        });

        return completedJob;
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
