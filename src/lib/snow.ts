import type { LiftsSnapshot } from './lifts';
import type { Climatology, ResortWeather, Snapshot } from './types';
import { daysBetween, toDay, fromDay } from './dates';

export interface SnowParts {
  now: number; // 0-100
  forecast: number | null; // 0-100, null when trip is beyond the forecast
  season: number; // 0-100
  score: number; // blended 0-100
  weights: [number, number, number];
  details: {
    new72hCm: number;
    depthCm: number | null;
    tripSnowCm: number | null; // unweighted snowfall from 2 days before arrival to departure
    rainRisk: boolean;
    pctOfNormal: number | null;
    mode: 'near' | 'mid' | 'far';
  };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const num = (x: number | null | undefined) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

export const CAPS = { fresh72hCm: 30, baseCm: 150, tripCm: 50, pctOfNormal: 150, monthCm: 250 };

/** Weight given to forecast snow by lead time in days. */
export function leadWeight(lead: number): number {
  if (lead <= 5) return 1;
  if (lead <= 10) return 0.7;
  return 0.4;
}

/** Normal snowfall from the start of the snow year (Nov 1, or May 1 in the Southern Hemisphere) through `date`, from monthly means. */
export function normalToDate(monthly: number[], date: string, from: '11-01' | '05-01' = '11-01'): number {
  const d = toDay(date);
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const seasonStartYear = m >= (from === '11-01' ? 9 : 5) ? y : y - 1;
  let total = 0;
  let cursor = toDay(`${seasonStartYear}-${from}`);
  while (cursor <= d) {
    const iso = fromDay(cursor);
    const month = Number(iso.slice(5, 7));
    const yr = Number(iso.slice(0, 4));
    const daysInMonth = new Date(Date.UTC(yr, month, 0)).getUTCDate();
    total += num(monthly[month - 1]) / daysInMonth;
    cursor++;
  }
  return total;
}

/** Below this the model is saying "bare ground". */
const BARE_CM = 5;
const REPORT_FRESH_MS = 7 * 864e5;

/**
 * Drops the modeled base where the resort itself contradicts it. The model misses packed and man-made
 * snow, so it can read bare ground at a mountain with trails open. An unknown base (null) is shown as
 * such and counts as average in the score, like any resort without a reading.
 */
export function checkBase(snap: Snapshot, lifts: LiftsSnapshot | null): Snapshot {
  if (!lifts) return snap;
  const checked = Date.parse(lifts.checkedAt);
  const resorts = Object.fromEntries(Object.entries(snap.resorts).map(([id, w]) => {
    const t = lifts.resorts[id];
    const skiing = !!t && t.open !== false && (t.trailsOpen ?? 0) > 0 && !(t.reportedAt && checked - Date.parse(t.reportedAt) > REPORT_FRESH_MS);
    return [id, skiing && w.depthCm != null && w.depthCm < BARE_CM ? { ...w, depthCm: null } : w];
  }));
  return { ...snap, resorts };
}

export function snowScore(
  w: ResortWeather,
  tripStart: string,
  nights: number,
  climoMonthly: number[] | undefined,
  tilt: number,
  /** Southern Hemisphere resorts: when their snow year starts, and whether they are closed for the season today. */
  cycle: { from?: '11-01' | '05-01'; closedNow?: boolean } = {},
): SnowParts {
  const today = w.dates[w.todayIndex];
  const lead = daysBetween(today, tripStart);

  // Now: last 72 hours (yesterday and the two days before, plus today so far) and base depth.
  let new72 = 0;
  for (let i = Math.max(0, w.todayIndex - 2); i <= w.todayIndex; i++) new72 += num(w.snowCm[i]);
  const fresh = clamp01(new72 / CAPS.fresh72hCm) * 100;
  const base = w.depthCm == null ? 50 : clamp01(w.depthCm / CAPS.baseCm) * 100;
  const now = 0.6 * fresh + 0.4 * base;

  // Season: snowpack vs normal to date.
  let pct: number | null = null;
  if (climoMonthly && w.seasonCm != null) {
    const normal = normalToDate(climoMonthly, today, cycle.from);
    if (normal > 5) pct = (w.seasonCm / normal) * 100;
  }
  let season = clamp01((pct ?? 100) / CAPS.pctOfNormal) * 100;

  // Forecast: snow that falls from 2 days before arrival through the last ski day.
  let forecast: number | null = null;
  let tripSnow: number | null = null;
  let rainRisk = false;
  const endIdx = w.todayIndex + lead + Math.max(nights, 1) - 1;
  const lastIdx = w.dates.length - 1;
  if (lead >= 0 && lead <= 16 && w.todayIndex + lead <= lastIdx) {
    let weighted = 0;
    let raw = 0;
    for (let i = Math.max(0, w.todayIndex + lead - 2); i <= Math.min(endIdx, lastIdx); i++) {
      const s = num(w.snowCm[i]);
      raw += s;
      weighted += s * leadWeight(i - w.todayIndex);
    }
    // Rain risk: any trip day with 2 mm or more of rain at mid-mountain.
    for (let i = w.todayIndex + lead; i <= Math.min(endIdx, lastIdx); i++) {
      if (num(w.rainMm?.[i]) >= 2) rainRisk = true;
    }
    tripSnow = raw;
    forecast = Math.max(0, clamp01(weighted / CAPS.tripCm) * 100 - (rainRisk ? 15 : 0));
  }

  let mode: 'near' | 'mid' | 'far';
  let weights: [number, number, number];
  if (forecast != null && lead <= 5) {
    mode = 'near';
    weights = [0.45, 0.4, 0.15];
  } else if (forecast != null) {
    mode = 'mid';
    weights = [0.25, 0.45, 0.3];
  } else {
    mode = 'far';
    // Bare ground in the off season says nothing about next winter, so it does not count.
    weights = cycle.closedNow ? [0, 0, 1] : [0.1, 0, 0.9];
    // Far out: blend current snowpack with the trip month's climatology, tilted by the seasonal outlook.
    if (climoMonthly) {
      const month = Number(tripStart.slice(5, 7));
      const climo = clamp01((num(climoMonthly[month - 1]) * (1 + tilt)) / CAPS.monthCm) * 100;
      season = 0.5 * season + 0.5 * climo;
    }
  }

  const score = weights[0] * now + weights[1] * (forecast ?? 0) + weights[2] * season;
  return {
    now: Math.round(now),
    forecast: forecast == null ? null : Math.round(forecast),
    season: Math.round(season),
    score: Math.round(score),
    weights,
    details: { new72hCm: Math.round(new72), depthCm: w.depthCm == null ? null : Math.round(w.depthCm), tripSnowCm: tripSnow == null ? null : Math.round(tripSnow), rainRisk, pctOfNormal: pct == null ? null : Math.round(pct), mode },
  };
}
