import { Request, Response, NextFunction } from 'express';
import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';

interface CreateRateLimiterOptions {
  windowMs: number;
  max: number;
  message: string;
  keyPrefix: string;
  useStudentKey?: boolean;
  skipFailedRequests?: boolean;
}

/**
 * Factory for creating standardized API rate limiters using express-rate-limit.
 * Generates stable keys based on authenticated Student ID (when available)
 * or client IP address, preventing quota bypass via network/IP switching.
 */
export function createApiRateLimiter(options: CreateRateLimiterOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: 'draft-7', // Draft-7 standard RateLimit-* headers
    legacyHeaders: false, // Disables X-RateLimit-* in favor of standard headers
    statusCode: 429,
    skipFailedRequests: options.skipFailedRequests ?? false,
    validate: false,
    keyGenerator: (req: Request): string => {
      // If the route has authenticated the student, use their unique studentId as the quota key.
      // This strictly prevents an authenticated student from bypassing their quota by changing networks or IPs.
      if (options.useStudentKey && req.student?._id) {
        return `${options.keyPrefix}_student_${req.student._id.toString()}`;
      }

      // Fallback to client IP address for unauthenticated requests or IP-level limits
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      return `${options.keyPrefix}_ip_${clientIp}`;
    },
    handler: (req: Request, res: Response, _next: NextFunction, limiterOptions) => {
      const resetTime = (req as any).rateLimit?.resetTime as Date | undefined;
      const retryAfterSeconds = resetTime
        ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000))
        : Math.ceil(options.windowMs / 1000);

      res.setHeader('Retry-After', retryAfterSeconds);
      res.status(429).json({
        success: false,
        error: {
          message: options.message,
          statusCode: 429,
          retryAfterSeconds,
        },
      });
    },
  });
}

/**
 * Rate Limiter for Authentication Endpoints (Registration & Login)
 * Limit: 30 requests per 15 minutes per client IP.
 */
export const authRateLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  keyPrefix: 'auth',
  useStudentKey: false, // Pre-authentication endpoints are IP-based
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

/**
 * Rate Limiter for PDF Uploads
 * Limit: 10 uploads per 15 minutes per authenticated student (fallback: client IP).
 * Applied before multer parsing to discard abusive floods before memory allocation.
 */
export const uploadRateLimiter = createApiRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  keyPrefix: 'upload',
  useStudentKey: true,
  message: 'Upload rate limit exceeded. You can upload up to 10 documents per 15 minutes. Please try again later.',
});

/**
 * Rate Limiter for AI Generation Requests (Notes, Summaries, Quizzes)
 * Limit: 5 generation requests per 60 seconds per authenticated student.
 * Applied across all AI job creation routes to prevent rapid exhaustion of quotas and backend compute.
 * Invalid requests that fail validation (4xx) do not consume the generation quota.
 */
export const aiGenerationRateLimiter = createApiRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 5,
  keyPrefix: 'ai_gen',
  useStudentKey: true,
  skipFailedRequests: true,
  message: 'AI generation rate limit exceeded. You can submit up to 5 generation requests per minute. Please try again shortly.',
});

/**
 * Rate Limiter for AI Job Status Polling
 * Limit: 120 status checks per minute per authenticated student.
 * Supports standard frontend polling intervals (every 2-3 seconds = ~20-30 req/min)
 * while blocking runaway client polling loops.
 */
export const jobPollRateLimiter = createApiRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  keyPrefix: 'job_poll',
  useStudentKey: true,
  message: 'Job status polling rate limit exceeded. Please reduce polling frequency.',
});

/**
 * Rate Limiter for Conversational AI Tutor Messages
 * Limit: 20 messages per minute per authenticated student.
 * Supports natural conversational pacing while preventing flooding.
 * Failed 4xx requests do not consume quota.
 */
export const tutorMessageRateLimiter = createApiRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 20,
  keyPrefix: 'tutor_msg',
  useStudentKey: true,
  skipFailedRequests: true,
  message: 'Tutor message rate limit exceeded. You can send up to 20 messages per minute. Please pause for a moment.',
});
