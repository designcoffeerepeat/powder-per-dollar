import { Hono } from 'hono';
import { AIRPORTS, AIRPORT_BY_IATA } from './data/airports';
import { REGION_LABELS, RESORT_BY_ID, midElevation, stateOf } from './data/resorts';
import { OUTLOOK } from './data/outlook';
import { conditionLinks } from './lib/conditions';
import { costOptions } from './lib/cost';
import { daysBetween } from './lib/dates';
import { deepLinks } from './lib/links';
import { ParamError, parseSearch } from './lib/params';
import { addDays } from './lib/dates';
import { bestPick, parseWeeks } from './lib/pick';
import { rankTrips } from './lib/rank';
import { snowScore } from './lib/snow';
import { DEFAULT_ORIGIN, nearestOrigin, topThisWeek } from './lib/week';
import type { Climatology, Snapshot } from './lib/types';
import type { FareStore } from './lib/fares';
import type { LiftsSnapshot } from './lib/lifts';

export interface Env {
  SNOW_KV: KVNamespace;
  ASSETS: Fetcher;
  CF_VERSION?: { id: string };
}

const SNAPSHOT_KEY = 'snow:latest';
const CLIMO_KEY = 'climatology:v1';
const FARES_KEY = 'fares:v1';
const LIFTS_KEY = 'lifts:latest';
const EDGE_TTL = 3600;

let memo: { at: number; snap: Snapshot | null; climo: Climatology | null; fares: FareStore | null; lifts: LiftsSnapshot | null } | null = null;

async function loadData(env: Env) {
  if (memo && Date.now() - memo.at < 5 * 60_000) return memo;
  const [snap, climo, fares, lifts] = await Promise.all([
    env.SNOW_KV.get<Snapshot>(SNAPSHOT_KEY, 'json'),
    env.SNOW_KV.get<Climatology>(CLIMO_KEY, 'json'),
    env.SNOW_KV.get<FareStore>(FARES_KEY, 'json').catch(() => null),
    env.SNOW_KV.get<LiftsSnapshot>(LIFTS_KEY, 'json').catch(() => null),
  ]);
  memo = { at: Date.now(), snap, climo, fares, lifts };
  return memo;
}

const todayOf = (snap: Snapshot) => {
  const any = Object.values(snap.resorts)[0];
  return any ? any.dates[any.todayIndex] : new Date().toISOString().slice(0, 10);
};

const app = new Hono<{ Bindings: Env }>();

// Edge cache for GET API responses, keyed by the full URL plus the deployed version, so a deploy
// never serves API data shaped for the previous version of the pages.
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET') return next();
  const cache = (caches as unknown as { default: Cache }).default;
  const keyUrl = new URL(c.req.url);
  keyUrl.searchParams.set('__v', c.env.CF_VERSION?.id ?? 'dev');
  const key = new Request(keyUrl.toString(), { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  await next();
  if (c.res.status === 200) {
    c.res.headers.set('Cache-Control', `public, max-age=60, s-maxage=${EDGE_TTL}`);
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
    origins: AIRPORTS.filter((a) => a.origin).map((a) => ({ iata: a.iata, name: a.name })).sort((a, b) => a.name.localeCompare(b.name)),
    regions: Object.entries(REGION_LABELS).map(([id, label]) => ({ id, label })),
    outlook: { updated: OUTLOOK.updated, phase: OUTLOOK.phase },
  });
});

app.get('/api/now', async (c) => {
  const { snap } = await loadData(c.env);
  if (!snap) return c.json({ generatedAt: null, resorts: [] });
  const rows = Object.entries(snap.resorts)
    .filter(([id]) => RESORT_BY_ID[id])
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
  const { snap, climo, fares, lifts } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  try {
    const params = parseSearch(new URL(c.req.url).searchParams, todayOf(snap));
    const results = rankTrips(params, snap, climo, undefined, undefined, fares);
    const terrain = lifts ? { checkedAt: lifts.checkedAt, resorts: Object.fromEntries(results.flatMap((r) => (lifts.resorts[r.resort.id] ? [[r.resort.id, lifts.resorts[r.resort.id]]] : []))) } : null;
    return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, params, results, terrain });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

// Top 3 trips arriving this week. Without a valid origin, redirect to the home airport nearest
// the visitor (Cloudflare's IP location; JFK if unknown) so each cached URL is location-free.
app.get('/api/week', async (c) => {
  const url = new URL(c.req.url);
  const origin = (url.searchParams.get('origin') || '').toUpperCase();
  if (!AIRPORT_BY_IATA[origin]?.origin) {
    const cf = (c.req.raw as { cf?: { latitude?: string; longitude?: string } }).cf;
    const lat = Number(cf?.latitude);
    const lon = Number(cf?.longitude);
    const guess = (cf?.latitude && cf?.longitude && Number.isFinite(lat) && Number.isFinite(lon) && nearestOrigin(lat, lon)) || DEFAULT_ORIGIN;
    const res = c.redirect(`/api/week?origin=${guess}&auto=1`, 302);
    res.headers.set('Cache-Control', 'private, no-store');
    return res;
  }
  const { snap, climo, fares } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  const week = topThisWeek(origin, snap, climo, fares);
  return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, guessedOrigin: url.searchParams.get('auto') === '1', ...week });
});

