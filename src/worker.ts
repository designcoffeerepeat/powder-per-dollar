import { passNote, topPassOnly } from './data/pass-tiers';
import { Hono } from 'hono';
import { AIRPORT_BY_IATA, HOME_CHOICES, originAirports } from './data/airports';
import { CONTINENT_LABELS, REGION_LABELS, RESORTS, RESORT_BY_ID, continentOf, midElevation, stateOf, type Region } from './data/resorts';
import { MOUNTAIN_REPORTS } from './data/mountain-reports';
import { trailMapFor } from './lib/trail-maps';
import { RUN_VIDEOS } from './data/run-videos';
import { OUTLOOK } from './data/outlook';
import { alertsFor } from './lib/alerts';
import { camsFor, type CamsSnapshot } from './lib/cams';
import { conditionLinks } from './lib/conditions';
import { costOptions } from './lib/cost';
import { daysBetween } from './lib/dates';
import { deepLinks } from './lib/links';
import { directionsFor } from './lib/directions';
import { MAX_LEAD_DAYS, ParamError, parseSearch } from './lib/params';
import { addDays } from './lib/dates';
import { bestPick, parseWeeks } from './lib/pick';
import { closedForTrip, rankTrips } from './lib/rank';
import { inSeason, nextOpening, seasonStatus, snowYearStart, tripInSeason } from './lib/season';
import { checkBase, snowScore } from './lib/snow';
import { monthForecast, type LongRangeStore } from './lib/longrange';
import { mountainCard, mountainRow } from './lib/mountains';
import { accountApi, type AccountEnv } from './account';
import { BUILD } from './build';
import { DEFAULT_ORIGIN, topThisWeek } from './lib/week';
import type { Climatology, Snapshot } from './lib/types';
import type { FareStore } from './lib/fares';
import type { PriceStore } from './lib/prices';
import type { LiftsSnapshot } from './lib/lifts';

export interface Env extends AccountEnv {
  SNOW_KV: KVNamespace;
  ASSETS: Fetcher;
  CF_VERSION?: { id: string };
}

const SNAPSHOT_KEY = 'snow:latest';
const CLIMO_KEY = 'climatology:v1';
const FARES_KEY = 'fares:v1';
const LIFTS_KEY = 'lifts:latest';
const PRICES_KEY = 'prices:v1';
const LONGRANGE_KEY = 'longrange:v1';
const CAMS_KEY = 'cams:latest';
const EDGE_TTL = 3600;

let memo: { at: number; snap: Snapshot | null; climo: Climatology | null; fares: FareStore | null; lifts: LiftsSnapshot | null; prices: PriceStore | null; cams: CamsSnapshot | null; longRange: LongRangeStore | null } | null = null;

async function loadData(env: Env) {
  if (memo && Date.now() - memo.at < 5 * 60_000) return memo;
  const [snap, climo, fares, lifts, prices, cams, longRange] = await Promise.all([
    env.SNOW_KV.get<Snapshot>(SNAPSHOT_KEY, 'json'),
    env.SNOW_KV.get<Climatology>(CLIMO_KEY, 'json'),
    env.SNOW_KV.get<FareStore>(FARES_KEY, 'json').catch(() => null),
    env.SNOW_KV.get<LiftsSnapshot>(LIFTS_KEY, 'json').catch(() => null),
    env.SNOW_KV.get<PriceStore>(PRICES_KEY, 'json').catch(() => null),
    env.SNOW_KV.get<CamsSnapshot>(CAMS_KEY, 'json').catch(() => null),
    env.SNOW_KV.get<LongRangeStore>(LONGRANGE_KEY, 'json').catch(() => null),
  ]);
  memo = { at: Date.now(), snap: snap && checkBase(snap, lifts), climo, fares, lifts, prices, cams, longRange };
  return memo;
}

const todayOf = (snap: Snapshot) => {
  const any = Object.values(snap.resorts)[0];
  return any ? any.dates[any.todayIndex] : new Date().toISOString().slice(0, 10);
};

const app = new Hono<{ Bindings: Env }>();

// Edge cache for GET API responses, keyed by the full URL plus the deployed version, so a deploy
// never serves API data shaped for the previous version of the pages.
// Account and admin answers are per person, so they skip this cache.
const PRIVATE_API = /^\/api\/(account|admin)(\/|$)/;
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' || PRIVATE_API.test(new URL(c.req.url).pathname)) return next();
  const cache = (caches as unknown as { default: Cache }).default;
  const keyUrl = new URL(c.req.url);
  keyUrl.searchParams.set('__v', c.env.CF_VERSION?.id ?? BUILD);
  const key = new Request(keyUrl.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  await next();
  if (c.res.status === 200) {
    // A route whose data goes stale sooner sets its own (weather warnings).
    if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', `public, max-age=60, s-maxage=${EDGE_TTL}`);
    c.executionCtx.waitUntil(cache.put(key, c.res.clone()));
  }
});

