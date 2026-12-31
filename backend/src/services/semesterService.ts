import type { z } from 'zod';
import type { Semester } from '../../../shared/types.js';
import { query, transaction } from '../config/db.js';
import { HttpError, notFound } from '../utils/errors.js';
import type * as schemas from '../validators/schemas.js';
import { syncAlerts } from './notificationService.js';

type Input = z.infer<typeof schemas.semester>;

const COLUMNS = `id, name, start_date AS "startDate", end_date AS "endDate", is_active AS "isActive"`;

function assertDateOrder({ startDate, endDate }: Input) {
  if (startDate && endDate && endDate < startDate) {
    throw new HttpError(400, 'The semester cannot end before it starts');
  }
}

export function listSemesters(userId: number) {
  return query<Semester>(`SELECT ${COLUMNS} FROM semesters WHERE user_id = $1 ORDER BY id DESC`, [userId]);
}

export async function getSemester(userId: number, id: number) {
  const [row] = await query<Semester>(`SELECT ${COLUMNS} FROM semesters WHERE id = $1 AND user_id = $2`, [id, userId]);
  if (!row) throw notFound('Semester');
  return row;
}

export async function getActiveSemester(userId: number) {
  const [row] = await query<Semester>(`SELECT ${COLUMNS} FROM semesters WHERE user_id = $1 AND is_active`, [userId]);
  if (!row) throw notFound('Active semester');
  return row;
}

export async function createSemester(userId: number, input: Input) {
  assertDateOrder(input);
  const [row] = await query<Semester>(
    `INSERT INTO semesters (user_id, name, start_date, end_date, threshold)
     VALUES ($1, $2, $3, $4, 75) RETURNING ${COLUMNS}`,
    [userId, input.name, input.startDate, input.endDate],
  );
  return row;
}

export async function updateSemester(userId: number, id: number, patch: Partial<Input>) {
  const next = { ...(await getSemester(userId, id)), ...patch };
  assertDateOrder(next);
  await query(
    `UPDATE semesters SET name = $3, start_date = $4, end_date = $5, updated_at = now()
     WHERE id = $1 AND user_id = $2`,
    [id, userId, next.name, next.startDate, next.endDate],
  );
  await syncAlerts(userId);
  return getSemester(userId, id);
}

export async function activateSemester(userId: number, id: number) {
  await getSemester(userId, id);
  await transaction(async (client) => {
    await client.query('UPDATE semesters SET is_active = false WHERE user_id = $1 AND is_active', [userId]);
    await client.query('UPDATE semesters SET is_active = true WHERE id = $1 AND user_id = $2', [id, userId]);
  });
  await syncAlerts(userId);
}

export async function deleteSemester(userId: number, id: number) {
  if ((await getSemester(userId, id)).isActive) {
    throw new HttpError(400, 'Switch to another semester before deleting this one');
  }
  await query('DELETE FROM semesters WHERE id = $1 AND user_id = $2', [id, userId]);
}
