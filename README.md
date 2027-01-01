# Powdayz

Powdayz (repo name: powder-per-dollar) is a website that ranks North American, European and Chilean ski trips by snow quality against estimated trip cost, from your home airport. It runs entirely on free tiers: Cloudflare Workers + KV for the site, GitHub Actions for scheduled data jobs, and Open-Meteo for weather.

**Status:** MVP. Snow data is real (once the ingest job runs). **Flight prices are real Google Flights fares** and **hotel prices are real Google Hotels prices**, each read twice a day by a scheduled job, and **lift tickets are the resort's posted day price** (North America). Rental cars, shuttles and European lift tickets are still estimates. Every price says which kind it is, and every result has booking links, and every resort page links to 11 booking and price comparison sites (Google Flights, Kayak, Skyscanner, Expedia, Momondo, Booking.com, Google Hotels, Hotels.com, Airbnb, Vrbo and Turo) with the route, dates and group size filled in.

## How it works

```
GitHub Actions (4x/day) --> Open-Meteo forecast + archive --> snapshot.json --> Workers KV (snow:latest)
GitHub Actions (2x/day) --> Google Flights pages via Agent-Reach / fast-flights --> Workers KV (fares:v1)
GitHub Actions (2x/day) --> Google Hotels + OnTheSnow lift ticket pages --> Workers KV (prices:v1)
Visitor --> Cloudflare Worker (Hono API + static site) --> reads KV, ranks in memory, edge-caches 1 h
```

No visitor request calls an outside API except official weather warnings (see below), so API use depends on the number of resorts (106: 48 in North America, 54 in Europe, 4 in Chile), not the number of visitors.

| Path | What it is |
| --- | --- |
| `src/data/` | Resorts, airports, passes, cost inputs and the seasonal outlook (hand-maintained) |
| `src/lib/snow.ts` | Snow Score: now, forecast and season parts. `checkBase` drops the modeled base depth where it reads bare ground but the resort reports trails open |
| `src/lib/cost.ts` | Flight, lodging, ground and lift cost model |
| `src/lib/rank.ts` | Value Score = Snow^1.5 / cost, filters and sorting |
| `src/worker.ts` | API: `/api/meta`, `/api/search`, `/api/resort/:id`, `/api/now`, `/api/week`, `/api/cards` |
| `src/account.ts`, `src/lib/accounts.ts` | Accounts, saved mountains and the admin list (see Accounts below) |
| `public/account.html` | My mountains: log in, saved mountain cards, admin |
| `public/sectionnav.js` | Floating nav on a mountain page: links to every section the page has, stuck to the top while scrolling |
| `src/lib/week.ts` | Homepage "Top 3 this week": best value trips arriving in the next 7 days |
| `public/` | The website (plain HTML, CSS and JS; no build step) |
| `public/explore/` | Page with every mountain that can be skied in the browser, linked as "Game" in the menu. `explore/<mountain>/` is one small page for each of them and `explore/game/` holds the game itself. All of it, with the cards on that page and `public/games.js` (which mountain pages show "Play the Mountain"), is written by `python3 tools/site.py <this folder>/public` of the hunter-ski-game repo from its `tools/site.json`, so make changes there |
| `public/app/` | Old phone app address. `/app/` now sends people to the main site, and `sw.js` removes the old offline worker from phones that installed it. Saved phone app answers are carried into the site settings by `public/common.js` |
| `src/lib/pick.ts` | `/api/pick`: the single best trip across chosen weeks, reusing the main ranking |
| `scripts/ingest.ts` | Fetches forecasts and season-to-date snowfall |
| `src/lib/fares.ts` | Turns stored real fares into a price for any date: exact ("checked") or route-based |
| `scripts/fare-plan.ts` | Picks which routes and dates the fare job reads each run |
| `scripts/fares/fetch_fares.py` | Reads Google Flights round-trip prices (Agent-Reach first, fast-flights as backup) |
| `scripts/fare-merge.ts` | Merges new fares into the store and drops stale ones |
| `src/lib/prices.ts`, `scripts/prices.ts` | Real hotel prices (Google Hotels) and posted lift ticket prices (OnTheSnow): parsers, store and how a trip uses them |
| `scripts/longrange.ts`, `src/lib/longrange.ts`, `public/month.js` | 30-day forecast: 10 daily days, then odds from ECMWF's 51 long-range runs |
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

