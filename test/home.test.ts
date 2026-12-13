import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA as A, HOME_CHOICES, originAirports } from '../src/data/airports';
import { RESORT_BY_ID } from '../src/data/resorts';
import { cheapestOption, costOptions } from '../src/lib/cost';
import { parseSearch } from '../src/lib/params';
import { rankTrips } from '../src/lib/rank';
import type { FareStore } from '../src/lib/fares';

const TODAY = '2026-12-13';

describe('home cities', () => {
  it('expands city codes to their airports', () => {
    expect(originAirports('NYC')!.map((a) => a.iata)).toEqual(['JFK', 'LGA', 'EWR']);
    expect(originAirports('JFK-LGA')!.map((a) => a.iata)).toEqual(['JFK', 'LGA']);
    expect(originAirports('LGA')!.map((a) => a.iata)).toEqual(['LGA']);
    expect(originAirports('SLC')).not.toBeNull();
    expect(originAirports('EGE')).toBeNull(); // a ski gateway, not a home airport
    expect(originAirports('XYZ')).toBeNull();
  });
  it('lists cities first and LaGuardia among the airports', () => {
    expect(HOME_CHOICES[0].iata).toBe('JFK-LGA');
    expect(HOME_CHOICES.some((h) => h.iata === 'LGA' && !h.group)).toBe(true);
  });
  it('accepts city codes in searches', () => {
    expect(parseSearch(new URLSearchParams({ origin: 'nyc' }), TODAY).origin).toBe('NYC');
  });
  it('prices every home airport and picks the cheapest', () => {
    const fares: FareStore = { generatedAt: TODAY, source: 't', routes: {
      'JFK-SLC': [{ d: '2027-01-10', n: 5, usd: 480, at: '2026-12-12T10:00:00Z', via: 't' }],
      'LGA-SLC': [{ d: '2027-01-10', n: 5, usd: 390, at: '2026-12-12T10:00:00Z', via: 't' }],
      'EWR-SLC': [{ d: '2027-01-10', n: 5, usd: 350, at: '2026-12-12T10:00:00Z', via: 't' }],
    } };
    const trip = { start: '2027-01-10', nights: 5, group: 1, pass: null, leadDays: 28, fares, today: TODAY };
    const opts = costOptions(RESORT_BY_ID.alta, { ...trip, origins: originAirports('NYC')! }, A);
    expect(new Set(opts.filter((o) => o.gateway === 'SLC').map((o) => o.from))).toEqual(new Set(['JFK', 'LGA', 'EWR']));
    expect(cheapestOption(opts)).toMatchObject({ from: 'EWR', gateway: 'SLC', flight: 350, flightSource: 'live' });
    expect(cheapestOption(costOptions(RESORT_BY_ID.alta, { ...trip, origins: originAirports('JFK-LGA')! }, A))).toMatchObject({ from: 'LGA', flight: 390 });
  });
});

describe('ranking from a city', () => {
  it('books flights from the airport that won', () => {
    const dates = Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2026, 11, 6 + i)).toISOString().slice(0, 10));
    const w = { dates, todayIndex: 7, snowCm: dates.map(() => 5), tmaxC: dates.map(() => -5), depthCm: 100, seasonCm: 100 };
    const p = parseSearch(new URLSearchParams({ origin: 'NYC', start: '2026-12-20', nights: '4' }), TODAY);
    const res = rankTrips(p, { generatedAt: TODAY, source: 't', resorts: { alta: w } }, null, [RESORT_BY_ID.alta]);
    expect(res[0].cost.from).toMatch(/^(JFK|LGA|EWR)$/);
    expect(decodeURIComponent(res[0].book.find((l) => l.kind === 'flight')!.url)).toContain(`from ${res[0].cost.from}`);
  });
});
