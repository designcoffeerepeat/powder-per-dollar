// Lifts and trails open, as reported by each resort through OnTheSnow.
// The parser runs in the GitHub Actions job (scripts/lifts.ts); the types are shared with the Worker.

export interface ResortTerrain {
  liftsOpen: number | null;
  liftsTotal: number | null;
  trailsOpen: number | null;
  trailsTotal: number | null;
  open: boolean | null; // resort says it is operating today; null if unknown
  reportedAt: string | null; // when the resort last updated its report (ISO)
  url: string; // the OnTheSnow report page we read
}

export interface LiftsSnapshot {
  checkedAt: string; // when our job read the reports (ISO)
  source: string;
  resorts: Record<string, ResortTerrain>;
}

export const ONTHESNOW_BASE = 'https://www.onthesnow.com';
export const ONTHESNOW_UK_BASE = 'https://www.onthesnow.co.uk';

/** Our resort id -> OnTheSnow path (region/slug). Verified against the OnTheSnow sitemap, Dec 2026. */
export const ONTHESNOW_PATHS: Record<string, string> = {
  vail: 'colorado/vail',
  'beaver-creek': 'colorado/beaver-creek',
  breckenridge: 'colorado/breckenridge',
  keystone: 'colorado/keystone',
  copper: 'colorado/copper-mountain-resort',
  'arapahoe-basin': 'colorado/arapahoe-basin-ski-area',
  'winter-park': 'colorado/winter-park-resort',
  steamboat: 'colorado/steamboat',
  'aspen-snowmass': 'colorado/aspen-snowmass',
  'crested-butte': 'colorado/crested-butte-mountain-resort',
  telluride: 'colorado/telluride',
  taos: 'new-mexico/taos-ski-valley',
  alta: 'utah/alta-ski-area',
  snowbird: 'utah/snowbird',
  brighton: 'utah/brighton-resort',
  solitude: 'utah/solitude-mountain-resort',
  'park-city': 'utah/park-city-mountain-resort',
  'deer-valley': 'utah/deer-valley-resort',
  snowbasin: 'utah/snowbasin',
  'jackson-hole': 'wyoming/jackson-hole',
  'big-sky': 'montana/big-sky-resort',
  'sun-valley': 'idaho/sun-valley',
  brundage: 'idaho/brundage-mountain-resort',
  'palisades-tahoe': 'california/palisades-tahoe',
  northstar: 'california/northstar-california',
  heavenly: 'california/heavenly-mountain-resort',
  kirkwood: 'california/kirkwood',
  mammoth: 'california/mammoth-mountain-ski-area',
  'bear-mountain': 'california/bear-mountain',
  crystal: 'washington/crystal-mountain-wa',
  'stevens-pass': 'washington/stevens-pass-resort',
  'mission-ridge': 'washington/mission-ridge',
  'mt-bachelor': 'oregon/mt-bachelor',
  whistler: 'british-columbia/whistler-blackcomb',
  revelstoke: 'british-columbia/revelstoke-mountain',
  'banff-sunshine': 'alberta/banff-sunshine',
  'lake-louise': 'alberta/lake-louise',
  'big-white': 'british-columbia/big-white',
  stowe: 'vermont/stowe-mountain-resort',
  sugarbush: 'vermont/sugarbush',
  killington: 'vermont/killington-resort',
  stratton: 'vermont/stratton-mountain',
  'jay-peak': 'vermont/jay-peak',
  'bolton-valley': 'vermont/bolton-valley',
  'sunday-river': 'maine/sunday-river',
  sugarloaf: 'maine/sugarloaf',
  hunter: 'new-york/hunter-mountain',
  tremblant: 'quebec/tremblant',
  // Europe: these pages live on OnTheSnow's UK site (the .com redirects there). Verified against its sitemap, Dec 2026.
  chamonix: 'uk:northern-alps/chamonix-mont-blanc',
  megeve: 'uk:northern-alps/megeve',
  'val-disere': 'uk:northern-alps/val-disere',
  tignes: 'uk:northern-alps/tignes',
  courchevel: 'uk:northern-alps/courchevel',
  meribel: 'uk:northern-alps/meribel',
  'val-thorens': 'uk:northern-alps/val-thorens',
  'les-arcs': 'uk:northern-alps/les-arcs-bourg-st-maurice',
  'la-plagne': 'uk:northern-alps/la-plagne',
  'alpe-dhuez': 'uk:northern-alps/alpe-dhuez',
  'les-2-alpes': 'uk:northern-alps/les-2-alpes',
  avoriaz: 'uk:northern-alps/avoriaz',
  'serre-chevalier': 'uk:southern-alps/serre-chevalier',
  zermatt: 'uk:valais/zermatt',
  verbier: 'uk:valais/verbier',
  'st-moritz': 'uk:graubunden/st-moritz-corviglia',
  'davos-klosters': 'uk:graubunden/davos-klosters',
  laax: 'uk:graubunden/laax',
  andermatt: 'uk:graubunden/andermatt-gotthard-oberalp-arena',
  'crans-montana': 'uk:valais/crans-montana',
  'saas-fee': 'uk:valais/saas-fee',
  engelberg: 'uk:central-switzerland/engelberg',
  grindelwald: 'uk:bernese-oberland/grindelwald-wengen',
  'st-anton': 'uk:tyrol/st-anton-am-arlberg',
  'lech-zurs': 'uk:vorarlberg/lech-zuers-am-arlberg',
  ischgl: 'uk:tyrol/ischgl',
  kitzbuhel: 'uk:tyrol/kitzbuehel',
  solden: 'uk:tyrol/soelden',
  obergurgl: 'uk:tyrol/obergurgl-hochgurgl',
  mayrhofen: 'uk:tyrol/mayrhofen',
  saalbach: 'uk:salzburg/saalbach-hinterglemm-leogang-fieberbrunn',
  kaprun: 'uk:salzburg/kitzsteinhorn-maiskogel-kaprun',
  pitztal: 'uk:tyrol/pitztaler-glacier',
  montafon: 'uk:vorarlberg/silvretta-montafon',
  garmisch: 'uk:oberbayern/garmisch-partenkirchen',
  cortina: 'uk:veneto/cortina-dampezzo',
  'val-gardena': 'uk:suedtirol/val-gardena',
  'alta-badia': 'uk:suedtirol/alta-badia',
  'val-di-fassa': 'uk:trentino/canazei-belvedere',
  'madonna-di-campiglio': 'uk:trentino/madonna-di-campiglio',
  cervinia: 'uk:aosta-valley/cervinia-breuil',
  courmayeur: 'uk:aosta-valley/courmayeur',
  pila: 'uk:aosta-valley/pila',
  livigno: 'uk:lombardia/livigno',
  sestriere: 'uk:piemonte/sestriere',
  grandvalira: 'uk:andorra/grandvalira',
  baqueira: 'uk:pirineo-catalan/baqueira-beret',
  are: 'uk:jamtlands-lan/are',
  hemsedal: 'uk:eastern-norway/hemsedal',
  trysil: 'uk:eastern-norway/trysil',
  levi: 'uk:northern-finland/levi',
  riksgransen: 'uk:norrbottens-lan/riksgransen',
  bansko: 'uk:pirin/bansko',
  jasna: 'uk:liptov/jasna-nizke-tatry-chopok-sever',
  // Chile: on the .com
  'valle-nevado': 'chile/valle-nevado',
  'la-parva': 'chile/la-parva',
  'el-colorado': 'chile/el-colorado',
  portillo: 'chile/ski-portillo',
};

