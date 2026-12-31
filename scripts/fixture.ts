// Synthetic snow data for LOCAL DEVELOPMENT AND TESTS ONLY. Never load into production KV.
// Usage: npx tsx scripts/fixture.ts [snapshot.out.json] [climatology.out.json] [today]
import { writeFileSync } from 'node:fs';
import { RESORTS } from '../src/data/resorts';
import { inSeason } from '../src/lib/season';
import { addDays } from '../src/lib/dates';
import type { Climatology, Snapshot } from '../src/lib/types';
import type { LongRangeStore, OddsDay } from '../src/lib/longrange';
import { percents } from './transform';
import { ONTHESNOW_PATHS, reportUrl, type LiftsSnapshot } from '../src/lib/lifts';

export function makeFixture(today: string): { snap: Snapshot; climo: Climatology } {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const snap: Snapshot = { generatedAt: `${today}T12:00:00Z`, source: 'FIXTURE (synthetic, not real data)', resorts: {} };
  const climo: Climatology = { generatedAt: `${today}T12:00:00Z`, years: 'FIXTURE', resorts: {} };
  const dates = Array.from({ length: 23 }, (_, i) => addDays(today, i - 7));
  for (const r of RESORTS) {
    const stormDay = Math.floor(rand() * 20);
    const snowCm = dates.map((_, i) => (Math.abs(i - stormDay) <= 1 ? Math.round(rand() * 25) : rand() < 0.2 ? Math.round(rand() * 6) : 0));
    snap.resorts[r.id] = {
      dates,
      todayIndex: 7,
      snowCm,
      tmaxC: dates.map(() => Math.round(-10 + rand() * 12)),
      rainMm: dates.map(() => (rand() < 0.05 ? 3 : 0)),
      tminC: dates.map(() => Math.round(-22 + rand() * 8)),
      sunPct: dates.map(() => Math.round(rand() * 100)),
      depthCm: Math.round(40 + rand() * 160),
      seasonCm: Math.round(50 + rand() * 250),
    };
    const peak = 60 + rand() * 120;
    climo.resorts[r.id] = [peak, peak * 0.9, peak * 0.8, peak * 0.5, 5, 0, 0, 0, 0, 5, peak * 0.5, peak * 0.8].map((x) => Math.round(x));
  }
  // Southern Hemisphere: winter averages six months later, and bare ground while closed.
  for (const r of RESORTS.filter((x) => x.season)) {
    const c = climo.resorts[r.id];
    climo.resorts[r.id] = [...c.slice(6), ...c.slice(0, 6)];
    if (!inSeason(r, today)) Object.assign(snap.resorts[r.id], { snowCm: dates.map(() => 0), tmaxC: dates.map(() => 14), rainMm: dates.map(() => 0), depthCm: 0, seasonCm: null });
  }
  return { snap, climo };
}

/** Fake lift and trail counts, for local development only. */
export function makeLiftsFixture(today: string): LiftsSnapshot {
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const out: LiftsSnapshot = { checkedAt: `${today}T12:30:00Z`, source: 'FIXTURE (synthetic, not real data)', resorts: {} };
  for (const r of RESORTS) {
    const liftsTotal = 6 + Math.floor(rand() * 30);
    const trailsTotal = 50 + Math.floor(rand() * 250);
    const share = rand();
    const closed = share < 0.08 || !inSeason(r, today);
    out.resorts[r.id] = {
      liftsOpen: closed ? 0 : Math.max(1, Math.round(liftsTotal * share)),
      liftsTotal,
      trailsOpen: closed ? 0 : Math.max(1, Math.round(trailsTotal * share * 0.8)),
      trailsTotal,
      open: !closed,
      reportedAt: `${today}T${String(8 + Math.floor(rand() * 4)).padStart(2, '0')}:15:00Z`,
      url: reportUrl(ONTHESNOW_PATHS[r.id] ?? ''),
    };
  }
  return out;
}

/** Fake long-range odds, for local development only. */
export function makeLongRangeFixture(today: string): LongRangeStore {
  let seed = 11;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const day = (date: string): OddsDay => {
    const [snow, rain, sun, cloud] = percents([5 + rand() * 55, rand() * 12, 10 + rand() * 40, 10 + rand() * 30]);
    const mid = -8 + rand() * 6;
    return { date, snow, rain, sun, cloud, hiC: [mid - 6, mid + 6] };
  };
  const resorts = Object.fromEntries(RESORTS.map((r) => [r.id, Array.from({ length: 24 }, (_, i) => day(addDays(today, 9 + i)))]));
  return { generatedAt: new Date().toISOString(), source: 'FIXTURE (synthetic, not real data)', resorts };
}

if (process.argv[1]?.endsWith('fixture.ts')) {
  const today = process.argv[4] ?? new Date().toISOString().slice(0, 10);
  const { snap, climo } = makeFixture(today);
  writeFileSync(process.argv[2] ?? '.fixture-snapshot.json', JSON.stringify(snap));
  writeFileSync(process.argv[3] ?? '.fixture-climatology.json', JSON.stringify(climo));
  writeFileSync('.fixture-lifts.json', JSON.stringify(makeLiftsFixture(today)));
  writeFileSync('.fixture-longrange.json', JSON.stringify(makeLongRangeFixture(today)));
  console.log(`Wrote fixture data for ${today}`);
}
