import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { env } from './config/env.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiLimiter, corsPolicy, headers } from './middleware/security.js';
import { api } from './routes/index.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(headers);
  app.use(
    '/api',
    corsPolicy,
    apiLimiter,
    express.json({ limit: '20kb' }),
    cookieParser(),
    csrfProtection,
    (_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    api,
  );

  // After `npm run build`, the same server also serves the built web app.
  // Resolve relative to this module so it works regardless of working directory.
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, '../../../../frontend/dist'), // compiled: backend/dist/backend/src/app.js
    resolve(here, '../../../frontend/dist'), // source: backend/src/app.ts
    join(process.cwd(), '../frontend/dist'),
    join(process.cwd(), 'frontend/dist'),
  ];
  const web = candidates.find((dir) => existsSync(dir));
  if (env.isProduction && web) {
    app.use(express.static(web));
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(join(web, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
