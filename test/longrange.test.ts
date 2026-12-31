import { describe, expect, it } from 'vitest';
import { makeFixture, makeLongRangeFixture } from '../scripts/fixture';
import { percents, daylightSec, toOdds, toResortWeather } from '../scripts/transform';
import { monthForecast, skyOf } from '../src/lib/longrange';

/** Ensemble response with `n` runs; each run's day is [snow cm, precip mm, hours of sun, high C]. */
function ensemble(runs: number[][]) {
  const daily: Record<string, unknown[]> = { time: ['2027-01-20'] };
  const hourly: Record<string, unknown[]> = { time: ['2027-01-20T01:00', '2027-01-20T07:00', '2027-01-20T13:00', '2027-01-20T19:00'] };
  runs.forEach((v, i) => {
    const tail = i ? `_member${String(i).padStart(2, '0')}` : '';
    daily[`snowfall_sum${tail}`] = [v[0]];
    daily[`precipitation_sum${tail}`] = [v[1]];
    daily[`temperature_2m_max${tail}`] = [v[3]];
    hourly[`sunshine_duration${tail}`] = [0, v[2] * 1800, v[2] * 1800, 0];
  });
  return { daily, hourly };
}
const times = (n: number, v: number[]) => Array.from({ length: n }, () => v);

describe('long-range odds', () => {
  it('counts each run once as snowy, rainy, sunny or cloudy', () => {
    const [d] = toOdds(ensemble([
      ...times(16, [5, 6, 8, -4]), // snow
      ...times(4, [0, 3, 0, -2]), // wet and cold up high: snow
      ...times(10, [0, 3, 0, 5]), // rain
      ...times(10, [0, 0, 7, -1]), // sun
      ...times(10, [0, 0, 4, -1]), // cloud
    ]), 43);
    expect(d).toMatchObject({ date: '2027-01-20', snow: 40, rain: 20, sun: 20, cloud: 20 });
    expect(d.hiC).toEqual([-4, 5]);
  });

  it('gives no odds from too few runs or missing values', () => {
    expect(toOdds(ensemble(times(10, [0, 0, 0, 0])), 43)).toEqual([]);
    expect(toOdds({}, 43)).toEqual([]);
  });

  it('knows how long the day is in both hemispheres', () => {
    expect(daylightSec(40, '2027-03-20') / 3600).toBeCloseTo(12, 0);
    expect(daylightSec(43, '2026-12-21') / 3600).toBeCloseTo(9, 0);
    expect(daylightSec(-33, '2026-12-21') / 3600).toBeCloseTo(14.2, 0);
  });

  it('rounds shares so they add up to 100', () => {
    expect(percents([1, 1, 1, 0]).reduce((a, b) => a + b)).toBe(100);
    expect(percents([0, 0])).toEqual([0, 0]);
  });
});

describe('30-day forecast', () => {
  const today = new Date().toISOString().slice(0, 10);
  const { snap } = makeFixture(today);
  const store = makeLongRangeFixture(today);

  it('is 10 daily days followed by 20 days of odds with no gap or overlap', () => {
    const m = monthForecast(snap.resorts.stratton, store, 'stratton');
    const dates = [...m.days, ...m.odds].map((d) => d.date);
    expect([m.days.length, m.odds.length]).toEqual([10, 20]);
    expect(dates[0]).toBe(today);
    dates.slice(1).forEach((d, i) => expect(Date.parse(d) - Date.parse(dates[i])).toBe(864e5));
  });

  it('leaves out odds that are missing or old', () => {
    expect(monthForecast(snap.resorts.stratton, null, 'stratton').odds).toEqual([]);
    expect(monthForecast(snap.resorts.stratton, store, 'stratton', Date.now() + 5 * 864e5)).toMatchObject({ odds: [], oddsUpdatedAt: null });
  });

  it('names the weather, with snow and rain before sun', () => {
    expect(skyOf(20, 0, 90).label).toBe('Heavy snow');
    expect(skyOf(1, 3, 0).label).toBe('Snow and rain');
    expect(skyOf(0.2, 3, 90).label).toBe('Rain');
    expect(skyOf(0, 0, 75).label).toBe('Sunny');
    expect(skyOf(0, 0, 40).label).toBe('Partly sunny');
    expect(skyOf(0, 0, 5).label).toBe('Cloudy');
    expect(skyOf(0, 0, null).label).toBe('Dry');
  });

  it('reads sunshine as a share of daylight', () => {
    const w = toResortWeather({ daily: { time: ['2027-01-10', '2027-01-11'], snowfall_sum: [0, 0], temperature_2m_max: [1, 1], temperature_2m_min: [-5, -6], sunshine_duration: [18000, null], daylight_duration: [36000, 36000] } }, 0);
    expect(w.sunPct).toEqual([50, null]);
    expect(w.tminC).toEqual([-5, -6]);
  });
});
