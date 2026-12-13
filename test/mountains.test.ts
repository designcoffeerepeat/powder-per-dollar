import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID } from '../src/data/resorts';
import { mountainRow, sumDays } from '../src/lib/mountains';
import type { ResortWeather } from '../src/lib/types';

const dates = Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
// Today is index 7 (Jan 8). 1 cm every past day, 2 cm today, a 15 cm storm on Jan 11, 3 cm other forecast days.
const snowCm = dates.map((d, i) => (i < 7 ? 1 : i === 7 ? 2 : d === '2027-01-11' ? 15 : 3));
const w: ResortWeather = { dates, todayIndex: 7, snowCm, tmaxC: dates.map(() => -5), rainMm: dates.map((_, i) => (i === 9 ? 4 : 0)), depthCm: 120.4, seasonCm: 200 };
const terrain = { liftsOpen: 5, liftsTotal: 10, trailsOpen: 30, trailsTotal: 120, open: true, reportedAt: null, url: 'x' };

describe('mountainRow', () => {
  it('sums snow windows around today', () => {
    expect(sumDays(w, -2, 0)).toBe(4);
    expect(sumDays(w, 1, 3)).toBe(3 + 3 + 15);
    expect(sumDays(w, 1, 30)).toBe(3 * 15 + 15); // clipped to the 16 forecast days we have
  });
  it('builds the row', () => {
    const row = mountainRow(RESORT_BY_ID.vail, w, Array(12).fill(100), terrain);
    expect(row).toMatchObject({ id: 'vail', regionLabel: 'Colorado', state: 'CO', pctOpen: 25, last24hCm: 2, last72hCm: 4, last7dCm: 8, next7dCm: 33, depthCm: 120, rainNext7d: true });
    expect(row.storm).toEqual({ date: '2027-01-11', cm: 15 });
    expect(row.pctOfNormal).toBe(89); // 200 cm vs about 225 cm normal from Nov 1 at 100 cm a month
  });
  it('handles missing data and closed resorts', () => {
    const row = mountainRow(RESORT_BY_ID.vail, undefined, undefined, { ...terrain, open: false });
    expect(row).toMatchObject({ pctOpen: null, last72hCm: null, next7dCm: null, storm: null, pctOfNormal: null });
  });
});