/** Paths prefixed 'uk:' are on onthesnow.co.uk (European resorts). */
export const reportUrl = (path: string) => (path.startsWith('uk:') ? `${ONTHESNOW_UK_BASE}/${path.slice(3)}/skireport` : `${ONTHESNOW_BASE}/${path}/skireport`);
/** The resort slug OnTheSnow uses in its page data: the last part of the path. */
export const slugOf = (path: string) => path.split('/').pop()!;

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);

/**
 * Split a React flight stream into its rows. Most rows are `<hex id>:<json>` ending in a newline, but
 * text rows are `<hex id>:T<hex byte length>,<text>` and the next row starts right after the text.
 */
function flightRows(flight: string): Record<string, unknown> {
  const bytes = new TextEncoder().encode(flight);
  const decode = (from: number, to: number) => new TextDecoder().decode(bytes.subarray(from, to));
  const rows: Record<string, unknown> = {};
  for (let i = 0; i < bytes.length; ) {
    const text = decode(i, i + 32).match(/^([0-9a-f]+):T([0-9a-f]+),/);
    if (text) {
      i += text[0].length + parseInt(text[2], 16);
      continue;
    }
    const nl = bytes.indexOf(10, i);
    const end = nl < 0 ? bytes.length : nl;
    const m = decode(i, end).match(/^([0-9a-f]+):([[{].*)$/);
    if (m) {
      try {
        rows[m[1]] = JSON.parse(m[2]);
      } catch {
        /* not a plain JSON row */
      }
    }
    i = end + 1;
  }
  return rows;
}

/** Every resort object with this slug and its own lifts and runs, however deep it sits in the page data. */
function* findResorts(v: unknown, slug: string): Generator<any> {
  if (!v || typeof v !== 'object') return;
  const o = v as any;
  if (o.slug === slug && 'lifts' in o && 'runs' in o) yield o;
  for (const child of Object.values(o)) yield* findResorts(child, slug);
}

/**
 * Read lifts and trails from an OnTheSnow ski report page.
 * The page is a Next.js app; its data is streamed as `self.__next_f.push([1,"..."])` chunks that,
 * joined, form rows (see flightRows). The resort object is sometimes a row of its own and sometimes
 * nested inside a component's row, and it may hold its lifts, runs and status or point at them with
 * "$<id>" strings, so we search every row and accept both.
 * Falls back to the schema.org JSON-LD block (open counts only, no totals).
 */
export function parseReport(html: string, slug: string, url: string): ResortTerrain | null {
  const flight = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(m[1]) as string;
      } catch {
        return '';
      }
    })
    .join('');
  const rows = flightRows(flight);
  const deref = (v: unknown): any => (typeof v === 'string' && v.startsWith('$') ? rows[v.slice(1)] : v);
  for (const r of findResorts(Object.values(rows), slug)) {
    const lifts = deref(r.lifts) ?? {};
    const runs = deref(r.runs) ?? {};
    const status = deref(r.status) ?? {};
    const out: ResortTerrain = {
      liftsOpen: num(lifts.open),
      liftsTotal: num(lifts.total) || null,
      // European reports often give only a percent of runs open.
      trailsOpen: num(runs.open) ?? (num(runs.openPercent) != null && num(runs.total) ? Math.round((num(runs.openPercent)! * runs.total) / 100) : null),
      trailsTotal: num(runs.total) || null,
      open: status.openFlag === 1 ? true : typeof status.openFlag === 'number' ? false : null,
      reportedAt: typeof r.updatedAt === 'string' ? r.updatedAt : null,
      url,
    };
    if (out.liftsTotal != null || out.trailsTotal != null) return out;
  }
  return parseJsonLd(html, url);
}

