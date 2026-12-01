import crypto from 'crypto';
import { Request, Response } from 'express';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary, MindMap, Flashcard } from '../models/NoteAndSummary.js';
import { FlashcardReviewLog } from '../models/FlashcardReviewLog.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import { SpacedRepetitionService } from '../services/spacedRepetition.service.js';
import {
  generateNotesSchema,
  generateSummarySchema,
  updateNoteSchema,
  generateQuizSchema,
  startQuizAttemptSchema,
  patchAttemptProgressSchema,
  submitQuizAttemptSchema,
  generateMindMapSchema,
  updateMindMapSchema,
  generateFlashcardsSchema,
  reviewFlashcardSchema,
  updateFlashcardSchema,
} from '../validators/ai.validator.js';

export class AIController {
  /**
   * POST /api/ai/notes/generate
   */
  public static async generateNotes(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = generateNotesSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid note generation settings',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { documentId, noteType, pageRange, targetExam, customFocus } = validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'notes',
        configuration: {
          noteType,
          pageRange,
          targetExam: targetExam || (student.targetExams && student.targetExams[0]) || 'ssc',
          customFocus,
        },
      });

      res.status(202).json({
        success: true,
        message: isDuplicate
          ? 'An active notes generation job is already in progress for this document.'
          : 'AI Notes generation job queued successfully.',
        data: {
          job,
          isDuplicate,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to queue notes generation.';

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * POST /api/ai/summaries/generate
   */
  public static async generateSummaries(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = generateSummarySchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid summary generation settings',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { documentId, summaryType, pageRange, targetExam } = validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'summary',
        configuration: {
          summaryType,
          pageRange,
          targetExam: targetExam || (student.targetExams && student.targetExams[0]) || 'ssc',
        },
      });

      res.status(202).json({
        success: true,
        message: isDuplicate
          ? 'An active summary generation job is already in progress for this document.'
          : 'AI Summary generation job queued successfully.',
        data: {
          job,
          isDuplicate,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to queue summary generation.';

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * GET /api/ai/jobs/:jobId
   */
  public static async getJobStatus(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { jobId } = req.params;

      const job = await AIJob.findOne({
        _id: jobId,
        studentId: student._id,
      });

      if (!job) {
        res.status(404).json({
          success: false,
          error: {
            message: 'AI Job not found or you do not have permission to view it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          job,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve AI job status.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/notes
   */
  public static async listNotes(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { documentId } = req.query;

      const filter: Record<string, unknown> = {
        studentId: student._id,
      };

      if (documentId && typeof documentId === 'string') {
        filter.documentId = documentId;
      }

      const notes = await Note.find(filter)
        .sort({ createdAt: -1 })
        .populate('documentId', 'originalFileName pageCount');

      res.status(200).json({
        success: true,
        data: {
          notes,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve notes.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/notes/:id
   */
  public static async getNoteById(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const note = await Note.findOne({
        _id: id,
        studentId: student._id,
      }).populate('documentId', 'originalFileName pageCount');

      if (!note) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Note not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          note,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve note details.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * PATCH /api/ai/notes/:id
   */
  public static async updateNote(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const validation = updateNoteSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid note update data.',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const note = await Note.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!note) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Note not found or you do not have permission to edit it.',
            statusCode: 404,
          },
        });
        return;
      }

      if (validation.data.title !== undefined) {
        note.title = validation.data.title;
      }
      if (validation.data.content !== undefined) {
        note.content = validation.data.content;
        note.contentMarkdown = validation.data.content;
      }
      if (validation.data.keyPoints !== undefined) {
        note.keyPoints = validation.data.keyPoints;
      }

      await note.save();

      res.status(200).json({
        success: true,
        message: 'Note updated successfully.',
        data: {
          note,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update note.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/notes/:id
   */
  public static async deleteNote(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const note = await Note.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!note) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Note not found or you do not have permission to delete it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Note deleted successfully.',
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete note.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/summaries
   */
  public static async listSummaries(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { documentId } = req.query;

      const filter: Record<string, unknown> = {
        studentId: student._id,
      };

      if (documentId && typeof documentId === 'string') {
        filter.documentId = documentId;
      }

      const summaries = await Summary.find(filter)
        .sort({ createdAt: -1 })
        .populate('documentId', 'originalFileName pageCount');

      res.status(200).json({
        success: true,
        data: {
          summaries,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve summaries.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/summaries/:id
   */
  public static async getSummaryById(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const summary = await Summary.findOne({
        _id: id,
        studentId: student._id,
      }).populate('documentId', 'originalFileName pageCount');

      if (!summary) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Summary not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          summary,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve summary details.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/summaries/:id
   */
  public static async deleteSummary(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const summary = await Summary.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!summary) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Summary not found or you do not have permission to delete it.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Summary deleted successfully.',
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete summary.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/ai/quizzes/generate
   */
  public static async generateQuiz(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = generateQuizSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid quiz generation settings',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const {
        documentId,
        numQuestions,
        difficulty,
        testType,
        durationMinutes,
        marksPerCorrect,
        negativeMarksPerIncorrect,
        cutoffScore,
        pageRange,
        targetExam,
        customFocus,
      } = validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'quiz',
        configuration: {
          numQuestions,
          difficulty,
          testType,
          durationMinutes,
          marksPerCorrect,
          negativeMarksPerIncorrect,
          cutoffScore,
          pageRange,
          targetExam: targetExam || (student.targetExams && student.targetExams[0]) || 'ssc',
          customFocus,
        },
      });

      res.status(202).json({
        success: true,
        message: isDuplicate
          ? 'An active quiz generation job is already in progress for this document.'
          : 'AI Quiz generation job queued successfully.',
        data: {
          job,
          isDuplicate,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to queue quiz generation.';

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * GET /api/ai/quizzes
   */
  public static async listQuizzes(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { documentId, testType } = req.query;

      const filter: Record<string, unknown> = {
        studentId: student._id,
      };

      if (documentId && typeof documentId === 'string') {
        filter.documentId = documentId;
      }

      if (testType && typeof testType === 'string') {
        filter.testType = testType;
      }

      const quizzes = await Quiz.find(filter)
        .sort({ createdAt: -1 })
        .populate('documentId', 'originalFileName pageCount')
        .select('-questions.correctOptionIndex -questions.explanation');

      res.status(200).json({
        success: true,
        data: {
          quizzes,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve quizzes.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/quizzes/:id
   */
  public static async getQuizById(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      }).populate('documentId', 'originalFileName pageCount');

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const quizObj = quiz.toObject();
      let canViewAnswers = false;

      // Only allow revealing answers before submission if the student has already completed an attempt
      if (req.query.includeAnswers === 'true') {
        const completedAttempt = await QuizAttempt.findOne({
          quizId: quiz._id,
          studentId: student._id,
          status: 'completed',
        });
        if (completedAttempt) {
          canViewAnswers = true;
        }
      }

      if (!canViewAnswers) {
        quizObj.questions = quizObj.questions.map((q: any) => {
          const { correctOptionIndex, explanation, ...sanitized } = q;
          return sanitized;
        });
      }

      res.status(200).json({
        success: true,
        data: {
          quiz: quizObj,
          answersIncluded: canViewAnswers,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve quiz details.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * Helper to validate that displayOrder mappings contain valid, unique permutations
   * of canonical question IDs and option indices.
   */
  private static validateDisplayOrder(
    displayOrder: any,
    quizQuestions: { questionId: string }[]
  ): { valid: boolean; error?: string } {
    if (!displayOrder) return { valid: true };

    const validQuestionIds = new Set(quizQuestions.map((q) => q.questionId));

    if (displayOrder.questionIds !== undefined) {
      if (!Array.isArray(displayOrder.questionIds)) {
        return { valid: false, error: 'displayOrder.questionIds must be an array of question IDs.' };
      }
      const seenQIds = new Set<string>();
      for (const qId of displayOrder.questionIds) {
        if (typeof qId !== 'string' || !validQuestionIds.has(qId)) {
          return { valid: false, error: `Invalid questionId "${qId}" in displayOrder.` };
        }
        if (seenQIds.has(qId)) {
          return { valid: false, error: `Duplicate questionId "${qId}" in displayOrder.questionIds.` };
        }
        seenQIds.add(qId);
      }
    }

    if (displayOrder.optionOrders !== undefined) {
      if (typeof displayOrder.optionOrders !== 'object' || displayOrder.optionOrders === null) {
        return { valid: false, error: 'displayOrder.optionOrders must be an object map.' };
      }
      for (const [qId, order] of Object.entries(displayOrder.optionOrders)) {
        if (!validQuestionIds.has(qId)) {
          return { valid: false, error: `Invalid questionId key "${qId}" in displayOrder.optionOrders.` };
        }
        if (!Array.isArray(order) || order.length !== 4) {
          return {
            valid: false,
            error: `optionOrders for "${qId}" must be an array containing exactly 4 option indices.`,
          };
        }
        const seenIndices = new Set<number>();
        for (const idx of order as number[]) {
          if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx > 3) {
            return {
              valid: false,
              error: `Invalid option index ${idx} in optionOrders for "${qId}". Must be 0, 1, 2, or 3.`,
            };
          }
          if (seenIndices.has(idx)) {
            return {
              valid: false,
              error: `Duplicate option index ${idx} in optionOrders for "${qId}". Must be a unique permutation.`,
            };
          }
          seenIndices.add(idx);
        }
      }
    }

    return { valid: true };
  }

  /**
   * POST /api/ai/quizzes/:id/start
   * Starts or resumes a server-authoritative mock test or practice quiz attempt session.
   */
  public static async startQuizAttempt(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const isMock = quiz.testType === 'mock_test';
      const durationMinutes = quiz.durationMinutes || (isMock ? 30 : 0);
      const durationMs = durationMinutes * 60 * 1000;
      const GRACE_PERIOD_MS = 30 * 1000;
      const now = new Date();

      // Validate start attempt payload before proceeding
      const validatedBody = startQuizAttemptSchema.safeParse(req.body);
      if (!validatedBody.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid start attempt request payload.',
            details: validatedBody.error.format(),
            statusCode: 400,
          },
        });
        return;
      }
      const clientSubId = validatedBody.data.submissionId;
      const clientDisplayOrder = validatedBody.data.displayOrder;

      if (clientDisplayOrder) {
        const orderValidation = AIController.validateDisplayOrder(clientDisplayOrder, quiz.questions);
        if (!orderValidation.valid) {
          res.status(400).json({
            success: false,
            error: {
              message: orderValidation.error || 'Invalid displayOrder mapping.',
              statusCode: 400,
            },
          });
          return;
        }
      }

      if (isMock) {
        // Check for an existing in-progress attempt for this student and quiz
        let existingAttempt = await QuizAttempt.findOne({
          studentId: student._id,
          quizId: quiz._id,
          status: 'in_progress',
        }).sort({ startedAt: -1 });

        if (existingAttempt) {
          const deadline = new Date(existingAttempt.startedAt.getTime() + durationMs);
          if (now.getTime() > deadline.getTime() + GRACE_PERIOD_MS) {
            // Attempt expired while user was away: mark abandoned
            existingAttempt.status = 'abandoned';
            await existingAttempt.save();
          } else {
            // Valid in-progress session found: resume session from original deadline
            const remainingSeconds = Math.max(0, Math.round((deadline.getTime() - now.getTime()) / 1000));
            res.status(200).json({
              success: true,
              message: 'Active mock test attempt resumed.',
              data: {
                attemptId: existingAttempt._id,
                submissionId: existingAttempt.submissionKey ? existingAttempt.submissionKey.replace(/^id:/, '') : undefined,
                startedAt: existingAttempt.startedAt,
                deadline: deadline.toISOString(),
                durationMinutes,
                remainingSeconds,
                testType: quiz.testType,
                isResumed: true,
                draftAnswers: existingAttempt.draftAnswers || [],
                draftRevision: existingAttempt.draftRevision || 0,
                lastSavedAt: existingAttempt.lastSavedAt,
                displayOrder: existingAttempt.displayOrder,
              },
            });
            return;
          }
        }
      }

      // Create a fresh attempt session
      const submissionId = clientSubId || `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const submissionKey = `id:${submissionId}`;
      const startedAt = now;
      const deadline = isMock ? new Date(startedAt.getTime() + durationMs) : null;
      const remainingSeconds = isMock ? durationMinutes * 60 : 0;

      let newAttempt = null;
      if (isMock) {
        newAttempt = await QuizAttempt.create({
          studentId: student._id,
          quizId: quiz._id,
          documentId: quiz.documentId,
          submissionKey,
          answers: [],
          draftAnswers: [],
          draftRevision: 0,
          displayOrder: clientDisplayOrder,
          totalQuestions: quiz.questions.length,
          status: 'in_progress',
          startedAt,
          timeSpentSeconds: 0,
        });
      }

      res.status(200).json({
        success: true,
        message: 'Attempt session started successfully.',
        data: {
          attemptId: newAttempt ? newAttempt._id : undefined,
          submissionId,
          startedAt,
          deadline: deadline ? deadline.toISOString() : null,
          durationMinutes,
          remainingSeconds,
          testType: quiz.testType,
          isResumed: false,
          draftAnswers: [],
          draftRevision: 0,
          displayOrder: clientDisplayOrder,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to start quiz attempt session.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/quizzes/:id/active-attempt
   * Retrieves active in-progress attempt status if any.
   */
  public static async getActiveAttempt(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const existingAttempt = await QuizAttempt.findOne({
        studentId: student._id,
        quizId: quiz._id,
        status: 'in_progress',
      }).sort({ startedAt: -1 });

      if (!existingAttempt) {
        res.status(200).json({
          success: true,
          data: { activeAttempt: null },
        });
        return;
      }

      const durationMinutes = quiz.durationMinutes || (quiz.testType === 'mock_test' ? 30 : 0);
      const durationMs = durationMinutes * 60 * 1000;
      const deadline = new Date(existingAttempt.startedAt.getTime() + durationMs);
      const now = new Date();
      const GRACE_PERIOD_MS = 30 * 1000;

      if (now.getTime() > deadline.getTime() + GRACE_PERIOD_MS) {
        existingAttempt.status = 'abandoned';
        await existingAttempt.save();
        res.status(200).json({
          success: true,
          data: { activeAttempt: null },
        });
        return;
      }

      const remainingSeconds = Math.max(0, Math.round((deadline.getTime() - now.getTime()) / 1000));

      res.status(200).json({
        success: true,
        data: {
          activeAttempt: {
            attemptId: existingAttempt._id,
            submissionId: existingAttempt.submissionKey ? existingAttempt.submissionKey.replace(/^id:/, '') : undefined,
            startedAt: existingAttempt.startedAt,
            deadline: deadline.toISOString(),
            durationMinutes,
            remainingSeconds,
            testType: quiz.testType,
            draftAnswers: existingAttempt.draftAnswers || [],
            draftRevision: existingAttempt.draftRevision || 0,
            lastSavedAt: existingAttempt.lastSavedAt,
            displayOrder: existingAttempt.displayOrder,
          },
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve active attempt session.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * PATCH /api/ai/quizzes/:id/attempts/:attemptId/progress
   * Securely autosaves in-progress answers and review markers for an active mock test attempt.
   */
  public static async saveAttemptProgress(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id, attemptId } = req.params;

      const validation = patchAttemptProgressSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid progress autosave payload.',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { draftAnswers, revision, timeSpentSeconds, displayOrder } = validation.data;

      // Verify Quiz ownership
      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      // Verify Attempt ownership
      const attempt = await QuizAttempt.findOne({
        _id: attemptId,
        quizId: quiz._id,
        studentId: student._id,
      });

      if (!attempt) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Active attempt not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      // Reject updates to completed or abandoned attempts
      if (attempt.status !== 'in_progress') {
        res.status(409).json({
          success: false,
          error: {
            message: `Cannot update attempt with status "${attempt.status}". Attempt is no longer active.`,
            statusCode: 409,
          },
        });
        return;
      }

      // Stale revision protection: ignore if incoming revision <= current draftRevision
      const currentRevision = attempt.draftRevision || 0;
      if (revision <= currentRevision) {
        res.status(200).json({
          success: true,
          message: 'Stale revision ignored; newer answers preserved.',
          data: {
            attemptId: attempt._id,
            revision: currentRevision,
            lastSavedAt: attempt.lastSavedAt || attempt.updatedAt,
            ignored: true,
          },
        });
        return;
      }

      // Validate question IDs and option indices against the canonical quiz
      const validQuestionMap = new Map<string, number>();
      quiz.questions.forEach((q, idx) => {
        validQuestionMap.set(q.questionId, idx);
      });

      const now = new Date();
      const validatedDrafts = [];

      for (const draft of draftAnswers) {
        if (!validQuestionMap.has(draft.questionId)) {
          res.status(400).json({
            success: false,
            error: {
              message: `Unknown questionId "${draft.questionId}" not found in this quiz.`,
              statusCode: 400,
            },
          });
          return;
        }

        if (
          draft.selectedOptionIndex !== undefined &&
          draft.selectedOptionIndex !== null &&
          (draft.selectedOptionIndex < 0 || draft.selectedOptionIndex > 3)
        ) {
          res.status(400).json({
            success: false,
            error: {
              message: `Invalid option index ${draft.selectedOptionIndex} for questionId "${draft.questionId}". Must be 0, 1, 2, or 3.`,
              statusCode: 400,
            },
          });
          return;
        }

        validatedDrafts.push({
          questionIndex: validQuestionMap.get(draft.questionId)!,
          questionId: draft.questionId,
          selectedOptionIndex: draft.selectedOptionIndex ?? null,
          isMarkedForReview: !!draft.isMarkedForReview,
          savedAt: now,
        });
      }

      // Atomic conditional update guarded by revision and status: in_progress
      const updateFields: any = {
        draftAnswers: validatedDrafts,
        draftRevision: revision,
        lastSavedAt: now,
      };

      if (typeof timeSpentSeconds === 'number' && timeSpentSeconds >= 0) {
        updateFields.timeSpentSeconds = timeSpentSeconds;
      }

      if (displayOrder) {
        const orderValidation = AIController.validateDisplayOrder(displayOrder, quiz.questions);
        if (!orderValidation.valid) {
          res.status(400).json({
            success: false,
            error: {
              message: orderValidation.error || 'Invalid displayOrder mapping.',
              statusCode: 400,
            },
          });
          return;
        }
        updateFields.displayOrder = displayOrder;
      }

      const updated = await QuizAttempt.findOneAndUpdate(
        {
          _id: attempt._id,
          status: 'in_progress',
          $or: [
            { draftRevision: { $lt: revision } },
            { draftRevision: { $exists: false } },
          ],
        },
        {
          $set: updateFields,
        },
        { new: true }
      );

      if (!updated) {
        res.status(409).json({
          success: false,
          error: {
            message: 'Autosave conflict: attempt completed or concurrent newer revision saved.',
            statusCode: 409,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Draft progress autosaved successfully.',
        data: {
          attemptId: updated._id,
          revision: updated.draftRevision,
          lastSavedAt: updated.lastSavedAt,
          savedAnswersCount: validatedDrafts.length,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to autosave attempt progress.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/ai/quizzes/:id/submit
   */
  public static async submitQuizAttempt(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const validation = submitQuizAttemptSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid quiz attempt submission format.',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const { submissionId, answers, timeSpentSeconds = 0 } = validation.data;
      const totalQuestions = quiz.questions.length;

      // Authoritatively resolve canonical questions by questionId (if present) or questionIndex
      const seenQuestionIndices = new Set<number>();
      for (const ans of answers) {
        let canonicalIndex = ans.questionIndex;
        if (ans.questionId) {
          const matchIdx = quiz.questions.findIndex((q) => q.questionId === ans.questionId);
          if (matchIdx !== -1) {
            canonicalIndex = matchIdx;
          }
        }

        if (canonicalIndex < 0 || canonicalIndex >= totalQuestions) {
          res.status(400).json({
            success: false,
            error: {
              message: `Question index ${ans.questionIndex} is out of bounds for this quiz (0 to ${totalQuestions - 1}).`,
              statusCode: 400,
            },
          });
          return;
        }
        if (seenQuestionIndices.has(canonicalIndex)) {
          res.status(400).json({
            success: false,
            error: {
              message: `Duplicate answer submitted for question index ${ans.questionIndex}.`,
              statusCode: 400,
            },
          });
          return;
        }
        seenQuestionIndices.add(canonicalIndex);
      }

      let correctCount = 0;

      const gradedAnswers = answers.map((ans) => {
        let questionIndex = ans.questionIndex;
        let question = quiz.questions[questionIndex];

        if (ans.questionId) {
          const matchIdx = quiz.questions.findIndex((q) => q.questionId === ans.questionId);
          if (matchIdx !== -1) {
            questionIndex = matchIdx;
            question = quiz.questions[matchIdx];
          }
        }

        const isCorrect = question ? question.correctOptionIndex === ans.selectedOptionIndex : false;
        if (isCorrect) {
          correctCount++;
        }
        return {
          questionIndex,
          questionId: question ? question.questionId : ans.questionId,
          selectedOptionIndex: ans.selectedOptionIndex,
          isCorrect,
        };
      });

      const answeredCount = answers.length;
      const unansweredCount = Math.max(0, totalQuestions - answeredCount);
      const incorrectAnswers = answeredCount - correctCount;

      // Competitive Exam Scoring Engine:
      // Distinguish practice_quiz from mock_test and calculate marks with integer hundredths
      const isMockTest = quiz.testType === 'mock_test';
      const marksPerCorrect =
        typeof quiz.marksPerCorrect === 'number' && quiz.marksPerCorrect >= 0
          ? quiz.marksPerCorrect
          : 1;
      const negativeMarksPerIncorrect =
        isMockTest && typeof quiz.negativeMarksPerIncorrect === 'number' && quiz.negativeMarksPerIncorrect >= 0
          ? quiz.negativeMarksPerIncorrect
          : 0;

      // Integer hundredths calculation to completely eliminate floating-point drift
      const marksPerCorrectHundredths = Math.round(marksPerCorrect * 100);
      const negativeMarksHundredths = Math.round(negativeMarksPerIncorrect * 100);

      const grossMarksHundredths = correctCount * marksPerCorrectHundredths;
      const negativeDeductionsHundredths = incorrectAnswers * negativeMarksHundredths;
      const netMarksHundredths = Math.max(0, grossMarksHundredths - negativeDeductionsHundredths);
      const totalMarksHundredths = totalQuestions * marksPerCorrectHundredths;

      const marksObtained = grossMarksHundredths / 100;
      const negativeMarksDeducted = negativeDeductionsHundredths / 100;
      const netScore = netMarksHundredths / 100;
      const totalMarks = totalMarksHundredths / 100;

      // Cutoff calculation:
      // cutoffScore represents the minimum net marks required to qualify
      let isQualifiedCutoff: boolean | null = null;
      if (typeof quiz.cutoffScore === 'number' && quiz.cutoffScore >= 0) {
        isQualifiedCutoff = netScore >= quiz.cutoffScore;
      }

      // Percentage calculation:
      // Practice quizzes: preserve exact integer percentage Math.round((correctCount / totalQuestions) * 100)
      // Mock tests: (netScore / totalMarks) * 100 rounded to 2 decimal places
      let scorePercentage: number;
      if (!isMockTest) {
        scorePercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
      } else {
        scorePercentage = totalMarks > 0
          ? Math.round(((netScore / totalMarks) * 100 + Number.EPSILON) * 100) / 100
          : 0;
      }

      const canonicalAnswers = [...gradedAnswers]
        .sort((a, b) => a.questionIndex - b.questionIndex)
        .map((a) => ({
          questionIndex: a.questionIndex,
          selectedOptionIndex: a.selectedOptionIndex,
        }));

      const submissionKey = submissionId
        ? `id:${submissionId}`
        : `fp:${crypto
            .createHash('sha256')
            .update(
              JSON.stringify({
                answers: canonicalAnswers,
                timeSpentSeconds,
              })
            )
            .digest('hex')}`;

      // Check if attempt with this key or active attempt already exists
      let existingAttempt = await QuizAttempt.findOne({
        studentId: student._id,
        quizId: quiz._id,
        submissionKey,
      });

      if (!existingAttempt && isMockTest) {
        existingAttempt = await QuizAttempt.findOne({
          studentId: student._id,
          quizId: quiz._id,
          status: 'in_progress',
        }).sort({ startedAt: -1 });
      }

      // If already completed, idempotently return existing attempt
      if (existingAttempt && existingAttempt.status === 'completed') {
        res.status(200).json({
          success: true,
          message: 'Quiz submitted and graded successfully.',
          data: {
            attempt: existingAttempt,
            questions: quiz.questions,
          },
        });
        return;
      }

      const now = new Date();
      const durationMinutes = quiz.durationMinutes || (isMockTest ? 30 : 0);
      const durationMs = durationMinutes * 60 * 1000;
      const GRACE_PERIOD_MS = 30 * 1000;

      let startedAt: Date;
      if (existingAttempt && existingAttempt.startedAt) {
        startedAt = existingAttempt.startedAt;
      } else {
        startedAt = new Date(now.getTime() - Math.max(0, timeSpentSeconds) * 1000);
      }

      let finalSubmissionReason: 'manual' | 'time_expired' = validation.data.submissionReason || 'manual';
      let finalTimeSpentSeconds: number;

      if (isMockTest) {
        const deadline = new Date(startedAt.getTime() + durationMs);
        const serverElapsedSeconds = Math.max(0, Math.round((now.getTime() - startedAt.getTime()) / 1000));

        // Authoritative server-side deadline enforcement
        if (now.getTime() > deadline.getTime() + GRACE_PERIOD_MS) {
          // Late submission past grace period: enforce time_expired
          finalSubmissionReason = 'time_expired';
          finalTimeSpentSeconds = Math.min(serverElapsedSeconds, durationMinutes * 60 + 30);
        } else {
          // Within time or grace period
          if (validation.data.submissionReason === 'time_expired') {
            finalSubmissionReason = 'time_expired';
          } else {
            finalSubmissionReason = 'manual';
          }
          finalTimeSpentSeconds = Math.min(serverElapsedSeconds, durationMinutes * 60);
        }
      } else {
        // Practice quiz: preserve client timeSpentSeconds and submissionReason
        finalSubmissionReason = validation.data.submissionReason || 'manual';
        finalTimeSpentSeconds = Math.max(0, timeSpentSeconds);
      }

      let attempt: any = null;
      let isNewAttempt = false;

      if (existingAttempt && existingAttempt.status === 'in_progress') {
        // Atomic status transition from in_progress to completed
        const updated = await QuizAttempt.findOneAndUpdate(
          {
            _id: existingAttempt._id,
            status: 'in_progress',
          },
          {
            $set: {
              submissionKey,
              answers: gradedAnswers,
              totalQuestions,
              correctAnswers: correctCount,
              incorrectAnswers,
              unansweredCount,
              totalMarks,
              marksObtained,
              negativeMarksDeducted,
              netScore,
              isQualifiedCutoff,
              scorePercentage,
              timeSpentSeconds: finalTimeSpentSeconds,
              submissionReason: finalSubmissionReason,
              status: 'completed',
              completedAt: now,
            },
          },
          { new: true }
        );

        if (updated) {
          attempt = updated;
          isNewAttempt = true;
        } else {
          // Concurrent request won the race
          attempt = await QuizAttempt.findById(existingAttempt._id);
          isNewAttempt = false;
        }
      } else {
        try {
          const upsertRes = await QuizAttempt.findOneAndUpdate(
            {
              studentId: student._id,
              quizId: quiz._id,
              submissionKey,
            },
            {
              $setOnInsert: {
                studentId: student._id,
                quizId: quiz._id,
                documentId: quiz.documentId,
                submissionKey,
                answers: gradedAnswers,
                totalQuestions,
                correctAnswers: correctCount,
                incorrectAnswers,
                unansweredCount,
                totalMarks,
                marksObtained,
                negativeMarksDeducted,
                netScore,
                isQualifiedCutoff,
                scorePercentage,
                timeSpentSeconds: finalTimeSpentSeconds,
                submissionReason: finalSubmissionReason,
                status: 'completed',
                startedAt,
                completedAt: now,
              },
            },
            {
              upsert: true,
              new: true,
              includeResultMetadata: true,
            }
          );

          attempt = upsertRes.value!;
          isNewAttempt = !upsertRes.lastErrorObject?.updatedExisting;
        } catch (dupErr: any) {
          if (dupErr && dupErr.code === 11000) {
            attempt = await QuizAttempt.findOne({
              studentId: student._id,
              quizId: quiz._id,
              submissionKey,
            });
            isNewAttempt = false;
          } else {
            throw dupErr;
          }
        }
      }

      if (!attempt) {
        res.status(500).json({
          success: false,
          error: {
            message: 'Failed to record quiz attempt.',
            statusCode: 500,
          },
        });
        return;
      }

      // Atomically update Quiz statistics only for newly created, completed, valid attempts
      if (isNewAttempt && attempt.status === 'completed') {
        await Quiz.findOneAndUpdate(
          { _id: quiz._id, studentId: student._id },
          {
            $inc: { totalAttemptsCount: 1 },
            $max: { highestScore: scorePercentage },
          },
          { new: true }
        );
      }

      res.status(200).json({
        success: true,
        message: 'Quiz submitted and graded successfully.',
        data: {
          attempt,
          questions: quiz.questions, // reveals correctOptionIndex and explanation for review
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to submit quiz attempt.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/quizzes/:id/attempts
   */
  public static async listQuizAttempts(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const quiz = await Quiz.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to access it.',
            statusCode: 404,
          },
        });
        return;
      }

      const attempts = await QuizAttempt.find({
        quizId: quiz._id,
        studentId: student._id,
      }).sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: {
          attempts,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve quiz attempts.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/quizzes/:id
   */
  public static async deleteQuiz(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const quiz = await Quiz.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!quiz) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Quiz not found or you do not have permission to delete it.',
            statusCode: 404,
          },
        });
        return;
      }

      // Clean up all related attempts scoped by student ownership
      await QuizAttempt.deleteMany({ quizId: quiz._id, studentId: student._id });

      res.status(200).json({
        success: true,
        message: 'Quiz deleted successfully.',
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete quiz.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/ai/mindmaps/generate
   */
  public static async generateMindMap(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = generateMindMapSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid mind map generation settings',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { documentId, mapType, pageRange, targetExam, customFocus, maxDepth } = validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'mindmap',
        configuration: {
          mindMapType: mapType,
          pageRange,
          targetExam: targetExam || (student.targetExams && student.targetExams[0]) || 'ssc',
          customFocus,
          maxDepth,
        },
      });

      res.status(202).json({
        success: true,
        message: isDuplicate
          ? 'An active mind map generation job is already in progress for this document.'
          : 'AI Mind Map generation job queued successfully.',
        data: {
          job,
          isDuplicate,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to queue mind map generation.';

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * GET /api/ai/mindmaps
   */
  public static async listMindMaps(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { documentId } = req.query;

      const query: Record<string, unknown> = { studentId: student._id };
      if (documentId && typeof documentId === 'string') {
        query.documentId = documentId;
      }

      const mindMaps = await MindMap.find(query)
        .populate('documentId', 'originalFileName pageCount')
        .sort({ createdAt: -1 })
        .lean();

      res.status(200).json({
        success: true,
        data: {
          mindMaps,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve mind maps.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/mindmaps/:id
   */
  public static async getMindMapById(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const mindMap = await MindMap.findOne({
        _id: id,
        studentId: student._id,
      })
        .populate('documentId', 'originalFileName pageCount')
        .lean();

      if (!mindMap) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Mind map not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          mindMap,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve mind map.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/mindmaps/:id
   */
  public static async deleteMindMap(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const mindMap = await MindMap.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!mindMap) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Mind map not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Mind map deleted successfully.',
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete mind map.',
          statusCode: 500,
        },
      });
    }
  }

  // =========================================================================
  // FEATURE 4: AI FLASHCARDS & SPACED REPETITION CONTROLLER METHODS
  // =========================================================================

  /**
   * POST /api/ai/flashcards/generate
   */
  public static async generateFlashcards(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const validation = generateFlashcardsSchema.safeParse(req.body);

      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid flashcard generation settings',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const {
        documentId,
        deckName,
        cardCount,
        difficulty,
        chapter,
        topic,
        pageRange,
        targetExam,
        customFocus,
      } = validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'flashcards',
        configuration: {
          deckName,
          cardCount,
          difficulty,
          chapter,
          topic,
          pageRange,
          targetExam: targetExam || (student.targetExams && student.targetExams[0]) || 'ssc',
          customFocus,
        },
      });

      res.status(202).json({
        success: true,
        message: isDuplicate
          ? 'An active flashcards generation job is already in progress for this document.'
          : 'AI Flashcards generation job queued successfully.',
        data: {
          job,
          isDuplicate,
        },
      });
    } catch (err: unknown) {
      const statusCode = (err as any)?.statusCode || 500;
      const message = err instanceof Error ? err.message : 'Failed to queue flashcard generation.';

      res.status(statusCode).json({
        success: false,
        error: {
          message,
          statusCode,
        },
      });
    }
  }

  /**
   * GET /api/ai/flashcards
   */
  public static async listFlashcards(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { documentId, deckName, isBookmarked, difficulty, state } = req.query;

      const query: Record<string, unknown> = { studentId: student._id };
      if (documentId && typeof documentId === 'string') {
        query.documentId = documentId;
      }
      if (deckName && typeof deckName === 'string') {
        query.deckName = deckName;
      }
      if (isBookmarked !== undefined) {
        query.isBookmarked = isBookmarked === 'true';
      }
      if (difficulty && typeof difficulty === 'string') {
        query.difficulty = difficulty;
      }
      if (state && typeof state === 'string') {
        query.state = state;
      }

      const flashcards = await Flashcard.find(query)
        .populate('documentId', 'originalFileName pageCount')
        .sort({ nextReviewDate: 1, createdAt: -1 })
        .lean();

      res.status(200).json({
        success: true,
        data: {
          flashcards,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve flashcards.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/flashcards/decks
   */
  public static async listFlashcardDecks(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const now = new Date();

      const decks = await Flashcard.aggregate([
        { $match: { studentId: student._id } },
        {
          $group: {
            _id: '$deckName',
            deckName: { $first: '$deckName' },
            documentId: { $first: '$documentId' },
            chapter: { $first: '$chapter' },
            totalCards: { $sum: 1 },
            dueCards: {
              $sum: {
                $cond: [{ $lte: ['$nextReviewDate', now] }, 1, 0],
              },
            },
            newCards: {
              $sum: {
                $cond: [{ $eq: ['$state', 'new'] }, 1, 0],
              },
            },
            learningCards: {
              $sum: {
                $cond: [{ $in: ['$state', ['learning', 'relearning']] }, 1, 0],
              },
            },
            reviewCards: {
              $sum: {
                $cond: [{ $eq: ['$state', 'review'] }, 1, 0],
              },
            },
            lastReviewedAt: { $max: '$lastReviewedAt' },
            createdAt: { $min: '$createdAt' },
          },
        },
        { $sort: { dueCards: -1, createdAt: -1 } },
      ]);

      res.status(200).json({
        success: true,
        data: {
          decks,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve flashcard decks.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/flashcards/due
   */
  public static async getDueFlashcards(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { deckName, limit } = req.query;
      const now = new Date();

      const query: Record<string, unknown> = {
        studentId: student._id,
        nextReviewDate: { $lte: now },
      };

      if (deckName && typeof deckName === 'string') {
        query.deckName = deckName;
      }

      const maxLimit = limit ? Math.min(100, Math.max(1, parseInt(limit as string, 10))) : 50;

      const dueCards = await Flashcard.find(query)
        .populate('documentId', 'originalFileName pageCount')
        .sort({ nextReviewDate: 1 })
        .limit(maxLimit)
        .lean();

      res.status(200).json({
        success: true,
        data: {
          dueCards,
          count: dueCards.length,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve due flashcards.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/flashcards/:id
   */
  public static async getFlashcardById(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const flashcard = await Flashcard.findOne({
        _id: id,
        studentId: student._id,
      })
        .populate('documentId', 'originalFileName pageCount')
        .lean();

      if (!flashcard) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Flashcard not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          flashcard,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve flashcard.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * PATCH /api/ai/flashcards/:id
   */
  public static async updateFlashcard(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const validation = updateFlashcardSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid flashcard update parameters',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const flashcard = await Flashcard.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!flashcard) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Flashcard not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      const { frontQuestion, backAnswer, explanation, isBookmarked } = validation.data;
      if (frontQuestion !== undefined) flashcard.frontQuestion = frontQuestion;
      if (backAnswer !== undefined) flashcard.backAnswer = backAnswer;
      if (explanation !== undefined) flashcard.explanation = explanation;
      if (isBookmarked !== undefined) flashcard.isBookmarked = isBookmarked;

      await flashcard.save();

      res.status(200).json({
        success: true,
        message: 'Flashcard updated successfully.',
        data: {
          flashcard,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update flashcard.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/ai/flashcards/:id/review
   * Submits a rating (Again, Hard, Good, Easy) and updates SM-2 schedule idempotently.
   */
  public static async reviewFlashcard(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const validation = reviewFlashcardSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid review parameters',
            details: validation.error.format(),
            statusCode: 400,
          },
        });
        return;
      }

      const { submissionId, rating, reviewDurationSeconds = 0 } = validation.data;

      // Idempotency check: if submissionId is provided and was already recorded, return previous log
      if (submissionId) {
        const existingLog = await FlashcardReviewLog.findOne({
          studentId: student._id,
          submissionId,
        });

        if (existingLog) {
          const currentCard = await Flashcard.findOne({
            _id: id,
            studentId: student._id,
          }).lean();

          res.status(200).json({
            success: true,
            message: 'Review already recorded for this submission.',
            data: {
              flashcard: currentCard,
              reviewLog: existingLog,
              isDuplicate: true,
            },
          });
          return;
        }
      }

      const card = await Flashcard.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!card) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Flashcard not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      // Record pre-review state for history log
      const previousState = card.state;
      const previousInterval = card.intervalDays;
      const previousEaseFactor = card.easeFactor;
      const reviewedAt = new Date();

      // Compute SM-2 schedule
      const schedule = SpacedRepetitionService.calculateSM2ReviewSchedule({
        rating,
        repetition: card.repetition,
        intervalDays: card.intervalDays,
        easeFactor: card.easeFactor,
        lapses: card.lapses,
        state: card.state,
        reviewedAt,
      });

      // Update card atomically
      card.repetition = schedule.repetition;
      card.intervalDays = schedule.intervalDays;
      card.easeFactor = schedule.easeFactor;
      card.lapses = schedule.lapses;
      card.state = schedule.state;
      card.nextReviewDate = schedule.nextReviewDate;
      card.lastReviewedAt = reviewedAt;
      card.lastRating = rating;
      card.reviewCount += 1;

      await card.save();

      // Record review history log with duplicate key protection on submissionId
      let reviewLog: any = null;
      try {
        reviewLog = await FlashcardReviewLog.create({
          studentId: student._id,
          flashcardId: card._id,
          submissionId,
          rating,
          ratingNumeric: schedule.ratingNumeric,
          previousState,
          resultingState: schedule.state,
          previousInterval,
          resultingInterval: schedule.intervalDays,
          previousEaseFactor,
          resultingEaseFactor: schedule.easeFactor,
          reviewDurationSeconds,
          reviewedAt,
          nextReviewDate: schedule.nextReviewDate,
        });
      } catch (logErr: any) {
        if (logErr.code === 11000 && submissionId) {
          // Concurrent submission with same submissionId caught
          reviewLog = await FlashcardReviewLog.findOne({
            studentId: student._id,
            submissionId,
          });
        } else {
          throw logErr;
        }
      }

      res.status(200).json({
        success: true,
        message: 'Flashcard review recorded successfully.',
        data: {
          flashcard: card,
          reviewLog,
          isDuplicate: false,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to record flashcard review.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/flashcards/:id
   */
  public static async deleteFlashcard(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      const flashcard = await Flashcard.findOneAndDelete({
        _id: id,
        studentId: student._id,
      });

      if (!flashcard) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Flashcard not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      // Cleanup associated review logs
      await FlashcardReviewLog.deleteMany({
        flashcardId: id,
        studentId: student._id,
      });

      res.status(200).json({
        success: true,
        message: 'Flashcard deleted successfully.',
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete flashcard.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * DELETE /api/ai/flashcards/decks/:deckName
   */
  public static async deleteFlashcardDeck(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { deckName } = req.params;

      const decodedDeckName = decodeURIComponent(deckName);

      // Fetch card IDs to delete associated logs
      const cards = await Flashcard.find({
        studentId: student._id,
        deckName: decodedDeckName,
      }).select('_id');

      if (cards.length === 0) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Deck not found or no cards match.',
            statusCode: 404,
          },
        });
        return;
      }

      const cardIds = cards.map((c) => c._id);
      await Flashcard.deleteMany({ _id: { $in: cardIds } });
      await FlashcardReviewLog.deleteMany({ flashcardId: { $in: cardIds } });

      res.status(200).json({
        success: true,
        message: `Deck "${decodedDeckName}" and all associated cards deleted successfully.`,
        data: {
          deletedCount: cardIds.length,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete flashcard deck.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/ai/flashcards/:id/history
   */
  public static async getFlashcardReviewHistory(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const { id } = req.params;

      // Ownership verify
      const flashcard = await Flashcard.findOne({
        _id: id,
        studentId: student._id,
      });

      if (!flashcard) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Flashcard not found or unauthorized access.',
            statusCode: 404,
          },
        });
        return;
      }

      const history = await FlashcardReviewLog.find({
        studentId: student._id,
        flashcardId: id,
      })
        .sort({ reviewedAt: -1 })
        .lean();

      res.status(200).json({
        success: true,
        data: {
          history,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve flashcard review history.',
          statusCode: 500,
        },
      });
    }
  }
}
