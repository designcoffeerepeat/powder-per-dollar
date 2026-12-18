import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORT_BY_ID } from '../src/data/resorts';
import { cheapestOption, costOptions, estimateFare, estimateLodging, extrasCost, liftCost, liftQuote, priceLevel } from '../src/lib/cost';
import { peakFor } from '../src/lib/dates';

const A = AIRPORT_BY_IATA;

describe('cost model', () => {
  it('prices same-airport trips with no flight', () => {
    expect(estimateFare(A.DEN, A.DEN, '2027-01-22', 4, 30)).toBe(0);
  });

  it('makes regional airports pricier than hubs', () => {
    expect(estimateFare(A.JFK, A.EGE, '2027-01-22', 4, 30)).toBeGreaterThan(estimateFare(A.JFK, A.DEN, '2027-01-22', 4, 30));
  });

  it('raises prices over the holidays and last minute', () => {
    const base = estimateFare(A.ORD, A.SLC, '2027-01-26', 4, 30);
    expect(estimateFare(A.ORD, A.SLC, '2026-12-26', 4, 30)).toBeGreaterThan(base);
    expect(estimateFare(A.ORD, A.SLC, '2027-01-26', 4, 5)).toBeGreaterThan(base);
    expect(peakFor('2027-02-14', 3).label).toBe("Presidents' week");
  });

  it('uses rentals for big groups when cheaper', () => {
    const vail = RESORT_BY_ID.vail;
    expect(estimateLodging(vail, '2027-01-26', 4, 2).type).toBe('hotel');
    expect(estimateLodging(vail, '2027-01-26', 4, 6).type).toBe('rental');
  });

  it('zeroes lift tickets when the pass covers the resort', () => {
    expect(liftCost(RESORT_BY_ID.alta, 'ikon', 4)).toBe(0);
    expect(liftCost(RESORT_BY_ID.alta, 'epic', 4)).toBeGreaterThan(0);
  });

  it('limits Mountain Collective and Indy to 2 free days', () => {
    const alta = RESORT_BY_ID.alta;
    const mc = liftQuote(alta, 'mountain_collective', 5);
    expect(mc.freeDays).toBe(2);
    expect(mc.usd).toBe(Math.round((3 * alta.liftTicketUsd * 0.5) / 5) * 5);
    const indyResort = Object.values(RESORT_BY_ID).find((r) => r.passes.includes('indy'))!;
    const indy = liftQuote(indyResort, 'indy', 4);
    expect(indy.freeDays).toBe(2);
    expect(indy.usd).toBeGreaterThan(0);
    expect(liftQuote(indyResort, 'indy', 2).usd).toBe(0);
  });

  it('uses the best of several passes', () => {
    const alta = RESORT_BY_ID.alta;
    const q = liftQuote(alta, ['mountain_collective', 'ikon'], 5);
    expect(q).toMatchObject({ usd: 0, pass: 'ikon', freeDays: 5 });
    expect(liftQuote(alta, null, 3)).toMatchObject({ pass: null, freeDays: 0, days: 3 });
  });

  it('offers a drive option from nearby origins and picks the cheapest', () => {
    const opts = costOptions(RESORT_BY_ID.alta, { origins: [A.SLC], start: '2027-01-26', nights: 4, group: 2, pass: 'ikon', leadDays: 30 }, A);
    expect(opts.some((o) => o.mode === 'drive')).toBe(true);
    expect(cheapestOption(opts)!.mode).toBe('drive');
    const far = costOptions(RESORT_BY_ID.alta, { origins: [A.MIA], start: '2027-01-26', nights: 4, group: 2, pass: 'ikon', leadDays: 30 }, A);
    expect(far.every((o) => o.mode === 'fly')).toBe(true);
  });

  it('uses the shuttle when no car is needed', () => {
    const opts = costOptions(RESORT_BY_ID.vail, { origins: [A.BOS], start: '2027-01-26', nights: 4, group: 2, pass: 'epic', leadDays: 30 }, A);
    expect(opts.find((o) => o.gateway === 'EGE')!.groundType).toBe('shuttle');
  });
});

