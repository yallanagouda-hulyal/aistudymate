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

  // Safe reverse-proxy configuration:
  // Render and standard PaaS providers place a single reverse proxy layer in front of the application.
  // Setting trust proxy to 1 tells Express to trust exactly 1 hop (the immediate reverse proxy).
  // This prevents IP spoofing via fabricated X-Forwarded-For headers while ensuring req.ip accurately reflects the client.
  app.set('trust proxy', 1);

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

        // In development, also accept localhost/127.0.0.1 origins (e.g., Vite auto-ports 5173, 5174, 5175)
        if (
          env.NODE_ENV === 'development' &&
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
        ) {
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
