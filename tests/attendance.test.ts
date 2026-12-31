import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  absencesAllowed,
  classesToRecover,
  formatPercentage,
  getStats,
  percentage,
  planRemaining,
  project,
  REQUIRED_THRESHOLD,
} from '../shared/attendance.js';

describe('attendance calculations (fixed 75% rule)', () => {
  it('fixes the required threshold at 75%', () => {
    assert.equal(REQUIRED_THRESHOLD, 75);
  });

  it('handles zero classes', () => {
    assert.equal(percentage(0, 0), null);
    assert.deepEqual(getStats(0, 0), { percentage: null, canMiss: 0, mustAttend: 0, status: 'no-data' });
  });

  it('matches all required boundary cases', () => {
    assert.deepEqual(getStats(15, 20), { percentage: 75, canMiss: 0, mustAttend: 0, status: 'limit' });
    assert.deepEqual(getStats(14, 20), { percentage: 70, canMiss: 0, mustAttend: 4, status: 'below' });
    assert.deepEqual(getStats(16, 20), { percentage: 80, canMiss: 1, mustAttend: 0, status: 'safe' });
    assert.deepEqual(getStats(0, 0), { percentage: null, canMiss: 0, mustAttend: 0, status: 'no-data' });
    assert.deepEqual(getStats(30, 40), { percentage: 75, canMiss: 0, mustAttend: 0, status: 'limit' });
    assert.deepEqual(getStats(29, 40), { percentage: 72.5, canMiss: 0, mustAttend: 4, status: 'below' });
  });

  it('treats exactly 75% as eligible with nothing to spare', () => {
    assert.deepEqual(getStats(3, 4), { percentage: 75, canMiss: 0, mustAttend: 0, status: 'limit' });
  });

  it('works out recovery below 75%', () => {
    const stats = getStats(5, 10);
    assert.equal(stats.status, 'below');
    assert.equal(stats.canMiss, 0);
    assert.equal(stats.mustAttend, 10);
    assert.equal(percentage(15, 20), 75);
  });

  it('works out the absence allowance', () => {
    assert.equal(absencesAllowed(20, 20), 6);
    assert.equal(absencesAllowed(9, 10), 2);
    assert.equal(absencesAllowed(1, 10), 0);
  });

  it('agrees with the definitions for every small case', () => {
    for (let c = 1; c <= 120; c++) {
      for (let a = 0; a <= c; a++) {
        const meets = (x: number, y: number) => 100 * x >= 75 * y;
        const miss = absencesAllowed(a, c);
        if (meets(a, c)) assert.ok(meets(a, c + miss) && !meets(a, c + miss + 1));
        else assert.equal(miss, 0);
        const n = classesToRecover(a, c);
        assert.ok(meets(a + n, c + n) && (n === 0 || !meets(a + n - 1, c + n - 1)));
      }
    }
  });

  it('projects future classes', () => {
    assert.deepEqual(project(8, 10, { miss: 2 }), { attended: 8, conducted: 12 });
    assert.deepEqual(project(8, 10, { attend: 2 }), { attended: 10, conducted: 12 });
  });

  it('rejects invalid input', () => {
    for (const [a, c] of [[-1, 4], [5, 4], [1.5, 4], [Number.NaN, 4]]) {
      assert.throws(() => getStats(a, c), RangeError);
    }
    assert.throws(() => project(1, 2, { miss: -1 }), RangeError);
  });

  it('never rounds a shortfall up to 75%', () => {
    assert.equal(formatPercentage(74.99), '74.9%');
    assert.equal(formatPercentage(75), '75%');
    assert.equal(formatPercentage(null), '—');
  });

  it('plans how many classes can be missed when remaining classes are known', () => {
    assert.deepEqual(
      planRemaining(10, 12, 20),
      { remaining: 20, finalTotal: 32, mustAttend: 14, canMiss: 6, achievable: true, bestPercentage: (30 / 32) * 100 },
    );
    assert.deepEqual(
      planRemaining(0, 0, 40),
      { remaining: 40, finalTotal: 40, mustAttend: 30, canMiss: 10, achievable: true, bestPercentage: 100 },
    );
    const impossible = planRemaining(5, 20, 10);
    assert.equal(impossible.achievable, false);
    assert.equal(impossible.canMiss, 0);
    assert.equal(impossible.mustAttend, 18);
    assert.equal(impossible.bestPercentage, 50);
  });
});
