import mongoose from 'mongoose';
import { GenerationJob, IGenerationJob, JobType, JobStatus } from '../models/GenerationJob.js';
import { DocumentProcessingService } from './document.service.js';
import { AIEngineService } from './aiEngine.service.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Question, StudyPack } from '../models/QuizAndQuestion.js';

export class JobQueueService {
  /**
   * Submit an asynchronous AI generation job
   */
  public static async submitJob(params: {
    userId: string;
    jobType: JobType;
    documentId?: string;
    targetExam?: string;
    language?: 'en' | 'kn';
    parameters?: Record<string, unknown>;
  }): Promise<IGenerationJob> {
    // Check for an already running identical job to prevent duplicate queueing
    const existingRunningJob = await GenerationJob.findOne({
      userId: params.userId,
      jobType: params.jobType,
      documentId: params.documentId,
      status: { $in: ['pending', 'processing'] },
    });

    if (existingRunningJob) {
      return existingRunningJob;
    }

    // Create job record
    const job = await GenerationJob.create({
      userId: params.userId,
      jobType: params.jobType,
      documentId: params.documentId,
      targetExam: params.targetExam || 'ssc',
      language: params.language || 'en',
      parameters: params.parameters || {},
      status: 'pending',
      progressPercentage: 5,
      startedAt: new Date(),
    });

    // Fire asynchronous processor without blocking caller response
    setImmediate(() => {
      this.processJob(job._id.toString()).catch((err) => {
        console.error(`❌ Background job ${job._id} crashed:`, err);
      });
    });

    return job;
  }

  /**
   * Check status of a submitted job (for frontend polling)
   */
  public static async getJobStatus(jobId: string, userId: string): Promise<IGenerationJob | null> {
    return GenerationJob.findOne({ _id: jobId, userId });
  }

  /**
   * Execute background job with progress states and controlled retries
   */
  private static async processJob(jobId: string): Promise<void> {
    const job = await GenerationJob.findById(jobId);
    if (!job) return;

    try {
      // Mark processing
      job.status = 'processing';
      job.progressPercentage = 20;
      await job.save();

      // Retrieve source content if documentId is provided
      let sourceText = '';
      if (job.documentId) {
        const content = await DocumentProcessingService.getDocumentContentForAI(
          job.documentId.toString()
        );
        sourceText = content.fullText;
      }

      job.progressPercentage = 50;
      await job.save();

      // Dispatch based on jobType
      if (job.jobType === 'QUIZ') {
        const questionCount = Number(job.parameters?.questionCount || 10);
        const difficulty = (job.parameters?.difficulty as 'easy' | 'medium' | 'hard') || 'medium';

        const quizData = await AIEngineService.generateQuizFromSource({
          sourceContent: sourceText,
          targetExam: job.targetExam,
          language: job.language,
          questionCount,
          difficulty,
        });

        // Save generated questions to MongoDB
        const createdQuestions = await Promise.all(
          quizData.questions.map((q) =>
            Question.create({
              documentId: job.documentId,
              examCode: job.targetExam,
              language: job.language,
              questionText: q.questionText,
              options: q.options.map((optText, optIdx) => ({
                optionId: `opt_${optIdx}`,
                textEn: optText,
              })),
              correctOptionIndex: q.correctOptionIndex,
              explanation: q.explanation,
              sourcePageNumber: q.sourcePageNumber,
              difficulty: q.difficulty,
              isPreviousYearQuestion: false,
              isAiGenerated: true,
            })
          )
        );

        // Bundle into a StudyPack
        const pack = await StudyPack.create({
          userId: job.userId,
          documentId: job.documentId,
          title: `${job.targetExam.toUpperCase()} Practice Quiz (${quizData.questions.length} Qs)`,
          examCode: job.targetExam,
          language: job.language,
          questionCount: createdQuestions.length,
          questionIds: createdQuestions.map((q) => q._id),
        });

        job.status = 'completed';
        job.progressPercentage = 100;
        job.resultId = pack._id as mongoose.Types.ObjectId;
        job.resultSummary = {
          studyPackId: pack._id,
          questionCount: createdQuestions.length,
        };
        job.completedAt = new Date();
        await job.save();
      } else if (job.jobType === 'NOTES') {
        const noteType =
          (job.parameters?.noteType as 'detailed' | 'short' | 'chapter_wise' | 'formulas_and_definitions') ||
          'detailed';

        const noteData = await AIEngineService.generateNotesFromSource({
          sourceContent: sourceText,
          targetExam: job.targetExam,
          language: job.language,
          noteType,
        });

        const noteRecord = await Note.create({
          userId: job.userId,
          documentId: job.documentId,
          title: noteData.title,
          noteType,
          examCode: job.targetExam,
          language: job.language,
          contentMarkdown: noteData.contentMarkdown,
          keyPoints: noteData.keyPoints,
          definitions: noteData.definitions,
          formulas: noteData.formulas,
          sourcePageReferences: noteData.sourcePageReferences,
        });

        job.status = 'completed';
        job.progressPercentage = 100;
        job.resultId = noteRecord._id as mongoose.Types.ObjectId;
        job.resultSummary = {
          noteId: noteRecord._id,
          title: noteRecord.title,
        };
        job.completedAt = new Date();
        await job.save();
      } else if (job.jobType === 'SUMMARY') {
        const summaryType =
          (job.parameters?.summaryType as 'chapter' | 'topic' | 'quick_revision') || 'topic';

        const summaryData = await AIEngineService.generateSummaryFromSource({
          sourceContent: sourceText,
          language: job.language,
          summaryType,
        });

        const summaryRecord = await Summary.create({
          userId: job.userId,
          documentId: job.documentId,
          title: summaryData.title,
          summaryType,
          examCode: job.targetExam,
          language: job.language,
          summaryText: summaryData.summaryText,
          keyTakeaways: summaryData.keyTakeaways,
          sourcePageReferences: summaryData.sourcePageReferences,
        });

        job.status = 'completed';
        job.progressPercentage = 100;
        job.resultId = summaryRecord._id as mongoose.Types.ObjectId;
        job.resultSummary = {
          summaryId: summaryRecord._id,
          title: summaryRecord.title,
        };
        job.completedAt = new Date();
        await job.save();
      } else {
        // Placeholder for v1.1 modules (MINDMAP, FLASHCARDS, TUTOR)
        job.status = 'completed';
        job.progressPercentage = 100;
        job.completedAt = new Date();
        await job.save();
      }
    } catch (err: unknown) {
      console.error(`Job error on ${job._id}:`, err);
      job.retryCount += 1;
      if (job.retryCount < job.maxRetries) {
        job.status = 'pending';
        job.errorMessage = `Retry attempt ${job.retryCount}: ${err instanceof Error ? err.message : 'Unknown error'}`;
      } else {
        job.status = 'failed';
        job.errorMessage = err instanceof Error ? err.message : 'AI generation job failed';
      }
      await job.save();
    }
  }
}
