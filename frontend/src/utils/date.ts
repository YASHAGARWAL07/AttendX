// Dates are 'YYYY-MM-DD' strings in the student's local time.
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const fromISO = (iso: string) => new Date(`${iso}T00:00:00`);

/** 1 = Monday ... 7 = Sunday */
export const weekdayOf = (iso: string) => fromISO(iso).getDay() || 7;

export const formatDate = (iso: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  fromISO(iso).toLocaleDateString('en-IN', options);

export const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n <= 3 ? n : 0]}`;