describe('fare calibration', () => {
  it('uses spot-checked overrides in both directions', () => {
    expect(estimateFare(A.JFK, A.SLC, '2027-01-08', 4, 27)).toBe(470);
    expect(estimateFare(A.SLC, A.JFK, '2027-01-08', 4, 27)).toBe(470);
  });
  it('keeps transcontinental ski-route fares above $400 off-peak', () => {
    expect(estimateFare(A.BOS, A.SLC, '2027-01-08', 4, 27)).toBeGreaterThan(400);
    expect(estimateFare(A.JFK, A.DEN, '2027-01-08', 4, 27)).toBeGreaterThan(380);
  });
});

describe('flights not needed', () => {
  it('leaves the flight out of every flying option and keeps driving', () => {
    const trip = { origins: [A.JFK], start: '2027-01-26', nights: 4, group: 2, pass: null, leadDays: 30 };
    const withFlights = costOptions(RESORT_BY_ID.alta, trip, A);
    const without = costOptions(RESORT_BY_ID.alta, { ...trip, noFlight: true }, A);
    expect(without.every((o) => o.flight === 0)).toBe(true);
    expect(without.filter((o) => o.mode === 'fly').every((o) => o.flightExcluded)).toBe(true);
    const fly = withFlights.find((o) => o.mode === 'fly')!;
    expect(without.find((o) => o.gateway === fly.gateway)!.total).toBe(fly.total - fly.flight);
  });
});

describe('food and ski rentals', () => {
  it('adds food for each night and rentals from the cheaper shop, none with own gear', () => {
    const vail = RESORT_BY_ID.vail;
    const e = extrasCost(vail, 5, 5);
    expect(e.food).toBeGreaterThanOrEqual(5 * 100 * 0.85);
    expect(e.rentalShopDay).toBeLessThan(e.rentalResortDay);
    expect(e.rentals).toBe(Math.round((e.rentalShopDay * 5) / 5) * 5);
    expect(extrasCost(vail, 5, 5, true).rentals).toBe(0);
    // A pricey town costs more than a cheaper one in the same region.
    expect(priceLevel(vail)).toBeGreaterThan(priceLevel(RESORT_BY_ID['arapahoe-basin']));
  });

  it('puts food and rentals in the total', () => {
    const o = costOptions(RESORT_BY_ID.alta, { origins: [A.MIA], start: '2027-01-26', nights: 4, group: 2, pass: null, leadDays: 30 }, A)[0];
    expect(o.total).toBe(o.flight + o.lodging + o.ground + o.lift + o.food + o.rentals);
  });

  it('prices a one-night trip as one night of lodging, one ski day and two days of car', () => {
    const one = costOptions(RESORT_BY_ID.alta, { origins: [A.MIA], start: '2027-01-26', nights: 1, group: 2, pass: null, leadDays: 30 }, A)[0];
    const two = costOptions(RESORT_BY_ID.alta, { origins: [A.MIA], start: '2027-01-26', nights: 2, group: 2, pass: null, leadDays: 30 }, A)[0];
    expect(one.lift).toBeGreaterThan(0);
    expect(one.lodging).toBeGreaterThan(0);
    expect(one.lift).toBeLessThan(two.lift);
    expect(one.lodging).toBeLessThan(two.lodging);
    expect(one.total).toBe(one.flight + one.lodging + one.ground + one.lift + one.food + one.rentals);
  });

  it('prices a rental car at the gateway even when a shuttle is cheaper', () => {
    const o = costOptions(RESORT_BY_ID.vail, { origins: [A.BOS], start: '2027-01-26', nights: 3, group: 2, pass: null, leadDays: 30 }, A).find((x) => x.gateway === 'EGE')!;
    expect(o.groundType).toBe('shuttle');
    expect(o.carDailyUsd).toBe(A.EGE.carDailyUsd);
    expect(o.carRental).toBe(Math.round((A.EGE.carDailyUsd * 4 + 30) / 2 / 5) * 5);
    expect(o.total).toBe(o.flight + o.lodging + o.ground + o.lift + o.food + o.rentals); // the car is not in the total
  });
});
