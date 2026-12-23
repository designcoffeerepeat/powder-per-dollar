// Real hotel and lift ticket prices collected by the scheduled price job (scripts/prices.ts) and stored in KV.
// Hotels: Google Hotels results for the resort town and a set of trip dates.
// Lift tickets: the resort's posted adult day ticket, as listed on its OnTheSnow lift ticket page.
// The Worker never calls an outside service: it only reads these stored samples.
import type { Continent } from '../data/resorts';
import { addDays, daysBetween, peakFor, toDay } from './dates';

/** Hotel prices for one stay, in USD per room per night for 2 adults, taxes and fees included. */
export interface HotelSample {
  d: string; // check-in
  n: number; // nights
  median: number; // middle of the hotels listed (half cost less, half more)
  low: number; // cheapest quarter starts here
  count: number; // hotels with a price
  at: string; // ISO time it was read
}

export interface LiftPrice {
  weekday: number; // adult 1-day ticket, USD
  weekend: number | null;
  at: string; // ISO time it was read
  updated: string | null; // when OnTheSnow last changed the price list
  url: string;
}

export interface PriceStore {
  generatedAt: string;
  hotels: Record<string, HotelSample[]>; // by resort id
  lifts: Record<string, LiftPrice>; // by resort id
}

export type PriceSource = 'live' | 'resort' | 'model';

/** Exact-date hotel prices count as current for this long. */
export const HOTEL_LIVE_MAX_AGE_DAYS = 3;
/** Older hotel samples are ignored. */
export const HOTEL_MAX_AGE_DAYS = 10;
/** Lift prices change rarely; trust them for two weeks after reading. */
export const LIFT_MAX_AGE_DAYS = 14;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const age = (at: string, today: string) => daysBetween(at.slice(0, 10), today);

export interface HotelQuote {
  nightly: number; // per room
  source: PriceSource;
  checked: string | null;
  samples: number; // stays the number is based on
  hotels: number; // hotels behind the newest sample
}

/**
 * Real hotel price per room-night for a stay, or null when the resort has no usable samples.
 * 'live': read for these exact dates in the last few days.
 * 'resort': this resort's recent real prices for other dates, with holiday markups taken out and this trip's put back.
 */
export function realHotel(store: PriceStore | null | undefined, resortId: string, start: string, nights: number, today: string, continent: Continent): HotelQuote | null {
  const list = (store?.hotels[resortId] ?? []).filter((s) => s.d > today && age(s.at, today) <= HOTEL_MAX_AGE_DAYS && s.median > 0);
  if (!list.length) return null;
  const exact = list
    .filter((s) => s.d === start && s.n === nights && age(s.at, today) <= HOTEL_LIVE_MAX_AGE_DAYS)
    .sort((a, b) => b.at.localeCompare(a.at))[0];
  if (exact) return { nightly: exact.median, source: 'live', checked: exact.at.slice(0, 10), samples: 1, hotels: exact.count };
  const base = median(list.map((s) => s.median / peakFor(s.d, s.n, continent).mult));
  const newest = [...list].sort((a, b) => b.at.localeCompare(a.at))[0];
  return { nightly: base * peakFor(start, nights, continent).mult, source: 'resort', checked: newest.at.slice(0, 10), samples: list.length, hotels: newest.count };
}

/** Real lift ticket price per day for each ski day of the trip, or null when none is stored or it is too old. */
export function realLiftDays(store: PriceStore | null | undefined, resortId: string, start: string, skiDays: number, today: string): { days: number[]; checked: string } | null {
  const p = store?.lifts[resortId];
  if (!p || p.weekday <= 0 || age(p.at, today) > LIFT_MAX_AGE_DAYS) return null;
  const days: number[] = [];
  for (let i = 0; i < skiDays; i++) {
    const dow = new Date((toDay(start) + i) * 864e5).getUTCDay();
    days.push((dow === 0 || dow === 6) && p.weekend ? p.weekend : p.weekday);
  }
  return { days, checked: p.at.slice(0, 10) };
}