app.get('/api/resort/:id', async (c) => {
  const resort = RESORT_BY_ID[c.req.param('id')];
  if (!resort) return c.json({ error: 'Unknown resort' }, 404);
  const { snap, climo, fares, lifts } = await loadData(c.env);
  if (!snap) return c.json({ error: 'Snow data has not been loaded yet. Run the ingest job.' }, 503);
  const w = snap.resorts[resort.id];
  if (!w) return c.json({ error: 'No snow data for this resort yet' }, 503);
  try {
    const p = parseSearch(new URL(c.req.url).searchParams, todayOf(snap));
    const today = w.dates[w.todayIndex];
    const snow = snowScore(w, p.start, p.nights, climo?.resorts[resort.id], OUTLOOK.tilt[resort.region] ?? 0);
    const options = costOptions(resort, { origin: AIRPORT_BY_IATA[p.origin], start: p.start, nights: p.nights, group: p.group, pass: p.pass, leadDays: daysBetween(today, p.start), fares, today }, AIRPORT_BY_IATA).sort((a, b) => a.total - b.total);
    return c.json({
      generatedAt: snap.generatedAt,
      faresUpdatedAt: fares?.generatedAt ?? null,
      params: p,
      resort: { ...resort, midM: midElevation(resort), regionLabel: REGION_LABELS[resort.region], state: stateOf(resort) },
      gateways: resort.gateways.map((g) => ({ ...g, name: AIRPORT_BY_IATA[g.iata]?.name ?? g.iata })),
      weather: w,
      climatology: climo?.resorts[resort.id] ?? null,
      snow,
      options,
      links: deepLinks(resort, p.origin, options[0]?.gateway ?? resort.gateways[0]?.iata ?? null, p.start, p.nights, p.group),
      outlook: { phase: OUTLOOK.phase, updated: OUTLOOK.updated, summary: OUTLOOK.summary[resort.region] },
      terrain: lifts?.resorts[resort.id] ? { checkedAt: lifts.checkedAt, ...lifts.resorts[resort.id] } : null,
      conditions: conditionLinks(resort),
    });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

// Home airport nearest the visitor (Cloudflare's IP location), for the phone app's first-run setup.
// Redirects to a URL that names the airport, so the edge cache never shares one person's guess.
app.get('/api/where', (c) => {
  const origin = (c.req.query('origin') || '').toUpperCase();
  const a = AIRPORT_BY_IATA[origin];
  if (a?.origin) return c.json({ origin: a.iata, name: a.name });
  const cf = (c.req.raw as { cf?: { latitude?: string; longitude?: string } }).cf;
  const lat = Number(cf?.latitude);
  const lon = Number(cf?.longitude);
  const guess = (cf?.latitude && cf?.longitude && Number.isFinite(lat) && Number.isFinite(lon) && nearestOrigin(lat, lon)) || DEFAULT_ORIGIN;
  const res = c.redirect(`/api/where?origin=${guess}`, 302);
  res.headers.set('Cache-Control', 'private, no-store');
  return res;
});

// The phone app's one answer: the #1 trip across the chosen weeks (any arrival day in each week).
// Takes origin, pass, group and nights like /api/search, plus weeks=YYYY-MM-DD,... (week starts).
app.get('/api/pick', async (c) => {
  const { snap, climo, fares, lifts } = await loadData(c.env);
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
    return c.json({ generatedAt: snap.generatedAt, faresUpdatedAt: fares?.generatedAt ?? null, today, ...bestPick(base, weeks, snap, climo, fares, lifts) });
  } catch (e) {
    if (e instanceof ParamError) return c.json({ error: e.message }, 400);
    throw e;
  }
});

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

export default app;
