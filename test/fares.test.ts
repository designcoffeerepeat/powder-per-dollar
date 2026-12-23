import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORT_BY_ID } from '../src/data/resorts';
import { costOptions, quoteFare } from '../src/lib/cost';
import { pruneStore, realFare, type FareStore } from '../src/lib/fares';
import { OVERSEAS_FARE_ORIGINS, allRoutes, planRun, sampleDates } from '../scripts/fare-plan';
import { mergeSamples } from '../scripts/fare-merge';

const A = AIRPORT_BY_IATA;
const TODAY = '2026-12-13';
const at = (d: string) => `${d}T06:00:00+00:00`;

const store: FareStore = {
  generatedAt: at(TODAY),
  source: 'test',
  routes: {
    'JFK-SLC': [
      { d: '2027-01-08', n: 4, usd: 512, at: at('2026-12-12'), via: 'agent-reach' },
      { d: '2027-01-22', n: 4, usd: 488, at: at('2026-12-11'), via: 'google-flights' },
      { d: '2027-01-29', n: 4, usd: 460, at: at('2026-12-10'), via: 'google-flights' },
    ],
    'JFK-DEN': [{ d: '2027-01-08', n: 4, usd: 300, at: at('2026-11-20'), via: 'google-flights' }], // too old
  },
};

describe('real fares', () => {
  it('uses an exact-date fare when it is fresh', () => {
    expect(realFare(store, 'JFK', 'SLC', '2027-01-08', 4, TODAY)).toEqual({ usd: 510, source: 'live', checked: '2026-12-12', samples: 1 });
  });

  it('uses the route median for other dates, with holiday markup', () => {
    const plain = realFare(store, 'JFK', 'SLC', '2027-01-26', 4, TODAY)!;
    expect(plain.source).toBe('route');
    expect(plain.usd).toBe(490); // median of 512, 488, 460 = 488, rounded to 5
    const holiday = realFare(store, 'JFK', 'SLC', '2026-12-26', 4, TODAY)!;
    expect(holiday.usd).toBeGreaterThan(plain.usd * 1.5); // holidays x1.4, last minute x1.15
  });

  it('is directional and ignores stale samples', () => {
    expect(realFare(store, 'SLC', 'JFK', '2027-01-08', 4, TODAY)).toBeNull();
    expect(realFare(store, 'JFK', 'DEN', '2027-01-08', 4, TODAY)).toBeNull();
  });

  it('falls back to the model and labels it', () => {
    expect(quoteFare(A.JFK, A.DEN, '2027-01-08', 4, 26, store, TODAY).source).toBe('model');
    expect(quoteFare(A.JFK, A.SLC, '2027-01-08', 4, 26, store, TODAY)).toMatchObject({ usd: 510, source: 'live' });
  });

  it('carries the fare source into cost options', () => {
    const opts = costOptions(RESORT_BY_ID.alta, { origins: [A.JFK], start: '2027-01-08', nights: 4, group: 2, pass: 'ikon', leadDays: 26, fares: store, today: TODAY }, A);
    const slc = opts.find((o) => o.gateway === 'SLC')!;
    expect(slc).toMatchObject({ flight: 510, flightSource: 'live', flightChecked: '2026-12-12' });
  });

  it('prunes departed and stale samples and keeps the newest per date', () => {
    const merged = mergeSamples(store, [{ key: 'JFK-SLC', d: '2027-01-08', n: 4, usd: 530, at: at(TODAY), via: 'agent-reach' }], TODAY, at(TODAY));
    expect(merged.routes['JFK-SLC'].find((s) => s.d === '2027-01-08')!.usd).toBe(530);
    expect(merged.routes['JFK-SLC']).toHaveLength(3);
    expect(merged.routes['JFK-DEN']).toBeUndefined();
    expect(pruneStore(store, '2027-02-01').routes).toEqual({});
  });
});

describe('fare job plan', () => {
  it('covers every home airport to every far-away ski airport', () => {
    const routes = allRoutes();
    expect(routes.length).toBeGreaterThan(1000);
    expect(routes[0][0]).toBe('JFK');
    expect(routes.some(([o, g]) => o === 'DEN' && g === 'EGE')).toBe(false); // drive distance
  });

  it('reads European gateways only from the big transatlantic hubs', () => {
    const routes = allRoutes();
    const toGva = routes.filter(([, g]) => g === 'GVA').map(([o]) => o);
    expect(toGva.sort()).toEqual([...OVERSEAS_FARE_ORIGINS].sort());
    expect(routes.some(([o, g]) => o === 'JFK' && g === 'INN')).toBe(true);
    expect(routes.some(([o, g]) => o === 'BNA' && g === 'GVA')).toBe(false);
    expect(routes.length).toBeLessThan(1500); // keep the twice-daily job about where it was
  });

  it('reads unread routes first and keeps near dates fresh', () => {
    const plan = planRun(store, TODAY, 2000);
    expect(plan.length).toBe(allRoutes().filter(([, to]) => to !== 'SCL').length); // Chile is closed on every sample date
    const slc = plan.find((p) => p.from === 'JFK' && p.to === 'SLC')!;
    expect(plan.indexOf(slc)).toBeGreaterThan(plan.length - 5); // it has fresh data, so it goes last
    expect(slc.d).toBe(sampleDates(TODAY)[0]);
  });
});
