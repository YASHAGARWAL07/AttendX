// Everything about the active semester, shared by all signed-in pages.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ErrorState, Loader } from '../components/States';
import { api } from '../services/api';
import type { AttendanceRecord, Notification, Semester, Subject, TimetableEntry } from '../types';

interface Data {
  semesters: Semester[];
  semester: Semester;
  subjects: Subject[];
  records: AttendanceRecord[];
  timetable: TimetableEntry[];
  notifications: Notification[];
}

const DataContext = createContext<Data & { reload: () => Promise<void> }>(null!);
export const useData = () => useContext(DataContext);

async function fetchData(): Promise<Data> {
  const [semesters, subjects, records, timetable, notifications] = await Promise.all([
    api.get<Semester[]>('/semesters'),
    api.get<Subject[]>('/subjects'),
    api.get<AttendanceRecord[]>('/attendance'),
    api.get<TimetableEntry[]>('/timetable'),
    api.get<Notification[]>('/notifications'),
  ]);
  const semester = semesters.find((s) => s.isActive) ?? semesters[0];
  if (!semester) throw new Error('No active semester found. Please contact support or sign in again.');
  return { semesters, semester, subjects, records, timetable, notifications };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setData(await fetchData());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  if (!data) return error ? <ErrorState message={error} onRetry={reload} /> : <Loader />;
  return <DataContext.Provider value={{ ...data, reload }}>{children}</DataContext.Provider>;
}
