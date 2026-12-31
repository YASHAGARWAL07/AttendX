import { readOnboardingPrefs } from '../components/ImportSubjectsModal';

/**
 * Resolves the active semester label strictly from the student's saved semester
 * in the database, or the program/semester they selected during account creation.
 */
export function resolveSemesterLabel(
  semesterName: string,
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
  return { name: semesterName || 'Current semester', autoFilled: false };
}
