import type { z } from 'zod';
import type { TimetableEntry } from '../../../shared/types.js';
import { query } from '../config/db.js';
import { HttpError, notFound } from '../utils/errors.js';
import type * as schemas from '../validators/schemas.js';
import { getSubject } from './subjectService.js';

type Input = z.infer<typeof schemas.timetableEntry>;

export function listTimetable(userId: number) {
  return query<TimetableEntry>(
    `SELECT t.id, t.subject_id AS "subjectId", t.weekday,
       to_char(t.start_time, 'HH24:MI') AS "startTime",
       to_char(t.end_time, 'HH24:MI') AS "endTime", t.room
     FROM timetable t
     JOIN subjects s ON s.id = t.subject_id
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     WHERE t.user_id = $1
     ORDER BY t.weekday, t.start_time`,
    [userId],
  );
}

async function getEntry(userId: number, id: number) {
  const entry = (await listTimetable(userId)).find((e) => e.id === id);
  if (!entry) throw notFound('Class');
  return entry;
}

async function assertValid(userId: number, input: Input, ignoreId = 0) {
  await getSubject(userId, input.subjectId);
  if (input.endTime <= input.startTime) {
    throw new HttpError(400, 'The class must end after it starts');
  }
  const clash = (await listTimetable(userId)).some(
    (e) =>
      e.id !== ignoreId &&
      e.weekday === input.weekday &&
      e.startTime < input.endTime &&
      e.endTime > input.startTime,
  );
  if (clash) throw new HttpError(409, 'This overlaps another class in your timetable');
}

export async function createEntry(userId: number, input: Input) {
  await assertValid(userId, input);
  const [{ id }] = await query(
    `INSERT INTO timetable (user_id, subject_id, weekday, start_time, end_time, room)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [userId, input.subjectId, input.weekday, input.startTime, input.endTime, input.room],
  );
  return getEntry(userId, id);
}

export async function updateEntry(userId: number, id: number, patch: Partial<Input>) {
  const next = { ...(await getEntry(userId, id)), ...patch };
  await assertValid(userId, next, id);
  await query(
    `UPDATE timetable SET subject_id = $3, weekday = $4, start_time = $5, end_time = $6, room = $7,
       updated_at = now()
     WHERE id = $1 AND user_id = $2`,
    [id, userId, next.subjectId, next.weekday, next.startTime, next.endTime, next.room],
  );
  return getEntry(userId, id);
}

export async function deleteEntry(userId: number, id: number) {
  await getEntry(userId, id);
  await query('DELETE FROM timetable WHERE id = $1 AND user_id = $2', [id, userId]);
}
