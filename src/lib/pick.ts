// The phone app's single answer: the #1 trip across the weeks a visitor can go.
// It reuses the main ranking (rankTrips), run once per chosen week with any arrival day in
// that week, then keeps the best value trip overall plus a few runners-up for context.
import { AIRPORT_BY_IATA, type Airport } from '../data/airports';
import { RESORT_BY_ID, RESORTS, type Resort } from '../data/resorts';
import { addDays, isIsoDate } from './dates';
import type { FareStore } from './fares';
import type { PriceStore } from './prices';
import type { LiftsSnapshot, ResortTerrain } from './lifts';
import { deepLinks, type DeepLink } from './links';
import { ParamError } from './params';
import { rankTrips, type Result, type SearchParams } from './rank';
import type { Climatology, Snapshot } from './types';

export const MAX_WEEKS = 26;
export const RUNNERS_UP = 2;

export interface PickDay {
  date: string;
  snowCm: number | null; // null when the day is beyond the forecast
}

export interface Pick extends Result {
  end: string;
  week: string; // first day (Sunday) of the chosen week this trip falls in
  new72hCm: number;
  depthCm: number | null;
  days: PickDay[]; // trip days with forecast snow, from arrival to the last ski day
  gatewayName: string | null;
  links: DeepLink[]; // every booking link, not just the primary ones
  terrain: (ResortTerrain & { checkedAt: string }) | null;
  beat: number; // how many other resorts this trip ranked above
}

export interface PickResponse {
  weeks: string[]; // the weeks that were searched (past weeks dropped)
  nights: number;
  group: number;
  best: Pick | null;
  runnersUp: Pick[];
  thin: boolean; // true when no resort cleared the snow floor and we fell back to the best of the rest
}

/** Sunday on or before a date. */
export function weekOf(iso: string): string {
  const dow = new Date(iso + 'T00:00:00Z').getUTCDay();
  return addDays(iso, -dow);
}

/** Parse "2027-01-03,2027-01-10" into sorted, unique week starts that still have an arrival day left. */
export function parseWeeks(raw: string, today: string): string[] {
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean);
  for (const w of list) if (!isIsoDate(w)) throw new ParamError('weeks must be YYYY-MM-DD dates');
  const weeks = [...new Set(list.map(weekOf))].sort();
  if (weeks.length > MAX_WEEKS) throw new ParamError(`pick at most ${MAX_WEEKS} weeks`);
  // Keep weeks with at least one arrival day after today and within the 180 day window.
  return weeks.filter((w) => addDays(w, 6) > today && w <= addDays(today, 180));
}

function enrich(r: Result, week: string, p: SearchParams, snap: Snapshot, lifts: LiftsSnapshot | null, airports: Record<string, Airport>, beat: number): Pick {
  const resort = RESORT_BY_ID[r.resort.id] as Resort;
  const w = snap.resorts[r.resort.id];
  let new72hCm = 0;
  for (let k = Math.max(0, w.todayIndex - 2); k <= w.todayIndex; k++) new72hCm += w.snowCm[k] ?? 0;
  const days: PickDay[] = [];
  for (let i = 0; i < p.nights; i++) {
    const date = addDays(r.start, i);
    const idx = w.dates.indexOf(date);
    days.push({ date, snowCm: idx >= 0 ? (w.snowCm[idx] ?? 0) : null });
  }
  const t = lifts?.resorts[r.resort.id];
  return {
    ...r,
    end: addDays(r.start, p.nights),
    week,
    new72hCm: Math.round(new72hCm),
    depthCm: w.depthCm,
    days,
    gatewayName: r.cost.gateway ? (airports[r.cost.gateway]?.name ?? r.cost.gateway) : null,
    links: deepLinks(resort, r.cost.from ?? p.origin, r.cost.gateway, r.start, p.nights, p.group),
    terrain: t && lifts ? { ...t, checkedAt: lifts.checkedAt } : null,
    beat,
  };
}

/**
 * Best trip across the chosen weeks. `base` carries origin, pass, group and nights;
 * its start and flex are replaced per week (arrive any day of the week).
 */
export function bestPick(
  base: SearchParams,
  weeks: string[],
  snap: Snapshot,
  climo: Climatology | null,
  fares: FareStore | null = null,
  lifts: LiftsSnapshot | null = null,
  resorts: Resort[] = RESORTS,
  airports: Record<string, Airport> = AIRPORT_BY_IATA,
  prices: PriceStore | null = null,
): PickResponse {
  // Best trip per resort across all weeks.
  const perResort = new Map<string, { r: Result; week: string }>();
  for (const week of weeks) {
    // plusminus3 around Wednesday covers Sunday to Saturday; past days are dropped by rankTrips.
    const p: SearchParams = { ...base, start: addDays(week, 3), flex: 'plusminus3', sort: 'value', budget: null };
    for (const r of rankTrips(p, snap, climo, resorts, airports, fares, prices)) {
      const prev = perResort.get(r.resort.id);
      if (!prev || r.raw > prev.r.raw) perResort.set(r.resort.id, { r, week });
    }
  }
  const all = [...perResort.values()].sort((a, b) => b.r.raw - a.r.raw);
  const good = all.filter((x) => !x.r.belowFloor);
  const pool = good.length ? good : all;
  const top = pool.slice(0, 1 + RUNNERS_UP);
  const maxRaw = top[0]?.r.raw ?? 0;
  const picks = top.map((x, i) => {
    const pick = enrich(x.r, x.week, base, snap, lifts, airports, all.length - 1 - i);
    pick.value = maxRaw > 0 ? Math.round((100 * x.r.raw) / maxRaw) : 0;
    return pick;
  });
  return { weeks, nights: base.nights, group: base.group, best: picks[0] ?? null, runnersUp: picks.slice(1), thin: !good.length && all.length > 0 };
}
