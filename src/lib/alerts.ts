// Official severe weather warnings for a mountain, read from the weather service that issues them.
// Nothing here is worked out from forecast numbers. Three answers are kept apart on purpose:
//   ok           the service answered (an empty list means it has nothing in effect at the mountain)
//   unavailable  we could not get an answer we trust, so the page must not suggest there are no warnings
//   uncovered    we have no source for this country
import { stateOf, type Resort } from '../data/resorts';

/** 3: warning or red, 2: watch or orange, 1: advisory, statement or yellow. */
export type AlertLevel = 1 | 2 | 3;

export interface WeatherAlert {
  id: string;
  title: string; // the service's own name for it, e.g. Winter Storm Warning
  level: AlertLevel;
  area: string;
  starts: string | null;
  ends: string | null; // null: the service gave no end time
  until: string; // never show it after this
  issued: string | null;
  text: string;
}

export interface AlertSource {
  name: string;
  url: string; // where a person can read the warnings
  meteoalarm?: true; // its terms ask for a note about delays
  language?: string; // when the text is not in English
}

export type AlertsAnswer = { source: AlertSource; timeZone: string } & (
  | { status: 'ok'; checkedAt: string; alerts: WeatherAlert[] }
  | { status: 'unavailable' | 'uncovered' }
);

type Place = Pick<Resort, 'id' | 'country' | 'lat' | 'lon' | 'town'>;
type Get = (url: string, headers?: Record<string, string>) => Promise<Response>;
type Json = Record<string, any>;

/** The National Weather Service asks every client to name itself. */
export const USER_AGENT = 'Powdayz ski conditions site';
const TIMEOUT_MS = 12_000;

const ZONES: Record<string, string> = {
  CO: 'America/Denver', NM: 'America/Denver', UT: 'America/Denver', WY: 'America/Denver', MT: 'America/Denver', ID: 'America/Boise',
  CA: 'America/Los_Angeles', WA: 'America/Los_Angeles', OR: 'America/Los_Angeles', BC: 'America/Vancouver', AB: 'America/Edmonton',
  VT: 'America/New_York', ME: 'America/New_York', NY: 'America/New_York', QC: 'America/Toronto',
  France: 'Europe/Paris', Switzerland: 'Europe/Zurich', Austria: 'Europe/Vienna', Germany: 'Europe/Berlin', Italy: 'Europe/Rome',
  Andorra: 'Europe/Andorra', Spain: 'Europe/Madrid', Sweden: 'Europe/Stockholm', Norway: 'Europe/Oslo', Finland: 'Europe/Helsinki',
  Bulgaria: 'Europe/Sofia', Slovakia: 'Europe/Bratislava', Chile: 'America/Santiago',
};
/** Warning times are shown in the mountain's own time. */
export const timeZoneOf = (r: Pick<Resort, 'town'>) => ZONES[stateOf(r)] ?? 'UTC';

const time = (v: unknown): string | null => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** In effect or on the way: anything past its end goes, then the most serious first. */
export function current<T extends WeatherAlert>(list: T[], now: number): T[] {
  const seen = new Set<string>();
  return list
    .filter((a) => Date.parse(a.until) > now && !seen.has(a.id) && seen.add(a.id))
    .sort((a, b) => b.level - a.level || (a.starts ?? '').localeCompare(b.starts ?? ''));
}

/** A level from the service's own wording: warning, watch, or anything milder. */
const levelOf = (title: string): AlertLevel => (/\bwarning\b/i.test(title) ? 3 : /\bwatch\b/i.test(title) ? 2 : 1);

/** The color scale shared by MeteoAlarm and, since late 2025, Environment Canada. */
const COLOURS: Record<string, AlertLevel> = { yellow: 1, orange: 2, red: 3 };

/** Alerts the National Weather Service relays that are not about the weather on the mountain. */
const NOT_WEATHER = /air quality|\btest\b|child abduction|911|civil|law enforcement|local area emergency|administrative|hazardous materials|nuclear|radiological|marine|small craft|rip current|beach|surf/i;

export function parseNws(body: Json): WeatherAlert[] {
  if (!Array.isArray(body?.features)) throw new Error('Unexpected answer from the National Weather Service');
  return body.features.flatMap(({ properties: p }: Json) => {
    const title = str(p?.event);
    const ends = time(p?.ends);
    const until = ends ?? time(p?.expires);
    if (!title || !until) throw new Error('A National Weather Service alert without a name or an end');
    if (p.status !== 'Actual' || p.messageType === 'Cancel' || NOT_WEATHER.test(title)) return [];
    return [{
      id: str(p.id) || `${title} ${until}`, title, level: levelOf(title), area: str(p.areaDesc),
      starts: time(p.onset) ?? time(p.effective), ends, until, issued: time(p.sent),
      text: [str(p.description), str(p.instruction)].filter(Boolean).join('\n\n'),
    }];
  });
}

