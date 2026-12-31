// Fetch the 16-day forecast and season-to-date snowfall for every resort and write snapshot.json.
// Usage: npx tsx scripts/ingest.ts [outfile]
import { writeFileSync } from 'node:fs';
import { RESORTS, inSouthernHemisphere, midElevation } from '../src/data/resorts';
import { addDays } from '../src/lib/dates';
import type { Snapshot } from '../src/lib/types';
import { ARCHIVE_URL, FORECAST_URL, asArray, chunk, getJson, locParams, sleep } from './openmeteo';
import { FORECAST_DAYS, PAST_DAYS, seasonStart, seasonTotal, toResortWeather } from './transform';

const out = process.argv[2] ?? 'snapshot.json';
const BATCH = 15;

async function main() {
  const snap: Snapshot = { generatedAt: new Date().toISOString(), source: 'Open-Meteo forecast and archive APIs (CC-BY 4.0)', resorts: {} };
  // Each batch shares one season start, so the hemispheres go in separate batches.
  const south = RESORTS.filter(inSouthernHemisphere);
  const north = RESORTS.filter((r) => !inSouthernHemisphere(r));
  for (const batch of [...chunk(north, BATCH), ...chunk(south, BATCH)]) {
    const locs = batch.map((r) => ({ lat: r.lat, lon: r.lon, elev: midElevation(r) }));
    const qs = new URLSearchParams({
      ...locParams(locs),
      daily: 'snowfall_sum,rain_sum,temperature_2m_max,temperature_2m_min,sunshine_duration,daylight_duration',
      hourly: 'snow_depth',
      past_days: String(PAST_DAYS),
      forecast_days: String(FORECAST_DAYS),
      timezone: 'auto',
    });
    const fc = asArray(await getJson(`${FORECAST_URL}?${qs}`));
    const now = Date.now();
    batch.forEach((r, i) => (snap.resorts[r.id] = toResortWeather(fc[i], now)));

    // Season to date from the archive (ERA5 lags about 5 days, so stop before the forecast's past window).
    const today = snap.resorts[batch[0].id].dates[snap.resorts[batch[0].id].todayIndex];
    const start = seasonStart(today, inSouthernHemisphere(batch[0]));
    const end = addDays(today, -PAST_DAYS - 1);
    if (start && end >= start) {
      const aq = new URLSearchParams({ ...locParams(locs), daily: 'snowfall_sum', start_date: start, end_date: end, timezone: 'auto' });
      const arc = asArray(await getJson(`${ARCHIVE_URL}?${aq}`));
      batch.forEach((r, i) => (snap.resorts[r.id].seasonCm = seasonTotal(arc[i]?.daily?.snowfall_sum ?? null, snap.resorts[r.id], start)));
    } else if (start) {
      batch.forEach((r) => (snap.resorts[r.id].seasonCm = seasonTotal(null, snap.resorts[r.id], start)));
    }
    await sleep(1000);
  }
  const count = Object.keys(snap.resorts).length;
  if (count < RESORTS.length * 0.9) throw new Error(`Only ${count} of ${RESORTS.length} resorts fetched`);
  writeFileSync(out, JSON.stringify(snap));
  console.log(`Wrote ${out}: ${count} resorts at ${snap.generatedAt}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
