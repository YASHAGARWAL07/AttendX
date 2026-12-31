import { Download, Printer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatPercentage, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import PageHeader from '../components/PageHeader';
import { EmptyState } from '../components/States';
import StatusBadge from '../components/StatusBadge';
import { useTheme } from '../components/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatDate } from '../utils/date';
import { exportAttendanceCsv, printAttendanceReport } from '../utils/exportReport';
import { monthlyTrend, overall } from '../utils/insights';

const monthLabel = (month: string) => formatDate(`${month}-01`, { month: 'short', year: '2-digit' });
const shorten = (name: string) => (name.length > 14 ? `${name.slice(0, 13)}…` : name);

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { theme } = useTheme();
  const { subjects, records, semester } = useData();
  const isDark = theme === 'dark';
  const barPrimary = isDark ? '#7aa4d6' : '#142B49';
  const accent = isDark ? '#f09c46' : '#E58B32';
  const gridColor = isDark ? '#25344a' : '#eee8dc';
  const tickColor = isDark ? '#9aa8bc' : '#667085';
  const tooltipStyle = {
    backgroundColor: isDark ? '#152236' : '#ffffff',
    borderColor: isDark ? '#2f415a' : '#ece6da',
    color: isDark ? '#eef2f6' : '#142b49',
    borderRadius: 10,
  };
  const tracked = subjects.filter((s) => s.conducted > 0);
  const total = overall(subjects);
  const trend = monthlyTrend(records);

  if (!tracked.length) {
    return (
      <EmptyState title="Nothing to analyse yet">
        <Link to="/tracker">Mark your first class</Link>
      </EmptyState>
    );
  }

  const comparison = tracked.map((s) => ({
    id: s.id,
    name: s.code || shorten(s.name),
    attendance: Math.floor(s.stats.percentage! * 10) / 10,
    below: s.stats.status === 'below',
  }));

  return (
    <>
      <PageHeader title="Analytics" subtitle={`${semester.name}: ${total.attended} of ${total.conducted} classes attended (${formatPercentage(total.percentage)} overall)`}>
        <button className="button no-print" onClick={() => exportAttendanceCsv(user!, semester, subjects, records)}>
          <Download size={15} /> Export CSV
        </button>
        <button className="button no-print" onClick={printAttendanceReport}>
          <Printer size={15} /> Print / PDF
        </button>
      </PageHeader>

      <section className="card">
        <h2>Subjects compared</h2>
        <p className="muted">Orange bars are below 75%. The dashed line marks the mandatory 75% requirement.</p>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={comparison} margin={{ left: -8 }}>
            <CartesianGrid vertical={false} stroke={gridColor} />
            <XAxis dataKey="name" tickLine={false} tick={{ fill: tickColor }} />
            <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: tickColor }} />
            <Tooltip formatter={(value) => `${value}%`} contentStyle={tooltipStyle} />
            <ReferenceLine y={REQUIRED_THRESHOLD} stroke={accent} strokeDasharray="5 4" />
            <Bar dataKey="attendance" name="Attendance" radius={[6, 6, 0, 0]} maxBarSize={48}>
              {comparison.map((s) => <Cell key={s.id} fill={s.below ? accent : barPrimary} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </section>

      {trend.length > 0 && (
        <section className="card">
          <h2>Monthly trend</h2>
          <p className="muted">Based on classes you marked. Starting counts have no dates, so they aren't included.</p>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ left: -8, right: 12 }}>
              <CartesianGrid vertical={false} stroke={gridColor} />
              <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} tick={{ fill: tickColor }} />
              <YAxis domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: tickColor }} />
              <Tooltip labelFormatter={(month) => monthLabel(String(month))} formatter={(value) => `${value}%`} contentStyle={tooltipStyle} />
              <Legend />
              <Line dataKey="attendance" name="That month" stroke={accent} strokeWidth={2} />
              <Line dataKey="cumulative" name="Semester so far" stroke={barPrimary} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </section>
      )}

      <section className="card">
        <h2>Semester performance</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Subject</th><th>Attended</th><th>Attendance</th><th>Required</th><th>Status</th></tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td><Link to={`/subjects/${s.id}`}>{s.name}</Link></td>
                  <td>{s.attended}/{s.conducted}</td>
                  <td>{formatPercentage(s.stats.percentage)}</td>
                  <td>{REQUIRED_THRESHOLD}%</td>
                  <td><StatusBadge status={s.stats.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Attendance history</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Month</th><th>Marked</th><th>Present</th><th>Absent</th></tr>
            </thead>
            <tbody>
              {[...trend].reverse().map((m) => (
                <tr key={m.month}>
                  <td>{monthLabel(m.month)}</td>
                  <td>{m.total}</td>
                  <td>{m.present}</td>
                  <td>{m.total - m.present}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link to="/tracker">View and correct every record</Link>
      </section>
    </>
  );
}
