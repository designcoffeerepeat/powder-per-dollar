// The 30-day forecast on a mountain page. Days 1 to 10 are a normal daily forecast. Later days are
// odds counted from the 51 runs of ECMWF's extended-range ensemble (EC46), because no source can say
// what one single day three weeks out will be like.
import { addDays } from './dates';
import type { ResortWeather } from './types';

export const DAILY_DAYS = 10;
export const TOTAL_DAYS = 30;
/** A day is sunny when the sun is out for this share of daylight, in both parts of the forecast. */
export const SUNNY_SHARE = 0.6;
/** Older long-range data than this is left out rather than shown as current. */
const MAX_AGE_MS = 4 * 864e5;

/** One day of odds: percent of runs that are snowy, rainy, sunny, or cloudy or mixed (adds up to 100). */
export interface OddsDay {
  date: string;
  snow: number;
  rain: number;
  sun: number;
  cloud: number;
  hiC: [number, number] | null; // middle 80% of the runs' daily highs
}

/** Written once a day by scripts/longrange.ts. */
export interface LongRangeStore {
  generatedAt: string;
  source: string;
  resorts: Record<string, OddsDay[]>;
}

export type Sky = 'snow' | 'mixed' | 'rain' | 'sunny' | 'partly' | 'cloudy' | 'dry';

export interface ForecastDay {
  date: string;
  sky: Sky;
  label: string;
  snowCm: number | null;
  hiC: number | null;
  loC: number | null;
}

export interface MonthForecast {
  days: ForecastDay[];
  odds: OddsDay[];
  oddsUpdatedAt: string | null;
}

/** The day's weather in a word or two. Snow and rain win over sun, as they matter most to skiers. */
export function skyOf(snowCm: number | null, rainMm: number | null, sunPct: number | null): { sky: Sky; label: string } {
  const snow = snowCm ?? 0;
  const wet = (rainMm ?? 0) >= 2;
  if (snow >= 0.5) {
    if (wet) return { sky: 'mixed', label: 'Snow and rain' };
    return { sky: 'snow', label: snow >= 15 ? 'Heavy snow' : snow >= 5 ? 'Snow' : 'Light snow' };
  }
  if (wet) return { sky: 'rain', label: 'Rain' };
  if (sunPct == null) return { sky: 'dry', label: 'Dry' };
  if (sunPct >= SUNNY_SHARE * 100) return { sky: 'sunny', label: 'Sunny' };
  if (sunPct >= 30) return { sky: 'partly', label: 'Partly sunny' };
  return { sky: 'cloudy', label: 'Cloudy' };
}

export function monthForecast(w: ResortWeather, store: LongRangeStore | null, id: string, nowMs = Date.now()): MonthForecast {
  const today = w.dates[w.todayIndex];
  const days: ForecastDay[] = [];
  for (let i = w.todayIndex; i < Math.min(w.dates.length, w.todayIndex + DAILY_DAYS); i++) {
    if (w.snowCm[i] == null && w.tmaxC[i] == null) break;
    days.push({ date: w.dates[i], ...skyOf(w.snowCm[i], w.rainMm?.[i] ?? null, w.sunPct?.[i] ?? null), snowCm: w.snowCm[i], hiC: w.tmaxC[i], loC: w.tminC?.[i] ?? null });
  }
  const fresh = store && nowMs - Date.parse(store.generatedAt) < MAX_AGE_MS;
  const from = addDays(today, DAILY_DAYS);
  const to = addDays(today, TOTAL_DAYS - 1);
  const odds = fresh ? (store.resorts[id] ?? []).filter((d) => d.date >= from && d.date <= to) : [];
  return { days, odds, oddsUpdatedAt: odds.length ? store!.generatedAt : null };
}
