// Decide which routes and dates the fare job should read this run.
// Usage: npx tsx scripts/fare-plan.ts fares.json plan.json [maxQueries] [--probe]
//   fares.json: current store from KV (may be missing or '{}')
//   --probe: a small JFK-only sample for checking that the readers work
import { readFileSync, writeFileSync } from 'node:fs';
import { AIRPORTS, AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORTS, isOverseas } from '../src/data/resorts';
import { daysBetween } from '../src/lib/dates';
import { haversineKm } from '../src/lib/geo';
import { KM_PER_MILE } from '../src/lib/cost';
import { LIVE_MAX_AGE_DAYS, fareKey, type FareStore } from '../src/lib/fares';
import { tripInSeason } from '../src/lib/season';
import { DEFAULT_NIGHTS, nextSunday } from '../src/lib/params';
import { addDays } from '../src/lib/dates';

export const SAMPLE_NIGHTS = DEFAULT_NIGHTS; // the site's default trip length
export const SAMPLE_WEEKS = 10;
const MIN_MILES = 150; // closer than this, the site never offers a flight worth reading

/** Busiest home airports first, so they get real fares soonest. JFK and LGA are the site default. */
const ORIGIN_ORDER = ['JFK', 'LGA', 'EWR', 'BOS', 'ORD', 'LAX', 'SFO', 'DFW', 'ATL', 'IAH', 'DCA', 'IAD', 'PHL', 'MIA', 'SEA', 'DEN', 'MSP', 'DTW', 'PHX', 'LAS', 'SAN', 'AUS', 'YYZ', 'CLT', 'MCO', 'TPA', 'BWI', 'BNA', 'SLC'];
const originRank = (iata: string) => {
  const i = ORIGIN_ORDER.indexOf(iata);
  return i === -1 ? ORIGIN_ORDER.length : i;
};

/**
 * Home airports that get real fares to European and Chilean gateways. Reading every origin to every European
 * airport would nearly double the job (about 1,000 more routes). These ten hubs cover most transatlantic
 * departures; other home airports use the distance estimate overseas, labeled as an estimate.
 */
export const OVERSEAS_FARE_ORIGINS = ['JFK', 'EWR', 'BOS', 'IAD', 'ORD', 'ATL', 'MIA', 'DFW', 'LAX', 'SFO'];
const OVERSEAS_GATEWAYS = new Set(RESORTS.filter(isOverseas).flatMap((r) => r.gateways.map((g) => g.iata)));

export interface PlanItem {
  from: string;
  to: string;
  d: string;
  n: number;
}

export function allRoutes(): [string, string][] {
  const gateways = [...new Set(RESORTS.flatMap((r) => r.gateways.map((g) => g.iata)))].filter((g) => AIRPORT_BY_IATA[g]);
  const out: [string, string][] = [];
  for (const o of AIRPORTS.filter((a) => a.origin)) {
    for (const g of gateways) {
      if (o.iata === g) continue;
      if (OVERSEAS_GATEWAYS.has(g) && !OVERSEAS_FARE_ORIGINS.includes(o.iata)) continue;
      const to = AIRPORT_BY_IATA[g];
      if (haversineKm(o.lat, o.lon, to.lat, to.lon) / KM_PER_MILE < MIN_MILES) continue;
      out.push([o.iata, g]);
    }
  }
  return out.sort((a, b) => originRank(a[0]) - originRank(b[0]));
}

export function sampleDates(today: string): string[] {
  const first = nextSunday(today);
  return Array.from({ length: SAMPLE_WEEKS }, (_, i) => addDays(first, i * 7));
}

/** Whether any resort using this airport runs on these dates. Fares to Santiago in January say little about July. */
const gatewayInSeason = (iata: string, d: string, n: number) => RESORTS.some((r) => r.gateways.some((g) => g.iata === iata) && tripInSeason(r, d, n));

/**
 * Each route gets one date per run; routes whose resorts are closed on every sample date are skipped. Routes with no data go first, then the stalest.
 * The date is the nearest sample Sunday that has no recent reading, so the default search
 * (the Sunday about two weeks out, 5 nights) usually has an exact fare.
 */
export function planRun(store: FareStore | null, today: string, max: number): PlanItem[] {
  const allDates = sampleDates(today);
  const rows = allRoutes().flatMap(([from, to], order) => {
    const dates = allDates.filter((x) => gatewayInSeason(to, x, SAMPLE_NIGHTS));
    if (!dates.length) return [];
    const list = (store?.routes[fareKey(from, to)] ?? []).filter((s) => s.d > today);
    const ageOf = (d: string) => {
      const hit = list.filter((s) => s.d === d && s.n === SAMPLE_NIGHTS).map((s) => daysBetween(s.at.slice(0, 10), today));
      return hit.length ? Math.min(...hit) : Infinity;
    };
    const newest = list.length ? Math.min(...list.map((s) => daysBetween(s.at.slice(0, 10), today))) : Infinity;
    // Near dates must stay current for exact quotes; later dates just need any reading.
    const d = dates.find((x, i) => (i < 3 ? ageOf(x) > LIVE_MAX_AGE_DAYS - 1 : ageOf(x) === Infinity)) ?? dates.reduce((a, b) => (ageOf(b) > ageOf(a) ? b : a));
    return [{ from, to, d, n: SAMPLE_NIGHTS, newest, order }];
  });
  rows.sort((a, b) => b.newest - a.newest || a.order - b.order);
  return rows.slice(0, max).map(({ from, to, d, n }) => ({ from, to, d, n }));
}

function main() {
  const [inFile, outFile, maxArg, flag] = process.argv.slice(2);
  let store: FareStore | null = null;
  try {
    const j = JSON.parse(readFileSync(inFile, 'utf8'));
    if (j && j.routes) store = j;
  } catch {
    store = null;
  }
  const today = new Date().toISOString().slice(0, 10);
  let plan: PlanItem[];
  if (flag === '--probe') {
    const picks = ['SLC', 'DEN', 'EGE', 'JAC', 'RNO', 'BZN', 'YVR', 'BTV', 'GVA', 'INN'];
    plan = picks.map((to, i) => ({ from: 'JFK', to, d: sampleDates(today)[i % 3], n: SAMPLE_NIGHTS }));
  } else {
    plan = planRun(store, today, Number(maxArg) || 350);
  }
  writeFileSync(outFile, JSON.stringify(plan));
  console.log(`Planned ${plan.length} of ${allRoutes().length} routes`);
}

if (process.argv[1]?.endsWith('fare-plan.ts')) main();
