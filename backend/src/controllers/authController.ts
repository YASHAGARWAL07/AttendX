import type { RequestHandler } from 'express';
import { sessionUserId, startSession } from '../middleware/auth.js';
import * as auth from '../services/authService.js';
import { AUTH_COOKIE, cookieOptions } from '../utils/cookies.js';
import * as schemas from '../validators/schemas.js';

export const sendOtp: RequestHandler = async (req, res) => {
  const { name, enrollment } = schemas.sendOtp.parse(req.body);
  const result = await auth.sendRegistrationOtp(name, enrollment);
  res.json({
    message: `Verification OTP sent to ${result.email}`,
    ...result,
  });
};

export const register: RequestHandler = async (req, res) => {
  const input = schemas.register.parse(req.body);
  const { user, tokenVersion } = await auth.register(input);
  startSession(res, user.id, tokenVersion);
  res.status(201).json({ user });
};

export const login: RequestHandler = async (req, res) => {
  const { identifier, email, password } = schemas.login.parse(req.body);
  const { user, tokenVersion } = await auth.login((identifier || email)!, password);
  startSession(res, user.id, tokenVersion);
  res.json({ user });
};

export const forgotPassword: RequestHandler = async (req, res) => {
  const { identifier } = schemas.forgotPassword.parse(req.body);
  await auth.requestPasswordReset(identifier);
  res.json({
    message: 'If an account matches those details, a 6-digit password reset OTP has been sent to the linked email.',
  });
};

export const resetPassword: RequestHandler = async (req, res) => {
  const { identifier, otp, newPassword } = schemas.resetPassword.parse(req.body);
  const { user, tokenVersion } = await auth.resetPassword(identifier, otp, newPassword);
  startSession(res, user.id, tokenVersion);
  res.json({ user });
};

export const logout: RequestHandler = async (req, res) => {
  const userId = await sessionUserId(req);
  if (userId) await auth.revokeSessions(userId);
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.status(204).end();
};

/** Answers `{ user: null }` for visitors, so loading the app logged out isn't an error. */
export const me: RequestHandler = async (req, res) => {
  const userId = await sessionUserId(req);
  res.json({ user: userId ? await auth.getUser(userId) : null });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const { name, email, department, currentPassword } = schemas.profile.parse(req.body);
  res.json({ user: await auth.updateProfile(res.locals.userId, name, email, department, currentPassword) });
};

export const changePassword: RequestHandler = async (req, res) => {
  const { currentPassword, newPassword } = schemas.password.parse(req.body);
  const version = await auth.changePassword(res.locals.userId, currentPassword, newPassword);
  startSession(res, res.locals.userId, version);
  res.status(204).end();
};
