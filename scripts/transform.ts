// Pure transforms from Open-Meteo responses to our snapshot format. Unit-tested.
import { SUNNY_SHARE, type OddsDay } from '../src/lib/longrange';
import type { ResortWeather } from '../src/lib/types';

export const PAST_DAYS = 7;
export const FORECAST_DAYS = 16;

const n = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** Local "YYYY-MM-DDTHH:00" for a UTC instant and an offset in seconds. */
export function localHour(nowMs: number, offsetSec: number): string {
  return new Date(nowMs + offsetSec * 1000).toISOString().slice(0, 13) + ':00';
}

export function toResortWeather(fc: any, nowMs: number): ResortWeather {
  const dates: string[] = fc.daily.time;
  const todayIndex = Math.min(PAST_DAYS, dates.length - 1);
  // Snow depth: latest non-null hourly value at or before the current local hour (meters -> cm).
  let depthCm: number | null = null;
  const times: string[] = fc.hourly?.time ?? [];
  const depth: unknown[] = fc.hourly?.snow_depth ?? [];
  const nowLocal = localHour(nowMs, fc.utc_offset_seconds ?? 0);
  let idx = times.findIndex((t) => t >= nowLocal);
  if (idx === -1) idx = times.length - 1;
  for (let i = idx; i >= 0; i--) {
    const v = n(depth[i]);
    if (v != null) {
      depthCm = Math.round(v * 1000) / 10;
      break;
    }
  }
  return {
    dates,
    todayIndex,
    snowCm: (fc.daily.snowfall_sum as unknown[]).map(n),
    tmaxC: (fc.daily.temperature_2m_max as unknown[]).map(n),
    rainMm: ((fc.daily.rain_sum ?? []) as unknown[]).map(n),
    tminC: ((fc.daily.temperature_2m_min ?? []) as unknown[]).map(n),
    sunPct: ((fc.daily.sunshine_duration ?? []) as unknown[]).map((x, i) => {
      const sun = n(x), light = n(fc.daily.daylight_duration?.[i]);
      return sun == null || !light ? null : Math.min(100, Math.round((sun / light) * 100));
    }),
    depthCm,
    seasonCm: null,
  };
}

/** Season start for a local date, or null in the off season. North: Nov 1, null in Jun-Oct. South: May 1, null in Dec-Apr. */
export function seasonStart(today: string, south = false): string | null {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  if (south) return m >= 5 && m <= 11 ? `${y}-05-01` : null;
  if (m >= 11) return `${y}-11-01`;
  if (m <= 5) return `${y - 1}-11-01`;
  return null;
}

const sum = (xs: unknown[]) => xs.reduce<number>((a, x) => a + (n(x) ?? 0), 0);

/** Season-to-date = archive total up to the day before the forecast's past window + past days in the forecast. */
export function seasonTotal(archiveDaily: unknown[] | null, w: ResortWeather, start: string): number {
  const pastFromForecast = w.dates.slice(0, w.todayIndex).reduce((a, d, i) => (d >= start ? a + (n(w.snowCm[i]) ?? 0) : a), 0);
  return Math.round((sum(archiveDaily ?? []) + pastFromForecast) * 10) / 10;
}

/** Monthly means (index 0 = Jan) from archive daily series covering several winters (Nov-Apr, or May-Oct in the south). */
export function monthlyMeans(times: string[], snow: unknown[], seasons: number): number[] {
  const totals = new Array(12).fill(0);
  times.forEach((t, i) => {
    totals[Number(t.slice(5, 7)) - 1] += n(snow[i]) ?? 0;
  });
  return totals.map((x) => Math.round((x / seasons) * 10) / 10);
}

/** Every run's values for one variable: "name" is the control run and "name_member01" onward are the others. */
const runsOf = (daily: Record<string, unknown[]>, name: string): Map<string, unknown[]> =>
  new Map(Object.keys(daily).flatMap((k) => (k === name || k.startsWith(`${name}_member`) ? [[k.slice(name.length), daily[k]] as const] : [])));

/** Round shares to whole percents that still add up to 100. */
export function percents(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  const raw = counts.map((c) => (c / total) * 100);
  const out = raw.map(Math.floor);
  const order = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0, left = 100 - out.reduce((a, b) => a + b, 0); k < left; k++) out[order[k][1]]++;
  return out;
}

/** Seconds from sunrise to sunset, from the latitude and date (good to a few minutes). */
export function daylightSec(lat: number, date: string): number {
  const day = (Date.parse(date) - Date.parse(`${date.slice(0, 4)}-01-01`)) / 864e5 + 1;
  const rad = Math.PI / 180;
  const tilt = -23.44 * rad * Math.cos((2 * Math.PI * (day + 10)) / 365.25);
  const x = -Math.tan(lat * rad) * Math.tan(tilt);
  return (Math.acos(Math.min(1, Math.max(-1, x))) / Math.PI) * 86400;
}

/** Fewer runs than this is not enough to count odds from. */
export const MIN_RUNS = 30;

/**
 * Turn one location's ensemble response into odds per day. Each run's day counts once: snowy (1 cm or
 * more, or wet and at or below 1 C at mid-mountain, since the model's ground is lower than the
 * mountain), else rainy (1 mm or more), else sunny (sun for 60% of daylight, as in the daily
 * forecast), else cloudy or mixed. Cloud cover can't stand in for sunshine: thin high cloud counts
 * as fully covered, and 24-hour cloud calls most sunny days cloudy.
 */
export function toOdds(res: any, lat: number): OddsDay[] {
  const daily = (res?.daily ?? {}) as Record<string, unknown[]>;
  const snow = runsOf(daily, 'snowfall_sum');
  const wet = runsOf(daily, 'precipitation_sum');
  const sunshine = runsOf((res?.hourly ?? {}) as Record<string, unknown[]>, 'sunshine_duration');
  const steps = new Map<string, number[]>(); // date -> positions of its 6-hour steps
  ((res?.hourly?.time ?? []) as string[]).forEach((t, i) => steps.set(t.slice(0, 10), [...(steps.get(t.slice(0, 10)) ?? []), i]));
  const high = runsOf(daily, 'temperature_2m_max');
  const out: OddsDay[] = [];
  ((daily.time ?? []) as string[]).forEach((date, i) => {
    const c = [0, 0, 0, 0]; // snow, rain, sun, cloud
    const highs: number[] = [];
    const light = daylightSec(lat, date);
    for (const [run, vals] of snow) {
      const s = n(vals[i]), p = n(wet.get(run)?.[i]), t = n(high.get(run)?.[i]);
      if (s == null || p == null || t == null) continue;
      const parts = (steps.get(date) ?? []).map((k) => n(sunshine.get(run)?.[k]));
      if (!parts.length || parts.includes(null)) continue;
      const sunny = sum(parts) >= SUNNY_SHARE * light;
      highs.push(t);
      c[s >= 1 || (p >= 1 && t <= 1) ? 0 : p >= 1 ? 1 : sunny ? 2 : 3]++;
    }
    if (highs.length < MIN_RUNS) return;
    highs.sort((a, b) => a - b);
    const at = (q: number) => Math.round(highs[Math.round(q * (highs.length - 1))] * 10) / 10;
    const [sn, ra, su, cl] = percents(c);
    out.push({ date, snow: sn, rain: ra, sun: su, cloud: cl, hiC: [at(0.1), at(0.9)] });
  });
  return out;
}
