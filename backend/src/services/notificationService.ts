import { REQUIRED_THRESHOLD } from '../../../shared/attendance.js';
import type { Notification, Subject } from '../../../shared/types.js';
import { query } from '../config/db.js';
import { notFound } from '../utils/errors.js';
import { listSubjects } from './subjectService.js';

function alertFor({ name, stats }: Subject, wasBelow: boolean): { type: Notification['type']; message: string } | null {
  if (stats.status === 'below') {
    const noun = stats.mustAttend === 1 ? 'class' : 'classes';
    return {
      type: 'below',
      message: `${name} is below ${REQUIRED_THRESHOLD}%. Attend the next ${stats.mustAttend} ${noun} to recover.`,
    };
  }
  if (stats.status === 'limit') {
    return {
      type: 'limit',
      message: `${name} is right at ${REQUIRED_THRESHOLD}% with no absences left. Don't miss the next class.`,
    };
  }
  if (stats.status === 'safe' && wasBelow) {
    return {
      type: 'recovered',
      message: `${name} is back above ${REQUIRED_THRESHOLD}%. Keep it up!`,
    };
  }
  return null;
}

/** Brings stored alerts in line with current attendance. Call after any change. */
export async function syncAlerts(userId: number) {
  const existing = await query<{ subject_id: number; type: Notification['type'] }>(
    `SELECT n.subject_id, n.type
     FROM notifications n
     JOIN subjects s ON s.id = n.subject_id
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     WHERE n.user_id = $1`,
    [userId],
  );
  const previousTypes = new Map<number, Set<Notification['type']>>();
  for (const row of existing) {
    const set = previousTypes.get(row.subject_id) ?? new Set();
    set.add(row.type);
    previousTypes.set(row.subject_id, set);
  }

  for (const subject of await listSubjects(userId)) {
    const had = previousTypes.get(subject.id);
    const wasBelow = Boolean(had?.has('below'));
    const keepRecovered = Boolean(had?.has('recovered')) && subject.stats.status === 'safe';
    const alert = alertFor(subject, wasBelow || keepRecovered);

    await query('DELETE FROM notifications WHERE subject_id = $1 AND type IS DISTINCT FROM $2', [
      subject.id,
      alert?.type ?? null,
    ]);
    if (!alert) continue;

    // An alert only becomes unread again when its message changes.
    await query(
      `INSERT INTO notifications (user_id, subject_id, type, message) VALUES ($1, $2, $3, $4)
       ON CONFLICT (subject_id, type) DO UPDATE SET
         is_read = notifications.is_read AND notifications.message = EXCLUDED.message,
         message = EXCLUDED.message`,
      [userId, subject.id, alert.type, alert.message],
    );
  }
}

export function listNotifications(userId: number) {
  return query<Notification>(
    `SELECT n.id, n.subject_id AS "subjectId", n.type, n.message, n.is_read AS "isRead"
     FROM notifications n
     JOIN subjects s ON s.id = n.subject_id
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     WHERE n.user_id = $1
     ORDER BY n.is_read, CASE n.type WHEN 'below' THEN 1 WHEN 'limit' THEN 2 ELSE 3 END, n.id DESC`,
    [userId],
  );
}

export async function markRead(userId: number, id: number) {
  const [row] = await query('UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING id', [
    id,
    userId,
  ]);
  if (!row) throw notFound('Notification');
}

export async function markAllRead(userId: number) {
  await query(
    `UPDATE notifications n SET is_read = true
     FROM subjects s
     JOIN semesters m ON m.id = s.semester_id AND m.is_active
     WHERE n.subject_id = s.id AND n.user_id = $1 AND NOT n.is_read`,
    [userId],
  );
}
