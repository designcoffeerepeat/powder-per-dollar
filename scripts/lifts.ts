// Read lifts and trails open for every resort from its OnTheSnow ski report and write lifts.json.
// Usage: npx tsx scripts/lifts.ts [outfile]
import { writeFileSync } from 'node:fs';
import { RESORTS } from '../src/data/resorts';
import { TERRAIN_TOTALS } from '../src/data/terrain-totals';
import { ONTHESNOW_PATHS, parseReport, reportUrl, slugOf, withTotals, type LiftsSnapshot } from '../src/lib/lifts';

const out = process.argv[2] ?? 'lifts.json';
const CONCURRENCY = 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchHtml(url: string, tries = 3): Promise<string> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; powder-per-dollar lift status; non-commercial)', Accept: 'text/html' }, signal: AbortSignal.timeout(20_000) });
      if (res.ok) return await res.text();
      if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (i === tries - 1) throw e;
    }
    await sleep(2000 * 2 ** i);
  }
  throw new Error(`Gave up on ${url}`);
}

async function main() {
  const snap: LiftsSnapshot = { checkedAt: new Date().toISOString(), source: 'Resort reports via OnTheSnow.com', resorts: {} };
  const queue = RESORTS.filter((r) => ONTHESNOW_PATHS[r.id]);
  const missing = RESORTS.filter((r) => !ONTHESNOW_PATHS[r.id]).map((r) => r.id);
  if (missing.length) console.warn(`No OnTheSnow page mapped for: ${missing.join(', ')}`);
  const failed: string[] = [];
  const noTotals: string[] = [];

  async function worker() {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const path = ONTHESNOW_PATHS[r.id];
      const url = reportUrl(path);
      try {
        const t = parseReport(await fetchHtml(url), slugOf(path), url);
        if (t) {
          if (t.liftsTotal == null || t.trailsTotal == null) noTotals.push(r.id);
          snap.resorts[r.id] = withTotals(t, TERRAIN_TOTALS[r.id]);
        } else failed.push(`${r.id} (no data on page)`);
      } catch (e) {
        failed.push(`${r.id} (${(e as Error).message})`);
      }
      await sleep(500);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const count = Object.keys(snap.resorts).length;
  if (failed.length) console.warn(`Failed: ${failed.join(', ')}`);
  // Shows on the run's page in GitHub Actions. Many at once means the page format changed again.
  if (noTotals.length) console.warn(`::warning::Used saved totals for ${noTotals.length} resorts: ${noTotals.join(', ')}`);
  if (count < RESORTS.length * 0.5) throw new Error(`Only ${count} of ${RESORTS.length} resorts parsed; page format may have changed`);
  writeFileSync(out, JSON.stringify(snap));
  console.log(`Wrote ${out}: ${count} resorts at ${snap.checkedAt}`);
  for (const [id, t] of Object.entries(snap.resorts)) console.log(`${id}\tlifts ${t.liftsOpen}/${t.liftsTotal}\ttrails ${t.trailsOpen}/${t.trailsTotal}\t${t.reportedAt}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