## pow.mx-k.com (Cloudflare Pages)

The site is also deployed as the Cloudflare Pages project `powder-per-dollar` and served at **https://pow.mx-k.com**. mx-k.com's DNS and email stay at DreamHost; the only DNS change is one CNAME record.

- `pages/wrangler.jsonc` is the Pages config: the same `public/` folder and the same KV namespace as the Worker.
- `pages/functions/api/[[path]].ts` runs the same Hono app for every `/api/*` request. Everything else is a static file served by Pages.
- The "Test and deploy" workflow deploys the Worker and then the Pages project on every push to `main`, creating the project the first time. Branch pushes upload a Pages preview too. The API token needs the Account permission "Cloudflare Pages: Edit" as well as the Workers permissions.
- Domain setup (one time): in Workers & Pages > powder-per-dollar > Custom domains, add `pow.mx-k.com` first. Then at DreamHost add `pow` as a CNAME to `powder-per-dollar.pages.dev` (or the project's pages.dev address if Cloudflare gave it a different one). Adding the CNAME before the custom domain shows a 522 error.
- `public/_redirects` sends `/pow/...` links, from the short time the site lived under that path, to the same page at the root.
- Local run of the Pages version: `cd pages && npx wrangler pages dev --persist-to ../.wrangler/state` (uses the same local data as `npm run dev`).

## Lifts and trails open

`scripts/lifts.ts` reads each resort's ski report page on OnTheSnow (resort-reported lifts and trails open, plus when the resort last updated it) and writes `lifts:latest` to Workers KV. The "Update lifts and trails open" workflow runs it hourly from 12:00 to 03:00 UTC, about 16 runs and 16 KV writes a day, roughly 1 minute each. Resort-to-page mapping lives in `src/lib/lifts.ts`; the parser reads the page's embedded Next.js data and falls back to its schema.org block. If OnTheSnow changes its page format the job fails loudly (fewer than half the resorts parsed) and the site keeps showing the last good counts with their age.

## Official weather warnings

`public/alerts.js` shows warnings in effect above the section nav of a mountain page, from `/api/alerts/:id` (`src/lib/alerts.ts`). They are only ever the weather service's own warnings, never worked out from our forecast.

| Where | Source | How a mountain is matched |
| --- | --- | --- |
| US | National Weather Service API | the mountain's coordinates |
| Canada | Environment Canada (MSC GeoMet) | the mountain's coordinates |
| Europe | the national services through MeteoAlarm's country feeds | region code, or the warning's outline (`REGIONS`) |
| Chile | Direccion Meteorologica de Chile, in Spanish | the high Andes part of the region |

- **Read live, not by a job:** warnings can't be an hour old, and MeteoAlarm's terms cap the delay at 5 minutes on average and 10 at most. Answers are edge cached for 2 minutes, an open page asks again every 4 minutes, and a warning is taken off the page at its end time.
- **Never "no warnings" by accident:** an empty answer shows nothing. A failed lookup, or a feed that is cut short or over 3 hours old, says "We could not check". Val Gardena, Alta Badia, Val di Fassa and Madonna di Campiglio say we have no reliable source: Italy's feed did not mention Trentino-Alto Adige at all when checked in Dec 2026. A warning for it would still show.
- **Live check:** `scripts/check-alerts.ts` (the "Check weather warning sources" workflow, weekly and on pull requests that change it) fails if a source stops answering the way we read it.
- **New European mountain:** add its region code to `REGIONS` (codes are in the country's feed), unless the country sends outlines (Switzerland, Andorra, Sweden, Norway).

## 30-day forecast

The Forecast section on a mountain page (`public/month.js`, data from `src/lib/longrange.ts`) has two parts that look different on purpose:

- **Days 1 to 10** are a daily forecast (sunny, cloudy, snow, rain, high and low) from the same `snow:latest` data as the rest of the site.
- **Days 11 to 30** are odds, not a forecast for each day. `scripts/longrange.ts` reads the 51 runs of ECMWF's extended-range ensemble (EC46, through Open-Meteo's seasonal API), sorts each run's day into snowy, rainy, sunny (sun for 60% of daylight), or cloudy or mixed, and stores the shares in `longrange:v1`. Daily forecasts lose most of their skill after 10 to 14 days, so a single icon there would be a guess.
- The "Update long-range odds" workflow runs once a day after ECMWF's evening update. Open-Meteo counts every run as its own variable, so one update is an estimated 3,700 of the 10,000 free calls a day, and the job waits between batches to stay under 600 a minute. If the data is over 4 days old or missing, the page shows only the 10-day part.

## Europe

54 European resorts in 7 regions (French, Swiss, Austrian and Bavarian, and Italian Alps, Pyrenees, Scandinavia and Finland, Eastern Europe), flown into 20 gateway airports such as GVA, ZRH, INN, SZG, MUC, MXP, TRN, LYS, TLS and BCN.

- **Fares:** to keep the fare job about the same size, European gateways are read only from 10 transatlantic hubs (`EUROPE_FARE_ORIGINS` in `scripts/fare-plan.ts`: JFK, EWR, BOS, IAD, ORD, ATL, MIA, DFW, LAX, SFO). That is 200 new routes, 1,264 to 1,464 in total; reading every home airport would have added about 1,000. Other home airports get the distance estimate for Europe, labeled as an estimate.
- **Lifts and trails:** OnTheSnow keeps European reports on onthesnow.co.uk (paths prefixed `uk:` in `src/lib/lifts.ts`). Many give only a percent of runs open, which the parser turns into a count. The lifts job now also runs 06:00 to 11:00 UTC for Alpine mornings (about 22 runs a day).
- **Webcams and forecasts:** skiresort.com webcam pages (they collect each resort's official cams), Meteoblue, Snow-Forecast.com and the national avalanche bulletin. OpenSnow and road cams are North America only.
- **AccuWeather:** every mountain, in all regions, links to its AccuWeather page from `src/data/accuweather.ts`. A new resort needs its location key looked up on AccuWeather first.
- **Live cam players:** `src/data/live-cams.ts` lists the streams resorts run themselves on YouTube (26 mountains). The players load when pressed. Resorts with a private player (Brownrice, HD Relay, Roundshot and others) keep links only, and OpenSnow's cams cannot be embedded: it blocks framing and its terms do not allow reuse.
- **Live cam pictures:** the tiles show YouTube's current still of each stream, replaced about every 5 minutes. YouTube keeps serving the last still after a stream ends, so `scripts/cams.ts` (the hourly "Check live cam pictures" workflow) records which stills are still changing in `cams:latest` in Workers KV. A still that stopped changing is not shown, and after a day its cam is hidden. The run's warning lists those cams: they usually need a new video id from the resort's YouTube channel. Cams marked `noStill` have a picture the resort uploaded, so they show a plain tile and are not checked.
- **Prices:** lift tickets and hotels are converted to USD at about 1.15 per euro and 1.25 per franc. Lodging uses European peaks (Christmas, February school holidays, Easter); flights keep US peaks. Most resorts are reached by train or coach, so ground cost is a transfer, and result cards link Rome2rio for the route from the airport. Turo is not offered in Europe.
- **Currency and units:** the settings (gear) panel in the header picks dollars or euros (fixed rate `EUR_PER_USD` in `public/common.js`) and °F and inches or °C and centimeters, separately. Prices are still computed in USD. The same panel holds the home airport and trip dates, which every page uses for prices and the forecast window.
- **Seasonal outlook:** ENSO has little skill for European snow, so European regions get no tilt.
- **After deploying:** run "Build climatology" once (and again the next day if it stops at the Open-Meteo daily limit) so European resorts get their 10-winter averages.

## Chile

Valle Nevado, La Parva, El Colorado and Portillo (`chilean-andes`), all flown into Santiago (SCL). This is the first Southern Hemisphere region, so a few things run on its calendar:

- **Season window:** `season` on the resort (`src/data/resorts.ts`, MM-DD) is when it usually runs; `src/lib/season.ts` does the checks. Outside it the resort reads "Closed for the season" everywhere, is left out of rankings, Top 3 and the snow strip, and its page offers the first dates that can be priced. Trips can start up to 180 days ahead, so June dates open up from late December. Update the windows when resorts announce dates, around April and May.
- **Snow year:** season snowfall counts from May 1, and "Build climatology" averages May to October.
- **Prices:** hand-set from the 2026 season. The fare job reads SCL (from the 10 overseas hubs) and the price job reads hotels only for dates in season, so they start by themselves around April. Lift tickets are never read, because OnTheSnow shows Chilean ones from the season before.
- **Passes:** Valle Nevado is on Ikon and Mountain Collective. The other three are on none of the passes the site knows.
- **Outlook:** no El Nino tilt for the 2027 season; revisit in May 2027.

## Accounts

`/account` ("My mountains" in the header, a dropdown with the first 9 saved mountains and a link to the full page) lets people sign up, log in and save favorite mountains. Saved mountains show as cards with a summary, terrain open, the next 5 days of weather, webcam and forecast links, and the resort's official website. Each resort page has a Save button.

- **Storage:** one Workers KV key per account (`acct:<username>`) holding the username, a PBKDF2-SHA256 password hash with its own salt, and the saved mountain ids. No email. The only other personal detail is a home address, if the person adds one in the settings.
- **Settings:** home airport, home address, trip dates, nights, group size, ski passes, no flights, own gear, cost lines left out, currency and units are kept per account in their own key (`prefs:<username>`, `src/lib/settings.ts`), apart from the account so a settings save can't overwrite a password or saved mountains. Pages still read local storage; `public/settings.js` copies changes to the account (after 0.8 s) and brings newer account settings back on page load. The first log in on a browser takes the account's settings; an account with none takes the browser's. Opening a search link never changes saved settings, and saved passes win over the link's.
- **Home address:** optional, set in the gear panel or on My mountains, and used only by `public/directions.js` for Google Maps directions links on resort pages and My mountains cards. It never goes in the site's page addresses, search links or public API requests, and logging out removes it from the browser (the account keeps it). European resorts get directions from their arrival airport instead (`src/lib/directions.ts`).
- **Access code:** creating an account needs the access code from the admin (the Access code field on Create account). It is stored only as a salted hash (`ACCESS_CODE_HASH` in `src/lib/accounts.ts`), ignores case and spaces, and is not needed to log in. To change it, replace that hash with `hashPassword('<new code>', 50_000)`; set `accessCheck.hash` to `null` to close sign ups.
- **Limit:** at most 100 accounts in total (`MAX_ACCOUNTS` in `src/lib/accounts.ts`). Until the admin account exists, one place is held for it.
- **Sessions:** a signed, HttpOnly, SameSite=Lax cookie (`pdz_session`), valid 30 days. The signing key is the `SESSION_SECRET` secret if set, otherwise one is made once and kept in KV. Changing a password logs out other devices; deleting an account ends its sessions.
- **Admin:** the username `mxk` is reserved. It can see every account and delete any account but its own. Its starting password is kept only as a salted hash (`ADMIN_SEED` in `src/lib/accounts.ts`); the first log in as `mxk` with that password creates the account. Change the password on the account page afterwards. While `mxk` does not exist, it can also be created with Create account by typing the admin setup code in the Access code field. That code is stored only as a hash (`ADMIN_SETUP_HASH`). The old `ADMIN_SETUP_CODE` secret is no longer read and can be deleted.
- **API:** `GET /api/account`, `POST /api/account/signup | login | logout | password`, `PUT /api/account/settings`, `POST`/`DELETE /api/account/favorites/:id`, `DELETE /api/account`, `GET /api/admin/accounts`, `GET /api/admin/stats`, `DELETE /api/admin/accounts/:username`. These are never edge cached and only accept JSON from the site's own pages. `GET /api/cards?ids=a,b` builds the cards and is cached like the other public data.
- **Budget:** signing up, saving or removing a mountain, changing settings, or changing a password is 1 KV write each (free limit 1,000 a day); logging in writes nothing. Each account page view is a few KV reads.

## Google Analytics

`public/analytics.js` sends one GA4 page view per page load. The Measurement ID is the `MEASUREMENT_ID` constant at the top; empty turns analytics off everywhere. It runs only at pow.mx-k.com, so local runs, previews and the workers.dev copy are not counted.

- **What is sent:** page addresses are cut down to the page plus the resort `id`, the area `region` and any `utm_` tags. Home airport, dates, group size, passes, usernames and home addresses are not sent. Ad features are off and the cookies cover pow.mx-k.com only.
- **Stream setting:** keep "Enhanced measurement" off in the Google Analytics web stream. It reads raw page and link addresses by itself, and would also count every filter change as a page view.
- **Consent:** visitors in European time zones (or hiding theirs) are asked first, Global Privacy Control means off, and `/privacy#analytics` has an on/off switch for everyone.
- **Home address:** directions links on the page leave the address out and add it only when opened (`public/directions.js`), so no script that reads links can pick it up.

## Visitor stats (admin)

Logged in as `mxk`, `/account#stats` shows people and probable bots on the site now (last 5 minutes) and in the past 24 hours, with hourly and daily charts, pages, sources, countries, devices and a list of bots below. `GET /api/admin/stats` answers only the admin's session.

- **People** (`src/lib/ga.ts`) come from the Google Analytics Data API: the realtime report for "now", and standard reports for the rest, which Google processes 2 to 6 hours behind. The property ID and time zone are constants there. If the property's time zone changes, change `GA_TIME_ZONE` too.
- **Secret:** `GA_SERVICE_ACCOUNT` on the Pages project holds the JSON key of a Google service account that has the Viewer role on the property and nothing else. Set it with `npx wrangler pages secret put GA_SERVICE_ACCOUNT --project-name powder-per-dollar`, or in the Cloudflare dashboard under Settings > Variables and Secrets. Never commit it.
- **Probable bots** (`src/lib/bots.ts`) are counted by the site, because Google Analytics removes known bots without saying how many. `pages/functions/_middleware.ts` checks each page request; only requests that look automated are recorded, by the small companion Worker `powder-per-dollar-stats` (`stats/wrangler.jsonc`, `src/stats-worker.ts`: one Durable Object with SQL storage), and rows go after 7 days. It is an estimate.
- **New pages:** add the address to `public/_routes.json`, or bots on that page are not counted. Pages outside that list do not use up Functions requests.
- **Budget:** each page view is now 1 Functions request (free limit 100,000 a day, shared with the API). A bot is written at most once a minute.
- **Local runs:** the bot numbers show as not available, because the local Pages server is not bound to the counter and only requests to pow.mx-k.com are recorded.

## Free-tier budget

| Service | Use | Free limit |
| --- | --- | --- |
| Open-Meteo forecast | 7 batched calls x 4 runs/day | 10,000/day, non-commercial only |
| Open-Meteo seasonal (long-range odds) | 11 batched calls x 1 run/day, about 3,700 counted calls (estimate) | same |
| Open-Meteo archive | 7 calls x 4 runs/day + ~13,000 units once for climatology (run it on two days; it resumes) | same |
| Workers | 1 request per page view or search | 100,000/day |
| Workers KV | 2 reads per request (memoized), 4 writes/day | 100,000 reads, 1,000 writes/day |
| Google Flights (via Agent-Reach / fast-flights) | up to 450 page reads x 2 runs/day over 1,464 routes | no API or key; reads public results pages, paced 2.5 to 3.5 s apart |
| GitHub Actions | ~2 min x 4 runs/day + up to 60 min x 2 fare runs/day | unlimited on public repos, 2,000 min/month private |

**Licensing:** Open-Meteo's free API is for non-commercial use, and its data is CC BY 4.0 (attribution is in the site footer). Adding ads, subscriptions or affiliate links means moving to a paid Open-Meteo plan or to NWS + MSC forecasts.

## Maintaining the data

- Prices in `src/data/` are estimates as of Dec 2026. Spot-check 20 popular searches against Google Flights and Kayak and adjust `fareFactor`, `carDailyUsd` and `hotelNightlyUsd`.
- Pass membership changes every season; verify against the Epic, Ikon, Indy and Mountain Collective resort lists, including their European partners (checked Dec 2026). Resorts only the full Ikon or full Epic pass covers (not Ikon Base or Epic Local) are listed in `src/data/pass-tiers.ts`.
- Peak travel dates live in `src/lib/dates.ts`. The seasonal outlook in `src/data/outlook.ts` should be updated from NOAA CPC monthly.
- Deep link formats in `src/lib/links.ts` can change without notice. The "Check booking links" workflow opens every link in a browser each Monday and on pull requests that change them; many travel sites show bot checks to cloud browsers, so read its report rather than trusting a green run.

## Known limits

- Snowfall and depth are model values at mid-mountain elevation, not resort-reported numbers. Archive (ERA5) data is coarse and usually under-counts mountain snow, so "percent of normal" compares like with like but absolute season totals read low.
- Flight prices are real but sampled: each route is read for one Sunday departure with 5 nights per run, rotating over the next 10 weeks. Other dates and trip lengths use the route's recent real fares with holiday and short-notice markups. Routes never read yet fall back to the distance model and are labeled "estimate".
- The fare job reads Google Flights pages with no official API, so Google can change the page or slow down requests at any time. The job stops after 12 misses in a row and keeps the last good fares (they expire after 10 days). Pull requests that touch the fare reader run a small live probe of both readers.
- No accounts, alerts or map yet (planned for V2).

## Hotel and lift ticket prices

`scripts/prices.ts` ("Fetch hotel and lift prices" workflow, 07:20 and 19:20 UTC) needs no API key:

- **Hotels:** for every resort it opens Google Hotels for the resort town with the dates in the search text (Google ignores date URL parameters) and keeps the middle and lower-quarter "prices starting from" across the hotels listed, per room for 2 adults, with the page's own taxes and fees markup. A page that did not price the requested number of nights, or lists fewer than 5 hotels, is skipped. Each run reads the default trip (a Sunday about 2 weeks out, 5 nights) and one other Sunday in the next 8 weeks, so about 200 pages a run.
- **Using them:** a reading for your exact dates from the last 3 days is shown as "checked". Otherwise the resort's readings from the last 10 days, with holiday markups taken out and yours put back. No readings means the hand-entered `hotelNightlyUsd` estimate, labeled as one.
- **Lift tickets:** each North American resort's OnTheSnow lift ticket page lists the resort's adult weekday and weekend day ticket. Weekend days use the weekend price. European pages use local currencies and are skipped for now.
- **Passes:** Epic and Ikon cover every day; Indy and Mountain Collective cover 2 days, then full price or half the window price (`PASS_RULES` in `src/lib/cost.ts`).
- **Rental cars** have no free source that works from Actions (Kayak and Expedia block or render prices in the browser), so they remain estimates.

## Real flight fares: Travelpayouts token

The fare job reads the Aviasales Data API first when the repository has a `TRAVELPAYOUTS_TOKEN` Actions secret: real round-trip fares (one adult, USD) that Aviasales users found in the last 48 hours, for exact dates and, per route, every cached 1 to 10 night stay over this month and the next two. It is free with a Travelpayouts account (app.travelpayouts.com, Profile > API token). Without the token the job uses the Google Flights readers, which Google blocks on many runs.
