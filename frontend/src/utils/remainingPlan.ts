const KEY = 'attendx_remaining_estimates';

function readAll(): Record<string, number> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getRemainingEstimate(subjectId: number): number | null {
  const val = readAll()[String(subjectId)];
  return typeof val === 'number' && Number.isInteger(val) && val > 0 ? val : null;
}

export function setRemainingEstimate(subjectId: number, value: number | null) {
  try {
    const all = readAll();
    if (value && value > 0) {
      all[String(subjectId)] = Math.min(500, Math.floor(value));
    } else {
      delete all[String(subjectId)];
    }
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}
