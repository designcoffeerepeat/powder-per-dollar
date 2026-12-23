// One-time (and yearly) job: monthly mean snowfall per resort over the last 10 winters (Nov-Apr, or May-Oct in the
// Southern Hemisphere, where FIRST to LAST are the winters' own years).
// Resumable: pass the previous output as the second argument and resorts already present are skipped.
// Usage: npx tsx scripts/climatology.ts climatology.json [existing.json]
// Budget: about 13 Open-Meteo call units per resort-winter, so ~5,700 units for 44 resorts (daily free limit 10,000).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { RESORTS, inSouthernHemisphere, midElevation } from '../src/data/resorts';
import type { Climatology } from '../src/lib/types';
import { ARCHIVE_URL, getJson, locParams, sleep } from './openmeteo';
import { monthlyMeans } from './transform';

const out = process.argv[2] ?? 'climatology.json';
const existingPath = process.argv[3];
const FIRST = 2015; // winter 2015/16
const LAST = 2024; // winter 2024/25
const SEASONS = LAST - FIRST + 1;

async function main() {
  let climo: Climatology = { generatedAt: new Date().toISOString(), years: `${FIRST}/${String(FIRST + 1).slice(2)}-${LAST}/${String(LAST + 1).slice(2)}`, resorts: {} };
  if (existingPath && existsSync(existingPath)) {
    try {
      const prev = JSON.parse(readFileSync(existingPath, 'utf8')) as Climatology;
      if (prev.years === climo.years) climo = { ...prev, generatedAt: climo.generatedAt };
    } catch {
      /* ignore bad previous file */
    }
  }
  for (const r of RESORTS) {
    if (climo.resorts[r.id]) continue;
    const times: string[] = [];
    const snow: unknown[] = [];
    const south = inSouthernHemisphere(r);
    try {
      for (let y = FIRST; y <= LAST; y++) {
        const q = new URLSearchParams({ ...locParams([{ lat: r.lat, lon: r.lon, elev: midElevation(r) }]), daily: 'snowfall_sum', start_date: south ? `${y}-05-01` : `${y}-11-01`, end_date: south ? `${y}-10-31` : `${y + 1}-04-30`, timezone: 'auto' });
        const res = await getJson(`${ARCHIVE_URL}?${q}`);
        times.push(...res.daily.time);
        snow.push(...res.daily.snowfall_sum);
        await sleep(300);
      }
    } catch (e) {
      console.error(`Stopping at ${r.id}: ${(e as Error).message}. Re-run later to resume.`);
      break;
    }
    climo.resorts[r.id] = monthlyMeans(times, snow, SEASONS);
    console.log(`${r.id}: ${climo.resorts[r.id].map((x) => Math.round(x)).join(' ')}`);
    writeFileSync(out, JSON.stringify(climo)); // save progress after each resort
  }
  writeFileSync(out, JSON.stringify(climo));
  console.log(`Wrote ${out}: ${Object.keys(climo.resorts).length}/${RESORTS.length} resorts`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
