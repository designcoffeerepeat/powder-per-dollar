// Real round-trip fares collected by the scheduled fare job (scripts/fares) and stored in KV.
// The Worker never calls an outside service: it only reads these stored samples.
import { addDays, daysBetween, peakFor } from './dates';

/** One observed round-trip economy fare, per person, in USD. */
export interface FareSample {
  d: string; // departure date
  n: number; // nights (return date = d + n)
  usd: number; // cheapest round-trip price shown
  at: string; // ISO time it was read
  via: string; // which reader produced it, e.g. 'agent-reach' or 'google-flights'
}

export interface FareStore {
  generatedAt: string;
  source: string;
  /** Directional key 'ORIGIN-DEST', e.g. 'JFK-SLC'. */
  routes: Record<string, FareSample[]>;
}

export type FareSource = 'live' | 'route' | 'model';

export interface FareQuote {
  usd: number;
  source: FareSource;
  checked: string | null; // date of the newest sample used
  samples: number; // how many real fares the number is based on
}

/** An exact-date fare counts as current for this long. */
export const LIVE_MAX_AGE_DAYS = 3;
/** Route samples older than this are ignored. */
export const ROUTE_MAX_AGE_DAYS = 10;
const LAST_MINUTE_DAYS = 14;
const LAST_MINUTE_MULT = 1.15;

export const fareKey = (from: string, to: string) => `${from}-${to}`;
const round5 = (x: number) => Math.round(x / 5) * 5;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const shortNotice = (leadDays: number) => (leadDays < LAST_MINUTE_DAYS ? LAST_MINUTE_MULT : 1);

/**
 * Best real-data fare for a trip, or null when the route has no usable samples.
 * 1. 'live': a fare read for these exact dates within the last few days.
 * 2. 'route': the route's typical real fare (median of recent samples with the holiday and
 *    short-notice markups taken out), with this trip's markups put back in.
 */
export function realFare(store: FareStore | null | undefined, from: string, to: string, start: string, nights: number, today: string): FareQuote | null {
  const list = store?.routes[fareKey(from, to)];
  if (!list?.length) return null;
  const fresh = list.filter((s) => s.d > today && daysBetween(s.at.slice(0, 10), today) <= ROUTE_MAX_AGE_DAYS && s.usd > 0);
  if (!fresh.length) return null;

  const exact = fresh
    .filter((s) => s.d === start && s.n === nights && daysBetween(s.at.slice(0, 10), today) <= LIVE_MAX_AGE_DAYS)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (exact) return { usd: round5(exact.usd), source: 'live', checked: exact.at.slice(0, 10), samples: 1 };

  const base = median(fresh.map((s) => s.usd / (peakFor(s.d, s.n).mult * shortNotice(daysBetween(s.at.slice(0, 10), s.d)))));
  const usd = base * peakFor(start, nights).mult * shortNotice(daysBetween(today, start));
  const checked = fresh.map((s) => s.at.slice(0, 10)).sort().at(-1)!;
  return { usd: round5(usd), source: 'route', checked, samples: fresh.length };
}

/** Drop samples that have departed or aged out, and cap each route's list. */
export function pruneStore(store: FareStore, today: string, maxPerRoute = 24): FareStore {
  const routes: Record<string, FareSample[]> = {};
  for (const [k, list] of Object.entries(store.routes)) {
    const keep = list
      .filter((s) => s.d > today && daysBetween(s.at.slice(0, 10), today) <= ROUTE_MAX_AGE_DAYS)
      .sort((a, b) => b.at.localeCompare(a.at));
    const seen = new Set<string>();
    const dedup = keep.filter((s) => {
      const id = `${s.d}/${s.n}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    if (dedup.length) routes[k] = dedup.slice(0, maxPerRoute);
  }
  return { ...store, routes };
}

/** Return date for a sample. */
export const returnDate = (s: Pick<FareSample, 'd' | 'n'>) => addDays(s.d, s.n);
