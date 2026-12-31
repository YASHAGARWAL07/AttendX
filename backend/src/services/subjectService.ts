import type { z } from 'zod';
import { getStats } from '../../../shared/attendance.js';
import type { Subject } from '../../../shared/types.js';
import { query } from '../config/db.js';
import { HttpError, notFound } from '../utils/errors.js';
import type * as schemas from '../validators/schemas.js';
import { syncAlerts } from './notificationService.js';
import { getActiveSemester } from './semesterService.js';

type Input = z.infer<typeof schemas.subject>;

/** Subjects of the active semester, or a single one when `subjectId` is given. */
async function selectSubjects(userId: number, subjectId: number | null): Promise<Subject[]> {
  const rows = await query<Omit<Subject, 'stats'>>(
    `SELECT s.id, s.name, s.code, s.teacher,
       s.prior_attended AS "priorAttended",
       s.prior_conducted AS "priorConducted",
       s.prior_attended + COUNT(a.id) FILTER (WHERE a.status = 'present')::int AS attended,
       s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent'))::int AS conducted
     FROM subjects s
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     LEFT JOIN attendance_records a ON a.subject_id = s.id
     WHERE s.user_id = $1 AND ($2::int IS NULL OR s.id = $2)
     GROUP BY s.id
     ORDER BY lower(s.name)`,
    [userId, subjectId],
  );
  return rows.map((row) => ({ ...row, stats: getStats(row.attended, row.conducted) }));
}

export const listSubjects = (userId: number) => selectSubjects(userId, null);

/** Also the ownership check: other users' subjects look like they don't exist. */
export async function getSubject(userId: number, id: number) {
  const [subject] = await selectSubjects(userId, id);
  if (!subject) throw notFound('Subject');
  return subject;
}

async function assertValid(userId: number, input: Input, ignoreId = 0) {
  if (input.priorAttended > input.priorConducted) {
    throw new HttpError(400, 'Classes attended cannot be more than classes conducted');
  }
  const duplicate = (await listSubjects(userId)).some(
    (s) => s.id !== ignoreId && s.name.toLowerCase() === input.name.toLowerCase(),
  );
  if (duplicate) throw new HttpError(409, 'You already have a subject with this name');
}

export async function createSubject(userId: number, input: Input) {
  await assertValid(userId, input);
  const semester = await getActiveSemester(userId);
  const [{ id }] = await query(
    `INSERT INTO subjects (user_id, semester_id, name, code, teacher, prior_attended, prior_conducted)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [userId, semester.id, input.name, input.code, input.teacher, input.priorAttended, input.priorConducted],
  );
  await syncAlerts(userId);
  return getSubject(userId, id);
}

export async function updateSubject(userId: number, id: number, patch: Partial<Input>) {
  const next = { ...(await getSubject(userId, id)), ...patch };
  await assertValid(userId, next, id);
  await query(
    `UPDATE subjects SET name = $3, code = $4, teacher = $5,
       prior_attended = $6, prior_conducted = $7, updated_at = now()
     WHERE id = $1 AND user_id = $2`,
    [id, userId, next.name, next.code, next.teacher, next.priorAttended, next.priorConducted],
  );
  await syncAlerts(userId);
  return getSubject(userId, id);
}

export async function deleteSubject(userId: number, id: number) {
  await getSubject(userId, id);
  await query('DELETE FROM subjects WHERE id = $1 AND user_id = $2', [id, userId]);
}
