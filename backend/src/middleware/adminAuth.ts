import { createHash, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { cookieOptions } from '../utils/cookies.js';
import { HttpError } from '../utils/errors.js';

export const ADMIN_COOKIE = 'attendx_admin_session';
const ADMIN_SESSION_HOURS = 8;

// Stricter cookie policy for admin access.
export const adminCookieOptions: CookieOptions = {
  ...cookieOptions,
  sameSite: 'strict',
};

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest();

export const isAdminConfigured = () => Boolean(env.ADMIN_USERNAME && env.ADMIN_PASSWORD);

export function verifyAdminCredentials(username: string, password: string): boolean {
  if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD) return false;
  const userMatch = timingSafeEqual(sha256(username.trim()), sha256(env.ADMIN_USERNAME));
  const passMatch = timingSafeEqual(sha256(password), sha256(env.ADMIN_PASSWORD));
  return userMatch && passMatch;
}

export function startAdminSession(res: Response) {
  const maxAge = ADMIN_SESSION_HOURS * 60 * 60;
  const token = jwt.sign({ role: 'admin', sub: env.ADMIN_USERNAME }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: maxAge,
  });
  res.cookie(ADMIN_COOKIE, token, { ...adminCookieOptions, maxAge: maxAge * 1000 });
}

export function hasAdminSession(req: Request): boolean {
  const token = req.cookies[ADMIN_COOKIE];
  if (!token || !isAdminConfigured()) return false;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    return payload.role === 'admin' && payload.sub === env.ADMIN_USERNAME;
  } catch {
    return false;
  }
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!isAdminConfigured()) {
    throw new HttpError(503, 'Admin panel is not configured on this server.');
  }
  if (!hasAdminSession(req)) {
    throw new HttpError(401, 'Admin login required.');
  }
  next();
};

export async function logAdminAction(
  req: Request,
  action: string,
  targetType = '',
  targetId: number | null = null,
  details = '',
) {
  try {
    await query(
      `INSERT INTO admin_audit_logs (admin_user, action, target_type, target_id, details, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [env.ADMIN_USERNAME ?? 'unknown', action, targetType, targetId, details.slice(0, 300), req.ip ?? ''],
    );
  } catch (error) {
    console.error('[admin audit]', error instanceof Error ? error.message : 'failed to log');
  }
}
