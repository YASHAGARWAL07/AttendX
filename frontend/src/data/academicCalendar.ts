// Reference academic & holiday calendar for CURAJ students.
// Dates reflect major Indian national/festival holidays; verify exact university circulars on curaj.ac.in.
export type EventCategory = 'holiday' | 'academic' | 'exam';

export interface CalendarEvent {
  date: string; // YYYY-MM-DD
  title: string;
  category: EventCategory;
  note?: string;
}

export const REFERENCE_HOLIDAYS: CalendarEvent[] = [
  // 2026
  { date: '2026-01-26', title: 'Republic Day', category: 'holiday' },
  { date: '2026-03-04', title: 'Holi', category: 'holiday' },
  { date: '2026-03-21', title: 'Id-ul-Fitr (tentative)', category: 'holiday' },
  { date: '2026-04-03', title: 'Good Friday', category: 'holiday' },
  { date: '2026-04-14', title: 'Dr. B.R. Ambedkar Jayanti', category: 'holiday' },
  { date: '2026-05-27', title: 'Id-ul-Zuha / Bakrid (tentative)', category: 'holiday' },
  { date: '2026-08-15', title: 'Independence Day', category: 'holiday' },
  { date: '2026-10-02', title: 'Gandhi Jayanti', category: 'holiday' },
  { date: '2026-10-20', title: 'Dussehra (Vijayadashami)', category: 'holiday' },
  { date: '2026-11-08', title: 'Diwali (Deepavali)', category: 'holiday' },
  { date: '2026-11-24', title: 'Guru Nanak Jayanti', category: 'holiday' },
  { date: '2026-12-25', title: 'Christmas Day', category: 'holiday' },
  // 2027
  { date: '2027-01-26', title: 'Republic Day', category: 'holiday' },
  { date: '2027-03-10', title: 'Id-ul-Fitr (tentative)', category: 'holiday' },
  { date: '2027-03-22', title: 'Holi', category: 'holiday' },
  { date: '2027-03-26', title: 'Good Friday', category: 'holiday' },
  { date: '2027-04-14', title: 'Dr. B.R. Ambedkar Jayanti', category: 'holiday' },
  { date: '2027-08-15', title: 'Independence Day', category: 'holiday' },
  { date: '2027-10-02', title: 'Gandhi Jayanti', category: 'holiday' },
  { date: '2027-10-10', title: 'Dussehra (Vijayadashami)', category: 'holiday' },
  { date: '2027-10-29', title: 'Diwali (Deepavali)', category: 'holiday' },
  { date: '2027-12-25', title: 'Christmas Day', category: 'holiday' },
];
