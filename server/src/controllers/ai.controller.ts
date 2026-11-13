import { Request, Response } from 'express';
import { AIJob } from '../models/AIJob.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { Quiz, QuizAttempt } from '../models/Quiz.js';
import { AIJobProcessorService } from '../services/aiJobProcessor.service.js';
import {
  generateNotesSchema,
  generateSummarySchema,
  updateNoteSchema,
  generateQuizSchema,
  submitQuizAttemptSchema,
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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

      const filter: any = {
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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

      const filter: any = {
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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

      const { documentId, numQuestions, difficulty, pageRange, targetExam, customFocus } =
        validation.data;

      const { job, isDuplicate } = await AIJobProcessorService.submitJob({
        studentId: student._id.toString(),
        documentId,
        jobType: 'quiz',
        configuration: {
          numQuestions,
          difficulty,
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
      const { documentId } = req.query;

      const filter: any = {
        $or: [{ studentId: student._id }, { userId: student._id }],
      };

      if (documentId && typeof documentId === 'string') {
        filter.documentId = documentId;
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
          $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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

      const { answers, timeSpentSeconds = 0 } = validation.data;
      let correctCount = 0;

      const gradedAnswers = answers.map((ans) => {
        const question = quiz.questions[ans.questionIndex];
        const isCorrect = question ? question.correctOptionIndex === ans.selectedOptionIndex : false;
        if (isCorrect) {
          correctCount++;
        }
        return {
          questionIndex: ans.questionIndex,
          questionId: question ? question.questionId : ans.questionId,
          selectedOptionIndex: ans.selectedOptionIndex,
          isCorrect,
        };
      });

      const totalQuestions = quiz.questions.length;
      const answeredCount = answers.length;
      const unansweredCount = Math.max(0, totalQuestions - answeredCount);
      const incorrectAnswers = answeredCount - correctCount;
      const scorePercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

      const attempt = await QuizAttempt.create({
        studentId: student._id,
        quizId: quiz._id,
        documentId: quiz.documentId,
        answers: gradedAnswers,
        totalQuestions,
        correctAnswers: correctCount,
        incorrectAnswers,
        unansweredCount,
        scorePercentage,
        timeSpentSeconds,
        status: 'completed',
        startedAt: new Date(Date.now() - timeSpentSeconds * 1000),
        completedAt: new Date(),
      });

      // Update Quiz statistics
      quiz.totalAttemptsCount = (quiz.totalAttemptsCount || 0) + 1;
      if (scorePercentage > (quiz.highestScore || 0)) {
        quiz.highestScore = scorePercentage;
      }
      await quiz.save();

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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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
        $or: [{ studentId: student._id }, { userId: student._id }],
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

      // Clean up all related attempts
      await QuizAttempt.deleteMany({ quizId: id });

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
}
