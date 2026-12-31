import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dayMarks, monthlyTrend, nextUpcomingClass, scheduleFor, streak } from '../frontend/src/utils/insights';
import type { AttendanceRecord, TimetableEntry } from '../shared/types';

const record = (id: number, date: string, status: AttendanceRecord['status'], slot = 1): AttendanceRecord => ({
  id,
  subjectId: 1,
  date,
  slot,
  status,
});

describe('dashboard figures', () => {
  const records = [
    record(1, '2026-10-30', 'absent'),
    record(2, '2026-11-02', 'present'),
    record(3, '2026-11-05', 'present'),
    record(4, '2026-11-05', 'present', 2),
  ];

  it('counts a streak across days without classes', () => {
    assert.equal(streak(records), 2);
    assert.equal(streak([...records, record(5, '2026-11-06', 'absent')]), 0);
    assert.equal(streak([]), 0);
  });

  it('marks mixed days', () => {
    const marks = dayMarks([...records, record(5, '2026-11-02', 'absent', 2)]);
    assert.equal(marks.get('2026-11-02'), 'mixed');
    assert.equal(marks.get('2026-11-05'), 'present');
  });

  it('matches repeat classes on one day by their order', () => {
    const entry = (id: number, startTime: string): TimetableEntry => ({
      id,
      subjectId: 1,
      weekday: 4,
      startTime,
      endTime: '23:00',
      room: '',
    });
    // 2026-11-05 is a Thursday
    const [first, second] = scheduleFor('2026-11-05', [entry(2, '14:00'), entry(1, '09:00')], records);
    assert.equal(first.record?.id, 3);
    assert.equal(second.record?.id, 4);
  });

  it('groups attendance by month', () => {
    const trend = monthlyTrend(records);
    assert.deepEqual(trend.map((m) => [m.month, m.attendance, m.cumulative]), [
      ['2026-10', 0, 0],
      ['2026-11', 100, 75],
    ]);
  });

  it('ignores cancelled classes in streaks and monthly trends', () => {
    const withCancelled = [...records, record(5, '2026-11-06', 'cancelled')];
    assert.equal(streak(withCancelled), 2);
    assert.equal(dayMarks(withCancelled).get('2026-11-06'), 'cancelled');
    assert.deepEqual(monthlyTrend(withCancelled).map((m) => m.total), [1, 3]);
  });

  it('finds the next upcoming unmarked class', () => {
    const entry = (id: number, startTime: string, endTime: string): TimetableEntry => ({
      id,
      subjectId: 1,
      weekday: 4,
      startTime,
      endTime,
      room: 'C-101',
    });
    const timetable = [entry(1, '09:00', '10:00'), entry(2, '11:00', '12:00')];
    const next = nextUpcomingClass('2026-11-05', timetable, [], 10 * 60 + 30);
    assert.equal(next?.entry.id, 2);
    assert.equal(next?.ongoing, false);
    assert.equal(next?.minutesUntil, 30);
  });
});
