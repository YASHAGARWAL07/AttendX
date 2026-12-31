import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type pg from 'pg';
import type { User } from '../../../shared/types.js';
import { query, transaction } from '../config/db.js';
import { env } from '../config/env.js';
import { sendOtpEmail } from '../utils/email.js';
import { HttpError } from '../utils/errors.js';

const ROUNDS = 12;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 30;
const OTP_TTL_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_COOLDOWN_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;
// Compared against when the account is unknown, so both failures take as long.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

type OtpPurpose = 'register' | 'reset';

const hashOtp = (purpose: OtpPurpose, email: string, otp: string) =>
  createHmac('sha256', env.JWT_SECRET).update(`otp:${purpose}:${email}:${otp}`).digest('hex');

const sameHex = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const normalizeIdentifier = (raw: string) => {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) return { kind: 'email' as const, value: trimmed.toLowerCase() };
  return { kind: 'enrollment' as const, value: trimmed.toUpperCase().replace(/\s+/g, '') };
};

const toUser = (row: Record<string, unknown>): User => ({
  id: row.id as number,
  name: row.name as string,
  email: row.email as string,
  enrollment: (row.enrollment as string | null) ?? null,
  department: (row.department as string) ?? '',
});

async function checkOtpLimits(email: string, purpose: OtpPurpose) {
  const recent = await query<{ created_at: Date }>(
    `SELECT created_at FROM email_otps
     WHERE email = $1 AND purpose = $2 AND created_at > now() - interval '1 hour'
     ORDER BY created_at DESC`,
    [email, purpose],
  );
  if (recent.length > 0) {
    const elapsed = (Date.now() - new Date(recent[0].created_at).getTime()) / 1000;
    if (elapsed < OTP_COOLDOWN_SECONDS) {
      return { allowed: false as const, waitSeconds: Math.ceil(OTP_COOLDOWN_SECONDS - elapsed), limitHit: false };
    }
  }
  if (recent.length >= OTP_MAX_PER_HOUR) {
    return { allowed: false as const, waitSeconds: 0, limitHit: true };
  }
  return { allowed: true as const };
}

async function issueOtp(email: string, enrollment: string, purpose: OtpPurpose) {
  const otp = String(randomInt(100_000, 1_000_000));
  const otpHash = hashOtp(purpose, email, otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60_000);

  await transaction(async (client) => {
    await client.query('UPDATE email_otps SET used = true WHERE email = $1 AND purpose = $2 AND NOT used', [
      email,
      purpose,
    ]);
    await client.query(
      'INSERT INTO email_otps (email, enrollment, purpose, otp_hash, expires_at) VALUES ($1, $2, $3, $4, $5)',
      [email, enrollment, purpose, otpHash, expiresAt],
    );
  });
  return otp;
}

async function consumeOtp(client: pg.PoolClient, purpose: OtpPurpose, email: string, otp: string) {
  const { rows } = await client.query(
    `SELECT id, otp_hash, attempts, expires_at
     FROM email_otps
     WHERE email = $1 AND purpose = $2 AND NOT used
     ORDER BY created_at DESC
     LIMIT 1
     FOR UPDATE`,
    [email, purpose],
  );
  const row = rows[0];
  if (!row || new Date(row.expires_at) <= new Date()) {
    throw new HttpError(400, 'OTP has expired or was not requested. Please request a new OTP.');
  }
  if (row.attempts >= OTP_MAX_ATTEMPTS) {
    await client.query('UPDATE email_otps SET used = true WHERE id = $1', [row.id]);
    throw new HttpError(400, 'Too many incorrect OTP attempts. Please request a new OTP.');
  }
  if (!sameHex(row.otp_hash, hashOtp(purpose, email, otp))) {
    const nextAttempts = row.attempts + 1;
    await client.query('UPDATE email_otps SET attempts = $2, used = $3 WHERE id = $1', [
      row.id,
      nextAttempts,
      nextAttempts >= OTP_MAX_ATTEMPTS,
    ]);
    throw new HttpError(400, 'Incorrect verification OTP. Please check your email and try again.');
  }
  await client.query('UPDATE email_otps SET used = true WHERE id = $1', [row.id]);
}

