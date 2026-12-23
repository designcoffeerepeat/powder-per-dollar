import { AIRPORT_BY_IATA, originAirports, type Airport } from '../data/airports';
import { topPassOnly } from '../data/pass-tiers';
import { REGION_LABELS, RESORTS, stateOf, type Pass, type Region, type Resort } from '../data/resorts';
import { OUTLOOK } from '../data/outlook';
import { cheapestOption, costOptions, type CostOption } from './cost';
import { addDays, daysBetween } from './dates';
import type { FareStore } from './fares';
import type { PriceStore } from './prices';
import { deepLinks, type DeepLink } from './links';
import { inSeason, seasonStatus, snowYearStart, tripInSeason, type SeasonStatus } from './season';
import { snowScore, type SnowParts } from './snow';
import type { Climatology, Snapshot } from './types';

export type Priority = 'powder' | 'balanced' | 'budget';
export type Flex = 'exact' | 'plusminus3' | 'next3weeks' | 'thisweek';

export interface SearchParams {
  origin: string;
  start: string;
  nights: number;
  group: number;
  pass: Pass[]; // passes the visitor holds; empty for none. Resorts on any of them qualify.
  budget: number | null; // max per person
  regions: Region[];
  noCar: boolean;
  noFlight?: boolean; // visitor drives or already has flights: leave flights out of the price
  ownGear?: boolean; // brings own skis or board: no rental cost
  priority: Priority;
  flex: Flex;
  sort: 'value' | 'snow' | 'cost';
}

export interface Result {
  resort: Pick<Resort, 'id' | 'name' | 'region' | 'country' | 'passes' | 'carNeeded' | 'town'> & { regionLabel: string; state: string; topPassOnly: string | null };
  season: SeasonStatus | null; // Southern Hemisphere only: usual dates, and whether it is closed today
  start: string;
  snow: SnowParts;
  cost: CostOption;
  raw: number;
  value: number; // 0-100, best eligible result = 100
  belowFloor: boolean;
  overBudget: boolean;
  why: string;
  book: DeepLink[]; // one booking link each for flight, lodging and car
}

export const EXPONENT: Record<Priority, number> = { powder: 2, balanced: 1.5, budget: 1 };
export const SNOW_FLOOR = 40;

function candidateStarts(p: SearchParams, today: string): string[] {
  const earliest = addDays(today, 1);
  const list: string[] = [];
  if (p.flex === 'exact') list.push(p.start);
  else if (p.flex === 'plusminus3') for (let d = -3; d <= 3; d++) list.push(addDays(p.start, d));
  else if (p.flex === 'thisweek') for (let d = 1; d <= 7; d++) list.push(addDays(today, d));
  else for (let d = 1; d + p.nights <= 21; d++) list.push(addDays(today, d));
  return list.filter((s) => daysBetween(earliest, s) >= 0);
}

const cm2in = (cm: number) => Math.round(cm / 2.54);

function whyLine(snow: SnowParts, cost: CostOption, origin: string): string {
  const parts: string[] = [];
  const d = snow.details;
  if (d.tripSnowCm != null && d.tripSnowCm >= 10) parts.push(`${cm2in(d.tripSnowCm)} in. forecast around your trip`);
  else if (d.new72hCm >= 10) parts.push(`${cm2in(d.new72hCm)} in. in the last 3 days`);
  if (d.pctOfNormal != null) parts.push(`season at ${d.pctOfNormal}% of normal`);
  if (cost.mode === 'drive') parts.push(`drive from ${origin}, about ${Math.round(cost.transferMin / 60)} h`);
  else if (cost.flight > 0) parts.push(flightPhrase(cost));
  if (d.rainRisk) parts.push('rain risk on some days');
  return parts.join(', ');
}

function flightPhrase(c: CostOption): string {
  const route = `${c.from} to ${c.gateway}`;
  if (c.flightSource === 'live') return `Google Flights fare $${c.flight} round trip ${route}`;
  if (c.flightSource === 'route') return `flight ~$${c.flight} round trip ${route}, estimated from real fares for other dates`;
  return `flight estimate ~$${c.flight} round trip ${route}`;
}

