import { useSearchParams } from 'react-router-dom';
import AcademicEventsCard from '../components/AcademicEventsCard';
import DaySchedule from '../components/DaySchedule';
import MonthCalendar from '../components/MonthCalendar';
import PageHeader from '../components/PageHeader';
import RecordList from '../components/RecordList';
import { useData } from '../context/DataContext';
import { formatDate, today } from '../utils/date';

export default function CalendarPage() {
  const { records } = useData();
  const [params, setParams] = useSearchParams();
  const requested = params.get('date') ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested)) ? requested : today();

  return (
    <>
      <PageHeader title="Attendance Calendar" subtitle="Pick a date to see or update that day." />
      <div className="split">
        <section className="card big-calendar">
          <MonthCalendar records={records} selected={date} onSelect={(d) => setParams({ date: d }, { replace: true })} />
        </section>
        <section className="card">
          <h2>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
          <h3>Recorded</h3>
          <RecordList records={records.filter((r) => r.date === date)} showDate={false} />
          {date <= today() ? (
            <>
              <h3>Timetable</h3>
              <DaySchedule date={date} />
            </>
          ) : (
            <p className="muted">You can&apos;t mark attendance in advance for future dates.</p>
          )}
        </section>
      </div>
      <AcademicEventsCard onSelectDate={(d) => setParams({ date: d }, { replace: true })} />
    </>
  );
}
