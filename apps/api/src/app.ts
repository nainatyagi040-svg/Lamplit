import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { adminRouter } from './routes/admin.js';
import { healthRouter } from './routes/health.js';
import { uploadsRouter } from './routes/uploads.js';

export function createApp() {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
          callback(null, true);
        } else {
          callback(new Error('CORS origin not allowed'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use('/api/v1', apiRateLimiter);

  app.use('/api/v1', healthRouter);
  app.use('/api/v1', uploadsRouter);
  app.use('/api/v1', adminRouter);

  app.use(errorHandler);

  return app;
}
