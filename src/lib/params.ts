import { originAirports } from '../data/airports';
import { REGION_LABELS, type Pass, type Region } from '../data/resorts';
import { addDays, isIsoDate } from './dates';
import type { Flex, Priority, SearchParams } from './rank';

const PASSES: Pass[] = ['epic', 'ikon', 'indy', 'mountain_collective'];
const PRIORITIES: Priority[] = ['powder', 'balanced', 'budget'];
const FLEX: Flex[] = ['exact', 'plusminus3', 'next3weeks', 'thisweek'];
const SORTS = ['value', 'snow', 'cost'] as const;

/** Default search trip; public/index.html and public/app.js use the same values. */
export const DEFAULT_NIGHTS = 5;
export const DEFAULT_GROUP = 1;
/** Furthest arrival date a search takes; the date inputs in public/ use the same limit. */
export const MAX_LEAD_DAYS = 180;

export class ParamError extends Error {}

const int = (v: string | null, def: number, min: number, max: number, name: string) => {
  if (v == null || v === '') return def;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ParamError(`${name} must be a whole number from ${min} to ${max}`);
  return n;
};

/** Parse and validate search params. `today` is used for defaults. */
export function parseSearch(q: URLSearchParams, today: string): SearchParams {
  const origin = (q.get('origin') || '').toUpperCase();
  if (!originAirports(origin)) throw new ParamError('origin must be a supported home airport or city code');
  const start = q.get('start') || defaultStart(today);
  if (!isIsoDate(start)) throw new ParamError('start must be YYYY-MM-DD');
  if (start <= today) throw new ParamError('start must be after today');
  if (start > addDays(today, MAX_LEAD_DAYS)) throw new ParamError(`start must be within ${MAX_LEAD_DAYS} days`);
  const nights = int(q.get('nights'), DEFAULT_NIGHTS, 1, 10, 'nights');
  const group = int(q.get('group'), DEFAULT_GROUP, 1, 8, 'group');
  // One pass or several, comma separated (pass=ikon,epic). Empty or 'none' means no pass.
  const pass = [...new Set((q.get('pass') || '').split(',').filter((x) => x && x !== 'none'))] as Pass[];
  for (const x of pass) if (!PASSES.includes(x)) throw new ParamError('unknown pass');
  const budgetRaw = q.get('budget');
  const budget = budgetRaw ? int(budgetRaw, 0, 100, 20000, 'budget') : null;
  const regions = (q.get('regions') || '').split(',').filter(Boolean) as Region[];
  for (const r of regions) if (!(r in REGION_LABELS)) throw new ParamError(`unknown region ${r}`);
  const priority = (q.get('priority') || 'balanced') as Priority;
  if (!PRIORITIES.includes(priority)) throw new ParamError('unknown priority');
  const flex = (q.get('flex') || 'exact') as Flex;
  if (!FLEX.includes(flex)) throw new ParamError('unknown flex');
  const sort = (q.get('sort') || 'value') as SearchParams['sort'];
  if (!SORTS.includes(sort)) throw new ParamError('unknown sort');
  return { origin, start, nights, group, pass, budget, regions, noCar: q.get('nocar') === '1', noFlight: q.get('noflight') === '1', ownGear: q.get('owngear') === '1', priority, flex, sort };
}

export function nextSunday(today: string): string {
  const dow = new Date(today + 'T00:00:00Z').getUTCDay();
  return addDays(today, (7 - dow) % 7 || 7);
}

/** Default arrival: the Sunday nearest to two weeks out (11 to 17 days ahead). */
export function defaultStart(today: string): string {
  const target = addDays(today, 14);
  const dow = new Date(target + 'T00:00:00Z').getUTCDay(); // 0 Sun
  return addDays(target, dow <= 3 ? -dow : 7 - dow);
}
