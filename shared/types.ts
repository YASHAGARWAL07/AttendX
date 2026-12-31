// Shapes returned by the API.
import type { AttendanceStats } from './attendance.js';

export type Mark = 'present' | 'absent' | 'cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  enrollment: string | null;
  department: string;
}

export interface Semester {
  id: number;
  name: string;
  startDate: string | null;
  endDate: string | null;
  isActive: boolean;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  teacher: string;
  priorAttended: number;
  priorConducted: number;
  attended: number;
  conducted: number;
  stats: AttendanceStats;
}

export interface AttendanceRecord {
  id: number;
  subjectId: number;
  date: string;
  /** Which class of that subject on that day: 1 for the first, 2 for the second... */
  slot: number;
  status: Mark;
}

export interface TimetableEntry {
  id: number;
  subjectId: number;
  /** 1 = Monday ... 7 = Sunday */
  weekday: number;
  startTime: string;
  endTime: string;
  room: string;
}

export interface Notification {
  id: number;
  subjectId: number;
  type: 'below' | 'limit' | 'recovered';
  message: string;
  isRead: boolean;
}
