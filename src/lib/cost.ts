import type { Airport } from '../data/airports';
import type { Pass, Resort } from '../data/resorts';
import { haversineKm } from './geo';
import { peakFor } from './dates';

export interface CostOption {
  mode: 'fly' | 'drive';
  gateway: string | null; // IATA of the arrival airport, null when driving from home
  flight: number;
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
  origin: Airport;
  start: string;
  nights: number;
  group: number;
  pass: Pass | null;
  leadDays: number; // days from today until departure
}

const round5 = (x: number) => Math.round(x / 5) * 5;
export const KM_PER_MILE = 1.609;
export const DRIVE_MAX_ROAD_KM = 500;
const ROAD_FACTOR = 1.3; // straight line to road distance
const COST_PER_CAR_KM = 0.2; // fuel plus wear, USD
const RENTAL_SLEEPS = 6;

/** Round-trip economy fare estimate per person. Calibrate against spot checks. */
export function estimateFare(from: Airport, to: Airport, start: string, nights: number, leadDays: number): number {
  if (from.iata === to.iata) return 0;
  const miles = haversineKm(from.lat, from.lon, to.lat, to.lon) / KM_PER_MILE;
  const base = 110 + 0.13 * miles;
  const lastMinute = leadDays < 14 ? 1.15 : 1;
  return round5(base * from.fareFactor * to.fareFactor * peakFor(start, nights).mult * lastMinute);
}

/** Lodging per person: cheaper of hotel rooms (2 per room) or a rental for groups of 3+. */
export function estimateLodging(resort: Resort, start: string, nights: number, group: number) {
  const peak = peakFor(start, nights).mult;
  const rooms = Math.ceil(group / 2);
  const hotel = (resort.hotelNightlyUsd * peak * nights * rooms) / group;
  if (group >= 3) {
    const units = Math.ceil(group / RENTAL_SLEEPS);
    const rental = (resort.hotelNightlyUsd * 1.5 * peak * nights * units) / group;
    if (rental < hotel) return { usd: round5(rental), type: 'rental' as const };
  }
  return { usd: round5(hotel), type: 'hotel' as const };
}

export function liftCost(resort: Resort, pass: Pass | null, skiDays: number): number {
  if (pass && resort.passes.includes(pass)) return 0;
  return round5(resort.liftTicketUsd * 0.85 * skiDays); // assumes buying a few days ahead
}

export function costOptions(resort: Resort, trip: TripInput, airports: Record<string, Airport>): CostOption[] {
  const { origin, start, nights, group, pass, leadDays } = trip;
  const lodging = estimateLodging(resort, start, nights, group);
  const lift = liftCost(resort, pass, Math.max(nights, 1));
  const peakLabel = peakFor(start, nights).label;
  const out: CostOption[] = [];

  resort.gateways.forEach((g, idx) => {
    const airport = airports[g.iata];
    if (!airport) return;
    const flight = estimateFare(origin, airport, start, nights, leadDays);
    const car = (airport.carDailyUsd * (nights + 1) + 30) / group;
    const shuttle = idx === 0 && resort.shuttleUsd != null ? resort.shuttleUsd * 2 : null;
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
    out.push({ mode: 'fly', gateway: g.iata, flight, lodging: lodging.usd, lodgingType: lodging.type, ground, groundType, lift, total: flight + lodging.usd + ground + lift, transferMin: g.driveMin, peakLabel });
  });

  const roadKm = haversineKm(origin.lat, origin.lon, resort.lat, resort.lon) * ROAD_FACTOR;
  if (roadKm <= DRIVE_MAX_ROAD_KM) {
    const ground = round5((roadKm * 2 * COST_PER_CAR_KM) / group);
    out.push({ mode: 'drive', gateway: null, flight: 0, lodging: lodging.usd, lodgingType: lodging.type, ground, groundType: 'own car', lift, total: lodging.usd + ground + lift, transferMin: Math.round((roadKm / 75) * 60), peakLabel });
  }
  return out;
}

export function cheapestOption(options: CostOption[]): CostOption | null {
  return options.reduce<CostOption | null>((best, o) => (!best || o.total < best.total ? o : best), null);
}
