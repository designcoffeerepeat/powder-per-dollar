// Read real hotel prices (Google Hotels) and posted lift ticket prices (OnTheSnow) and merge them into the price store.
// Usage: npx tsx scripts/prices.ts prices.json out.json [--probe]
//   prices.json: the current store from KV ('{}' if none). --probe reads 3 resorts and prints, for pull requests.
import { readFileSync, writeFileSync } from 'node:fs';
import { RESORTS, inSouthernHemisphere, type Resort } from '../src/data/resorts';
import { addDays } from '../src/lib/dates';
import { tripInSeason } from '../src/lib/season';
import { ONTHESNOW_BASE, ONTHESNOW_PATHS } from '../src/lib/lifts';
import { DEFAULT_NIGHTS, defaultStart } from '../src/lib/params';
import { googleHotelsUrl, parseGoogleHotels, parseLiftTickets, prunePrices, type HotelSample, type PriceStore } from '../src/lib/prices';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_FAILS_IN_A_ROW = 15;
const TIME_BUDGET_MS = 40 * 60_000;

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html' }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/**
 * Where to look for hotels: the resort's own name with its state or country ("Alta, UT"), not the
 * nearest big town, which for some resorts is a city an hour away (Alta's town field is Salt Lake City).
 */
export function hotelPlace(r: Resort): string {
  return `${r.name}, ${r.town.split(',').pop()!.trim()}`;
}

/** Trip windows to price: Sunday arrivals for 5 nights over the next 8 weeks. The first is the site's default trip. */
export function hotelWindows(today: string): { d: string; n: number }[] {
  const first = defaultStart(today);
  return Array.from({ length: 8 }, (_, k) => ({ d: addDays(first, 7 * k), n: DEFAULT_NIGHTS }));
}

async function main() {
  const [inFile, outFile] = process.argv.slice(2);
  const probe = process.argv.includes('--probe');
  const started = Date.now();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  let store: PriceStore = { generatedAt: now.toISOString(), hotels: {}, lifts: {} };
  try {
    const j = JSON.parse(readFileSync(inFile, 'utf8'));
    if (j?.hotels && j?.lifts) store = j;
  } catch { /* start fresh */ }

  const resorts = probe ? RESORTS.filter((r) => ['breckenridge', 'alta', 'zermatt', 'snowbird', 'park-city'].includes(r.id)) : RESORTS;

  // Lift tickets: North American pages only. European pages list prices in local currencies, and Chilean ones show
  // last season's, in mixed currencies, until the new prices come out around May.
  let liftsOk = 0;
  for (const r of resorts) {
    const path = ONTHESNOW_PATHS[r.id];
    if (!path || path.startsWith('uk:') || inSouthernHemisphere(r)) continue;
    const url = `${ONTHESNOW_BASE}/${path}/lift-tickets`;
    try {
      const p = parseLiftTickets(await fetchHtml(url));
      if (p) {
        store.lifts[r.id] = { ...p, at: now.toISOString(), url };
        liftsOk++;
        console.log(`lift ${r.id}: $${p.weekday}${p.weekend ? ` / weekend $${p.weekend}` : ''}`);
      } else console.log(`lift ${r.id}: no price on page`);
    } catch (e) {
      console.log(`lift ${r.id}: ${(e as Error).message}`);
    }
    await sleep(700);
  }

  // Hotels: the default trip window every run, plus one rotating window, for every resort.
  const windows = hotelWindows(today);
  const runIndex = Math.floor(now.getTime() / (12 * 3600_000));
  const picks = [windows[0], windows[1 + (runIndex % (windows.length - 1))]];
  let ok = 0;
  let fails = 0;
  outer: for (const w of picks) {
    for (const r of resorts) {
      if (!tripInSeason(r, w.d, w.n)) continue; // closed then: off-season hotel prices would mislead
      if (Date.now() - started > TIME_BUDGET_MS) {
        console.log('Time budget reached');
        break outer;
      }
      try {
        const p = parseGoogleHotels(await fetchHtml(googleHotelsUrl(hotelPlace(r), w.d, w.n)), w.n);
        if (p) {
          const s: HotelSample = { d: w.d, n: w.n, ...p, at: now.toISOString() };
          store.hotels[r.id] = [s, ...(store.hotels[r.id] ?? [])];
          ok++;
          fails = 0;
          console.log(`hotel ${r.id} ${w.d}+${w.n}: median $${p.median}, low $${p.low}, ${p.count} hotels`);
        } else {
          fails++;
          console.log(`hotel ${r.id} ${w.d}+${w.n}: no prices on page`);
        }
      } catch (e) {
        fails++;
        console.log(`hotel ${r.id} ${w.d}+${w.n}: ${(e as Error).message}`);
      }
      if (fails >= MAX_FAILS_IN_A_ROW) {
        console.log(`Stopping: ${fails} pages in a row with no prices (blocked or page changed?)`);
        break outer;
      }
      await sleep(2500 + Math.random() * 1500);
    }
  }

  const out = prunePrices({ ...store, generatedAt: now.toISOString() }, today);
  writeFileSync(outFile, JSON.stringify(out));
  console.log(JSON.stringify({ lifts: liftsOk, hotels: ok, resortsWithHotels: Object.keys(out.hotels).length }));
  // Fail when nothing came back, so a blocked or changed page shows up in Actions.
  if (probe ? !ok || !liftsOk : !ok && !liftsOk) process.exit(1);
}

if (process.argv[1]?.endsWith('prices.ts')) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
