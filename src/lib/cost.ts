import type { Airport } from '../data/airports';
import { continentOf, isOverseas, RESORTS, type Pass, type Region, type Resort } from '../data/resorts';
import { AREA_COSTS } from '../data/extras';
import { haversineKm } from './geo';
import { peakFor } from './dates';
import { realFare, type FareQuote, type FareSource, type FareStore } from './fares';
import { realHotel, realLiftDays, type PriceSource, type PriceStore } from './prices';

export interface CostOption {
  mode: 'fly' | 'drive';
  from: string | null; // IATA of the home airport flown from, null when driving from home
  gateway: string | null; // IATA of the arrival airport, null when driving from home
  flight: number;
  flightSource: FareSource | null; // null when there is no flight
  flightChecked: string | null; // date the real fare(s) were read
  flightSamples: number;
  flightExcluded: boolean; // the visitor said flights aren't needed, so flight is 0 here
  lodging: number;
  lodgingType: 'hotel' | 'rental';
  lodgingSource: PriceSource;
  lodgingChecked: string | null;
  lodgingSamples: number;
  lodgingNightly: number; // per hotel room (2 people), before splitting
  ground: number;
  groundType: 'rental car' | 'shuttle' | 'own car';
  carRental: number | null; // a rental car at the gateway per person, even when a shuttle is cheaper; null when driving from home
  carDailyUsd: number | null; // that airport's daily rental rate, before splitting
  lift: number;
  food: number; // eating out, estimate
  rentals: number; // ski or board rental, estimate; 0 with own gear
  rentalShopDay: number; // independent shop in the area, per day
  rentalResortDay: number; // the resort's own rental shop, per day
  liftDays: number;
  liftFreeDays: number; // ski days covered by a pass
  liftPass: Pass | null;
  liftSource: PriceSource;
  liftChecked: string | null;
  liftDayUsd: number; // typical day ticket used
  total: number;
  transferMin: number; // airport-to-resort or home-to-resort drive time
  peakLabel: string | null;
}

export interface TripInput {
  origins: Airport[]; // every home airport to price from (one, or a city's airports)
  start: string;
  nights: number;
  group: number;
  pass: Pass | Pass[] | null; // one pass or several; lifts are free if any covers the resort
  leadDays: number; // days from today until departure
  fares?: FareStore | null; // real fares from the fare job
  prices?: PriceStore | null; // real hotel and lift prices from the price job
  noFlight?: boolean; // flights not needed (driving, or already booked): flight cost left out
  ownGear?: boolean; // brings own skis or board: no rentals
  today?: string; // needed with fares
}

const round5 = (x: number) => Math.round(x / 5) * 5;
export const KM_PER_MILE = 1.609;
export const DRIVE_MAX_ROAD_KM = 500;
const ROAD_FACTOR = 1.3; // straight line to road distance
const COST_PER_CAR_KM = 0.08; // gas only, USD: about 25 mpg at $3.10 a gallon (13 cents a mile)
const RENTAL_SLEEPS = 6;

/**
 * Spot-checked off-peak round-trip economy fares (USD per person) for specific routes.
 * These replace the distance formula. Add a route whenever a real search disagrees with the model.
 * Keys are sorted airport pairs, so 'JFK-SLC' also covers SLC to JFK.
 */
export const FARE_OVERRIDES: Record<string, { usd: number; checked: string }> = {
  'JFK-SLC': { usd: 470, checked: '2026-12-12, user search: nothing under $450 RT in early January' },
};

const routeKey = (a: string, b: string) => [a, b].sort().join('-');

/** Off-peak round-trip fare from the distance model (winter ski-route calibration). */
export function modelFare(from: Airport, to: Airport): number {
  const miles = haversineKm(from.lat, from.lon, to.lat, to.lon) / KM_PER_MILE;
  return (150 + 0.16 * miles) * from.fareFactor * to.fareFactor;
}

/** Round-trip economy fare estimate per person. Not a live price. */
export function estimateFare(from: Airport, to: Airport, start: string, nights: number, leadDays: number): number {
  if (from.iata === to.iata) return 0;
  const override = FARE_OVERRIDES[routeKey(from.iata, to.iata)];
  const base = override ? override.usd : modelFare(from, to);
  const lastMinute = leadDays < 14 ? 1.15 : 1;
  return round5(base * peakFor(start, nights).mult * lastMinute);
}

/** Flight price per person: a real fare when the fare job has one, otherwise the model. */
export function quoteFare(from: Airport, to: Airport, start: string, nights: number, leadDays: number, fares?: FareStore | null, today?: string): FareQuote {
  if (from.iata === to.iata) return { usd: 0, source: 'model', checked: null, samples: 0 };
  const real = fares && today ? realFare(fares, from.iata, to.iata, start, nights, today) : null;
  return real ?? { usd: estimateFare(from, to, start, nights, leadDays), source: 'model', checked: null, samples: 0 };
}

export interface LodgingQuote {
  usd: number;
  type: 'hotel' | 'rental';
  source: PriceSource;
  checked: string | null;
  samples: number;
  nightly: number;
}

