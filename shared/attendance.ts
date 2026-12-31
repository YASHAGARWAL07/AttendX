// Attendance rules used by both the API and the web app.
// The minimum requirement is strictly fixed at 75% for every subject independently.
// Integer arithmetic ensures exact boundaries (e.g., 15/20 = 75%) are never lost to floating point rounding.

export const REQUIRED_THRESHOLD = 75;

export type Status = 'no-data' | 'safe' | 'limit' | 'below';

export interface AttendanceStats {
  percentage: number | null;
  canMiss: number;
  mustAttend: number;
  status: Status;
}

function assertCounts(attended: number, conducted: number) {
  const whole = (n: number) => Number.isInteger(n) && n >= 0;
  if (!whole(attended) || !whole(conducted) || attended > conducted) {
    throw new RangeError('Attended and conducted must be whole numbers with attended <= conducted');
  }
}

export function percentage(attended: number, conducted: number): number | null {
  assertCounts(attended, conducted);
  return conducted === 0 ? null : (attended / conducted) * 100;
}

/** floor(A / 0.75 - C), never negative. */
export function absencesAllowed(attended: number, conducted: number): number {
  assertCounts(attended, conducted);
  return Math.max(0, Math.floor((100 * attended - REQUIRED_THRESHOLD * conducted) / REQUIRED_THRESHOLD));
}

/** ceil((0.75 * C - A) / (1 - 0.75)) */
export function classesToRecover(attended: number, conducted: number): number {
  assertCounts(attended, conducted);
  const shortfall = REQUIRED_THRESHOLD * conducted - 100 * attended;
  if (shortfall <= 0) return 0;
  return Math.ceil(shortfall / (100 - REQUIRED_THRESHOLD));
}

export function getStats(attended: number, conducted: number): AttendanceStats {
  const canMiss = absencesAllowed(attended, conducted);
  const mustAttend = classesToRecover(attended, conducted);

  let status: Status = 'safe';
  if (conducted === 0) status = 'no-data';
  else if (100 * attended < REQUIRED_THRESHOLD * conducted) status = 'below';
  else if (canMiss === 0) status = 'limit';

  return { percentage: percentage(attended, conducted), canMiss, mustAttend, status };
}

/** Counts after attending `attend` more classes and missing `miss` more. */
export function project(attended: number, conducted: number, { attend = 0, miss = 0 }) {
  assertCounts(attended, conducted);
  assertCounts(attend, attend);
  assertCounts(miss, miss);
  return { attended: attended + attend, conducted: conducted + attend + miss };
}

export interface RemainingPlan {
  remaining: number;
  finalTotal: number;
  mustAttend: number;
  canMiss: number;
  achievable: boolean;
  bestPercentage: number | null;
}

/**
 * Given `remaining` more classes to be held in a subject, calculates how many
 * of them you must attend and how many you can safely miss to finish at >= 75%.
 */
export function planRemaining(attended: number, conducted: number, remaining: number): RemainingPlan {
  assertCounts(attended, conducted);
  assertCounts(remaining, remaining);
  const finalTotal = conducted + remaining;
  if (finalTotal === 0) {
    return { remaining: 0, finalTotal: 0, mustAttend: 0, canMiss: 0, achievable: true, bestPercentage: null };
  }
  const minFinalAttended = Math.floor((REQUIRED_THRESHOLD * finalTotal + 99) / 100);
  const mustAttend = Math.max(0, minFinalAttended - attended);
  const achievable = mustAttend <= remaining;
  const canMiss = achievable ? remaining - mustAttend : 0;
  const bestPercentage = ((attended + remaining) / finalTotal) * 100;
  return { remaining, finalTotal, mustAttend, canMiss, achievable, bestPercentage };
}

/** Rounds down, so 74.99% is never shown as 75%. */
export function formatPercentage(value: number | null): string {
  if (value === null) return '—';
  return `${Math.floor(value * 10 + 1e-9) / 10}%`;
}
