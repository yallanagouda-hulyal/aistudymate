import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Student } from '../models/Student.js';
import { generateToken, getAuthCookieOptions, AUTH_COOKIE_NAME } from '../utils/token.js';
import {
  registerSchema,
  loginSchema,
  onboardingSchema,
} from '../validators/auth.validator.js';
import { sanitizeErrorMessage } from '../utils/sanitizer.js';

export class AuthController {
  /**
   * POST /api/auth/register
   * Register a new student
   */
  public static async register(req: Request, res: Response): Promise<void> {
    try {
      const parsed = registerSchema.safeParse(req.body);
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

      const { name, email, password, preferredLanguage } = parsed.data;

      // Duplicate email check
      const existing = await Student.findOne({ email });
      if (existing) {
        res.status(409).json({
          success: false,
          error: {
            message: 'An account with this email address already exists. Please sign in instead.',
            statusCode: 409,
          },
        });
        return;
      }

      // Hash password
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // Create student record
      const student = await Student.create({
        name,
        email,
        password: hashedPassword,
        preferredLanguage,
        targetExams: [],
        subjects: [],
        dailyStudyGoal: 45,
        onboardingCompleted: false,
      });

      // Generate JWT and set HttpOnly cookie
      const token = generateToken(student._id.toString());
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

      // Safe representation without password hash
      const safeStudent = {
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
      };

      res.status(201).json({
        success: true,
        message: 'Account created successfully! Welcome to AI StudyMate.',
        data: {
          student: safeStudent,
        },
      });
    } catch (error) {
      console.error('Registration error:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'An error occurred during registration. Please try again.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/auth/login
   * Login student with email and password
   */
  public static async login(req: Request, res: Response): Promise<void> {
    try {
      const parsed = loginSchema.safeParse(req.body);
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

      const { email, password } = parsed.data;

      // Find student (explicitly select password hash for verification; excluded by default in schema)
      const student = await Student.findOne({ email }).select('+password');
      if (!student || !student.password) {
        res.status(401).json({
          success: false,
          error: {
            message: 'Invalid email or password. Please verify your credentials.',
            statusCode: 401,
          },
        });
        return;
      }

      // Compare password
      const isMatch = await bcrypt.compare(password, student.password);
      if (!isMatch) {
        res.status(401).json({
          success: false,
          error: {
            message: 'Invalid email or password. Please verify your credentials.',
            statusCode: 401,
          },
        });
        return;
      }

      // Generate token and set HttpOnly cookie
      const token = generateToken(student._id.toString());
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

      const safeStudent = {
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
      };

      res.status(200).json({
        success: true,
        message: 'Signed in successfully. Welcome back!',
        data: {
          student: safeStudent,
        },
      });
    } catch (error) {
      console.error('Login error:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'An error occurred during login. Please try again.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/auth/logout
   * Clear authentication cookie
   */
  public static async logout(_req: Request, res: Response): Promise<void> {
    try {
      res.clearCookie(AUTH_COOKIE_NAME, {
        ...getAuthCookieOptions(),
        maxAge: 0,
      });

      res.status(200).json({
        success: true,
        message: 'Logged out successfully.',
      });
    } catch (error) {
      console.error('Logout error:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Error during logout.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * GET /api/auth/me
   * Return current authenticated student profile
   */
  public static async getMe(req: Request, res: Response): Promise<void> {
    try {
      const student = req.student!;

      const safeStudent = {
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
      };

      res.status(200).json({
        success: true,
        data: {
          student: safeStudent,
        },
      });
    } catch (error) {
      console.error('Get me error:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Error retrieving profile.',
          statusCode: 500,
        },
      });
    }
  }

  /**
   * POST /api/auth/onboarding
   * Complete student onboarding
   */
  public static async completeOnboarding(req: Request, res: Response): Promise<void> {
    try {
      const parsed = onboardingSchema.safeParse(req.body);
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

      const { name, preferredLanguage, targetExams, subjects, dailyStudyGoal } = parsed.data;
      const student = req.student!;

      if (name) {
        student.name = name;
      }
      student.preferredLanguage = preferredLanguage;
      student.targetExams = targetExams;
      student.subjects = subjects;
      student.dailyStudyGoal = dailyStudyGoal;
      student.onboardingCompleted = true;

      await student.save();

      const safeStudent = {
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
      };

      res.status(200).json({
        success: true,
        message: 'Onboarding completed successfully! Your study space is ready.',
        data: {
          student: safeStudent,
        },
      });
    } catch (error) {
      console.error('Onboarding error:', sanitizeErrorMessage(error));
      res.status(500).json({
        success: false,
        error: {
          message: 'Error completing onboarding.',
          statusCode: 500,
        },
      });
    }
  }
}