export interface SessionUser {
  user: User;
  tokenVersion: number;
}

export async function sendRegistrationOtp(name: string, rawEnrollment: string) {
  const enrollment = rawEnrollment.toUpperCase().replace(/\s+/g, '');
  const email = `${enrollment.toLowerCase()}@curaj.ac.in`;

  const [existing] = await query('SELECT 1 FROM users WHERE upper(enrollment) = $1 OR email = $2', [
    enrollment,
    email,
  ]);
  if (existing) {
    throw new HttpError(409, `An account already exists for enrollment ${enrollment} (${email}). Please log in.`);
  }

  const rate = await checkOtpLimits(email, 'register');
  if (!rate.allowed) {
    const msg = rate.limitHit
      ? 'Too many OTP requests for this email. Please try again later.'
      : `Please wait ${rate.waitSeconds} second${rate.waitSeconds === 1 ? '' : 's'} before requesting a new OTP.`;
    throw new HttpError(429, msg);
  }

  const otp = await issueOtp(email, enrollment, 'register');
  await sendOtpEmail(email, name, otp, enrollment, 'register');
  return { email, expiresInMinutes: OTP_TTL_MINUTES };
}

export async function register(input: {
  name: string;
  email?: string;
  enrollment?: string;
  department?: string;
  semesterName?: string;
  otp?: string;
  password: string;
}): Promise<SessionUser> {
  const enrollment = input.enrollment ? input.enrollment.toUpperCase().replace(/\s+/g, '') : null;
  // Always derive @curaj.ac.in from enrollment number — never trust a client-supplied email.
  const email = enrollment ? `${enrollment.toLowerCase()}@curaj.ac.in` : input.email!.toLowerCase();
  const department = input.department ?? '';
  const initialSemester = input.semesterName?.trim() || 'Current semester';
  const hash = await bcrypt.hash(input.password, ROUNDS);

  return transaction(async (client) => {
    if (enrollment) {
      const existing = await client.query('SELECT 1 FROM users WHERE upper(enrollment) = $1 OR email = $2', [
        enrollment,
        email,
      ]);
      if (existing.rows[0]) {
        throw new HttpError(409, `An account already exists for enrollment ${enrollment} (${email}). Please log in.`);
      }
      await consumeOtp(client, 'register', email, input.otp ?? '');
    }

    const { rows } = await client.query(
      `INSERT INTO users (name, email, enrollment, department, email_verified, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO NOTHING RETURNING id`,
      [input.name, email, enrollment, department, Boolean(enrollment), hash],
    );
    if (!rows[0]) throw new HttpError(409, 'An account with this email already exists');

    await client.query(`INSERT INTO semesters (user_id, name, is_active) VALUES ($1, $2, true)`, [
      rows[0].id,
      initialSemester,
    ]);
    return {
      user: { id: rows[0].id, name: input.name, email, enrollment, department },
      tokenVersion: 0,
    };
  });
}

export async function login(rawIdentifier: string, password: string): Promise<SessionUser> {
  const { kind, value } = normalizeIdentifier(rawIdentifier);
  const [row] = await query(
    kind === 'email' ? 'SELECT * FROM users WHERE email = $1' : 'SELECT * FROM users WHERE upper(enrollment) = $1',
    [value],
  );

  if (row?.locked_until && new Date(row.locked_until) > new Date()) {
    const mins = Math.ceil((new Date(row.locked_until).getTime() - Date.now()) / 60_000);
    throw new HttpError(423, `Account temporarily locked. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.`);
  }

  const matches = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !matches) {
    if (row) {
      const [updated] = await query<{ failed_logins: number }>(
        `UPDATE users
         SET failed_logins = failed_logins + 1,
             locked_until = CASE
               WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3)
               ELSE locked_until
             END
         WHERE id = $1
         RETURNING failed_logins`,
        [row.id, MAX_FAILED_LOGINS, LOCKOUT_MINUTES],
      );
      if (updated && updated.failed_logins >= MAX_FAILED_LOGINS) {
        throw new HttpError(
          423,
          `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes for security.`,
        );
      }
    }
    throw new HttpError(401, 'Incorrect enrollment number/email or password');
  }

  if (row.failed_logins > 0 || row.locked_until) {
    await query('UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1', [row.id]);
  }

  return { user: toUser(row), tokenVersion: row.token_version };
}

