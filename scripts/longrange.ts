// Fetch ECMWF's extended-range ensemble (EC46, 51 runs) for every resort and write the odds per day.
// Usage: npx tsx scripts/longrange.ts [outfile] [resort ids, comma separated, to try a few]
import { writeFileSync } from 'node:fs';
import { RESORTS, midElevation } from '../src/data/resorts';
import { addDays } from '../src/lib/dates';
import { DAILY_DAYS, TOTAL_DAYS, type LongRangeStore } from '../src/lib/longrange';
import { SEASONAL_URL, asArray, chunk, getJson, locParams, sleep } from './openmeteo';
import { toOdds } from './transform';

const out = process.argv[2] ?? 'longrange.json';
const only = process.argv[3]?.split(',');
// Open-Meteo counts each run as a variable: 4 variables x 51 runs x 24 days is about 35 calls a
// resort. Ten resorts every 45 seconds stays under its 600 calls a minute.
const BATCH = 10;
const PAUSE_MS = 45_000;

async function main() {
  const list = only ? RESORTS.filter((r) => only.includes(r.id)) : RESORTS;
  const today = new Date().toISOString().slice(0, 10);
  const store: LongRangeStore = { generatedAt: new Date().toISOString(), source: 'ECMWF EC46 through the Open-Meteo seasonal API (CC-BY 4.0)', resorts: {} };
  const batches = chunk(list, BATCH);
  for (const [i, batch] of batches.entries()) {
    if (i) await sleep(PAUSE_MS);
    const qs = new URLSearchParams({
      ...locParams(batch.map((r) => ({ lat: r.lat, lon: r.lon, elev: midElevation(r) }))),
      daily: 'snowfall_sum,precipitation_sum,temperature_2m_max',
      hourly: 'sunshine_duration', // comes in 6-hour steps
      // A day early and a few days late, so a missed run or a time zone doesn't leave a gap.
      start_date: addDays(today, DAILY_DAYS - 1),
      end_date: addDays(today, TOTAL_DAYS + 2),
      timezone: 'auto',
    });
    const res = asArray(await getJson(`${SEASONAL_URL}?${qs}`, 4, 30_000));
    batch.forEach((r, k) => {
      const odds = toOdds(res[k], r.lat);
      if (odds.length >= TOTAL_DAYS - DAILY_DAYS) store.resorts[r.id] = odds;
    });
  }
  const count = Object.keys(store.resorts).length;
  if (count < list.length * 0.9) throw new Error(`Only ${count} of ${list.length} resorts have long-range odds`);
  writeFileSync(out, JSON.stringify(store));
  console.log(`Wrote ${out}: ${count} resorts at ${store.generatedAt}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
