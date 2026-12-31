import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (url) => url.startsWith('postgres://') || url.startsWith('postgresql://'),
      'must be a valid PostgreSQL connection string (postgres:// or postgresql://)',
    ),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters (run `npm run setup`)'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict']).default('lax'),
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Optional: Brevo API for registration and password-reset OTP emails
  BREVO_API_KEY: z.string().optional(),
  SENDER_EMAIL: z.email().optional(),
  // Optional: Admin panel credentials (/admin). Both must be set to enable admin login.
  ADMIN_USERNAME: z.string().min(3).max(60).optional(),
  ADMIN_PASSWORD: z.string().min(8).max(200).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${problems.join('\n')}`);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  origins: parsed.data.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
};
