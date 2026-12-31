// Signed double-submit token. The token is tied to the current session cookie,
// so a token issued before login (or for another account) is rejected.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { AUTH_COOKIE, CSRF_COOKIE, cookieOptions } from '../utils/cookies.js';
import { HttpError } from '../utils/errors.js';

const sign = (nonce: string, session: string) =>
  createHmac('sha256', env.JWT_SECRET).update(`csrf:${nonce}:${session}`).digest('hex');

const sameText = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function issueCsrfToken(req: Request, res: Response) {
  const nonce = randomBytes(24).toString('hex');
  const token = `${nonce}.${sign(nonce, req.cookies[AUTH_COOKIE] ?? '')}`;
  res.cookie(CSRF_COOKIE, token, cookieOptions);
  res.json({ csrfToken: token });
}

export const csrfProtection: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const header = req.get('x-csrf-token') ?? '';
  const cookie: string = req.cookies[CSRF_COOKIE] ?? '';
  const parts = header.split('.');
  const [nonce = '', signature = ''] = parts;

  const valid =
    header.length > 0 &&
    parts.length === 2 &&
    nonce.length > 0 &&
    Buffer.byteLength(header) === header.length &&
    sameText(header, cookie) &&
    sameText(signature, sign(nonce, req.cookies[AUTH_COOKIE] ?? ''));

  if (!valid) throw new HttpError(403, 'Invalid CSRF token');
  next();
};
