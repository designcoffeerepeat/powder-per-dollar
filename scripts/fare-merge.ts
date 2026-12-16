// Merge newly read fares into the store and drop stale ones.
// Usage: npx tsx scripts/fare-merge.ts fares.json samples.json out.json
import { readFileSync, writeFileSync } from 'node:fs';
import { pruneStore, type FareSample, type FareStore } from '../src/lib/fares';

export function mergeSamples(store: FareStore | null, samples: (FareSample & { key: string })[], today: string, now: string): FareStore {
  const routes: Record<string, FareSample[]> = { ...(store?.routes ?? {}) };
  for (const { key, ...s } of samples) routes[key] = [s, ...(routes[key] ?? [])];
  return pruneStore({ generatedAt: now, source: 'Aviasales Data API (Travelpayouts) and Google Flights results pages', routes }, today);
}

function main() {
  const [storeFile, samplesFile, outFile] = process.argv.slice(2);
  let store: FareStore | null = null;
  try {
    const j = JSON.parse(readFileSync(storeFile, 'utf8'));
    if (j && j.routes) store = j;
  } catch {
    store = null;
  }
  const samples = JSON.parse(readFileSync(samplesFile, 'utf8'));
  const now = new Date().toISOString();
  const out = mergeSamples(store, samples, now.slice(0, 10), now);
  writeFileSync(outFile, JSON.stringify(out));
  console.log(`Fares: ${Object.keys(out.routes).length} routes, ${Object.values(out.routes).reduce((n, l) => n + l.length, 0)} samples (+${samples.length} new)`);
}

if (process.argv[1]?.endsWith('fare-merge.ts')) main();
