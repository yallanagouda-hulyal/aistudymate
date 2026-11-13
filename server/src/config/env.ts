import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load environment variables (supports running from root or server dir)
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'server', '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().default('5000').transform((val) => parseInt(val, 10)),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/ai_studymate'),
  JWT_SECRET: z.string().default('ai_studymate_default_jwt_secret_change_in_production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z.string().default('ai_studymate_default_cookie_secret_change_in_prod'),
  AI_PROVIDER: z.enum(['gemini', 'openai']).default('gemini'),
  GEMINI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  DAILY_AI_JOB_LIMIT: z.string().default('15').transform((val) => parseInt(val, 10)),
  AI_MAX_INPUT_TOKENS: z.string().default('8000').transform((val) => parseInt(val, 10)),
  AI_MAX_OUTPUT_TOKENS: z.string().default('8192').transform((val) => parseInt(val, 10)),
  AI_MOCK_MODE: z.string().default('false').transform((val) => val === 'true' || val === '1'),
  MAX_PDF_FILE_SIZE_MB: z.string().default('5').transform((val) => parseInt(val, 10)),
  MAX_PDF_PAGES: z.string().default('25').transform((val) => parseInt(val, 10)),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
