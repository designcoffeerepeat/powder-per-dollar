// One row per resort for the "All mountains" page: terrain open, recent and upcoming snow, base and season.
import { topPassOnly } from '../data/pass-tiers';
import { REGION_LABELS, stateOf, type Resort } from '../data/resorts';
import { conditionLinks, type ConditionLink } from './conditions';
import { directionsFor, type Directions } from './directions';
import type { ResortTerrain } from './lifts';
import { seasonStatus, snowYearStart, type SeasonStatus } from './season';
import { normalToDate } from './snow';
import type { ResortWeather } from './types';

/** A forecast day with at least this much snow counts as a storm day (about 4 in.). */
export const STORM_DAY_CM = 10;

export interface MountainRow {
  id: string;
  name: string;
  town: string;
  state: string;
  region: string;
  regionLabel: string;
  passes: string[];
  topPassOnly: string | null; // 'ikon' or 'epic' when the cheaper version of that pass does not work here
  verticalM: number;
  summitM: number;
  pctOpen: number | null; // trails open out of all trails; null when unknown or closed
  terrain: ResortTerrain | null;
  season: SeasonStatus | null; // Southern Hemisphere only
  snowSince: string; // 'Nov 1' or 'May 1': what seasonCm is counted from
  last24hCm: number | null;
  last72hCm: number | null;
  last7dCm: number | null;
  next3dCm: number | null;
  next7dCm: number | null;
  next16dCm: number | null;
  /** Biggest single forecast day in the next 7 days, if it reaches STORM_DAY_CM. */
  storm: { date: string; cm: number } | null;
  rainNext7d: boolean;
  depthCm: number | null;
  seasonCm: number | null;
  pctOfNormal: number | null;
}

const round = (x: number | null) => (x == null ? null : Math.round(x));

/** Snow summed over day offsets [from, to] relative to today (inclusive), clipped to the data we have. */
export function sumDays(w: ResortWeather, from: number, to: number): number {
  let cm = 0;
  for (let i = Math.max(0, w.todayIndex + from); i <= Math.min(w.dates.length - 1, w.todayIndex + to); i++) cm += w.snowCm[i] ?? 0;
  return cm;
}

export function percentOpen(t: ResortTerrain | null | undefined): number | null {
  if (!t || t.open === false || !t.trailsTotal || t.trailsOpen == null) return null;
  return Math.round((100 * t.trailsOpen) / t.trailsTotal);
}

export function mountainRow(resort: Resort, w: ResortWeather | undefined, climo: number[] | undefined, terrain: ResortTerrain | undefined): MountainRow {
  let storm: MountainRow['storm'] = null;
  let rainNext7d = false;
  let pctOfNormal: number | null = null;
  const season = w ? seasonStatus(resort, w.dates[w.todayIndex]) : null;
  if (w) {
    for (let i = w.todayIndex; i <= Math.min(w.dates.length - 1, w.todayIndex + 7); i++) {
      const cm = w.snowCm[i] ?? 0;
      if (cm >= STORM_DAY_CM && !season?.closedNow && (!storm || cm > storm.cm)) storm = { date: w.dates[i], cm: Math.round(cm) };
      if ((w.rainMm?.[i] ?? 0) >= 2 && !season?.closedNow) rainNext7d = true;
    }
    if (climo && w.seasonCm != null) {
      const normal = normalToDate(climo, w.dates[w.todayIndex], snowYearStart(resort));
      if (normal > 5) pctOfNormal = Math.round((w.seasonCm / normal) * 100);
    }
  }
  const has = (f: () => number) => (w ? Math.round(f()) : null);
  return {
    id: resort.id,
    name: resort.name,
    town: resort.town,
    state: stateOf(resort),
    region: resort.region,
    regionLabel: REGION_LABELS[resort.region],
    passes: resort.passes,
    topPassOnly: topPassOnly(resort.id),
    verticalM: resort.summitM - resort.baseM,
    summitM: resort.summitM,
    pctOpen: percentOpen(terrain),
    terrain: terrain ?? null,
    season,
    snowSince: snowYearStart(resort) === '05-01' ? 'May 1' : 'Nov 1',
    last24hCm: has(() => sumDays(w!, 0, 0)),
    last72hCm: has(() => sumDays(w!, -2, 0)),
    last7dCm: has(() => sumDays(w!, -6, 0)),
    next3dCm: has(() => sumDays(w!, 1, 3)),
    next7dCm: has(() => sumDays(w!, 1, 7)),
    next16dCm: has(() => sumDays(w!, 1, 16)),
    storm,
    rainNext7d,
    depthCm: round(w?.depthCm ?? null),
    seasonCm: round(w?.seasonCm ?? null),
    pctOfNormal,
  };
}

export interface ForecastDay {
  date: string;
  snowCm: number | null;
  tmaxC: number | null;
  rainMm: number | null;
}

/** A saved mountain's card in the account area: the All mountains row plus the next days of
 * weather, webcam and forecast links, driving directions, and the resort's official website. */
export interface MountainCard extends MountainRow {
  website: string;
  directions: Directions;
  forecast: ForecastDay[];
  webcams: ConditionLink[];
  forecasts: ConditionLink[];
}

export const CARD_FORECAST_DAYS = 5;

export function mountainCard(resort: Resort, w: ResortWeather | undefined, climo: number[] | undefined, terrain: ResortTerrain | undefined): MountainCard {
  const forecast: ForecastDay[] = [];
  if (w) {
    for (let i = w.todayIndex; i < Math.min(w.dates.length, w.todayIndex + CARD_FORECAST_DAYS); i++) {
      forecast.push({ date: w.dates[i], snowCm: w.snowCm[i] ?? null, tmaxC: w.tmaxC[i] ?? null, rainMm: w.rainMm?.[i] ?? null });
    }
  }
  const links = conditionLinks(resort);
  return { ...mountainRow(resort, w, climo, terrain), website: resort.website, directions: directionsFor(resort), forecast, webcams: links.webcams, forecasts: links.forecasts };
}
