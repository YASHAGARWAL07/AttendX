import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from '../config/env.js';
import { HttpError } from '../utils/errors.js';

export const headers = helmet({
  referrerPolicy: { policy: 'no-referrer' },
  contentSecurityPolicy: {
    // Recharts positions its tooltips with inline styles.
    directives: {
      'style-src': ["'self'", "'unsafe-inline'"],
      'worker-src': ["'self'"],
      'object-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': env.isProduction ? [] : null,
    },
  },
});

export const corsPolicy = cors({
  credentials: true,
  origin(origin, done) {
    if (!origin || env.origins.includes(origin)) return done(null, true);
    done(new HttpError(403, 'Origin not allowed'));
  },
});

const limiter = (limit: number, message: string) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
  });

// One counter per route, so registering doesn't use up login attempts.
export const loginLimiter = limiter(env.AUTH_RATE_LIMIT, 'Too many login attempts. Try again later.');
export const adminLoginLimiter = limiter(5, 'Too many admin login attempts. Try again in 15 minutes.');
export const registerLimiter = limiter(env.AUTH_RATE_LIMIT, 'Too many sign-ups. Try again later.');
export const passwordLimiter = limiter(env.AUTH_RATE_LIMIT, 'Too many attempts. Try again later.');
export const apiLimiter = limiter(1000, 'Too many requests. Please slow down.');
