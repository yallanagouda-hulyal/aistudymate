import mongoose from 'mongoose';
import { AIJob, IAIJob, AIJobType, IAIJobConfiguration } from '../models/AIJob.js';
import { DocumentModel, DocumentPage } from '../models/Document.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz } from '../models/Quiz.js';
import { AIProviderService } from './aiProvider.service.js';
import { env } from '../config/env.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export class AIJobProcessorService {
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
   * Submit an AI Job with daily limit enforcement and duplicate protection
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

    // 3. Prevent duplicate active jobs for identical document and jobType
    const existingActive = await AIJob.findOne({
      studentId,
      documentId,
      jobType,
      status: { $in: ['pending', 'processing'] },
    });

    if (existingActive) {
      // If the job is pending, ensure processing is active
      if (existingActive.status === 'pending') {
        setImmediate(() => {
          this.processJob(existingActive._id.toString()).catch((err) => {
            console.error(`[AIJobProcessor] Resuming pending job ${existingActive._id}:`, sanitizeErrorMessage(err));
          });
        });
      }

      // If the job has been stuck in processing for > 3 minutes (e.g. server crash), reset to pending and resume
      const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);
      if (
        existingActive.status === 'processing' &&
        existingActive.updatedAt &&
        new Date(existingActive.updatedAt) < threeMinutesAgo
      ) {
        existingActive.status = 'pending';
        existingActive.progressPercentage = 10;
        await existingActive.save();
        setImmediate(() => {
          this.processJob(existingActive._id.toString()).catch((err) => {
            console.error(`[AIJobProcessor] Resuming stalled job ${existingActive._id}:`, sanitizeErrorMessage(err));
          });
        });
      }

      return { job: existingActive, isDuplicate: true };
    }

    // 4. Create persistent AIJob record
    const job = await AIJob.create({
      studentId,
      documentId,
      jobType,
      configuration,
      status: 'pending',
      progressPercentage: 5,
      attempts: 0,
      maxAttempts: 3,
    });

    // 5. Asynchronously trigger worker/processor without blocking HTTP response
    setImmediate(() => {
      this.processJob(job._id.toString()).catch((err) => {
        console.error(`[AIJobProcessor] Job ${job._id} async processing failed:`, sanitizeErrorMessage(err));
      });
    });

    return { job, isDuplicate: false };
  }

  /**
   * Process a single AI Job
   */
  public static async processJob(jobId: string): Promise<IAIJob | null> {
    // Atomically find and mark as processing
    const job = await AIJob.findOneAndUpdate(
      { _id: jobId, status: { $in: ['pending', 'processing'] } },
      { status: 'processing', progressPercentage: 20 },
      { new: true }
    );

    if (!job) {
      return null;
    }

    try {
      // 1. Fetch document and page chunks
      const document = await DocumentModel.findById(job.documentId);
      if (!document) {
        throw new Error('Associated study document no longer exists.');
      }

      // 2. Extract targeted page text chunks
      const pageQuery: any = { documentId: document._id };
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
        // Fallback to split full text if individual pages aren't populated
        pages = [{ pageNumber: 1, text: document.extractedText }];
      }

      if (pages.length === 0) {
        throw new Error('No selectable text found in the selected page range.');
      }

      job.progressPercentage = 50;
      await job.save();

      // 3. Dispatch to AI Provider Service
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

        job.progressPercentage = 80;
        await job.save();

        // Save Note to MongoDB
        const note = await Note.create({
          studentId: job.studentId,
          documentId: document._id,
          title: output.title,
          noteType,
          content: output.content,
          contentMarkdown: output.content,
          keyPoints: output.keyPoints,
          definitions: output.definitions,
          formulas: output.formulas,
          pageReferences: output.pageReferences,
          sourcePageReferences: output.pageReferences,
        });

        job.resultId = note._id as any;
        job.estimatedInputTokens = usage.inputTokens;
        job.estimatedOutputTokens = usage.outputTokens;
        job.estimatedCost = usage.estimatedCost;
        job.progressPercentage = 100;
        job.status = 'completed';
        job.completedAt = new Date();
        await job.save();

        return job;
      } else if (job.jobType === 'summary') {
        const summaryType = job.configuration.summaryType || 'short';
        const targetExam = job.configuration.targetExam || 'Competitive Exams';

        const { output, usage } = await AIProviderService.generateSummary({
          documentTitle: document.originalFileName,
          pages,
          summaryType,
          targetExam,
        });

        job.progressPercentage = 80;
        await job.save();

        // Save Summary to MongoDB
        const summary = await Summary.create({
          studentId: job.studentId,
          documentId: document._id,
          title: output.title,
          summaryType,
          content: output.content,
          summaryText: output.content,
          keyTakeaways: output.keyTakeaways,
          pageReferences: output.pageReferences,
          sourcePageReferences: output.pageReferences,
        });

        job.resultId = summary._id as any;
        job.estimatedInputTokens = usage.inputTokens;
        job.estimatedOutputTokens = usage.outputTokens;
        job.estimatedCost = usage.estimatedCost;
        job.progressPercentage = 100;
        job.status = 'completed';
        job.completedAt = new Date();
        await job.save();

        return job;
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

        job.progressPercentage = 80;
        await job.save();

        // Save Quiz in MongoDB
        const quiz = await Quiz.create({
          studentId: job.studentId,
          documentId: document._id,
          title: output.title,
          numQuestions: output.questions.length,
          difficulty,
          targetExam,
          customFocus: job.configuration.customFocus,
          pageRange: job.configuration.pageRange || { allPages: true },
          questions: output.questions,
          totalAttemptsCount: 0,
          highestScore: 0,
        });

        job.resultId = quiz._id as any;
        job.estimatedInputTokens = usage.inputTokens;
        job.estimatedOutputTokens = usage.outputTokens;
        job.estimatedCost = usage.estimatedCost;
        job.progressPercentage = 100;
        job.status = 'completed';
        job.completedAt = new Date();
        await job.save();

        return job;
      }

      throw new Error(`Unsupported AI job type: ${job.jobType}`);
    } catch (err: unknown) {
      job.attempts = (job.attempts || 0) + 1;
      const sanitizedMsg = sanitizeErrorMessage(err);

      if (
        job.attempts < job.maxAttempts &&
        !sanitizedMsg.includes('OpenAI API key is not configured') &&
        !sanitizedMsg.includes('Gemini API key is not configured')
      ) {
        job.status = 'pending';
        job.errorMessage = `Attempt ${job.attempts} failed: ${sanitizedMsg}. Will retry.`;
        await job.save();

        // Schedule automatic background retry with exponential delay
        const retryDelay = 2000 * job.attempts;
        setTimeout(() => {
          if (mongoose.connection.readyState !== 1) return;
          AIJobProcessorService.processJob(job._id.toString()).catch((err) => {
            console.error(`[AIJobProcessor] Scheduled retry for job ${job._id} failed:`, sanitizeErrorMessage(err));
          });
        }, retryDelay);
      } else {
        job.status = 'failed';
        job.errorMessage = sanitizedMsg;
        await job.save();
      }

      return job;
    }
  }

  private static queueIntervalId: NodeJS.Timeout | null = null;

  /**
   * Start standing background queue processor that periodically handles pending or stalled jobs
   */
  public static startBackgroundQueue(intervalMs = 10000): void {
    if (this.queueIntervalId) return;

    this.queueIntervalId = setInterval(async () => {
      try {
        if (mongoose.connection.readyState !== 1) return;
        await this.pollAndProcessNextJob();
      } catch (err) {
        console.error('[AIJobProcessor] Background queue poll error:', err);
      }
    }, intervalMs);

    // Initial check right away
    setImmediate(async () => {
      try {
        if (mongoose.connection.readyState !== 1) return;
        await this.pollAndProcessNextJob();
      } catch (err) {
        console.error('[AIJobProcessor] Initial queue check error:', err);
      }
    });
  }

  public static stopBackgroundQueue(): void {
    if (this.queueIntervalId) {
      clearInterval(this.queueIntervalId);
      this.queueIntervalId = null;
    }
  }

  /**
   * Find next pending job for background worker poll
   */
  public static async pollAndProcessNextJob(): Promise<boolean> {
    const pendingJob = await AIJob.findOne({ status: 'pending' }).sort({ createdAt: 1 });
    if (!pendingJob) {
      return false;
    }

    await this.processJob(pendingJob._id.toString());
    return true;
  }
}
