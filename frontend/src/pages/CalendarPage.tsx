import { useSearchParams } from 'react-router-dom';
import AcademicEventsCard from '../components/AcademicEventsCard';
import DaySchedule from '../components/DaySchedule';
import MarkButtons from '../components/MarkButtons';
import MonthCalendar from '../components/MonthCalendar';
import PageHeader from '../components/PageHeader';
import RecordList from '../components/RecordList';
import { useData } from '../context/DataContext';
import { formatDate, today } from '../utils/date';

export default function CalendarPage() {
  const { subjects, records, semester } = useData();
  const [params, setParams] = useSearchParams();
  const requested = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested)) ? requested : today();
  const isFuture = date > today();
  const { startDate, endDate } = semester;
  const inSemester = !(startDate && date < startDate) && !(endDate && date > endDate);

  return (
    <>
      <PageHeader
        title="Attendance Calendar"
        subtitle="Tap any date on the calendar to quickly mark or update attendance for that day."
      />
      <div className="split">
        <section className="card big-calendar">
          <MonthCalendar records={records} selected={date} onSelect={(d) => setParams({ date: d }, { replace: true })} />
          <p className="muted" style={{ marginTop: '0.75rem', fontSize: '0.88rem' }}>
            Tip: Tap any past or current date to mark or update subjects directly. Future dates cannot be marked in advance.
          </p>
        </section>
        <section className="card">
          <h2>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <h3>Recorded</h3>
          <RecordList records={records.filter((r) => r.date === date)} showDate={false} />
          {isFuture ? (
            <p className="muted">You can&apos;t mark attendance in advance for future dates.</p>
          ) : (
            <>
              <h3>Timetable</h3>
              <DaySchedule date={date} />
              {!inSemester && (
                <p className="muted">This date is outside your current semester dates, so attendance cannot be marked here.</p>
              )}
              {subjects.length > 0 && inSemester && (
                <>
                  <h3>Quick mark any subject</h3>
                  <ul className="list">
                    {subjects.map((subject) => {
                      const dayRecords = records.filter((r) => r.subjectId === subject.id && r.date === date);
                      const firstRecord = dayRecords.find((r) => r.slot === 1) ?? dayRecords[0];
                      const slot = firstRecord?.slot ?? 1;
                      return (
                        <li key={subject.id}>
                          <div>
                            <strong>{subject.name}</strong>
                            {dayRecords.length > 1 && (
                              <small className="muted">{dayRecords.length} classes recorded</small>
                            )}
                          </div>
                          <MarkButtons
                            subjectId={subject.id}
                            date={date}
                            slot={slot}
                            record={firstRecord}
                            label={subject.name}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      </div>
      <AcademicEventsCard onSelectDate={(d) => setParams({ date: d }, { replace: true })} />
    </>
  );
}