app.get('/api/meta', async (c) => {
  const { snap, climo, fares } = await loadData(c.env);
  return c.json({
    generatedAt: snap?.generatedAt ?? null,
    today: snap ? todayOf(snap) : null,
    climatologyYears: climo?.years ?? null,
    faresUpdatedAt: fares?.generatedAt ?? null,
    fareRoutes: fares ? Object.keys(fares.routes).length : 0,
    origins: HOME_CHOICES,
    regions: Object.entries(REGION_LABELS).map(([id, label]) => ({ id, label, continent: continentOf(id as Region), continentLabel: CONTINENT_LABELS[continentOf(id as Region)] })),
    outlook: { updated: OUTLOOK.updated, phase: OUTLOOK.phase },
  });
});

// Every resort and home choice, for the header's mountain search and home city picker. Static data, so no KV read.
app.get('/api/resorts', (c) =>
  c.json({
    homes: HOME_CHOICES,
    defaultHome: DEFAULT_ORIGIN,
    resorts: RESORTS.map((r) => ({ id: r.id, name: r.name, town: r.town, state: stateOf(r), region: r.region, regionLabel: REGION_LABELS[r.region] }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  }),
);

// Every resort with terrain open, recent and upcoming snow, base and season, for the All mountains page.
app.get('/api/mountains', async (c) => {
  const { snap, climo, lifts } = await loadData(c.env);
  return c.json({
    generatedAt: snap?.generatedAt ?? null,
    terrainCheckedAt: lifts?.checkedAt ?? null,
    regions: Object.entries(REGION_LABELS).map(([id, label]) => ({ id, label })),
    mountains: RESORTS.map((r) => mountainRow(r, snap?.resorts[r.id], climo?.resorts[r.id], lifts?.resorts[r.id])),
  });
});

// Cards for saved mountains in the account area: terrain open, the next days of weather, webcam and
// forecast links and the official website. Takes ids=a,b,c; the same for everyone, so it is cached.
app.get('/api/cards', async (c) => {
  const ids = [...new Set((c.req.query('ids') || '').split(',').filter((id) => RESORT_BY_ID[id]))].slice(0, 40);
  const { snap, climo, lifts } = await loadData(c.env);
  return c.json({
    generatedAt: snap?.generatedAt ?? null,
    terrainCheckedAt: lifts?.checkedAt ?? null,
    cards: ids.map((id) => mountainCard(RESORT_BY_ID[id], snap?.resorts[id], climo?.resorts[id], lifts?.resorts[id])),
  });
});

app.route('/', accountApi);

app.get('/api/now', async (c) => {
  const { snap } = await loadData(c.env);
  if (!snap) return c.json({ generatedAt: null, resorts: [] });
  const rows = Object.entries(snap.resorts)
    .filter(([id, w]) => RESORT_BY_ID[id] && inSeason(RESORT_BY_ID[id], w.dates[w.todayIndex]))
    .map(([id, w]) => {
      let cm = 0;
      for (let i = Math.max(0, w.todayIndex - 2); i <= w.todayIndex; i++) cm += w.snowCm[i] ?? 0;
      let next7 = 0;
      for (let i = w.todayIndex + 1; i <= Math.min(w.todayIndex + 7, w.dates.length - 1); i++) next7 += w.snowCm[i] ?? 0;
      return { id, name: RESORT_BY_ID[id].name, last72hCm: Math.round(cm), next7Cm: Math.round(next7) };
    });
  const top = (k: 'last72hCm' | 'next7Cm') => [...rows].sort((a, b) => b[k] - a[k]).slice(0, 6);
  return c.json({ generatedAt: snap.generatedAt, snowingNow: top('last72hCm'), stormsComing: top('next7Cm') });
});

app.get('/api/search', async (c) => {
  const { snap, climo, fares, lifts, prices } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  try {
    const params = parseSearch(new URL(c.req.url).searchParams, todayOf(snap));
    const results = rankTrips(params, snap, climo, undefined, undefined, fares, prices);
    const today = todayOf(snap);
    const closed = closedForTrip(params, today).map((r) => ({ id: r.id, name: r.name, ...seasonStatus(r, params.start) }));
    const terrain = lifts ? { checkedAt: lifts.checkedAt, resorts: Object.fromEntries(results.flatMap((r) => (lifts.resorts[r.resort.id] ? [[r.resort.id, lifts.resorts[r.resort.id]]] : []))) } : null;
    return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, params, results, terrain, closed });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

// Top 3 trips arriving this week. Without a valid origin, redirect to the default home airport (JFK).
app.get('/api/week', async (c) => {
  const url = new URL(c.req.url);
  const origin = (url.searchParams.get('origin') || '').toUpperCase();
  if (!originAirports(origin)) return c.redirect(`/api/week?origin=${DEFAULT_ORIGIN}`, 302);
  const { snap, climo, fares, lifts, prices } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  const week = topThisWeek(origin, snap, climo, fares, undefined, undefined, undefined, prices);
  return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, ...week, picks: week.picks.map((r) => ({ ...r, terrain: lifts?.resorts[r.resort.id] ?? null })) });
});

app.get('/api/resort/:id', async (c) => {
  const resort = RESORT_BY_ID[c.req.param('id')];
  if (!resort) return c.json({ error: 'Unknown resort' }, 404);
  const { snap, climo, fares, lifts, prices, cams, longRange } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  const w = snap.resorts[resort.id];
  if (!w) return c.json({ error: 'No snow data for this resort yet' }, 503);
  try {
    const p = parseSearch(new URL(c.req.url).searchParams, todayOf(snap));
    const today = w.dates[w.todayIndex];
    const snow = snowScore(w, p.start, p.nights, climo?.resorts[resort.id], OUTLOOK.tilt[resort.region] ?? 0, { from: snowYearStart(resort), closedNow: !inSeason(resort, today) });
    // Closed for the season on the trip's dates: the page says so and offers the first dates it can price.
    const opening = nextOpening(resort, p.start);
    const season = resort.season
      ? { ...seasonStatus(resort, today)!, closedForTrip: !tripInSeason(resort, p.start, p.nights), nextStart: opening <= addDays(today, MAX_LEAD_DAYS) && tripInSeason(resort, opening, p.nights) ? opening : null }
      : null;
    const options = costOptions(resort, { origins: originAirports(p.origin)!, start: p.start, nights: p.nights, group: p.group, pass: p.pass, leadDays: daysBetween(today, p.start), fares, prices, today, noFlight: p.noFlight, ownGear: p.ownGear }, AIRPORT_BY_IATA).sort((a, b) => a.total - b.total);
    return c.json({
      generatedAt: snap.generatedAt,
      faresUpdatedAt: fares?.generatedAt ?? null,
      pricesUpdatedAt: prices?.generatedAt ?? null,
      params: p,
      resort: { ...resort, topPassOnly: topPassOnly(resort.id), passNote: passNote(resort.id), mountainReport: MOUNTAIN_REPORTS[resort.id] ?? null, midM: midElevation(resort), regionLabel: REGION_LABELS[resort.region], state: stateOf(resort) },
      gateways: resort.gateways.map((g) => ({ ...g, name: AIRPORT_BY_IATA[g.iata]?.name ?? g.iata })),
      season,
      weather: w,
      month: monthForecast(w, longRange, resort.id),
      climatology: climo?.resorts[resort.id] ?? null,
      snow,
      options,
      links: deepLinks(resort, options[0]?.from ?? originAirports(p.origin)![0].iata, options[0]?.gateway ?? resort.gateways[0]?.iata ?? null, p.start, p.nights, p.group),
      outlook: { phase: OUTLOOK.phase, updated: OUTLOOK.updated, summary: OUTLOOK.summary[resort.region] },
      terrain: lifts?.resorts[resort.id] ? { checkedAt: lifts.checkedAt, ...lifts.resorts[resort.id] } : null,
      directions: directionsFor(resort, options[0]?.gateway ?? undefined),
      conditions: conditionLinks(resort),
      liveCams: camsFor(resort.id, cams),
      trailMap: trailMapFor(resort.id, resort.name, MOUNTAIN_REPORTS[resort.id] ?? null),
      runVideos: RUN_VIDEOS[resort.id] ?? [],
    });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

// Official weather warnings at a mountain, asked for while the visitor waits because they can't be an hour old.
// The edge cache holds an answer for 2 minutes (MeteoAlarm's terms cap the delay at 10, with the page's own refresh) and a failed check for 30 seconds, so visitors share the lookups.
app.get('/api/alerts/:id', async (c) => {
  const resort = RESORT_BY_ID[c.req.param('id')];
  if (!resort) return c.json({ error: 'Unknown resort' }, 404);
  const answer = await alertsFor(resort);
  c.header('Cache-Control', `public, max-age=30, s-maxage=${answer.status === 'unavailable' ? 30 : 120}`);
  return c.json(answer);
});

// Home airport for the phone app's first-run setup: the one named, else the default (JFK + LaGuardia).
app.get('/api/where', (c) => {
  const code = (c.req.query('origin') || '').toUpperCase();
  const home = HOME_CHOICES.find((h) => h.iata === code) ?? HOME_CHOICES.find((h) => h.iata === DEFAULT_ORIGIN)!;
  return c.json({ origin: home.iata, name: home.name });
});

// The phone app's one answer: the #1 trip across the chosen weeks (any arrival day in each week).
// Takes origin, pass, group and nights like /api/search, plus weeks=YYYY-MM-DD,... (week starts).
app.get('/api/pick', async (c) => {
  const { snap, climo, fares, lifts, prices } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  const today = todayOf(snap);
  const q = new URLSearchParams(new URL(c.req.url).search);
  let weeks: string[];
  try {
    weeks = parseWeeks(q.get('weeks') || '', today);
    q.set('start', addDays(today, 1)); // replaced per week; only here so the shared parser validates the rest
    q.delete('regions');
    const base = parseSearch(q, today);
    if (!weeks.length) return c.json({ weeks, nights: base.nights, group: base.group, best: null, runnersUp: [], thin: false, generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, today });
    return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, today, ...bestPick(base, weeks, snap, climo, fares, lifts, undefined, undefined, prices) });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

export default app;