/**
 * Lodging per person: cheaper of hotel rooms (2 per room) or a rental for groups of 3+.
 * Uses real Google Hotels prices for the resort when the price job has them, otherwise the resort's estimate.
 */
export function estimateLodging(resort: Resort, start: string, nights: number, group: number, prices?: PriceStore | null, today?: string): LodgingQuote {
  const real = prices && today ? realHotel(prices, resort.id, start, nights, today, continentOf(resort.region)) : null;
  const nightly = real ? real.nightly : resort.hotelNightlyUsd * peakFor(start, nights, continentOf(resort.region)).mult;
  const src = { source: real?.source ?? ('model' as const), checked: real?.checked ?? null, samples: real?.samples ?? 0, nightly: round5(nightly) };
  const rooms = Math.ceil(group / 2);
  const hotel = (nightly * nights * rooms) / group;
  if (group >= 3) {
    const units = Math.ceil(group / RENTAL_SLEEPS);
    const rental = (nightly * 1.5 * nights * units) / group;
    if (rental < hotel) return { usd: round5(rental), type: 'rental', ...src };
  }
  return { usd: round5(hotel), type: 'hotel', ...src };
}

/**
 * What each pass gives at a resort it covers, per trip. Epic and Ikon: every day of a trip this long
 * (partner limits are 5 to 7 days and trips are at most 10 nights, so close enough).
 * Mountain Collective: 2 free days, then 50% off window tickets. Indy: 2 free days, then full price.
 */
export const PASS_RULES: Record<Pass, { freeDays: number; afterPct: number; label: string }> = {
  epic: { freeDays: Infinity, afterPct: 1, label: 'Epic' },
  ikon: { freeDays: Infinity, afterPct: 1, label: 'Ikon' },
  mountain_collective: { freeDays: 2, afterPct: 0.5, label: 'Mountain Collective' },
  indy: { freeDays: 2, afterPct: 1, label: 'Indy' },
};
const BUY_AHEAD = 0.85; // buying online a few days ahead is about 15% under the window price

export interface LiftQuote {
  usd: number;
  days: number;
  freeDays: number; // ski days your pass covers
  pass: Pass | null; // the pass used, null when buying tickets
  source: PriceSource; // 'live' when the resort's posted price was read recently
  checked: string | null;
  dayUsd: number; // typical day ticket used
}

/**
 * Lift tickets per person for the trip, using whichever held pass costs least here.
 * `dayPrices` are the resort's real posted prices for each ski day (weekends can cost more);
 * without them the estimate is the stored window price less about 15% for buying ahead.
 */
export function liftQuote(resort: Resort, pass: Pass | Pass[] | null, skiDays: number, real?: { days: number[]; checked: string } | null): LiftQuote {
  const held = pass == null ? [] : Array.isArray(pass) ? pass : [pass];
  const days = real?.days.length === skiDays ? real.days : Array.from({ length: skiDays }, () => resort.liftTicketUsd * BUY_AHEAD);
  const window = real ? days : days.map(() => resort.liftTicketUsd);
  const src = { source: real ? ('live' as const) : ('model' as const), checked: real?.checked ?? null, dayUsd: Math.round(days[0] ?? 0) };
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  let best: LiftQuote = { usd: round5(sum(days)), days: skiDays, freeDays: 0, pass: null, ...src };
  for (const p of held) {
    if (!resort.passes.includes(p)) continue;
    const rule = PASS_RULES[p];
    const free = Math.min(skiDays, rule.freeDays);
    // Free days go on the priciest days; the rest are bought (Mountain Collective: half the window price).
    const order = days.map((_, i) => i).sort((a, b) => days[b] - days[a]);
    const paid = order.slice(free);
    const usd = round5(sum(paid.map((i) => (rule.afterPct < 1 ? window[i] * rule.afterPct : days[i]))));
    if (usd < best.usd || (usd === best.usd && free > best.freeDays)) best = { usd, days: skiDays, freeDays: free, pass: p, ...src };
  }
  return best;
}

export function liftCost(resort: Resort, pass: Pass | Pass[] | null, skiDays: number): number {
  return liftQuote(resort, pass, skiDays).usd;
}

/** How pricey a resort's town is against its region: its hotel estimate over the region's middle one, kept to 0.85 to 1.4. */
const regionHotelMedian = (() => {
  const by = new Map<Region, number[]>();
  for (const r of RESORTS) by.set(r.region, [...(by.get(r.region) ?? []), r.hotelNightlyUsd]);
  const out = new Map<Region, number>();
  for (const [k, xs] of by) {
    const s = [...xs].sort((a, b) => a - b);
    out.set(k, s[s.length >> 1]);
  }
  return out;
})();
export function priceLevel(resort: Resort): number {
  const mid = regionHotelMedian.get(resort.region) ?? resort.hotelNightlyUsd;
  return Math.min(1.4, Math.max(0.85, resort.hotelNightlyUsd / mid));
}

