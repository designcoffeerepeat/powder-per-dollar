import { describe, expect, it } from 'vitest';
import { checkBase, leadWeight, normalToDate, snowScore } from '../src/lib/snow';
import type { ResortWeather } from '../src/lib/types';
import { addDays } from '../src/lib/dates';

const TODAY = '2027-01-10';
function weather(over: Partial<ResortWeather> = {}): ResortWeather {
  const dates = Array.from({ length: 23 }, (_, i) => addDays(TODAY, i - 7));
  return { dates, todayIndex: 7, snowCm: dates.map(() => 0), tmaxC: dates.map(() => -5), rainMm: dates.map(() => 0), depthCm: 150, seasonCm: 300, ...over };
}
const flatClimo = [100, 100, 100, 100, 0, 0, 0, 0, 0, 0, 100, 100]; // 100 cm a month Nov-Apr

describe('snowScore', () => {
  it('caps Now at 100 for 30 cm in 72 h on a 150 cm base', () => {
    const w = weather();
    w.snowCm[5] = 10; w.snowCm[6] = 10; w.snowCm[7] = 10;
    expect(snowScore(w, addDays(TODAY, 2), 4, flatClimo, 0).now).toBe(100);
  });

  it('gives 0 forecast for a dry trip and 100 for 50 cm on near days', () => {
    const dry = snowScore(weather(), addDays(TODAY, 2), 4, flatClimo, 0);
    expect(dry.forecast).toBe(0);
    const w = weather();
    w.snowCm[9] = 25; w.snowCm[10] = 25; // arrival day and the day after
    const wet = snowScore(w, addDays(TODAY, 2), 4, flatClimo, 0);
    expect(wet.forecast).toBe(100);
    expect(wet.details.mode).toBe('near');
    expect(wet.weights).toEqual([0.45, 0.4, 0.15]);
  });

  it('counts snow falling up to 2 days before arrival', () => {
    const w = weather();
    w.snowCm[7 + 8] = 50; // 2 days before an arrival 10 days out
    const s = snowScore(w, addDays(TODAY, 10), 3, flatClimo, 0);
    expect(s.details.tripSnowCm).toBe(50);
    expect(s.forecast).toBe(70); // weight 0.7 for days 6-10 ahead
  });

  it('applies a rain penalty', () => {
    const w = weather();
    w.snowCm[9] = 50; w.rainMm![10] = 5;
    const s = snowScore(w, addDays(TODAY, 2), 4, flatClimo, 0);
    expect(s.details.rainRisk).toBe(true);
    expect(s.forecast).toBe(85);
  });

  it('switches to season-only weights beyond the forecast', () => {
    const s = snowScore(weather(), addDays(TODAY, 30), 4, flatClimo, 0);
    expect(s.forecast).toBeNull();
    expect(s.details.mode).toBe('far');
    expect(s.weights).toEqual([0.1, 0, 0.9]);
  });

  it('computes percent of normal from monthly climatology', () => {
    // Nov 1 to Jan 10 = 30 + 31 + 10 days at ~100 cm/month
    const normal = normalToDate(flatClimo, TODAY);
    expect(normal).toBeCloseTo(100 + 100 + (100 * 10) / 31, 5);
    const s = snowScore(weather({ seasonCm: normal * 1.5 }), addDays(TODAY, 2), 4, flatClimo, 0);
    expect(s.details.pctOfNormal).toBe(150);
    expect(s.season).toBe(100);
  });

  it('weights lead time', () => {
    expect([1, 5, 6, 10, 11, 16].map(leadWeight)).toEqual([1, 1, 0.7, 0.7, 0.4, 0.4]);
  });
});

describe('checkBase', () => {
  const at = '2026-12-31T22:00:00Z';
  const snap = (depthCm: number | null) => ({ generatedAt: at, resorts: { vail: weather({ depthCm }) } }) as never;
  const lifts = (o: object) => ({ checkedAt: at, source: '', resorts: { vail: { open: true, trailsOpen: 197, trailsTotal: 277, reportedAt: at, ...o } } }) as never;
  const depth = (d: number | null, o: object) => checkBase(snap(d), lifts(o)).resorts.vail.depthCm;
  it('drops a bare-ground base where the resort has trails open', () => expect(depth(0, {})).toBeNull());
  it('keeps a real depth', () => expect(depth(80, {})).toBe(80));
  it('keeps bare ground when closed, with nothing open, or on an old report', () => {
    expect(depth(0, { open: false })).toBe(0);
    expect(depth(0, { trailsOpen: 0 })).toBe(0);
    expect(depth(0, { reportedAt: '2026-12-01T00:00:00Z' })).toBe(0);
  });
});
