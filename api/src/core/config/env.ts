import { z } from 'zod';

const parseCsv = (raw: string | undefined): string[] =>
  (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

const blankToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3100),
    // How many reverse proxies sit in front; 0 ignores X-Forwarded-For.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    MONGO_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must be a MongoDB URI'),
    REDIS_URL: z.preprocess(blankToUndefined, z.string().trim().optional()),
    WORKER_INLINE: z.stringbool().default(true),
    APP_BASE_URL: z.url().default('http://localhost:5180'),
    OAUTH_CALLBACK_BASE_URL: z.url().optional(),
    SESSION_COOKIE_SECURE: z.stringbool().optional(),
    SESSION_IDLE_DAYS: z.coerce.number().int().positive().default(7),
    SESSION_ABSOLUTE_DAYS: z.coerce.number().int().positive().default(30),
    TRUSTED_ORIGINS: z.string().optional(),
    PLATFORM_ADMIN_EMAILS: z.string().optional(),
    MAX_OWNED_WORKSPACES: z.coerce.number().int().positive().default(3),
    GOOGLE_CLIENT_ID: z.string().trim().optional(),
    GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
    GITHUB_CLIENT_ID: z.string().trim().optional(),
    GITHUB_CLIENT_SECRET: z.string().trim().optional(),
    KAUTH_CLIENT_ID: z.string().trim().optional(),
    KAUTH_CLIENT_SECRET: z.string().trim().optional(),
    KAUTH_ISSUER: z.url().default('https://auth.kwork.io.vn/oidc'),
    LOCAL_STORAGE_DIR: z.string().trim().default('./data/uploads'),
    S3_ENDPOINT: z.preprocess(blankToUndefined, z.string().trim().optional()),
    S3_REGION: z.string().trim().default('us-east-1'),
    S3_BUCKET: z.preprocess(blankToUndefined, z.string().trim().optional()),
    S3_ACCESS_KEY: z.preprocess(blankToUndefined, z.string().trim().optional()),
    S3_SECRET_KEY: z.preprocess(blankToUndefined, z.string().trim().optional()),
    S3_FORCE_PATH_STYLE: z.stringbool().default(true),
    ATTACHMENT_MAX_MB: z.coerce.number().int().positive().default(100),
    SIGNED_URL_SECRET: z
      .string()
      .trim()
      .min(16)
      .default('ktask-dev-signed-url-secret-change-me'),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    MAIL_ENABLED: z.stringbool().default(true),
    MAIL_FROM: z.string().trim().default('Ktask <no-reply@ktask.local>'),
    // Real mail is sent only when SMTP_HOST is set; otherwise it is logged.
    SMTP_HOST: z.preprocess(blankToUndefined, z.string().trim().optional()),
    SMTP_PORT: z.preprocess(
      blankToUndefined,
      z.coerce.number().int().positive().default(1025),
    ),
    SMTP_SECURE: z.preprocess(blankToUndefined, z.stringbool().optional()),
    SMTP_USER: z.preprocess(blankToUndefined, z.string().trim().optional()),
    SMTP_PASSWORD: z.preprocess(blankToUndefined, z.string().optional()),
    AUTO_ARCHIVE_DAYS: z.coerce.number().int().positive().default(30),
    WEBHOOK_DOMAIN_ALLOWLIST: z.string().optional(),
    WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
    LLM_API_KEY: z.string().trim().optional(),
    LLM_BASE_URL: z.string().trim().default('https://api.openai.com/v1'),
    LLM_MODEL: z.string().trim().default('gpt-4o-mini'),
    SEPAY_ENABLED: z.stringbool().default(false),
    SEPAY_BANK_ACCOUNT: z.string().trim().optional(),
    SEPAY_BANK_NAME: z.string().trim().optional(),
    SEPAY_ACCOUNT_HOLDER: z.string().trim().optional(),
    SEPAY_WEBHOOK_SECRET: z.string().trim().optional(),
    SEPAY_API_TOKEN: z.string().trim().optional(),
    SEPAY_API_BASE_URL: z.string().trim().default('https://userapi.sepay.vn/v2'),
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(60_000),
  })
  .refine((data) => !data.SMTP_USER === !data.SMTP_PASSWORD, {
    path: ['SMTP_PASSWORD'],
    message: 'SMTP_USER and SMTP_PASSWORD must be set together',
  })
  .superRefine((data, ctx) => {
    if (!data.SEPAY_ENABLED) return;
    const required = [
      'SEPAY_BANK_ACCOUNT',
      'SEPAY_BANK_NAME',
      'SEPAY_ACCOUNT_HOLDER',
      'SEPAY_WEBHOOK_SECRET',
      'SEPAY_API_TOKEN',
    ] as const;
    for (const key of required) {
      if (!data[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when SEPAY_ENABLED=true`,
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    SMTP_SECURE: data.SMTP_SECURE ?? data.SMTP_PORT === 465,
    OAUTH_CALLBACK_BASE_URL: data.OAUTH_CALLBACK_BASE_URL ?? data.APP_BASE_URL,
    SESSION_COOKIE_SECURE:
      data.SESSION_COOKIE_SECURE ?? data.NODE_ENV === 'production',
    TRUSTED_ORIGIN_LIST: parseCsv(data.TRUSTED_ORIGINS),
    WEBHOOK_DOMAIN_ALLOW_LIST: parseCsv(data.WEBHOOK_DOMAIN_ALLOWLIST),
    PLATFORM_ADMIN_EMAIL_LIST: parseCsv(data.PLATFORM_ADMIN_EMAILS).map((e) =>
      e.toLowerCase(),
    ),
  }));

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid configuration. ${problems}`);
}