export function parseCanada(body: Json): WeatherAlert[] {
  if (!Array.isArray(body?.features)) throw new Error('Unexpected answer from Environment Canada');
  return body.features.flatMap(({ properties: p }: Json) => {
    const name = str(p?.alert_name_en);
    const ends = time(p?.event_end_datetime);
    const until = ends ?? time(p?.expiration_datetime);
    if (!name || !until) throw new Error('An Environment Canada alert without a name or an end');
    if (/ended|cancel/i.test(str(p.status_en)) || NOT_WEATHER.test(name)) return [];
    const title = name[0].toUpperCase() + name.slice(1);
    return [{
      id: `${str(p.alert_code)} ${str(p.feature_id) || str(p.id)} ${until}`, title, level: COLOURS[str(p.risk_colour_en).toLowerCase()] ?? levelOf(`${title} ${str(p.alert_type)}`), area: str(p.feature_name_en),
      starts: time(p.validity_datetime) ?? time(p.publication_datetime), ends, until, issued: time(p.publication_datetime), text: str(p.alert_text_en),
    }];
  });
}

// ---- Europe: the national services' warnings, collected by MeteoAlarm ----
// Its country Atom feeds list what is in effect; each entry links to the full text. They run to 2.6 MB
// (Germany), so entries are found by plain text search and only the matching ones are read.

/** How to recognize a mountain's warning region: its code, a name in the region list, or the outline (default). */
const REGIONS: Record<string, { code: string } | { name: string }> = {
  ...Object.fromEntries(Object.entries({
    FR718: ['chamonix', 'megeve', 'avoriaz'], // Haute-Savoie
    FR717: ['val-disere', 'tignes', 'courchevel', 'meribel', 'val-thorens', 'les-arcs', 'la-plagne'], // Savoie
    FR714: ['alpe-dhuez', 'les-2-alpes'], // Isere
    FR822: ['serre-chevalier'], // Hautes-Alpes
    AT706: ['st-anton', 'ischgl'], // Landeck
    AT801: ['lech-zurs', 'montafon'], // Bludenz
    AT704: ['kitzbuhel'],
    AT702: ['solden', 'obergurgl', 'pitztal'], // Imst
    AT709: ['mayrhofen'], // Schwaz
    AT506: ['saalbach', 'kaprun'], // Zell am See
    DE195: ['garmisch'],
    IT006: ['cortina'], // Veneto
    IT002: ['val-gardena', 'alta-badia', 'val-di-fassa', 'madonna-di-campiglio'], // Trentino-Alto Adige
    IT004: ['cervinia', 'courmayeur', 'pila'], // Valle d'Aosta
    IT003: ['livigno'], // Lombardia
    IT005: ['sestriere'], // Piemonte
    ES186: ['baqueira'], // Val d'Aran
    BG413: ['bansko'], // Blagoevgrad
    SK505: ['jasna'], // Liptovsky Mikulas
  }).flatMap(([code, ids]) => ids.map((id) => [id, { code }]))),
  levi: { name: 'Kittilä' }, // Finland's feed repeats one long list of municipalities under every code
};
/** Regions their country's feed never mentions, not even as "green": silence there does not mean no warnings. */
const SILENT_REGIONS = new Set(['IT002']);
/** For those, the province's own weather service is the place to look. */
const local = (r: Place): AlertSource => (['val-gardena', 'alta-badia'].includes(r.id)
  ? { name: 'the South Tyrol weather service', url: 'https://weather.province.bz.it/en' }
  : { name: 'Meteotrentino', url: 'https://www.meteotrentino.it/' });
/** Swiss regions are small and drawn in detail: skip an outline that starts further off than this, in degrees. */
const SWISS_REACH = 1;
const FEED_MAX_AGE = 3 * 3600_000;
const MAX_TEXTS = 10;

