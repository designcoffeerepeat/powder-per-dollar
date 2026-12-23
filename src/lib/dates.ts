import type { Continent } from '../data/resorts';

// All dates are ISO 'YYYY-MM-DD' strings, treated as calendar days (UTC math).

export const toDay = (iso: string) => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
export const fromDay = (day: number) => new Date(day * 864e5).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => fromDay(toDay(iso) + n);
export const daysBetween = (a: string, b: string) => toDay(b) - toDay(a);
export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Peak travel multipliers for flights and lodging. Hand-maintained per season. */
const PEAKS: { from: string; to: string; mult: number; label: string }[] = [
  { from: '2026-12-19', to: '2027-01-03', mult: 1.4, label: 'Holidays' },
  { from: '2027-01-15', to: '2027-01-18', mult: 1.2, label: 'MLK weekend' },
  { from: '2027-02-12', to: '2027-02-21', mult: 1.3, label: "Presidents' week" },
  { from: '2027-03-06', to: '2027-03-28', mult: 1.15, label: 'Spring break' },
  { from: '2027-12-18', to: '2028-01-02', mult: 1.4, label: 'Holidays' },
];

/**
 * European lodging and lift peaks: Christmas, the staggered February school holidays
 * (France, Germany, UK and the Netherlands overlap from early February to early March) and Easter.
 * Flights from North America still follow the US list above.
 */
const EUROPE_PEAKS: typeof PEAKS = [
  { from: '2026-12-19', to: '2027-01-03', mult: 1.4, label: 'Holidays' },
  { from: '2027-02-06', to: '2027-03-07', mult: 1.25, label: 'European school holidays' },
  { from: '2027-03-20', to: '2027-04-04', mult: 1.15, label: 'Easter' },
  { from: '2027-12-18', to: '2028-01-02', mult: 1.4, label: 'Holidays' },
];

/** Chilean lodging peaks: the July school break (Santiago and Valparaiso: Jul 5 to 16, 2027) with its weekends, and Independence Day. */
const SOUTH_AMERICA_PEAKS: typeof PEAKS = [
  { from: '2027-07-03', to: '2027-07-18', mult: 1.3, label: 'Chilean winter holidays' },
  { from: '2027-09-17', to: '2027-09-19', mult: 1.2, label: 'Chilean national holidays' },
];

/** Highest peak multiplier touching any night of the stay. Pass the resort's continent for lodging; flights use the US list. */
export function peakFor(start: string, nights: number, continent: Continent = 'na'): { mult: number; label: string | null } {
  const s = toDay(start);
  const e = s + Math.max(nights, 1) - 1;
  let best = { mult: 1, label: null as string | null };
  for (const p of { na: PEAKS, eu: EUROPE_PEAKS, sa: SOUTH_AMERICA_PEAKS }[continent]) {
    if (toDay(p.from) <= e && toDay(p.to) >= s && p.mult > best.mult) best = { mult: p.mult, label: p.label };
  }
  return best;
}
