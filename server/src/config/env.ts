import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load environment variables (supports running from root or server dir)
dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'server', '.env') });

export const INSECURE_JWT_DEFAULTS = new Set([
  'ai_studymate_default_jwt_secret_change_in_production',
  'ai_studymate_super_secret_jwt_key_2026_development_only',
  'secret',
  'changeme',
  'change_me',
  'jwt_secret',
  'password',
  '123456',
]);

export const INSECURE_COOKIE_DEFAULTS = new Set([
  'ai_studymate_default_cookie_secret_change_in_prod',
  'ai_studymate_cookie_secret_key_2026',
  'secret',
  'changeme',
  'change_me',
  'cookie_secret',
  'password',
  '123456',
]);

function parseAndValidateOrigins(rawOrigin: string, nodeEnv: string, ctx: z.RefinementCtx): string[] {
  const trimmedOrigins = rawOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (trimmedOrigins.length === 0) {
    if (nodeEnv === 'production') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLIENT_ORIGIN'],
        message: 'CLIENT_ORIGIN must contain at least one valid origin in production.',
      });
    }
    return ['http://localhost:5173'];
  }

  for (const origin of trimmedOrigins) {
    if (origin === '*') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLIENT_ORIGIN'],
        message: "Wildcard origin '*' is not allowed when credentials (cookies) are enabled. Please specify explicit origin URLs.",
      });
      continue;
    }

    if (nodeEnv === 'production') {
      try {
        const parsedUrl = new URL(origin);
        if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CLIENT_ORIGIN'],
            message: `Malformed origin '${origin}' in production. Only http:// or https:// origins are allowed.`,
          });
        }
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_ORIGIN'],
          message: `Invalid origin URL '${origin}' in production. Must be a valid URL with protocol.`,
        });
      }
    }
  }

  return trimmedOrigins;
}

export const baseEnvSchema = z.object({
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
  AI_MAX_INPUT_TOKENS: z.string().default('32000').transform((val) => parseInt(val, 10)),
  AI_MAX_OUTPUT_TOKENS: z.string().default('8192').transform((val) => parseInt(val, 10)),
  AI_MOCK_MODE: z.string().default('false').transform((val) => val === 'true' || val === '1'),
  MAX_PDF_FILE_SIZE_MB: z.string().default('20').transform((val) => parseInt(val, 10)),
  MAX_PDF_PAGES: z.string().default('50').transform((val) => parseInt(val, 10)),
  ENABLE_INLINE_WORKER: z
    .string()
    .default('true')
    .transform((val) => {
      const normalized = val.trim().toLowerCase();
      return normalized === 'true' || normalized === '1';
    }),
  AI_JOB_STALE_TIMEOUT_MS: z.string().default('180000').transform((val) => parseInt(val, 10)),
  AI_JOB_LEASE_DURATION_MS: z
    .string()
    .optional()
    .transform((val) => (val !== undefined && val.trim() !== '' ? parseInt(val, 10) : undefined)),
  AI_JOB_HEARTBEAT_INTERVAL_MS: z.string().default('30000').transform((val) => parseInt(val, 10)),
  AI_PROVIDER_TIMEOUT_MS: z.string().default('60000').transform((val) => parseInt(val, 10)),
  WORKER_POLL_INTERVAL_MS: z.string().default('2000').transform((val) => parseInt(val, 10)),
  SHUTDOWN_TIMEOUT_MS: z.string().default('15000').transform((val) => parseInt(val, 10)),
  AI_JOB_MAX_ATTEMPTS: z.string().default('3').transform((val) => parseInt(val, 10)),
});

export const envSchema = baseEnvSchema
  .superRefine((data, ctx) => {
    // 1. Validate CORS origins
    parseAndValidateOrigins(data.CLIENT_ORIGIN, data.NODE_ENV, ctx);

    // 2. Production secrets hardening
    if (data.NODE_ENV === 'production') {
      // Validate JWT_SECRET
      const trimmedJwt = data.JWT_SECRET.trim();
      if (!trimmedJwt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET is required and cannot be empty in production.',
        });
      } else if (INSECURE_JWT_DEFAULTS.has(trimmedJwt.toLowerCase())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'Insecure default JWT_SECRET cannot be used in production. Please set a unique, strong secret of at least 32 characters.',
        });
      } else if (trimmedJwt.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be at least 32 characters long in production.',
        });
      }

      // Validate COOKIE_SECRET
      const trimmedCookie = data.COOKIE_SECRET.trim();
      if (!trimmedCookie) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECRET'],
          message: 'COOKIE_SECRET is required and cannot be empty in production.',
        });
      } else if (INSECURE_COOKIE_DEFAULTS.has(trimmedCookie.toLowerCase())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECRET'],
          message: 'Insecure default COOKIE_SECRET cannot be used in production. Please set a unique, strong secret of at least 32 characters.',
        });
      } else if (trimmedCookie.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['COOKIE_SECRET'],
          message: 'COOKIE_SECRET must be at least 32 characters long in production.',
        });
      }
    }
  })
  .transform((data) => {
    const origins = data.CLIENT_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);

    const reconciledLeaseMs = data.AI_JOB_LEASE_DURATION_MS ?? data.AI_JOB_STALE_TIMEOUT_MS;

    return {
      ...data,
      AI_JOB_LEASE_DURATION_MS: reconciledLeaseMs,
      AI_JOB_STALE_TIMEOUT_MS: reconciledLeaseMs,
      ALLOWED_ORIGINS: origins.length > 0 ? origins : ['http://localhost:5173'],
    };
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnvConfig(rawEnv: Record<string, string | undefined>): {
  success: boolean;
  data?: Env;
  errors?: string[];
} {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    const errorMessages = result.error.errors.map((err) => {
      const field = err.path.join('.') || 'Environment';
      return `${field}: ${err.message}`;
    });
    return {
      success: false,
      errors: errorMessages,
    };
  }
  return {
    success: true,
    data: result.data,
  };
}

const validation = validateEnvConfig(process.env);

if (!validation.success) {
  console.error('❌ Fatal Environment Configuration Error:');
  validation.errors?.forEach((err) => console.error(`   - ${err}`));
  process.exit(1);
}

export const env = validation.data!;
