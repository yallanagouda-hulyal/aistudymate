import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

const router = Router();

const startTime = Date.now();

router.get('/health', async (_req: Request, res: Response) => {
  const dbStateMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const dbReadyState = mongoose.connection.readyState;
  const dbStatus = dbStateMap[dbReadyState] || 'unknown';
  const isHealthy = dbReadyState === 1;

  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  const healthData = {
    status: isHealthy ? 'healthy' : 'degraded',
    service: 'AI StudyMate API',
    tagline: 'Learn Smarter. Practice Better. Achieve More.',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: `${uptimeSeconds}s`,
    environment: env.NODE_ENV,
    database: {
      status: dbStatus,
      host: mongoose.connection.host || 'unknown',
      name: mongoose.connection.name || 'unknown',
    },
    system: {
      memory: {
        rssMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
        heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      },
      nodeVersion: process.version,
    },
  };

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: healthData,
  });
});

export default router;
