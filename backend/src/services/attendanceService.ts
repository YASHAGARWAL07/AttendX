import type { z } from 'zod';
import type { AttendanceRecord } from '../../../shared/types.js';
import { query } from '../config/db.js';
import { HttpError, notFound } from '../utils/errors.js';
import type * as schemas from '../validators/schemas.js';
import { syncAlerts } from './notificationService.js';
import { getActiveSemester } from './semesterService.js';
import { getSubject } from './subjectService.js';

type Input = z.infer<typeof schemas.attendance>;
type Filter = z.infer<typeof schemas.attendanceFilter>;

const COLUMNS = `a.id, a.subject_id AS "subjectId", a.class_date AS date, a.slot, a.status`;
const DUPLICATE = 'This class is already marked. Edit the existing record instead.';

export function listAttendance(userId: number, { subjectId, from, to }: Filter) {
  return query<AttendanceRecord>(
    `SELECT ${COLUMNS}
     FROM attendance_records a
     JOIN subjects s ON s.id = a.subject_id
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     WHERE a.user_id = $1
       AND ($2::int IS NULL OR a.subject_id = $2)
       AND ($3::date IS NULL OR a.class_date >= $3)
       AND ($4::date IS NULL OR a.class_date <= $4)
     ORDER BY a.class_date DESC, a.slot DESC, a.id DESC`,
    [userId, subjectId ?? null, from ?? null, to ?? null],
  );
}

async function getRecord(userId: number, id: number) {
  const [record] = await query<AttendanceRecord>(
    `SELECT ${COLUMNS} FROM attendance_records a WHERE a.id = $1 AND a.user_id = $2`,
    [id, userId],
  );
  if (!record) throw notFound('Attendance record');
  return record;
}

async function assertValidDate(userId: number, date: string) {
  // Use IST (Asia/Kolkata) so CURAJ students can't accidentally mark tomorrow's class.
  const latest = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  if (date > latest) throw new HttpError(400, "You can't mark attendance for a future date");

  const { startDate, endDate } = await getActiveSemester(userId);
  if ((startDate && date < startDate) || (endDate && date > endDate)) {
    throw new HttpError(400, 'That date is outside the current semester');
  }
}

const duplicateError = (error: { code?: string }) => {
  throw error.code === '23505' ? new HttpError(409, DUPLICATE) : error;
};

export async function createRecord(userId: number, input: Input) {
  await getSubject(userId, input.subjectId);
  await assertValidDate(userId, input.date);
  const [{ id }] = await query(
    `INSERT INTO attendance_records (user_id, subject_id, class_date, slot, status)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [userId, input.subjectId, input.date, input.slot, input.status],
  ).catch(duplicateError);
  await syncAlerts(userId);
  return getRecord(userId, id);
}

export async function updateRecord(userId: number, id: number, patch: Partial<Input>) {
  const current = await getRecord(userId, id);
  await getSubject(userId, current.subjectId);
  const next = { ...current, ...patch };
  if (patch.date) await assertValidDate(userId, patch.date);
  await query(
    `UPDATE attendance_records SET class_date = $3, slot = $4, status = $5, updated_at = now()
     WHERE id = $1 AND user_id = $2`,
    [id, userId, next.date, next.slot, next.status],
  ).catch(duplicateError);
  await syncAlerts(userId);
  return getRecord(userId, id);
}

export async function deleteRecord(userId: number, id: number) {
  await getRecord(userId, id);
  await query('DELETE FROM attendance_records WHERE id = $1 AND user_id = $2', [id, userId]);
  await syncAlerts(userId);
}
