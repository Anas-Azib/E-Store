import { z } from 'zod';

const rawSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  SUPABASE_URL: z.string().min(1, { message: 'SUPABASE_URL is required' }),
  SUPABASE_ANON_KEY: z.string().min(1, { message: 'SUPABASE_ANON_KEY is required' }),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  CLIENT_URL: z.string().optional(),
  ADMIN_URL: z.string().optional(),

  PAYMENT_PROVIDER: z.string().optional(),
  PAYMENT_API_KEY: z.string().optional(),

  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default('claude-sonnet-5'),

  SUPPORT_EMAIL: z.string().optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

function parseOrigins(...values: Array<string | undefined>): string[] {
  const origins = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    for (const part of value.split(',')) {
      const trimmed = part.trim().replace(/\/$/, '');
      if (trimmed) origins.add(trimmed);
    }
  }
  return [...origins];
}

const parsed = rawSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  // Fail fast and loudly: a misconfigured API is worse than one that will not start.
  throw new Error(`Invalid server environment configuration:\n${details}\n\nSee apps/server/.env.example`);
}

const values = parsed.data;

const serviceRoleKey = values.SUPABASE_SERVICE_ROLE_KEY?.trim() || undefined;

export const env = {
  nodeEnv: values.NODE_ENV,
  isProduction: values.NODE_ENV === 'production',
  isDevelopment: values.NODE_ENV === 'development',
  port: values.PORT,
  logLevel: values.LOG_LEVEL,

  supabase: {
    url: values.SUPABASE_URL,
    anonKey: values.SUPABASE_ANON_KEY,
    serviceRoleKey,
    /** Privileged operations (checkout, key allocation, admin writes) need this. */
    hasServiceRole: Boolean(serviceRoleKey),
  },

  allowedOrigins: parseOrigins(
    values.CLIENT_URL,
    values.ADMIN_URL,
    values.NODE_ENV !== 'production'
      ? 'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'
      : undefined,
  ),

  payment: {
    provider: values.PAYMENT_PROVIDER?.trim() || null,
    apiKey: values.PAYMENT_API_KEY?.trim() || null,
    /** No gateway configured => card orders are recorded as awaiting payment. */
    get isConfigured(): boolean {
      return Boolean(values.PAYMENT_PROVIDER?.trim() && values.PAYMENT_API_KEY?.trim());
    },
  },

  ai: {
    apiKey: values.ANTHROPIC_API_KEY?.trim() || null,
    model: values.AI_MODEL,
    get isConfigured(): boolean {
      return Boolean(values.ANTHROPIC_API_KEY?.trim());
    },
  },

  support: {
    email: values.SUPPORT_EMAIL?.trim() || null,
    /** No email provider wired up => the contact form stores nothing and says so. */
    get isConfigured(): boolean {
      return false;
    },
  },

  version: '1.0.0',
} as const;

export type Env = typeof env;
