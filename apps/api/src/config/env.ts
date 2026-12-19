import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  API_DATA_MODE: z.enum(['mock', 'supabase']).default('mock'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
});

export function parseEnv(rawEnv: NodeJS.ProcessEnv) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }

  const data = parsed.data;
  const supabaseUrl = data.SUPABASE_URL.trim();
  const serviceRoleKey = data.SUPABASE_SERVICE_ROLE_KEY.trim();
  const corsOrigins = data.CORS_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (data.NODE_ENV === 'production') {
    if (data.API_DATA_MODE !== 'supabase') {
      throw new Error(
        'Production misconfiguration: API_DATA_MODE must be "supabase" when NODE_ENV=production.'
      );
    }
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error(
        'Production misconfiguration: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required when NODE_ENV=production.'
      );
    }
    if (corsOrigins.length === 0) {
      throw new Error(
        'Production misconfiguration: CORS_ORIGIN must be explicitly set when NODE_ENV=production.'
      );
    }
    for (const origin of corsOrigins) {
      if (origin === '*' || /(^|\/\/|\.)localhost(:|\/|$)|127\.0\.0\.1/i.test(origin)) {
        throw new Error(
          `Production misconfiguration: invalid CORS_ORIGIN "${origin}" (wildcard "*" and localhost are forbidden in production).`
        );
      }
    }
  }

  return {
    ...data,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
    isSupabaseEnabled:
      data.API_DATA_MODE === 'supabase' && Boolean(supabaseUrl) && Boolean(serviceRoleKey),
  };
}

export const env = parseEnv(process.env);