function parseJsonLd(html: string, url: string): ResortTerrain | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let d: any;
    try {
      d = JSON.parse(m[1]);
    } catch {
      continue;
    }
    if (d?.['@type'] !== 'SkiResort' || !Array.isArray(d.additionalProperty)) continue;
    const prop = (name: string) => d.additionalProperty.find((p: any) => p?.name === name)?.value;
    const trailsOpen = num(prop('Open trails'));
    const liftsOpen = num(prop('Open lifts'));
    if (trailsOpen == null && liftsOpen == null) return null;
    const status = prop('Resort status');
    const day = prop('Last snow report update');
    return {
      liftsOpen,
      liftsTotal: null,
      trailsOpen,
      trailsTotal: null,
      open: status === 'Open' ? true : typeof status === 'string' ? false : null,
      reportedAt: typeof day === 'string' ? day : null,
      url,
    };
  }
  return null;
}

/**
 * Fill in totals the report left out from the saved ones, and drop any total smaller than the open
 * count, so the site never says "100 of 90 trails" or shows more than 100% open.
 */
export function withTotals(t: ResortTerrain, saved: { lifts: number; trails: number } | undefined): ResortTerrain {
  const total = (open: number | null, live: number | null, backup: number | undefined) => [live, backup].find((x) => x != null && x >= (open ?? 0)) ?? null;
  return { ...t, liftsTotal: total(t.liftsOpen, t.liftsTotal, saved?.lifts), trailsTotal: total(t.trailsOpen, t.trailsTotal, saved?.trails) };
}
