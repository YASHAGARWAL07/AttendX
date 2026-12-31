import type { CookieOptions } from 'express';
import { env } from '../config/env.js';

export const AUTH_COOKIE = 'attendx_session';
export const CSRF_COOKIE = 'attendx_csrf';
export const SESSION_DAYS = 30;

export const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.COOKIE_SAMESITE,
  path: '/',
};
