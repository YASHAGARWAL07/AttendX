// Client-side CSV and printable PDF attendance report export (zero external dependencies).
import { formatPercentage, REQUIRED_THRESHOLD } from '../../../shared/attendance';
import type { AttendanceRecord, Semester, Subject, User } from '../types';
import { overall } from './insights';

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on text cells.
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function exportAttendanceCsv(
  user: User,
  semester: Semester,
  subjects: Subject[],
  records: AttendanceRecord[],
) {
  const total = overall(subjects);
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]));

  const lines: string[] = [
    ['AttendX — CURAJ Attendance Report', semester.name].map(csvCell).join(','),
    ['Student', user.name, 'Enrollment', user.enrollment ?? '', 'Department', user.department ?? ''].map(csvCell).join(','),
    ['Mandatory Requirement', `${REQUIRED_THRESHOLD}% per subject independently`].map(csvCell).join(','),
    '',
    ['Subject', 'Code', 'Attended', 'Conducted', 'Attendance %', 'Required %', 'Status', 'Can Miss', 'Needed to Recover'].map(csvCell).join(','),
    ...subjects.map((s) =>
      [
        s.name,
        s.code,
        s.attended,
        s.conducted,
        formatPercentage(s.stats.percentage),
        `${REQUIRED_THRESHOLD}%`,
        s.stats.status === 'no-data' ? 'No data' : s.stats.status === 'below' ? 'Below 75%' : 'Eligible',
        s.stats.canMiss,
        s.stats.mustAttend,
      ]
        .map(csvCell)
        .join(','),
    ),
    '',
    ['Overall (supplementary only)', '', total.attended, total.conducted, formatPercentage(total.percentage), '', `${total.eligible}/${total.tracked} eligible`].map(csvCell).join(','),
    '',
    ['Date', 'Subject', 'Class Slot', 'Status'].map(csvCell).join(','),
    ...records.map((r) =>
      [r.date, subjectName.get(r.subjectId) ?? '', r.slot, r.status].map(csvCell).join(','),
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = semester.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'semester';
  a.href = url;
  a.download = `attendx-report-${slug}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function printAttendanceReport() {
  window.print();
}
