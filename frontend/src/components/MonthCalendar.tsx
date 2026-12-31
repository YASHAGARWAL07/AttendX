import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import type { AttendanceRecord } from '../types';
import { formatDate, fromISO, toISO, today, WEEKDAYS } from '../utils/date';
import { dayMarks } from '../utils/insights';

const LABELS = { present: 'all present', absent: 'all absent', mixed: 'partly absent', cancelled: 'cancelled / holiday' };

interface Props {
  records: AttendanceRecord[];
  selected?: string;
  onSelect: (date: string) => void;
}

export default function MonthCalendar({ records, selected, onSelect }: Props) {
  const [month, setMonth] = useState(() => {
    const start = fromISO(selected ?? today());
    return new Date(start.getFullYear(), start.getMonth(), 1);
  });
  const marks = dayMarks(records);
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

  const blanks = (month.getDay() + 6) % 7;
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length }, (_, i) => toISO(new Date(month.getFullYear(), month.getMonth(), i + 1)));

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="icon-button" onClick={() => shift(-1)} aria-label="Previous month">
          <ChevronLeft size={18} />
        </button>
        <strong>{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" className="icon-button" onClick={() => shift(1)} aria-label="Next month">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS.map((day) => (
          <span key={day} className="weekday" aria-hidden="true">{day[0]}</span>
        ))}
        {Array.from({ length: blanks }, (_, i) => <span key={i} />)}
        {days.map((date) => {
          const mark = marks.get(date);
          return (
            <button
              key={date}
              type="button"
              className={['day', mark, date === today() && 'today', date === selected && 'selected'].filter(Boolean).join(' ')}
              onClick={() => onSelect(date)}
              aria-label={`${formatDate(date)}: ${mark ? LABELS[mark] : 'no classes recorded'}`}
              aria-pressed={date === selected}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="legend">
        <span className="present">Present</span>
        <span className="absent">Absent</span>
        <span className="mixed">Both</span>
        <span className="cancelled">Holiday</span>
        <span className="none">No class</span>
      </div>
    </div>
  );
}
