import { RESORT_BY_ID } from '../src/data/resorts';
import { describe, expect, it } from 'vitest';
import { makeFixture } from '../scripts/fixture';
import { RESORTS } from '../src/data/resorts';
import type { FareStore } from '../src/lib/fares';
import { addDays } from '../src/lib/dates';
import { rankTrips } from '../src/lib/rank';
import { nearestOrigin, topThisWeek, weekParams } from '../src/lib/week';

const TODAY = '2027-01-10';
const { snap, climo } = makeFixture(TODAY);

describe('topThisWeek', () => {
  it('returns the 3 best-value trips arriving in the next 7 days', () => {
    const w = topThisWeek('DEN', snap, climo);
    expect(w.from).toBe('2027-01-11');
    expect(w.to).toBe('2027-01-17');
    expect(w.picks.length).toBe(3);
    expect(w.picks.map((p) => p.rank)).toEqual([1, 2, 3]);
    for (const p of w.picks) {
      expect(p.start >= w.from && p.start <= w.to).toBe(true);
      expect(p.end).toBe(addDays(p.start, w.nights));
      expect(p.belowFloor).toBe(false);
    }
    expect(w.picks[0].raw).toBeGreaterThanOrEqual(w.picks[1].raw);
    expect(w.picks[1].raw).toBeGreaterThanOrEqual(w.picks[2].raw);
    expect(new Set(w.picks.map((p) => p.resort.id)).size).toBe(3);
  });

  it('matches the full ranking for the same week', () => {
    const all = rankTrips(weekParams('BOS', TODAY), snap, climo).filter((r) => !r.belowFloor);
    expect(topThisWeek('BOS', snap, climo).picks.map((p) => p.resort.id)).toEqual(all.slice(0, 3).map((r) => r.resort.id));
  });

  it('weighs real fares when the fare job has them', () => {
    // From Miami every trip flies, so the test holds however the fixture snow falls.
    const base = topThisWeek('MIA', snap, climo);
    const top = base.picks[0];
    expect(top.cost.mode).toBe('fly');
    // A very expensive real fare on the winner's route should knock it out of first place.
    const at = `${TODAY}T06:00:00Z`;
    const fares: FareStore = {
      generatedAt: at,
      source: 'test',
      // Every airport the winner can be reached from, so a cheaper second airport can't keep it on top.
      routes: Object.fromEntries(RESORT_BY_ID[top.resort.id].gateways.map((g) => [`MIA-${g.iata}`, Array.from({ length: 7 }, (_, i) => ({ d: addDays(TODAY, i + 1), n: 4, usd: 5000, at, via: 'test' }))])),
    };
    const withFares = topThisWeek('MIA', snap, climo, fares);
    const again = withFares.picks.find((p) => p.resort.id === top.resort.id);
    if (again) expect(again.cost.flightSource).not.toBe('model');
    expect(withFares.picks[0].resort.id).not.toBe(top.resort.id);
  });

  it('counts recent and upcoming snow for each pick', () => {
    for (const p of topThisWeek('SLC', snap, climo).picks) {
      const w = snap.resorts[p.resort.id];
      const last3 = w.snowCm.slice(w.todayIndex - 2, w.todayIndex + 1).reduce<number>((a, b) => a + (b ?? 0), 0);
      expect(p.new72hCm).toBe(Math.round(last3));
    }
  });

  it('returns no picks when every resort has thin snow', () => {
    const dry = structuredClone(snap);
    for (const w of Object.values(dry.resorts)) {
      w.snowCm = w.snowCm.map(() => 0);
      w.depthCm = 0;
      w.seasonCm = 0;
    }
    expect(topThisWeek('DEN', dry, climo, null, RESORTS).picks).toEqual([]);
  });
});

describe('nearestOrigin', () => {
  it('picks the closest home airport', () => {
    expect(nearestOrigin(39.74, -104.99)).toBe('DEN');
    expect(nearestOrigin(47.61, -122.33)).toBe('SEA');
    expect(nearestOrigin(42.36, -71.06)).toBe('BOS');
  });
});
