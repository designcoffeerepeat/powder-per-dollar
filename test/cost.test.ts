import { describe, expect, it } from 'vitest';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORT_BY_ID } from '../src/data/resorts';
import { cheapestOption, costOptions, estimateFare, estimateLodging, liftCost } from '../src/lib/cost';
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
