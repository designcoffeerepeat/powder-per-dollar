// Synthetic snow data for LOCAL DEVELOPMENT AND TESTS ONLY. Never load into production KV.
// Usage: npx tsx scripts/fixture.ts [snapshot.out.json] [climatology.out.json] [today]
import { writeFileSync } from 'node:fs';
import { RESORTS } from '../src/data/resorts';
import { addDays } from '../src/lib/dates';
import type { Climatology, Snapshot } from '../src/lib/types';

export function makeFixture(today: string): { snap: Snapshot; climo: Climatology } {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const snap: Snapshot = { generatedAt: `${today}T12:00:00Z`, source: 'FIXTURE (synthetic, not real data)', resorts: {} };
  const climo: Climatology = { generatedAt: `${today}T12:00:00Z`, years: 'FIXTURE', resorts: {} };
  for (const r of RESORTS) {
    const dates = Array.from({ length: 23 }, (_, i) => addDays(today, i - 7));
    const stormDay = Math.floor(rand() * 20);
    const snowCm = dates.map((_, i) => (Math.abs(i - stormDay) <= 1 ? Math.round(rand() * 25) : rand() < 0.2 ? Math.round(rand() * 6) : 0));
    snap.resorts[r.id] = {
      dates,
      todayIndex: 7,
      snowCm,
      tmaxC: dates.map(() => Math.round(-10 + rand() * 12)),
      rainMm: dates.map(() => (rand() < 0.05 ? 3 : 0)),
      depthCm: Math.round(40 + rand() * 160),
      seasonCm: Math.round(50 + rand() * 250),
    };
    const peak = 60 + rand() * 120;
    climo.resorts[r.id] = [peak, peak * 0.9, peak * 0.8, peak * 0.5, 5, 0, 0, 0, 0, 5, peak * 0.5, peak * 0.8].map((x) => Math.round(x));
  }
  return { snap, climo };
}

if (process.argv[1]?.endsWith('fixture.ts')) {
  const today = process.argv[4] ?? new Date().toISOString().slice(0, 10);
  const { snap, climo } = makeFixture(today);
  writeFileSync(process.argv[2] ?? '.fixture-snapshot.json', JSON.stringify(snap));
  writeFileSync(process.argv[3] ?? '.fixture-climatology.json', JSON.stringify(climo));
  console.log(`Wrote fixture data for ${today}`);
}
