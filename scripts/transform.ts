// Pure transforms from Open-Meteo responses to our snapshot format. Unit-tested.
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
