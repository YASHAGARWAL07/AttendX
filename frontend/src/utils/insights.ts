// Pure functions that turn raw records into dashboard and analytics figures.
import { REQUIRED_THRESHOLD } from '../../../shared/attendance';
import type { AttendanceRecord, Subject, TimetableEntry } from '../types';
import { weekdayOf } from './date';

export const classWord = (n: number) => (n === 1 ? 'class' : 'classes');

export type DayMark = 'present' | 'absent' | 'mixed' | 'cancelled';

export function dayMarks(records: AttendanceRecord[]) {
  const marks = new Map<string, DayMark>();
  for (const { date, status } of records) {
    const current = marks.get(date);
    if (status === 'cancelled') {
      if (!current) marks.set(date, 'cancelled');
      continue;
    }
    if (!current || current === 'cancelled' || current === status) {
      marks.set(date, status);
    } else {
      marks.set(date, 'mixed');
    }
  }
  return marks;
}

/**
 * Class days in a row with nothing missed, counting back from the latest one.
 * Days without classes or only cancelled classes neither add to nor break the streak.
 */
export function streak(records: AttendanceRecord[]) {
  const days = [...dayMarks(records)]
    .filter(([, mark]) => mark !== 'cancelled')
    .sort(([a], [b]) => b.localeCompare(a));
  const broken = days.findIndex(([, mark]) => mark !== 'present');
  return broken === -1 ? days.length : broken;
}

/** The timetable for one date, with the record for each class if it has been marked. */
export function scheduleFor(date: string, timetable: TimetableEntry[], records: AttendanceRecord[]) {
  const seen = new Map<number, number>();
  return timetable
    .filter((entry) => entry.weekday === weekdayOf(date))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .map((entry) => {
      const slot = (seen.get(entry.subjectId) ?? 0) + 1;
      seen.set(entry.subjectId, slot);
      const record = records.find((r) => r.date === date && r.subjectId === entry.subjectId && r.slot === slot);
      return { entry, slot, record };
    });
}

export function overall(subjects: Subject[]) {
  const attended = subjects.reduce((sum, s) => sum + s.attended, 0);
  const conducted = subjects.reduce((sum, s) => sum + s.conducted, 0);
  const tracked = subjects.filter((s) => s.conducted > 0);
  return {
    attended,
    conducted,
    percentage: conducted ? (attended / conducted) * 100 : null,
    tracked: tracked.length,
    eligible: tracked.filter((s) => s.stats.status !== 'below').length,
  };
}

/** Lowest margin over the mandatory 75% requirement first. */
const margin = (s: Subject) => (s.stats.percentage ?? 100) - REQUIRED_THRESHOLD;

export function smartTip(subjects: Subject[], unmarkedToday: number): string {
  if (!subjects.length) return 'Add your first subject to start tracking attendance.';
  const sorted = [...subjects].sort((a, b) => margin(a) - margin(b));

  const below = sorted.find((s) => s.stats.status === 'below');
  if (below) {
    const n = below.stats.mustAttend;
    return `Attend the next ${n} ${below.name} ${classWord(n)} to get back to ${REQUIRED_THRESHOLD}%.`;
  }
  if (unmarkedToday) return `You have ${unmarkedToday} unmarked ${classWord(unmarkedToday)} today.`;

  const tight = sorted.find((s) => s.stats.status === 'limit');
  if (tight) return `Don't miss the next ${tight.name} class. You have no absences to spare.`;

  const first = sorted.find((s) => s.stats.status === 'safe');
  if (!first) return 'Mark your first class to see how many you can afford to miss.';
  return `${first.name} is your closest to the limit: you can miss ${first.stats.canMiss} more ${classWord(first.stats.canMiss)}.`;
}

/** Attendance recorded in each month, plus the running figure up to that month. */
export function monthlyTrend(records: AttendanceRecord[]) {
  const months = new Map<string, { present: number; total: number }>();
  for (const { date, status } of records) {
    if (status === 'cancelled') continue;
    const month = months.get(date.slice(0, 7)) ?? { present: 0, total: 0 };
    month.total += 1;
    if (status === 'present') month.present += 1;
    months.set(date.slice(0, 7), month);
  }

  let present = 0;
  let total = 0;
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, counts]) => {
      present += counts.present;
      total += counts.total;
      return {
        month,
        attendance: Math.round((counts.present / counts.total) * 1000) / 10,
        cumulative: Math.round((present / total) * 1000) / 10,
        ...counts,
      };
    });
}

/** Returns today's current or next upcoming unmarked timetable slot. */
export function nextUpcomingClass(
  date: string,
  timetable: TimetableEntry[],
  records: AttendanceRecord[],
  nowMinutes?: number,
) {
  const current =
    nowMinutes ?? (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })();
  const toMinutes = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const schedule = scheduleFor(date, timetable, records);
  const ongoing = schedule.find(
    (item) => !item.record && toMinutes(item.entry.startTime) <= current && toMinutes(item.entry.endTime) > current,
  );
  if (ongoing) return { ...ongoing, ongoing: true, minutesUntil: 0 };
  const next = schedule.find((item) => !item.record && toMinutes(item.entry.startTime) > current);
  if (!next) return null;
  return { ...next, ongoing: false, minutesUntil: toMinutes(next.entry.startTime) - current };
}
