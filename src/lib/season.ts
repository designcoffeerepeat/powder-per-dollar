// When a Southern Hemisphere resort runs. Resorts without a season window (all of North America and
// Europe) are always treated as open here: their own reports say when they are closed.
import { inSouthernHemisphere, type Resort } from '../data/resorts';
import { addDays } from './dates';

/** Whether the resort usually runs on this date. */
export function inSeason(resort: Resort, iso: string): boolean {
  if (!resort.season) return true;
  const md = iso.slice(5);
  return md >= resort.season.from && md <= resort.season.to;
}

/** Whether the resort usually runs on every ski day of the trip. */
export const tripInSeason = (resort: Resort, start: string, nights: number) =>
  inSeason(resort, start) && inSeason(resort, addDays(start, Math.max(nights, 1) - 1));

/** First date on or after `from` when the resort usually runs. */
export function nextOpening(resort: Resort, from: string): string {
  if (!resort.season || inSeason(resort, from)) return from;
  const year = Number(from.slice(0, 4));
  const thisYear = `${year}-${resort.season.from}`;
  return thisYear >= from ? thisYear : `${year + 1}-${resort.season.from}`;
}

export interface SeasonStatus {
  opens: string; // usual first day of this season, or of the next one when closed
  closes: string; // usual last day of that same season
  closedNow: boolean;
}

/** Usual season dates and whether it is over today, or null for resorts without a season window. */
export function seasonStatus(resort: Resort, today: string): SeasonStatus | null {
  if (!resort.season) return null;
  const year = nextOpening(resort, today).slice(0, 4);
  return { opens: `${year}-${resort.season.from}`, closes: `${year}-${resort.season.to}`, closedNow: !inSeason(resort, today) };
}

/** Month and day the season's snowfall is counted from: November 1, or May 1 in the Southern Hemisphere. */
export const snowYearStart = (resort: Resort) => (inSouthernHemisphere(resort) ? '05-01' : '11-01') as '05-01' | '11-01';
