import { describe, expect, it } from 'vitest';
import { localHour, monthlyMeans, seasonStart, seasonTotal, toResortWeather } from '../scripts/transform';

// Shape copied from the Open-Meteo forecast API (daily + hourly, timezone=auto).
const fc = {
  utc_offset_seconds: -25200,
  daily: {
    time: ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11'],
    snowfall_sum: [0, 1.4, 0, 0, 12.6, 3.5, 0, 0, 20.3],
    rain_sum: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    temperature_2m_max: [-3, -4.1, -2, -6, -8.4, -9, -1, 0.5, -7],
  },
  hourly: { time: ['2027-01-10T00:00', '2027-01-10T01:00', '2027-01-10T02:00'], snow_depth: [1.21, 1.2, null] },
};

describe('transform', () => {
  it('maps a forecast response to ResortWeather', () => {
    const now = Date.parse('2027-01-10T09:30:00Z'); // 02:30 local at UTC-7
    expect(localHour(now, -25200)).toBe('2027-01-10T02:00');
    const w = toResortWeather(fc, now);
    expect(w.todayIndex).toBe(7);
    expect(w.dates[w.todayIndex]).toBe('2027-01-10');
    expect(w.depthCm).toBe(120); // falls back to the last non-null value, meters to cm
    expect(w.snowCm[8]).toBe(20.3);
  });

  it('computes season start and totals', () => {
    expect(seasonStart('2027-01-10')).toBe('2026-11-01');
    expect(seasonStart('2026-12-12')).toBe('2026-11-01');
    expect(seasonStart('2026-08-01')).toBeNull();
    const w = toResortWeather(fc, Date.parse('2027-01-10T09:30:00Z'));
    expect(seasonTotal([10, 20, null], w, '2026-11-01')).toBe(30 + 17.5);
  });

  it('averages monthly totals over seasons', () => {
    const m = monthlyMeans(['2016-01-01', '2016-01-02', '2017-01-01', '2016-12-31'], [10, 10, 20, 5], 2);
    expect(m[0]).toBe(20);
    expect(m[11]).toBe(2.5);
  });
});
