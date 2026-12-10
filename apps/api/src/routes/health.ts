import { Router } from 'express';
import { env } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'lamplit-api',
    mode: env.isSupabaseEnabled ? 'supabase' : 'mock',
    timestamp: new Date().toISOString(),
  });
});
