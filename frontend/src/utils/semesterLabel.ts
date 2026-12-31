import { readOnboardingPrefs } from '../components/ImportSubjectsModal';

const PROGRAM_CODES: Record<string, string> = {
  BT: 'B.Tech',
  MT: 'M.Tech',
  BV: 'B.Voc',
  BP: 'B.Pharm',
  IM: 'Integrated M.Sc.',
  MS: 'M.Sc.',
  MA: 'M.A.',
  MBA: 'MBA',
  BBA: 'BBA',
};

/**
 * Infers a readable program & current semester label from a CURAJ enrollment number
 * (e.g. `2024BTCSE020` → `B.Tech CSE · Semester 5`), using the Indian academic calendar.
 */
export function inferSemesterFromEnrollment(enrollment?: string | null): string {
  if (!enrollment) return '';
  const match = /^(\d{4})([A-Z]{2,3})([A-Z]{2,5})\d*$/.exec(enrollment.trim().toUpperCase());
  if (!match) return '';
  const admissionYear = Number(match[1]);
  const programCode = match[2];
  const branchCode = match[3];

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1–12
  if (admissionYear < 2015 || admissionYear > year) return '';

  const sem = month >= 7 ? (year - admissionYear) * 2 + 1 : (year - admissionYear) * 2;
  if (sem < 1 || sem > 12) return '';

  const program = PROGRAM_CODES[programCode] ?? programCode;
  return `${program} ${branchCode} · Semester ${sem}`.slice(0, 60);
}

/**
 * Resolves the active semester label from (1) saved DB name,
 * (2) signup preferences on this device, or (3) enrollment number.
 */
export function resolveSemesterLabel(
  semesterName: string,
  enrollment?: string | null,
): { name: string; autoFilled: boolean } {
  if (semesterName && semesterName !== 'Current semester') {
    return { name: semesterName, autoFilled: false };
  }
  const prefs = readOnboardingPrefs();
  const fromPrefs = [prefs.program, prefs.semester ? `Semester ${prefs.semester}` : '']
    .filter(Boolean)
    .join(' · ')
    .slice(0, 60);
  if (fromPrefs) {
    return { name: fromPrefs, autoFilled: true };
  }
  const fromEnrollment = inferSemesterFromEnrollment(enrollment);
  if (fromEnrollment) {
    return { name: fromEnrollment, autoFilled: true };
  }
  return { name: semesterName || 'Current semester', autoFilled: false };
}
