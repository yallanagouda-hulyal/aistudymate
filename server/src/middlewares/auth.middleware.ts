import { Request, Response, NextFunction } from 'express';
import { AUTH_COOKIE_NAME, verifyToken } from '../utils/token.js';
import { Student, IStudent } from '../models/Student.js';

// Extend Express Request to include student
declare global {
  namespace Express {
    interface Request {
      student?: IStudent;
    }
  }
}

export async function authenticateStudent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    // Fallback: check Authorization header Bearer token
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          message: 'Authentication required. Please sign in to your student account.',
          statusCode: 401,
        },
      });
      return;
    }

    const payload = verifyToken(token);
    if (!payload || !payload.studentId) {
      res.status(401).json({
        success: false,
        error: {
          message: 'Session has expired or is invalid. Please log in again.',
          statusCode: 401,
        },
      });
      return;
    }

    const student = await Student.findById(payload.studentId);
    if (!student) {
      res.status(401).json({
        success: false,
        error: {
          message: 'Student account not found.',
          statusCode: 401,
        },
      });
      return;
    }

    req.student = student;
    next();
  } catch (error) {
    console.error('Authentication middleware error:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Internal authentication error.',
        statusCode: 500,
      },
    });
  }
}
