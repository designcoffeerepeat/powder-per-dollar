import { describe, expect, it } from 'vitest';
import { makeFixture } from '../scripts/fixture';
import { addDays } from '../src/lib/dates';
import { bestPick, parseWeeks, weekOf } from '../src/lib/pick';
import { rankTrips, type SearchParams } from '../src/lib/rank';

const TODAY = '2027-01-10'; // a Sunday
const { snap, climo } = makeFixture(TODAY);
const base: SearchParams = { origin: 'DEN', start: addDays(TODAY, 1), nights: 5, group: 2, pass: ['ikon'], budget: null, regions: [], noCar: false, priority: 'balanced', flex: 'exact', sort: 'value' };

describe('weeks', () => {
  it('snaps dates to the Sunday that starts their week', () => {
    expect(weekOf('2027-01-13')).toBe('2027-01-10');
    expect(weekOf('2027-01-10')).toBe('2027-01-10');
  });
  it('drops weeks with no arrival day left and dedupes', () => {
    expect(parseWeeks('2027-01-03,2027-01-17,2027-01-19,2027-01-10', TODAY)).toEqual(['2027-01-10', '2027-01-17']);
  });
  it('rejects junk', () => {
    expect(() => parseWeeks('soon', TODAY)).toThrow();
  });
});

describe('bestPick', () => {
  it('returns the best value trip across the chosen weeks, on the visitor pass', () => {
    const weeks = ['2027-01-10', '2027-01-17'];
    const res = bestPick(base, weeks, snap, climo);
    expect(res.best).not.toBeNull();
    const best = res.best!;
    expect(best.resort.passes).toContain('ikon');
    expect(best.start > TODAY && best.start <= '2027-01-23').toBe(true);
    expect(best.week).toBe(weekOf(best.start));
    expect(best.end).toBe(addDays(best.start, 5));
    expect(best.days).toHaveLength(5);
    expect(best.value).toBe(100);
    expect(best.links.some((l) => l.kind === 'hotel')).toBe(true);
    expect(res.runnersUp.length).toBe(2);
    for (const r of res.runnersUp) expect(r.raw).toBeLessThanOrEqual(best.raw);
    expect(new Set([best, ...res.runnersUp].map((r) => r.resort.id)).size).toBe(3);

    // Same answer as the full ranking run week by week.
    const byWeek = weeks.flatMap((w) => rankTrips({ ...base, start: addDays(w, 3), flex: 'plusminus3' }, snap, climo).filter((r) => !r.belowFloor));
    const top = byWeek.sort((a, b) => b.raw - a.raw)[0];
    expect(best.resort.id).toBe(top.resort.id);
    expect(best.start).toBe(top.start);
  });

  it('only arrives inside the chosen week', () => {
    const res = bestPick(base, ['2027-01-24'], snap, climo);
    expect(res.best!.start >= '2027-01-24' && res.best!.start <= '2027-01-30').toBe(true);
  });

  it('returns nothing for no weeks', () => {
    expect(bestPick(base, [], snap, climo).best).toBeNull();
  });
});
