import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import healthRouter from './routes/health.routes.js';
import authRouter from './routes/auth.routes.js';
import studentRouter from './routes/student.routes.js';
import documentRouter from './routes/document.routes.js';
import aiRouter from './routes/ai.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { env } from './config/env.js';

export interface AppConfigOverride {
  allowedOrigins?: string[];
}

export function createApp(configOverride?: AppConfigOverride): express.Application {
  const app = express();
  const allowedOrigins = configOverride?.allowedOrigins || env.ALLOWED_ORIGINS;

  // Basic Security & Parsing Middlewares with hardened CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser requests without Origin header (e.g., server-side, curl, test suites)
        if (!origin) {
          return callback(null, true);
        }

        // Match against explicit allowlist of origins
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        // Reject unapproved browser origins by withholding Access-Control-Allow-Origin
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      optionsSuccessStatus: 204,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser(env.COOKIE_SECRET));

  // Base API routes
  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/student', studentRouter);
  app.use('/api/documents', documentRouter);
  app.use('/api/ai', aiRouter);

  // Fallback 404 handler
  app.use('*', (req, res) => {
    res.status(404).json({
      success: false,
      error: {
        message: `Route not found: ${req.method} ${req.originalUrl}`,
        statusCode: 404,
      },
    });
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
