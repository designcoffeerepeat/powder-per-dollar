import type { Airport } from '../data/airports';
import { inEurope, type Pass, type Resort } from '../data/resorts';
import { haversineKm } from './geo';
import { peakFor } from './dates';
import { realFare, type FareQuote, type FareSource, type FareStore } from './fares';

export interface CostOption {
  mode: 'fly' | 'drive';
  from: string | null; // IATA of the home airport flown from, null when driving from home
  gateway: string | null; // IATA of the arrival airport, null when driving from home
  flight: number;
  flightSource: FareSource | null; // null when there is no flight
  flightChecked: string | null; // date the real fare(s) were read
  flightSamples: number;
  lodging: number;
  lodgingType: 'hotel' | 'rental';
  ground: number;
  groundType: 'rental car' | 'shuttle' | 'own car';
  lift: number;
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
  today?: string; // needed with fares
}

const round5 = (x: number) => Math.round(x / 5) * 5;
export const KM_PER_MILE = 1.609;
export const DRIVE_MAX_ROAD_KM = 500;
const ROAD_FACTOR = 1.3; // straight line to road distance
const COST_PER_CAR_KM = 0.2; // fuel plus wear, USD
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

/** Lodging per person: cheaper of hotel rooms (2 per room) or a rental for groups of 3+. */
export function estimateLodging(resort: Resort, start: string, nights: number, group: number) {
  const peak = peakFor(start, nights, inEurope(resort)).mult;
  const rooms = Math.ceil(group / 2);
  const hotel = (resort.hotelNightlyUsd * peak * nights * rooms) / group;
  if (group >= 3) {
    const units = Math.ceil(group / RENTAL_SLEEPS);
    const rental = (resort.hotelNightlyUsd * 1.5 * peak * nights * units) / group;
    if (rental < hotel) return { usd: round5(rental), type: 'rental' as const };
  }
  return { usd: round5(hotel), type: 'hotel' as const };
}

export function liftCost(resort: Resort, pass: Pass | Pass[] | null, skiDays: number): number {
  const held = pass == null ? [] : Array.isArray(pass) ? pass : [pass];
  if (held.some((p) => resort.passes.includes(p))) return 0;
  return round5(resort.liftTicketUsd * 0.85 * skiDays); // assumes buying a few days ahead
}

export function costOptions(resort: Resort, trip: TripInput, airports: Record<string, Airport>): CostOption[] {
  const { origins, start, nights, group, pass, leadDays, fares, today } = trip;
  const lodging = estimateLodging(resort, start, nights, group);
  const lift = liftCost(resort, pass, Math.max(nights, 1));
  // Label whichever peak costs more: US travel dates (flights) or local holidays (lodging in Europe).
  const flightPeak = peakFor(start, nights);
  const stayPeak = peakFor(start, nights, inEurope(resort));
  const peakLabel = (stayPeak.mult > flightPeak.mult ? stayPeak : flightPeak).label;
  const out: CostOption[] = [];

  resort.gateways.forEach((g, idx) => {
    const airport = airports[g.iata];
    if (!airport) return;
    const car = (airport.carDailyUsd * (nights + 1) + 30) / group;
    // In Europe trains and coaches run from every gateway, so scale the fare by transfer time.
    const shuttleOneWay = resort.shuttleUsd == null ? null : idx === 0 ? resort.shuttleUsd : inEurope(resort) ? resort.shuttleUsd * (g.driveMin / resort.gateways[0].driveMin) : null;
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
    // One option per home airport, so a city with several airports shows the price from each.
    for (const origin of origins) {
      const fare = quoteFare(origin, airport, start, nights, leadDays, fares, today);
      const flight = fare.usd;
      out.push({ mode: 'fly', from: origin.iata, gateway: g.iata, flight, flightSource: flight > 0 ? fare.source : null, flightChecked: fare.checked, flightSamples: fare.samples, lodging: lodging.usd, lodgingType: lodging.type, ground, groundType, lift, total: flight + lodging.usd + ground + lift, transferMin: g.driveMin, peakLabel });
    }
  });

  // Driving from home: measured from the first airport of the city, close enough for a drive estimate.
  const origin = origins[0];
  const roadKm = haversineKm(origin.lat, origin.lon, resort.lat, resort.lon) * ROAD_FACTOR;
  if (roadKm <= DRIVE_MAX_ROAD_KM) {
    const ground = round5((roadKm * 2 * COST_PER_CAR_KM) / group);
    out.push({ mode: 'drive', from: null, gateway: null, flight: 0, flightSource: null, flightChecked: null, flightSamples: 0, lodging: lodging.usd, lodgingType: lodging.type, ground, groundType: 'own car', lift, total: lodging.usd + ground + lift, transferMin: Math.round((roadKm / 75) * 60), peakLabel });
  }
  return out;
}

export function cheapestOption(options: CostOption[]): CostOption | null {
  return options.reduce<CostOption | null>((best, o) => (!best || o.total < best.total ? o : best), null);
}
