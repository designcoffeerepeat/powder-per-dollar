# Powder per Dollar

A website that ranks North American ski trips by snow quality against estimated trip cost, from your home airport. It runs entirely on free tiers: Cloudflare Workers + KV for the site, GitHub Actions for scheduled data jobs, and Open-Meteo for weather.

**Status:** MVP. Snow data is real (once the ingest job runs). Travel prices are **model estimates**, not live quotes; every resort page links to Google Flights, Kayak, Booking.com, Airbnb and Vrbo with your dates filled in.

## How it works

```
GitHub Actions (4x/day) --> Open-Meteo forecast + archive --> snapshot.json --> Workers KV (snow:latest)
Visitor --> Cloudflare Worker (Hono API + static site) --> reads KV, ranks in memory, edge-caches 1 h
```

No visitor request ever calls an outside API, so API use depends on the number of resorts (44), not the number of visitors.

| Path | What it is |
| --- | --- |
| `src/data/` | Resorts, airports, passes, cost inputs and the seasonal outlook (hand-maintained) |
| `src/lib/snow.ts` | Snow Score: now, forecast and season parts |
| `src/lib/cost.ts` | Flight, lodging, ground and lift cost model |
| `src/lib/rank.ts` | Value Score = Snow^1.5 / cost, filters and sorting |
| `src/worker.ts` | API: `/api/meta`, `/api/search`, `/api/resort/:id`, `/api/now` |
| `public/` | The website (plain HTML, CSS and JS; no build step) |
| `scripts/ingest.ts` | Fetches forecasts and season-to-date snowfall |
| `scripts/climatology.ts` | One-time job: 10-winter monthly snowfall averages |
| `scripts/fixture.ts` | Fake data for local development and tests only |

## Run it locally

```bash
npm install
npm run dev:seed   # loads FAKE snow data into the local KV
npm run dev        # http://localhost:8787
npm test
```

## Deploy (one-time setup, about 15 minutes)

1. **Cloudflare account** (free): sign up at dash.cloudflare.com.
2. **KV namespace**: already created (`powder-per-dollar-SNOW_KV`) and set in `wrangler.jsonc`.
3. **API token**: in the Cloudflare dashboard, My Profile > API Tokens > Create Token > "Edit Cloudflare Workers" template. Also note your Account ID (Workers & Pages overview, right sidebar).
4. **GitHub secrets**: in this repo, Settings > Secrets and variables > Actions, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
5. **Deploy**: push to `main` (or run the "Test and deploy" workflow). The site appears at `https://powder-per-dollar.<your-subdomain>.workers.dev`.
6. **Load data**: in the Actions tab, run "Build climatology" once (re-run it if it stops early; it resumes), then run "Ingest snow data". After that, ingest runs on its own 4 times a day.

## Lifts and trails open

`scripts/lifts.ts` reads each resort's ski report page on OnTheSnow (resort-reported lifts and trails open, plus when the resort last updated it) and writes `lifts:latest` to Workers KV. The "Update lifts and trails open" workflow runs it hourly from 12:00 to 03:00 UTC, about 16 runs and 16 KV writes a day, roughly 1 minute each. Resort-to-page mapping lives in `src/lib/lifts.ts`; the parser reads the page's embedded Next.js data and falls back to its schema.org block. If OnTheSnow changes its page format the job fails loudly (fewer than half the resorts parsed) and the site keeps showing the last good counts with their age.

## Free-tier budget

| Service | Use | Free limit |
| --- | --- | --- |
| Open-Meteo forecast | 3 batched calls x 4 runs/day | 10,000/day, non-commercial only |
| Open-Meteo archive | 3 calls x 4 runs/day + ~5,700 units once for climatology | same |
| Workers | 1 request per page view or search | 100,000/day |
| Workers KV | 2 reads per request (memoized), 4 writes/day | 100,000 reads, 1,000 writes/day |
| GitHub Actions | ~2 min x 4 runs/day | unlimited on public repos, 2,000 min/month private |

**Licensing:** Open-Meteo's free API is for non-commercial use, and its data is CC BY 4.0 (attribution is in the site footer). Adding ads, subscriptions or affiliate links means moving to a paid Open-Meteo plan or to NWS + MSC forecasts.

## Maintaining the data

- Prices in `src/data/` are estimates as of Dec 2026. Spot-check 20 popular searches against Google Flights and Kayak and adjust `fareFactor`, `carDailyUsd` and `hotelNightlyUsd`.
- Pass membership changes every season; verify against the Epic, Ikon, Indy and Mountain Collective resort lists.
- Peak travel dates live in `src/lib/dates.ts`. The seasonal outlook in `src/data/outlook.ts` should be updated from NOAA CPC monthly.
- Deep link formats in `src/lib/links.ts` can change without notice; click through a few before launch.

## Known limits

- Snowfall and depth are model values at mid-mountain elevation, not resort-reported numbers. Archive (ERA5) data is coarse and usually under-counts mountain snow, so "percent of normal" compares like with like but absolute season totals read low.
- Flight prices use a distance model with airport and holiday multipliers, not live fares.
- No accounts, alerts or map yet (planned for V2).
