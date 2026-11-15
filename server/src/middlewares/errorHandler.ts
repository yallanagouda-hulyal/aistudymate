import { Request, Response, NextFunction } from 'express';
import { sanitizeSecretStrings, sanitizeLogDetails } from '../utils/sanitizer.js';

export interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
  expose?: boolean;
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const statusCode = err.statusCode || 500;
  const rawMessage = err.message || 'Internal Server Error';
  const sanitizedMessage = sanitizeSecretStrings(rawMessage) || 'Internal Server Error';
  const sanitizedDetails = err.details !== undefined ? sanitizeLogDetails(err.details) : undefined;
  const sanitizedStack = err.stack ? sanitizeSecretStrings(err.stack) : undefined;

  console.error(
    `[Error] ${statusCode} - ${sanitizedMessage}`,
    sanitizedDetails !== undefined ? sanitizedDetails : sanitizedStack || ''
  );

  // Do not expose raw internal 500 error messages in production unless explicitly marked safe
  const isProduction = process.env.NODE_ENV === 'production';
  const clientMessage =
    statusCode >= 500 && isProduction && !err.expose
      ? 'Internal Server Error'
      : sanitizedMessage;

  res.status(statusCode).json({
    success: false,
    error: {
      message: clientMessage,
      statusCode,
      ...(process.env.NODE_ENV === 'development' && {
        ...(sanitizedDetails !== undefined ? { details: sanitizedDetails } : {}),
        ...(sanitizedStack ? { stack: sanitizedStack } : {}),
      }),
    },
  });
}