/** Drop hotel samples that are past or aged out, and cap each resort's list. */
export function prunePrices(store: PriceStore, today: string, maxPerResort = 16): PriceStore {
  const hotels: Record<string, HotelSample[]> = {};
  for (const [k, list] of Object.entries(store.hotels)) {
    const seen = new Set<string>();
    const keep = list
      .filter((s) => s.d > today && age(s.at, today) <= HOTEL_MAX_AGE_DAYS)
      .sort((a, b) => b.at.localeCompare(a.at))
      .filter((s) => {
        const id = `${s.d}/${s.n}`;
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    if (keep.length) hotels[k] = keep.slice(0, maxPerResort);
  }
  const lifts = Object.fromEntries(Object.entries(store.lifts).filter(([, p]) => age(p.at, today) <= 60));
  return { ...store, hotels, lifts };
}

// ---- Parsers, used by the price job. Kept here so the tests cover them. ----

const usdNum = (s: string) => Number(s.replace(/,/g, ''));

/**
 * Hotel prices from a Google Hotels results page. Returns null unless the page priced the
 * requested number of nights (Google ignores dates it cannot read) and listed at least 5 hotels.
 */
export function parseGoogleHotels(html: string, nights: number): { median: number; low: number; count: number } | null {
  const byHotel = new Map<string, number>();
  for (const m of html.matchAll(/aria-label="Prices starting from \$([\d,]+), ([^"]{1,140})"/g)) {
    const name = m[2].replace(/\s+(GREAT )?DEAL \d+% less than usual$/, '').trim();
    if (!byHotel.has(name)) byHotel.set(name, usdNum(m[1]));
  }
  // "$206 nightly ... $1,156 total ... 5 nights with taxes + fees": checks the dates and gives the tax markup.
  const markups: number[] = [];
  let nightsOk = false;
  for (const m of html.matchAll(/\$([\d,]+) nightly<\/div>(?:<div[^>]*><\/div>)?<div[^>]*>\$([\d,]+) total<\/div><div[^>]*>(\d+) nights? with taxes/g)) {
    const nightly = usdNum(m[1]), total = usdNum(m[2]), n = Number(m[3]);
    if (n !== nights) return null;
    nightsOk = true;
    if (nightly > 0) markups.push(total / n / nightly);
  }
  const prices = [...byHotel.values()].filter((x) => x >= 40 && x <= 5000);
  if (!nightsOk || prices.length < 5) return null;
  const tax = markups.length ? Math.min(1.4, Math.max(1, median(markups))) : 1;
  const sorted = prices.sort((a, b) => a - b);
  return { median: Math.round(median(sorted) * tax), low: Math.round(sorted[Math.floor(sorted.length / 4)] * tax), count: sorted.length };
}

/** Google Hotels search URL for a town and stay. The dates go in the query text, which Google reads. */
export function googleHotelsUrl(town: string, start: string, nights: number): string {
  const f = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).replace(',', '');
  const q = `${town} hotels ${f(start)} to ${f(addDays(start, nights))}`;
  return `https://www.google.com/travel/hotels/${encodeURIComponent(town.split(',')[0])}?q=${encodeURIComponent(q)}&hl=en&gl=us&curr=USD`;
}

/** Adult day ticket prices from an OnTheSnow lift ticket page (its embedded Next.js data). */
export function parseLiftTickets(html: string): { weekday: number; weekend: number | null; updated: string | null } | null {
  const text = html.replace(/\\"/g, '"');
  const wk = text.match(/"adultWeekdayPrice":"([\d,.]+)"/);
  if (!wk) return null;
  const weekday = Math.round(usdNum(wk[1]));
  const we = text.match(/"adultWeekendPrice":"([\d,.]+)"/);
  const weekend = we ? Math.round(usdNum(we[1])) : null;
  const idx = text.indexOf('"adultWeekdayPrice"');
  const near = text.slice(Math.max(0, idx - 3000), idx + 3000).match(/"lastModified":"([^"]+)"/);
  if (!(weekday >= 20 && weekday <= 600)) return null;
  return { weekday, weekend: weekend && weekend >= 20 && weekend <= 600 ? weekend : null, updated: near ? near[1] : null };
}
