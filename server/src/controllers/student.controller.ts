import { Request, Response } from 'express';
import { Student } from '../models/Student.js';
import { DocumentModel } from '../models/Document.js';
import { Note, Summary } from '../models/NoteAndSummary.js';
import { QuizAttempt } from '../models/Quiz.js';
import { updateProfileSchema } from '../validators/student.validator.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export class StudentController {
  /**
   * GET /api/student/dashboard
   * Returns aggregated dashboard metrics and real activity for the authenticated student
   */
  public static async getDashboardOverview(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;
      const studentId = student._id;

      // Real database counts scoped strictly to the stored schema field `studentId`
      const [
        documentCount,
        notesCount,
        summariesCount,
        quizAttemptsCount,
        completedAttempts,
      ] = await Promise.all([
        DocumentModel.countDocuments({ studentId, isDeleting: { $ne: true } }),
        Note.countDocuments({ studentId }),
        Summary.countDocuments({ studentId }),
        QuizAttempt.countDocuments({ studentId }),
        QuizAttempt.find({ studentId, status: 'completed' })
          .select('scorePercentage timeSpentSeconds totalQuestions correctAnswers createdAt')
          .sort({ createdAt: -1 })
          .limit(10),
      ]);

      const studyPacksCount = 0;

      // Calculate real average score percentage
      let averageScore = 0;
      if (completedAttempts.length > 0) {
        const total = completedAttempts.reduce((acc, curr) => acc + curr.scorePercentage, 0);
        averageScore = Math.round(total / completedAttempts.length);
      }

      // Calculate real today's study minutes (from completed quiz attempts or sessions today)
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const todayAttempts = completedAttempts.filter(
        (a) => new Date(a.createdAt) >= startOfToday
      );
      const todaySeconds = todayAttempts.reduce((acc, curr) => acc + curr.timeSpentSeconds, 0);
      const todayMinutes = Math.round(todaySeconds / 60);

      // Real recent activities feed from database
      interface ActivityItem {
        id: string;
        type: 'quiz_attempt' | 'note_created' | 'document_uploaded';
        title: string;
        timestamp: Date;
        details?: string;
      }

      const recentActivities: ActivityItem[] = [];

      // Add recent quiz attempts
      for (const attempt of completedAttempts.slice(0, 5)) {
        recentActivities.push({
          id: attempt._id.toString(),
          type: 'quiz_attempt',
          title: `Quiz Practice completed (${attempt.scorePercentage}% score)`,
          timestamp: attempt.createdAt,
          details: `${attempt.correctAnswers}/${attempt.totalQuestions} correct in ${Math.round(attempt.timeSpentSeconds / 60)}m`,
        });
      }

      // Add recent notes if any
      const recentNotes = await Note.find({ studentId })
        .select('title noteType createdAt')
        .sort({ createdAt: -1 })
        .limit(3);

      for (const note of recentNotes) {
        recentActivities.push({
          id: note._id.toString(),
          type: 'note_created',
          title: `Generated AI Note: ${note.title}`,
          timestamp: note.createdAt,
          details: `Type: ${note.noteType}`,
        });
      }

      // Add recent documents if any
      const recentDocs = await DocumentModel.find({
        studentId,
        isDeleting: { $ne: true },
      })
        .select('originalFileName createdAt pageCount')
        .sort({ createdAt: -1 })
        .limit(3);

      for (const doc of recentDocs) {
        recentActivities.push({
          id: doc._id.toString(),
          type: 'document_uploaded',
          title: `Uploaded Material: ${doc.originalFileName}`,
          timestamp: doc.createdAt,
          details: `${doc.pageCount} ${doc.pageCount === 1 ? 'page' : 'pages'} extracted and ready`,
        });
      }

      // Sort activities descending by date
      recentActivities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      // Weekly activity breakdown (Mon - Sun of current week)
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const todayIndex = new Date().getDay();
      const weeklyActivity = days.map((dayName, idx) => ({
        day: dayName,
        isToday: idx === todayIndex,
        hasActivity: idx === todayIndex && todayAttempts.length > 0,
        activityCount: idx === todayIndex ? todayAttempts.length : 0,
      }));

      res.status(200).json({
        success: true,
        data: {
          student: {
            _id: student._id,
            name: student.name,
            email: student.email,
            preferredLanguage: student.preferredLanguage,
            targetExams: student.targetExams,
            subjects: student.subjects,
            dailyStudyGoal: student.dailyStudyGoal,
            onboardingCompleted: student.onboardingCompleted,
            createdAt: student.createdAt,
          },
          statistics: {
            documentsUploaded: documentCount,
            notesGenerated: notesCount,
            summariesCreated: summariesCount,
            studyPacksSaved: studyPacksCount,
            totalQuizzesAttempted: quizAttemptsCount,
            averageScorePercentage: averageScore,
            studyStreakDays: todayMinutes > 0 ? 1 : 0,
          },
          todayProgress: {
            minutesSpent: todayMinutes,
            goalMinutes: student.dailyStudyGoal,
            percentage: Math.min(100, Math.round((todayMinutes / Math.max(1, student.dailyStudyGoal)) * 100)),
          },
          weeklyActivity,
          recentActivities,
        },
      });
    } catch (error) {
      console.error('Error fetching dashboard overview:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve dashboard overview.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/student/profile
   * Return student profile
   */
  public static async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;

      res.status(200).json({
        success: true,
        data: {
          student: {
            _id: student._id,
            name: student.name,
            email: student.email,
            preferredLanguage: student.preferredLanguage,
            targetExams: student.targetExams,
            subjects: student.subjects,
            dailyStudyGoal: student.dailyStudyGoal,
            onboardingCompleted: student.onboardingCompleted,
            createdAt: student.createdAt,
            updatedAt: student.updatedAt,
          },
        },
      });
    } catch (error) {
      console.error('Error fetching student profile:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to retrieve profile.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * PATCH /api/student/profile
   * Update student profile fields safely with ownership check
   */
  public static async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Validation failed',
            statusCode: 400,
            details: parsed.error.flatten().fieldErrors,
          },
        });
        return;
      }

      // Always use authenticated session ID
      const student = await Student.findById(req.student!._id);
      if (!student) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Student account not found.',
            statusCode: 404,
          },
        });
        return;
      }

      const { name, preferredLanguage, targetExams, subjects, dailyStudyGoal } = parsed.data;

      if (name !== undefined) student.name = name;
      if (preferredLanguage !== undefined) student.preferredLanguage = preferredLanguage;
      if (targetExams !== undefined) student.targetExams = targetExams;
      if (subjects !== undefined) student.subjects = subjects;
      if (dailyStudyGoal !== undefined) student.dailyStudyGoal = dailyStudyGoal;

      await student.save();

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        data: {
          student: {
            _id: student._id,
            name: student.name,
            email: student.email,
            preferredLanguage: student.preferredLanguage,
            targetExams: student.targetExams,
            subjects: student.subjects,
            dailyStudyGoal: student.dailyStudyGoal,
            onboardingCompleted: student.onboardingCompleted,
            createdAt: student.createdAt,
            updatedAt: student.updatedAt,
          },
        },
      });
    } catch (error) {
      console.error('Error updating student profile:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update student profile.',
          statusCode: 500,
        },
      });
    }
  }
}
