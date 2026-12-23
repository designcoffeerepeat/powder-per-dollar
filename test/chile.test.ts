import { describe, expect, it } from 'vitest';
import { makeFixture, makeLiftsFixture } from '../scripts/fixture';
import { planRun } from '../scripts/fare-plan';
import { seasonStart } from '../scripts/transform';
import { AIRPORT_BY_IATA } from '../src/data/airports';
import { RESORTS, RESORT_BY_ID, continentOf, inSouthernHemisphere } from '../src/data/resorts';
import { costOptions } from '../src/lib/cost';
import { peakFor } from '../src/lib/dates';
import { directionsFor } from '../src/lib/directions';
import { deepLinks } from '../src/lib/links';
import { mountainRow } from '../src/lib/mountains';
import { parseSearch } from '../src/lib/params';
import { closedForTrip, rankTrips } from '../src/lib/rank';
import { inSeason, nextOpening, seasonStatus, tripInSeason } from '../src/lib/season';
import { normalToDate } from '../src/lib/snow';
import { topThisWeek } from '../src/lib/week';

const TODAY = '2026-12-23';
const chile = RESORTS.filter((r) => r.country === 'CL');
const ids = ['el-colorado', 'la-parva', 'portillo', 'valle-nevado'];
const q = (s: string, today = TODAY) => parseSearch(new URLSearchParams(s), today);

describe('Chilean resorts', () => {
  it('has the four resorts near Santiago with sane data', () => {
    expect(chile.map((r) => r.id).sort()).toEqual(ids);
    for (const r of chile) {
      expect(continentOf(r.region)).toBe('sa');
      expect(r.lat, r.id).toBeLessThan(-32);
      expect(r.lon, r.id).toBeLessThan(-70);
      expect(r.season, r.id).toBeDefined();
      expect(r.gateways.map((g) => g.iata)).toEqual(['SCL']);
    }
    for (const r of RESORTS) expect(!!r.season, r.id).toBe(inSouthernHemisphere(r));
  });

  it('puts only Valle Nevado on the passes we track', () => {
    expect(RESORT_BY_ID['valle-nevado'].passes).toEqual(['ikon', 'mountain_collective']);
    for (const id of ['la-parva', 'el-colorado', 'portillo']) expect(RESORT_BY_ID[id].passes, id).toEqual([]);
  });

  it('knows the usual season, including trips that run past closing day', () => {
    const vn = RESORT_BY_ID['valle-nevado'];
    expect(inSeason(vn, '2027-01-10')).toBe(false);
    expect(inSeason(vn, '2027-06-18')).toBe(true);
    expect(tripInSeason(vn, '2027-10-08', 3)).toBe(true); // last ski day is closing day
    expect(tripInSeason(vn, '2027-10-08', 5)).toBe(false);
    expect(nextOpening(vn, '2026-12-23')).toBe('2027-06-18');
    expect(nextOpening(vn, '2027-07-01')).toBe('2027-07-01');
    expect(seasonStatus(vn, TODAY)).toEqual({ opens: '2027-06-18', closes: '2027-10-10', closedNow: true });
    expect(seasonStatus(RESORT_BY_ID.vail, TODAY)).toBeNull();
  });

  it('leaves them out of winter results and the weekly top 3, and says they are closed', () => {
    const { snap, climo } = makeFixture(TODAY);
    const p = q('origin=JFK&start=2027-01-10');
    expect(rankTrips(p, snap, climo).some((r) => ids.includes(r.resort.id))).toBe(false);
    expect(closedForTrip(p, TODAY).map((r) => r.id).sort()).toEqual(ids);
    expect(closedForTrip(q('origin=JFK&start=2027-01-10&pass=ikon'), TODAY).map((r) => r.id)).toEqual(['valle-nevado']);
    expect(closedForTrip(q('origin=JFK&start=2027-01-10&regions=utah'), TODAY)).toEqual([]);
    expect(topThisWeek('JFK', snap, climo).picks.some((r) => ids.includes(r.resort.id))).toBe(false);
  });

  it('ranks and prices them once the dates are in season', () => {
    const { snap, climo } = makeFixture(TODAY);
    const p = q('origin=JFK&start=2027-06-20&nights=5&regions=chilean-andes');
    const res = rankTrips(p, snap, climo);
    expect(res.map((r) => r.resort.id).sort()).toEqual(['portillo', 'valle-nevado']);
    expect(closedForTrip(p, TODAY).map((r) => r.id).sort()).toEqual(['el-colorado', 'la-parva']);
    for (const r of res) {
      expect(r.cost).toMatchObject({ mode: 'fly', from: 'JFK', gateway: 'SCL' });
      expect(r.cost.flight).toBeGreaterThan(700);
      expect(r.cost.flight).toBeLessThan(1100);
      expect(r.snow.weights).toEqual([0, 0, 1]); // bare summer ground does not count against winter
    }
  });

  it('shows closed, not missing, in the mountain list', () => {
    const { snap, climo } = makeFixture(TODAY);
    const lifts = makeLiftsFixture(TODAY);
    const row = mountainRow(RESORT_BY_ID.portillo, { ...snap.resorts.portillo, snowCm: snap.resorts.portillo.dates.map(() => 30) }, climo.resorts.portillo, lifts.resorts.portillo);
    expect(row.season?.closedNow).toBe(true);
    expect(row).toMatchObject({ storm: null, pctOpen: null, pctOfNormal: null, snowSince: 'May 1' });
    expect(mountainRow(RESORT_BY_ID.vail, snap.resorts.vail, undefined, undefined)).toMatchObject({ season: null, snowSince: 'Nov 1' });
  });

  it('counts the snow year from May 1', () => {
    expect(seasonStart('2027-07-10', true)).toBe('2027-05-01');
    expect(seasonStart('2026-12-23', true)).toBeNull();
    expect(seasonStart('2026-12-23')).toBe('2026-11-01');
    const monthly = [0, 0, 0, 0, 31, 60, 93, 0, 0, 0, 0, 0];
    expect(normalToDate(monthly, '2027-06-30', '05-01')).toBeCloseTo(91);
  });

  it('uses Chilean holidays for lodging and links like other overseas resorts', () => {
    expect(peakFor('2027-07-05', 5, 'sa').label).toBe('Chilean winter holidays');
    expect(peakFor('2027-07-05', 5).label).toBeNull();
    const r = RESORT_BY_ID['valle-nevado'];
    expect(directionsFor(r)).toEqual({ to: 'Valle Nevado ski resort, Chile', from: 'Santiago airport (SCL)' });
    const links = deepLinks(r, 'JFK', 'SCL', '2027-06-20', 5, 2);
    expect(links.some((l) => l.kind === 'transfer')).toBe(true);
    expect(links.some((l) => l.label === 'Turo')).toBe(false);
    expect(costOptions(r, { origins: [AIRPORT_BY_IATA.MIA], start: '2027-06-20', nights: 5, group: 2, pass: 'ikon', leadDays: 179 }, AIRPORT_BY_IATA)[0].lift).toBe(0);
  });

  it('reads fares to Santiago only for dates in season', () => {
    expect(planRun(null, TODAY, 5000).some((i) => i.to === 'SCL')).toBe(false);
    const may = planRun(null, '2027-05-10', 5000).filter((i) => i.to === 'SCL');
    expect(may.length).toBe(10);
    for (const i of may) expect(i.d >= '2027-06-18').toBe(true);
  });
});