const unxml = (s: string) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
/** Text of the first <name> element, with or without a namespace prefix. */
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<(?:cap:)?${name}(?: [^>]*)?>([\\s\\S]*?)</(?:cap:)?${name}>`).exec(xml);
  return m ? unxml(m[1]) : '';
};

/** Is a point inside a CAP outline ("lat,lon lat,lon ...")? */
export function inside(outline: string, lat: number, lon: number, reach = Infinity): boolean {
  const [la0, lo0] = outline.slice(0, 60).trim().split(/[,\s]+/, 2).map(Number);
  if (Math.abs(la0 - lat) > reach || Math.abs(lo0 - lon) > reach) return false;
  const pts = outline.trim().split(/\s+/).map((p) => p.split(',').map(Number));
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i], [c, d] = pts[j];
    if (b > lon !== d > lon && lat < ((c - a) * (lon - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}

export function parseMeteoalarm(feed: string, r: Place, now: number): (WeatherAlert & { link: string })[] {
  const updated = Date.parse(tag(feed.slice(0, feed.indexOf('<entry>') + 1 || undefined), 'updated'));
  if (!feed.trimEnd().endsWith('</feed>') || !(now - updated < FEED_MAX_AGE)) throw new Error('MeteoAlarm feed is cut short or out of date');
  const region = REGIONS[r.id];
  const out: (WeatherAlert & { link: string })[] = [];
  for (let at = feed.indexOf('<entry>'); at >= 0; ) {
    const end = feed.indexOf('</entry>', at);
    const entry = feed.slice(at, end);
    at = feed.indexOf('<entry>', end);
    const here = region
      ? 'code' in region ? entry.includes(`<value>${region.code}</value>`) : tag(entry, 'areaDesc').split(', ').includes(region.name)
      : [...entry.matchAll(/<cap:polygon>([^<]*)</g)].some((m) => inside(m[1], r.lat, r.lon, r.country === 'CH' ? SWISS_REACH : Infinity));
    if (!here) continue;
    const title = tag(entry, 'title').split(' issued for ')[0];
    const ends = time(tag(entry, 'expires'));
    const colour = title.split(' ')[0].toLowerCase();
    if (!ends || colour === 'green' || tag(entry, 'status') !== 'Actual' || tag(entry, 'message_type') === 'Cancel') continue;
    out.push({
      id: tag(entry, 'identifier'), title, level: COLOURS[colour] ?? 1, area: tag(entry, 'areaDesc'),
      starts: time(tag(entry, 'onset')) ?? time(tag(entry, 'effective')), ends, until: ends, issued: time(tag(entry, 'sent')), text: tag(entry, 'event'),
      link: /https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/[\w-]+\/[\w-]+/.exec(entry)?.[0] ?? '',
    });
  }
  return out;
}

/** The English part of a full CAP warning: what it is, what to expect, what to do. */
export function capText(cap: string): string {
  const infos = cap.split('<info>').slice(1);
  const info = infos.find((i) => /^en\b/i.test(tag(i, 'language'))) ?? infos[0] ?? '';
  const what = tag(info, 'description'), todo = tag(info, 'instruction');
  return [tag(info, 'event'), what, what.includes(todo) ? '' : todo].filter(Boolean).join('\n\n');
}

const meteoalarm = (country: string, issuer: string): Service => ({
  source: (r) => ({ name: `${issuer}, via MeteoAlarm`, url: `https://meteoalarm.org?region=${r.country}`, meteoalarm: true }),
  read: async (r, get, now) => {
    const found = current(parseMeteoalarm(await (await get(`https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-${country}`)).text(), r, now), now);
    const region = REGIONS[r.id];
    if (!found.length && region && 'code' in region && SILENT_REGIONS.has(region.code)) return null;
    // The warning still shows, with its name and times, if its full text can't be read.
    return Promise.all(found.map(async ({ link, ...a }, i) => {
      const text = link && i < MAX_TEXTS ? await get(link).then((x) => x.text()).then(capText).catch(() => '') : '';
      return { ...a, text: text || a.text };
    }));
  },
});

// ---- Chile: the Direccion Meteorologica's own feed, in Spanish ----

/** Its three steps, mildest first. */
const CHILE_STEPS: Record<string, { english: string; level: AlertLevel }> = {
  aviso: { english: 'advisory', level: 1 }, alerta: { english: 'watch', level: 2 }, alarma: { english: 'warning', level: 3 },
};
/** The high Andes part of each mountain's region. The feed spells Metropolitana without its first r. */
const CHILE_AREA = (r: Place) => (r.id === 'portillo' ? /^Valpara[ií]so: Cordillera$/i : /^Metr?opolitana: Cordillera$/i);

