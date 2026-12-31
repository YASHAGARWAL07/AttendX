// Request body rules. Unknown fields (such as a userId) are stripped by Zod.
// No .default() here: the same objects are reused for partial updates.
import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => text(max).min(1, 'is required');
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const enrollment = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase().replace(/\s+/g, ''))
  .pipe(z.string().regex(/^[A-Z0-9/.-]{5,30}$/, 'must be a valid CURAJ enrollment number (e.g. 2024BTCSE000)'));
// bcrypt only reads the first 72 bytes
const newPassword = z
  .string()
  .min(8, 'must be at least 8 characters')
  .refine((p) => Buffer.byteLength(p) <= 72, 'is too long');
const date = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be HH:MM');
const count = z.number().int().min(0).max(1000);
const id = z.number().int().positive().max(2147483647);

const otp = z.string().trim().regex(/^\d{6}$/, 'must be a 6-digit code');

export const sendOtp = z.object({
  name: required(60),
  enrollment,
});

export const register = z
  .object({
    name: required(60),
    enrollment: enrollment.optional(),
    department: text(120).optional(),
    semesterName: text(60).optional(),
    email: email.optional(),
    otp: otp.optional(),
    password: newPassword,
  })
  .refine((d) => Boolean(d.enrollment || d.email), {
    message: 'Enter your CURAJ enrollment number or email address',
    path: ['enrollment'],
  })
  .refine((d) => !d.enrollment || Boolean(d.department && d.department.trim().length > 0), {
    message: 'Please select your school and department',
    path: ['department'],
  })
  .refine((d) => !d.enrollment || Boolean(d.semesterName && d.semesterName.trim().length > 0), {
    message: 'Please select your program and semester',
    path: ['semesterName'],
  })
  .refine((d) => !d.enrollment || Boolean(d.otp), {
    message: 'Please enter the 6-digit OTP sent to your CURAJ email',
    path: ['otp'],
  });

export const login = z
  .object({
    email: z.string().trim().max(254).optional(),
    identifier: z.string().trim().max(254).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((d) => Boolean(d.identifier || d.email), {
    message: 'Enter your enrollment number or email address',
    path: ['identifier'],
  });

export const forgotPassword = z.object({
  identifier: required(254),
});

export const resetPassword = z.object({
  identifier: required(254),
  otp,
  newPassword,
});

export const profile = z.object({
  name: required(60),
  email: email.optional(),
  department: text(120).optional(),
  currentPassword: z.string().max(200).optional(),
});
export const password = z.object({ currentPassword: z.string().min(1).max(200), newPassword });

export const semester = z.object({
  name: required(60),
  startDate: date.nullable(),
  endDate: date.nullable(),
});

export const subject = z.object({
  name: required(80),
  code: text(20),
  teacher: text(60),
  priorAttended: count,
  priorConducted: count,
});

export const attendance = z.object({
  subjectId: id,
  date,
  slot: z.number().int().min(1).max(12),
  status: z.enum(['present', 'absent', 'cancelled']),
});
export const attendanceUpdate = attendance.omit({ subjectId: true }).partial();

export const attendanceFilter = z.object({
  subjectId: z.coerce.number().int().positive().max(2147483647).optional(),
  from: date.optional(),
  to: date.optional(),
});

export const timetableEntry = z.object({
  subjectId: id,
  weekday: z.number().int().min(1).max(7),
  startTime: time,
  endTime: time,
  room: text(30),
});

export const feedback = z.object({
  category: z.enum(['general', 'bug', 'feature', 'curriculum']),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  message: z.string().trim().min(5, 'please write at least 5 characters').max(2000, 'must be under 2000 characters'),
});
