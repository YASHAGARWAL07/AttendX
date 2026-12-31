import type { Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { AUTH_COOKIE, cookieOptions, SESSION_DAYS } from '../utils/cookies.js';
import { HttpError } from '../utils/errors.js';

export function startSession(res: Response, userId: number, tokenVersion: number) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const token = jwt.sign({ sub: String(userId), ver: tokenVersion }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: maxAge,
  });
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, maxAge: maxAge * 1000 });
}

function readToken(token: string) {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    return { userId: Number(payload.sub), version: payload.ver as number };
  } catch {
    return null;
  }
}

/** The user id behind a valid session cookie, or null. */
export async function sessionUserId(req: Request): Promise<number | null> {
  const session = readToken(req.cookies[AUTH_COOKIE] ?? '');
  if (!session) return null;
  const [user] = await query('SELECT id FROM users WHERE id = $1 AND token_version = $2', [
    session.userId,
    session.version,
  ]);
  return user?.id ?? null;
}

/** The user id always comes from the signed cookie, never from the request body. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = await sessionUserId(req);
  if (!userId) throw new HttpError(401, 'Please log in to continue');
  res.locals.userId = userId;
  next();
};
