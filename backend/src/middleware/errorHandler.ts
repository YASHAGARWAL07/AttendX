import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/errors.js';

// PostgreSQL error codes that are the caller's fault.
const databaseErrors: Record<string, [number, string]> = {
  '23505': [409, 'That entry already exists'],
  '23503': [409, 'A related item no longer exists'],
  '23514': [400, 'Some values are not allowed'],
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    const field = issue.path.join('.');
    res.status(400).json({ error: field ? `${field}: ${issue.message}` : issue.message });
  } else if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
  } else if (databaseErrors[error.code]) {
    const [status, message] = databaseErrors[error.code];
    res.status(status).json({ error: message });
  } else if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: 'Invalid request' });
  } else {
    console.error('Unhandled error:', error?.code ?? error?.name ?? 'Error', error?.message ?? '');
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
};