/**
 * Food and drink and ski rentals per person. Estimates from regional prices (src/data/extras.ts),
 * scaled by how pricey the town is. Rentals use the cheaper of an independent shop in the area
 * (booked ahead) and the resort's own shop; zero when bringing your own gear.
 */
export function extrasCost(resort: Resort, nights: number, skiDays: number, ownGear = false) {
  const a = AREA_COSTS[resort.region];
  const lvl = priceLevel(resort);
  const shopDay = Math.round(a.shopRentalDay * Math.sqrt(lvl));
  const resortDay = Math.round(a.resortRentalDay * lvl);
  return {
    food: round5(a.foodDay * lvl * Math.max(nights, 1)),
    rentals: ownGear ? 0 : round5(Math.min(shopDay, resortDay) * skiDays),
    rentalShopDay: shopDay,
    rentalResortDay: resortDay,
  };
}

export function costOptions(resort: Resort, trip: TripInput, airports: Record<string, Airport>): CostOption[] {
  const { origins, start, nights, group, pass, leadDays, fares, prices, today, noFlight, ownGear } = trip;
  const lodging = estimateLodging(resort, start, nights, group, prices, today);
  const skiDays = Math.max(nights, 1);
  const lq = liftQuote(resort, pass, skiDays, prices && today ? realLiftDays(prices, resort.id, start, skiDays, today) : null);
  const lift = lq.usd;
  const extras = extrasCost(resort, nights, skiDays, ownGear);
  const more = extras.food + extras.rentals;
  const liftInfo = { liftDays: lq.days, liftFreeDays: lq.freeDays, liftPass: lq.pass, liftSource: lq.source, liftChecked: lq.checked, liftDayUsd: lq.dayUsd };
  const lodgingInfo = { lodgingSource: lodging.source, lodgingChecked: lodging.checked, lodgingSamples: lodging.samples, lodgingNightly: lodging.nightly };
  // Label whichever peak costs more: US travel dates (flights) or local holidays (lodging abroad).
  const flightPeak = peakFor(start, nights);
  const stayPeak = peakFor(start, nights, continentOf(resort.region));
  const peakLabel = (stayPeak.mult > flightPeak.mult ? stayPeak : flightPeak).label;
  const out: CostOption[] = [];

  resort.gateways.forEach((g, idx) => {
    const airport = airports[g.iata];
    if (!airport) return;
    const car = (airport.carDailyUsd * (nights + 1) + 30) / group;
    // In Europe trains and coaches run from every gateway, so scale the fare by transfer time.
    const shuttleOneWay = resort.shuttleUsd == null ? null : idx === 0 ? resort.shuttleUsd : isOverseas(resort) ? resort.shuttleUsd * (g.driveMin / resort.gateways[0].driveMin) : null;
    const shuttle = shuttleOneWay != null ? shuttleOneWay * 2 : null;
    let ground: number;
    let groundType: CostOption['groundType'];
    if (resort.carNeeded === 'no' && shuttle != null) {
      ground = shuttle;
      groundType = 'shuttle';
    } else if (resort.carNeeded === 'recommended' && shuttle != null && shuttle < car) {
      ground = shuttle;
      groundType = 'shuttle';
    } else {
      ground = car;
      groundType = 'rental car';
    }
    ground = round5(ground);
    const carInfo = { carRental: round5(car), carDailyUsd: airport.carDailyUsd };
    // One option per home airport, so a city with several airports shows the price from each.
    for (const origin of origins) {
      const fare = quoteFare(origin, airport, start, nights, leadDays, fares, today);
      const flight = noFlight ? 0 : fare.usd;
      out.push({ mode: 'fly', from: origin.iata, gateway: g.iata, flight, flightSource: flight > 0 ? fare.source : null, flightChecked: fare.checked, flightSamples: fare.samples, flightExcluded: !!noFlight && fare.usd > 0, lodging: lodging.usd, lodgingType: lodging.type, ...lodgingInfo, ground, groundType, ...carInfo, lift, ...extras, ...liftInfo, total: flight + lodging.usd + ground + lift + more, transferMin: g.driveMin, peakLabel });
    }
  });

  // Driving from home: measured from the first airport of the city, close enough for a drive estimate.
  const origin = origins[0];
  const roadKm = haversineKm(origin.lat, origin.lon, resort.lat, resort.lon) * ROAD_FACTOR;
  if (roadKm <= DRIVE_MAX_ROAD_KM) {
    const ground = round5((roadKm * 2 * COST_PER_CAR_KM) / group);
    out.push({ mode: 'drive', from: null, gateway: null, flight: 0, flightSource: null, flightChecked: null, flightSamples: 0, flightExcluded: false, lodging: lodging.usd, lodgingType: lodging.type, ...lodgingInfo, ground, groundType: 'own car', carRental: null, carDailyUsd: null, lift, ...extras, ...liftInfo, total: lodging.usd + ground + lift + more, transferMin: Math.round((roadKm / 75) * 60), peakLabel });
  }
  return out;
}

export function cheapestOption(options: CostOption[]): CostOption | null {
  return options.reduce<CostOption | null>((best, o) => (!best || o.total < best.total ? o : best), null);
}