export async function getUser(userId: number) {
  const [user] = await query<User>('SELECT id, name, email, enrollment, department FROM users WHERE id = $1', [userId]);
  return user;
}

async function assertPassword(userId: number, password: string) {
  const [row] = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new HttpError(400, 'Your current password is incorrect');
  }
}

export async function updateProfile(
  userId: number,
  name: string,
  email?: string,
  department?: string,
) {
  const user = await getUser(userId);
  if (email !== undefined && email !== user.email) {
    throw new HttpError(403, 'Email address cannot be changed for security reasons.');
  }
  if (name !== user.name) {
    throw new HttpError(403, 'Name is locked to your verified account and cannot be changed.');
  }
  if (department !== undefined && department !== user.department) {
    throw new HttpError(403, 'Department is locked to your verified account and cannot be changed.');
  }
  return user;
}

/** Returns the new token version, which signs out every other session. */
export async function changePassword(userId: number, currentPassword: string, newPassword: string) {
  await assertPassword(userId, currentPassword);
  const [row] = await query(
    `UPDATE users SET password_hash = $2, token_version = token_version + 1, updated_at = now()
     WHERE id = $1 RETURNING token_version`,
    [userId, await bcrypt.hash(newPassword, ROUNDS)],
  );
  return row.token_version as number;
}

/** Bumps token_version so any copied session JWT is immediately revoked server-side. */
export async function revokeSessions(userId: number) {
  await query('UPDATE users SET token_version = token_version + 1, updated_at = now() WHERE id = $1', [userId]);
}

/** Always returns silently for unknown accounts or rate limits so account existence is never leaked. */
export async function requestPasswordReset(rawIdentifier: string) {
  const { kind, value } = normalizeIdentifier(rawIdentifier);
  const [user] = await query<{ id: number; name: string; email: string; enrollment: string | null }>(
    kind === 'email'
      ? 'SELECT id, name, email, enrollment FROM users WHERE email = $1'
      : 'SELECT id, name, email, enrollment FROM users WHERE upper(enrollment) = $1',
    [value],
  );
  if (!user) return;

  const targetEmail = user.enrollment ? `${user.enrollment.toLowerCase()}@curaj.ac.in` : user.email;
  const rate = await checkOtpLimits(targetEmail, 'reset');
  if (!rate.allowed) return;

  const otp = await issueOtp(targetEmail, user.enrollment ?? targetEmail.toUpperCase(), 'reset');
  try {
    await sendOtpEmail(targetEmail, user.name, otp, user.enrollment ?? '', 'reset');
  } catch (error) {
    console.error('[email] Failed to send reset OTP:', error instanceof Error ? error.message : 'unknown error');
  }
}

export async function resetPassword(rawIdentifier: string, otp: string, newPassword: string): Promise<SessionUser> {
  const { kind, value } = normalizeIdentifier(rawIdentifier);
  const hash = await bcrypt.hash(newPassword, ROUNDS);

  return transaction(async (client) => {
    const userRes = await client.query(
      kind === 'email'
        ? 'SELECT id, name, email, enrollment, department FROM users WHERE email = $1'
        : 'SELECT id, name, email, enrollment, department FROM users WHERE upper(enrollment) = $1',
      [value],
    );
    const user = userRes.rows[0];
    if (!user) throw new HttpError(400, 'Invalid or expired reset OTP. Please request a new one.');

    const targetEmail = user.enrollment ? `${user.enrollment.toLowerCase()}@curaj.ac.in` : user.email;
    await consumeOtp(client, 'reset', targetEmail, otp);

    const updated = await client.query(
      `UPDATE users
       SET password_hash = $2, token_version = token_version + 1,
           failed_logins = 0, locked_until = NULL, updated_at = now()
       WHERE id = $1 RETURNING token_version`,
      [user.id, hash],
    );
    return { user: toUser(user), tokenVersion: updated.rows[0].token_version as number };
  });
}
