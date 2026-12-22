// Reads visitor numbers from the Google Analytics Data API for the admin stats. Signs in as a Google
// service account that can only view the property; its key is the GA_SERVICE_ACCOUNT secret and never
// leaves the server.

/** The "Powdayz" property (Google Analytics: Admin > Property details). Not a secret. */
export const GA_PROPERTY = '571290118';
/** The property's reporting time zone. Google names its hours and days in this zone. */
export const GA_TIME_ZONE = 'America/New_York';
const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = `https://analyticsdata.googleapis.com/v1beta/properties/${GA_PROPERTY}`;

export class GaError extends Error {}

type Fetch = typeof fetch;
interface Row { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }
interface Report { rows?: Row[] }
export interface Named { name: string; people: number }

export interface GaStats {
  now5: number;
  now30: number;
  nowPages: Named[];
  day: { people: number; newPeople: number; views: number; visits: number };
  hours: { hour: string; people: number; views: number }[];
  pages: { name: string; people: number; views: number }[];
  countries: Named[];
  devices: Named[];
  sources: Named[];
  days: { date: string; people: number; views: number }[];
  timeZone: string;
}

const b64url = (b: Uint8Array | string) =>
  btoa(typeof b === 'string' ? b : String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function signedClaim(email: string, pem: string, now: number): Promise<string> {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const text = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({ iss: email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600 }))}`;
  return `${text}.${b64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(text))))}`;
}

let token: { value: string; until: number; email: string } | null = null;

async function accessToken(serviceAccount: string, doFetch: Fetch, now: number): Promise<string> {
  let email = '', pem = '';
  try {
    ({ client_email: email, private_key: pem } = JSON.parse(serviceAccount));
  } catch { /* handled below */ }
  if (!email || !pem) throw new GaError('The GA_SERVICE_ACCOUNT secret is not a service account key file.');
  if (token && token.email === email && token.until > now) return token.value;
  let assertion: string;
  try {
    assertion = await signedClaim(email, pem, now);
  } catch {
    throw new GaError('The private key in the GA_SERVICE_ACCOUNT secret could not be read.');
  }
  const res = await doFetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  const out = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!res.ok || !out.access_token) throw new GaError(`Google refused the sign in: ${out.error_description ?? `HTTP ${res.status}`}`);
  token = { value: out.access_token, email, until: now + ((out.expires_in ?? 3600) - 120) * 1000 };
  return token.value;
}

/** The last 24 clock hours, oldest first, named the way Google names them (YYYYMMDDHH). */
export function lastHours(now: number, timeZone = GA_TIME_ZONE): string[] {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const names = Array.from({ length: 24 }, (_, i) => {
    const p = Object.fromEntries(f.formatToParts(now - (23 - i) * 36e5).map((x) => [x.type, x.value]));
    return `${p.year}${p.month}${p.day}${p.hour}`;
  });
  return [...new Set(names)]; // the clock change in fall repeats an hour
}

const num = (r: Row | undefined, i = 0) => Number(r?.metricValues?.[i]?.value ?? 0);
const dim = (r: Row, i = 0) => r.dimensionValues?.[i]?.value ?? '';
const named = (r: Report): Named[] => (r.rows ?? []).map((x) => ({ name: dim(x), people: num(x) }));
const metrics = (...names: string[]) => names.map((name) => ({ name }));
const byPeople = [{ metric: { metricName: 'activeUsers' }, desc: true }];

let memo: { at: number; stats: GaStats } | null = null;
/** Forgets the saved token and numbers. For tests. */
export const resetGa = () => { token = null; memo = null; };

/** Everything the admin stats show from Google. Kept for 45 seconds to stay far inside Google's quota. */
export async function gaStats(serviceAccount: string, doFetch: Fetch = (...a) => fetch(...a), now = Date.now()): Promise<GaStats> {
  if (memo && now - memo.at < 45_000) return memo.stats;
  const auth = await accessToken(serviceAccount, doFetch, now);
  const post = async <T>(method: string, body: unknown): Promise<T> => {
    const res = await doFetch(`${API}:${method}`, { method: 'POST', headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
    if (!res.ok) throw new GaError(`Google Analytics: ${out.error?.message ?? `HTTP ${res.status}`}`);
    return out;
  };

  const hours = lastHours(now);
  // Google's date ranges are whole days, so the last 24 hours are picked out by naming each hour.
  const last24 = {
    dateRanges: [{ startDate: 'yesterday', endDate: 'today' }],
    dimensionFilter: { filter: { fieldName: 'dateHour', inListFilter: { values: hours } } },
  };
  const top = (dimension: string, limit: number, ...m: string[]) => ({ ...last24, dimensions: [{ name: dimension }], metrics: metrics('activeUsers', ...m), orderBys: byPeople, limit });

  const [live, livePages, a, b] = await Promise.all([
    post<Report>('runRealtimeReport', { metrics: metrics('activeUsers'), minuteRanges: [{ name: 'now5', startMinutesAgo: 4, endMinutesAgo: 0 }, { name: 'now30', startMinutesAgo: 29, endMinutesAgo: 0 }] }),
    post<Report>('runRealtimeReport', { dimensions: [{ name: 'unifiedScreenName' }], metrics: metrics('activeUsers'), orderBys: byPeople, limit: 8 }),
    post<{ reports?: Report[] }>('batchRunReports', { requests: [
      { ...last24, metrics: metrics('activeUsers', 'newUsers', 'screenPageViews', 'sessions') },
      { ...last24, dimensions: [{ name: 'dateHour' }], metrics: metrics('activeUsers', 'screenPageViews') },
      top('pageTitle', 10, 'screenPageViews'),
      top('country', 8),
      top('deviceCategory', 5),
    ] }),
    post<{ reports?: Report[] }>('batchRunReports', { requests: [
      top('sessionSource', 8),
      { dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: metrics('activeUsers', 'screenPageViews'), orderBys: [{ dimension: { dimensionName: 'date' } }], keepEmptyRows: true },
    ] }),
  ]);

  // With several minute ranges Google adds the range name as a dimension.
  const range = (name: string) => num(live.rows?.find((r) => r.dimensionValues?.some((d) => d.value === name)));
  const [total, hourly, pages, countries, devices] = a.reports ?? [];
  const [sources, daily] = b.reports ?? [];
  const byHour = new Map((hourly?.rows ?? []).map((r) => [dim(r), r]));
  const now30 = range('now30');
  const stats: GaStats = {
    now5: range('now5'),
    now30,
    nowPages: named(livePages),
    day: {
      // Standard reports run 2 to 6 hours behind, so this can never be less than who was just here.
      people: Math.max(num(total?.rows?.[0]), now30),
      newPeople: num(total?.rows?.[0], 1),
      views: num(total?.rows?.[0], 2),
      visits: num(total?.rows?.[0], 3),
    },
    hours: hours.map((hour) => ({ hour, people: num(byHour.get(hour)), views: num(byHour.get(hour), 1) })),
    pages: (pages?.rows ?? []).map((r) => ({ name: dim(r), people: num(r), views: num(r, 1) })),
    countries: named(countries ?? {}),
    devices: named(devices ?? {}),
    sources: named(sources ?? {}),
    days: (daily?.rows ?? []).map((r) => ({ date: dim(r), people: num(r), views: num(r, 1) })),
    timeZone: GA_TIME_ZONE,
  };
  memo = { at: now, stats };
  return stats;
}