const matches = (p: SearchParams, resort: Resort) =>
  (!p.pass.length || p.pass.some((x) => resort.passes.includes(x))) &&
  (!p.regions.length || p.regions.includes(resort.region)) &&
  (!p.noCar || resort.carNeeded === 'no');

/** Resorts that fit the search but are out of season on every date it covers, so the results can say so. */
export function closedForTrip(p: SearchParams, today: string, resorts: Resort[] = RESORTS): Resort[] {
  return resorts.filter((r) => r.season && matches(p, r) && !candidateStarts(p, today).some((s) => tripInSeason(r, s, p.nights)));
}

export function rankTrips(p: SearchParams, snap: Snapshot, climo: Climatology | null, resorts: Resort[] = RESORTS, airports: Record<string, Airport> = AIRPORT_BY_IATA, fares: FareStore | null = null, prices: PriceStore | null = null): Result[] {
  const origins = originAirports(p.origin)?.map((a) => airports[a.iata] ?? a);
  if (!origins) throw new Error(`Unknown origin airport ${p.origin}`);
  const exp = EXPONENT[p.priority];
  const results: Result[] = [];

  for (const resort of resorts) {
    if (!matches(p, resort)) continue;
    const w = snap.resorts[resort.id];
    if (!w) continue;
    const today = w.dates[w.todayIndex];
    let best: Result | null = null;
    for (const start of candidateStarts(p, today)) {
      if (!tripInSeason(resort, start, p.nights)) continue; // closed then: see closedForTrip
      const snow = snowScore(w, start, p.nights, climo?.resorts[resort.id], OUTLOOK.tilt[resort.region] ?? 0, { from: snowYearStart(resort), closedNow: !inSeason(resort, today) });
      const cost = cheapestOption(costOptions(resort, { origins, start, nights: p.nights, group: p.group, pass: p.pass, leadDays: daysBetween(today, start), fares, prices, today, noFlight: p.noFlight, ownGear: p.ownGear }, airports));
      if (!cost || cost.total <= 0) continue;
      const raw = Math.pow(snow.score, exp) / cost.total;
      if (!best || raw > best.raw) {
        best = {
          resort: { id: resort.id, name: resort.name, region: resort.region, country: resort.country, passes: resort.passes, topPassOnly: topPassOnly(resort.id), carNeeded: resort.carNeeded, town: resort.town, regionLabel: REGION_LABELS[resort.region], state: stateOf(resort) },
          season: seasonStatus(resort, today),
          start,
          snow,
          cost,
          raw,
          value: 0,
          belowFloor: snow.score < SNOW_FLOOR,
          overBudget: p.budget != null && cost.total > p.budget,
          why: whyLine(snow, cost, origins.length > 1 ? 'home' : p.origin),
          book: [],
        };
      }
    }
    if (!best) continue;
    best.book = deepLinks(resort, best.cost.from ?? origins[0].iata, best.cost.gateway, best.start, p.nights, p.group).filter((l) => l.primary);
    if (p.budget != null && best.cost.total > p.budget * 1.15) continue; // hide well over budget
    results.push(best);
  }

  const eligible = results.filter((r) => !r.belowFloor && !r.overBudget);
  const maxRaw = Math.max(0, ...(eligible.length ? eligible : results).map((r) => r.raw));
  for (const r of results) r.value = maxRaw > 0 ? Math.min(100, Math.round((100 * r.raw) / maxRaw)) : 0;

  const tier = (r: Result) => (r.belowFloor || r.overBudget ? 1 : 0);
  const key: Record<SearchParams['sort'], (r: Result) => number> = {
    value: (r) => -r.raw,
    snow: (r) => -r.snow.score,
    cost: (r) => r.cost.total,
  };
  return results.sort((a, b) => tier(a) - tier(b) || key[p.sort](a) - key[p.sort](b));
}