export function parseChile(cap: string, category: string, r: Place): WeatherAlert[] {
  const ends = time(tag(cap, 'expires'));
  if (!cap.includes('</alert>') || !ends) throw new Error('Unexpected warning from Meteochile');
  if (tag(cap, 'status') !== 'Actual' || tag(cap, 'msgType') === 'Cancel') return [];
  const area = cap.split('<area>').slice(1).find((a) => CHILE_AREA(r).test(tag(a, 'areaDesc')) || inside(tag(a, 'polygon') || '0,0', r.lat, r.lon));
  if (!area) return [];
  const step = CHILE_STEPS[category.toLowerCase()];
  return [{
    id: tag(cap, 'identifier'), title: `${category}${step ? ` (${step.english})` : ''}: ${tag(cap, 'event')}`, level: step?.level ?? 1,
    area: tag(area, 'areaDesc').replace('Metopolitana', 'Metropolitana'), starts: time(tag(cap, 'onset')) ?? time(tag(cap, 'sent')), ends, until: ends,
    issued: time(tag(cap, 'sent')), text: [tag(cap, 'description'), tag(cap, 'instruction')].filter(Boolean).join('\n\n'),
  }];
}

interface Service {
  source: (r: Place) => AlertSource;
  /** What is in effect; null when the service has never been seen to cover this mountain. Throws if it can't tell. */
  read: (r: Place, get: Get, now: number) => Promise<WeatherAlert[] | null>;
}

const SERVICES: Record<Resort['country'], Service> = {
  US: {
    source: (r) => ({ name: 'the National Weather Service', url: `https://forecast.weather.gov/MapClick.php?lat=${r.lat}&lon=${r.lon}` }),
    read: async (r, get) => parseNws(await (await get(`https://api.weather.gov/alerts/active?point=${r.lat},${r.lon}`, { Accept: 'application/geo+json' })).json()),
  },
  CA: {
    source: () => ({ name: 'Environment Canada', url: 'https://weather.gc.ca/' }),
    read: async (r, get) => {
      const box = [r.lon - 0.001, r.lat - 0.001, r.lon + 0.001, r.lat + 0.001].map((x) => x.toFixed(4)).join(',');
      return parseCanada(await (await get(`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=100&skipGeometry=true&bbox=${box}`)).json());
    },
  },
  FR: meteoalarm('france', 'Météo-France'),
  CH: meteoalarm('switzerland', 'MeteoSwiss'),
  AT: meteoalarm('austria', 'GeoSphere Austria'),
  DE: meteoalarm('germany', 'Deutscher Wetterdienst'),
  IT: meteoalarm('italy', 'the Italian Air Force Meteorological Service'),
  AD: meteoalarm('andorra', "Servei Meteorològic d'Andorra"),
  ES: meteoalarm('spain', 'AEMET'),
  SE: meteoalarm('sweden', 'SMHI'),
  NO: meteoalarm('norway', 'MET Norway'),
  FI: meteoalarm('finland', 'the Finnish Meteorological Institute'),
  BG: meteoalarm('bulgaria', 'the Bulgarian National Institute of Meteorology and Hydrology'),
  SK: meteoalarm('slovakia', 'the Slovak Hydrometeorological Institute'),
  CL: {
    source: () => ({ name: 'Dirección Meteorológica de Chile', url: 'https://www.meteochile.gob.cl/', language: 'Spanish' }),
    read: async (r, get) => {
      const rss = await (await get('https://archivos.meteochile.gob.cl/portaldmc/rss/rss.php')).text();
      if (!rss.trimEnd().endsWith('</rss>')) throw new Error('Unexpected answer from Meteochile');
      const items = rss.split('<item>').slice(1).map((i) => ({ link: tag(i, 'link'), category: tag(i, 'category') })).filter((i) => i.link.startsWith('https://archivos.meteochile.gob.cl/'));
      // All of them or none: one we could not read might be the one for this mountain.
      return (await Promise.all(items.map(async (i) => parseChile(await (await get(i.link)).text(), i.category, r)))).flat();
    },
  },
};

export async function alertsFor(r: Place, fetcher: typeof fetch = fetch, now = Date.now()): Promise<AlertsAnswer> {
  const service = SERVICES[r.country];
  const base = { source: service.source(r), timeZone: timeZoneOf(r) };
  const get: Get = async (url, headers) => {
    const ask = () => fetcher(url, { headers: { 'User-Agent': USER_AGENT, ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    // A dropped connection gets one more try; a service that is too slow does not.
    const res = await ask().catch((e) => { if (e?.name === 'TimeoutError') throw e; return ask(); });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
    return res;
  };
  try {
    const found = await service.read(r, get, now);
    return found ? { status: 'ok', ...base, checkedAt: new Date(now).toISOString(), alerts: current(found, now) } : { status: 'uncovered', ...base, source: local(r) };
  } catch (e) {
    console.error('weather alerts', r.id, String(e));
    return { status: 'unavailable', ...base };
  }
}
