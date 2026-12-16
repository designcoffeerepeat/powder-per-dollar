// "Top 3 this week": the best powder-per-dollar trips arriving in the next 7 days.
// It reuses the main ranking, so price (real Google Flights fares where the fare job has them,
// estimates otherwise) and snow (fresh snow and base now, the forecast for the trip days, and
// the season so far) are weighed exactly as in a normal search.
import { AIRPORTS, AIRPORT_BY_IATA, type Airport } from '../data/airports';
import { RESORTS, type Resort } from '../data/resorts';
import { addDays } from './dates';
import type { FareStore } from './fares';
import type { PriceStore } from './prices';
import { nearest } from './geo';
import { rankTrips, type Result, type SearchParams } from './rank';
import type { Climatology, Snapshot } from './types';

/** Default home: New York, flying from JFK or LaGuardia. */
export const DEFAULT_ORIGIN = 'JFK-LGA';
/** The trip the homepage ranks: the site's default search (4 nights, 2 people, no pass). */
export const WEEK_TRIP = { nights: 4, group: 2 } as const;
export const WEEK_TOP_N = 3;

export interface WeekPick extends Result {
  rank: number;
  end: string; // departure date
  new72hCm: number; // snow in the last 3 days
  next7Cm: number; // forecast snow over the next 7 days
}

export interface WeekTop {
  origin: string;
  from: string; // first arrival date considered
  to: string; // last arrival date considered
  nights: number;
  group: number;
  picks: WeekPick[];
}

/** Home airport closest to a visitor's approximate location. */
export function nearestOrigin(lat: number, lon: number, airports: Airport[] = AIRPORTS): string | null {
  return nearest(airports.filter((a) => a.origin), lat, lon)?.iata ?? null;
}

export function weekParams(origin: string, today: string): SearchParams {
  return {
    origin,
    start: addDays(today, 1),
    nights: WEEK_TRIP.nights,
    group: WEEK_TRIP.group,
    pass: [],
    budget: null,
    regions: [],
    noCar: false,
    priority: 'balanced',
    flex: 'thisweek',
    sort: 'value',
  };
}

export function topThisWeek(
  origin: string,
  snap: Snapshot,
  climo: Climatology | null,
  fares: FareStore | null = null,
  resorts: Resort[] = RESORTS,
  airports: Record<string, Airport> = AIRPORT_BY_IATA,
  n = WEEK_TOP_N,
  prices: PriceStore | null = null,
): WeekTop {
  const anyWeather = Object.values(snap.resorts)[0];
  const today = anyWeather ? anyWeather.dates[anyWeather.todayIndex] : new Date().toISOString().slice(0, 10);
  const p = weekParams(origin, today);
  // Thin-snow trips are never a "best place to go", even if cheap.
  const ranked = rankTrips(p, snap, climo, resorts, airports, fares, prices).filter((r) => !r.belowFloor);
  const picks = ranked.slice(0, n).map((r, i) => {
    const w = snap.resorts[r.resort.id];
    let new72hCm = 0;
    for (let k = Math.max(0, w.todayIndex - 2); k <= w.todayIndex; k++) new72hCm += w.snowCm[k] ?? 0;
    let next7Cm = 0;
    for (let k = w.todayIndex + 1; k <= Math.min(w.todayIndex + 7, w.dates.length - 1); k++) next7Cm += w.snowCm[k] ?? 0;
    return { ...r, rank: i + 1, end: addDays(r.start, p.nights), new72hCm: Math.round(new72hCm), next7Cm: Math.round(next7Cm) };
  });
  return { origin, from: addDays(today, 1), to: addDays(today, 7), nights: p.nights, group: p.group, picks };
}
