import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { accountApi } from '../src/account';
import { createAccount, hashPassword, accessCheck, type Store } from '../src/lib/accounts';
import { botStats, detectBot, recordBot } from '../src/lib/bots';
import { GaError, gaStats, lastHours, resetGa } from '../src/lib/ga';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const browser = (ua: string, extra: Record<string, string> = {}) => new Headers({ 'User-Agent': ua, 'Accept-Language': 'en-US', 'Sec-Fetch-Mode': 'navigate', ...extra });

describe('bot detection', () => {
  it('lets ordinary browsers through', () => {
    expect(detectBot(browser(CHROME), 7922)).toBeNull();
    expect(detectBot(browser(SAFARI), 21928)).toBeNull();
    expect(detectBot(browser(CHROME.replace('Windows NT 10.0; Win64; x64', 'Linux; Android 11; CUBOT NOTE 20')), 7922)).toBeNull();
    expect(detectBot(new Headers({ 'User-Agent': CHROME.replace('x64)', 'x64; wv)'), 'Accept-Language': 'en' }), 7922)).toBeNull();
    expect(detectBot(new Headers({ 'User-Agent': SAFARI, 'Accept-Language': 'en' }), 7922)).toBeNull(); // older Safari
  });
  it('names well known bots', () => {
    expect(detectBot(new Headers({ 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }))).toEqual({ kind: 'search', name: 'Googlebot', named: true });
    expect(detectBot(new Headers({ 'User-Agent': 'Mozilla/5.0 AppleWebKit/537.36; compatible; GPTBot/1.2' }))?.kind).toBe('ai');
  });
  it('catches scripts, unknown bots and browsers that are not', () => {
    expect(detectBot(new Headers({ 'User-Agent': 'curl/8.5.0' }))).toMatchObject({ kind: 'tool', name: 'curl' });
    expect(detectBot(new Headers())?.kind).toBe('tool');
    expect(detectBot(browser('Mozilla/5.0 (compatible; FooCrawler/1.0)'))).toMatchObject({ kind: 'tool', name: 'FooCrawler', named: false });
    expect(detectBot(browser(CHROME), 16509)?.kind).toBe('hidden');
    expect(detectBot(new Headers({ 'User-Agent': CHROME, 'Accept-Language': 'en' }), 7922)?.kind).toBe('hidden');
    expect(detectBot(new Headers({ 'User-Agent': CHROME, 'Sec-Fetch-Mode': 'navigate' }), 7922)?.kind).toBe('hidden');
  });
});

/** Just enough of D1 over SQLite to run the real queries. */
function fakeD1() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync('pages/migrations/0001_bot_visits.sql', 'utf8'));
  const prepare = (q: string) => {
    let args: any[] = [];
    const st = { bind: (...a: any[]) => { args = a; return st; }, run: async () => sql.prepare(q).run(...args), all: async () => ({ results: sql.prepare(q).all(...args) }) };
    return st;
  };
  return { sql, db: { prepare, batch: (s: any[]) => Promise.all(s.map((x) => x.all())) } as unknown as D1Database };
}

describe('bot counts', () => {
  it('counts unique bots by window, hides addresses and drops old rows', async () => {
    const { sql, db } = fakeD1();
    const now = Date.UTC(2026, 11, 22, 15);
    const g = { kind: 'search', name: 'Googlebot', named: true } as const;
    const c = { kind: 'tool', name: 'curl', named: false } as const;
    const key = async () => 'k';
    await recordBot(db, c, { ip: '198.51.100.9', ua: 'curl/8' }, key, now - 9 * 864e5);
    await recordBot(db, g, { ip: '192.0.2.1', ua: 'g' }, key, now - 60_000);
    await recordBot(db, g, { ip: '192.0.2.2', ua: 'g' }, key, now);
    await recordBot(db, c, { ip: '192.0.2.3', ua: 'curl/8' }, key, now - 20 * 60_000);
    await recordBot(db, c, { ip: '192.0.2.4', ua: 'curl/8' }, key, now - 3 * 36e5);
    await recordBot(db, c, { ip: '192.0.2.5', ua: 'curl/8' }, key, now - 3 * 864e5);
    const s = await botStats(db, now);
    expect(s).toMatchObject({ now5: 1, now30: 2, day: 3, week: 4, kinds: [{ label: 'Other bots and scripts', count: 2 }, { label: 'Search engines', count: 1 }] });
    const rows = JSON.stringify(sql.prepare('SELECT * FROM bot_visits').all());
    expect(rows).not.toContain('192.0.2');
    expect(sql.prepare('SELECT COUNT(*) AS n FROM bot_visits').get()).toEqual({ n: 4 });
  });
  it('gives zeros for an empty table', async () => {
    expect(await botStats(fakeD1().db)).toMatchObject({ now5: 0, now30: 0, day: 0, week: 0, kinds: [], names: [] });
  });
});

async function serviceAccount() {
  const pair = (await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = Buffer.from((await crypto.subtle.exportKey('pkcs8', pair.privateKey)) as ArrayBuffer).toString('base64');
  return { pair, json: JSON.stringify({ client_email: 'stats@example.iam.gserviceaccount.com', private_key: `-----BEGIN PRIVATE KEY-----\n${der}\n-----END PRIVATE KEY-----\n` }) };
}
const row = (dims: string[], ...vals: number[]) => ({ dimensionValues: dims.map((value) => ({ value })), metricValues: vals.map((v) => ({ value: String(v) })) });

describe('Google Analytics numbers', () => {
  beforeEach(resetGa);
  const now = Date.UTC(2026, 11, 22, 15, 30);

  it('names the last 24 hours in New York time', () => {
    const h = lastHours(now);
    expect(h).toHaveLength(24);
    expect([h[0], h[23]]).toEqual(['2026122111', '2026122210']);
  });

  it('signs in and reads the reports', async () => {
    const { pair, json } = await serviceAccount();
    const calls: { url: string; body: any }[] = [];
    const doFetch = vi.fn(async (url: any, init: any) => {
      if (String(url).includes('oauth2')) {
        const [h, p, sig] = init.body.get('assertion').split('.');
        expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, Buffer.from(sig, 'base64url'), Buffer.from(`${h}.${p}`))).toBe(true);
        expect(JSON.parse(Buffer.from(p, 'base64url').toString())).toMatchObject({ scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token' });
        return Response.json({ access_token: 't', expires_in: 3600 });
      }
      const body = JSON.parse(init.body);
      calls.push({ url: String(url), body });
      if (String(url).endsWith('runRealtimeReport')) return Response.json({ rows: body.minuteRanges ? [row(['now30'], 9), row(['now5'], 2)] : [row(['Alta · Powdayz'], 2)] });
      return Response.json({ reports: body.requests.length === 5
        ? [{ rows: [row([], 7, 3, 40, 9)] }, { rows: [row(['2026122210'], 4, 12)] }, { rows: [row(['Alta · Powdayz'], 2, 5)] }, {}, {}]
        : [{}, { rows: [row(['20261222'], 7, 40)] }] });
    }) as unknown as typeof fetch;
    const s = await gaStats(json, doFetch, now);
    expect(s).toMatchObject({ now5: 2, now30: 9, countries: [], days: [{ date: '20261222', people: 7, views: 40 }] });
    expect(s.day).toEqual({ people: 9, newPeople: 3, views: 40, visits: 9 }); // reports lag, so never below "now"
    expect(s.hours[23]).toEqual({ hour: '2026122210', people: 4, views: 12 });
    expect(s.hours[0].people).toBe(0);
    expect(calls.every((c) => c.url.includes('/properties/571290118:'))).toBe(true);
    expect(calls.filter((c) => c.body.requests).every((c) => c.body.requests.length <= 5)).toBe(true); // Google's batch limit
  });

  it('explains a bad key and a refusal without showing the key', async () => {
    await expect(gaStats('nope')).rejects.toThrow('not a service account key file');
    const { json } = await serviceAccount();
    const denied = (async (u: any) => (String(u).includes('oauth2') ? Response.json({ access_token: 't' }) : Response.json({ error: { message: 'No access' } }, { status: 403 }))) as typeof fetch;
    await expect(gaStats(json, denied, now)).rejects.toThrow(GaError);
  });
});

describe('/api/admin/stats', () => {
  it('answers only the admin', async () => {
    const map = new Map<string, string>();
    const kv = { get: async (k: string, t?: string) => { const v = map.get(k) ?? null; return v && t === 'json' ? JSON.parse(v) : v; }, put: async (k: string, v: string) => { map.set(k, v); }, delete: async (k: string) => { map.delete(k); }, list: async ({ prefix }: { prefix: string }) => ({ keys: [...map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) } as unknown as Store;
    accessCheck.hash = await hashPassword('code', 1000);
    await createAccount(kv, { username: 'mxk', password: 'correct horse battery', setupCode: 'setup' }, await hashPassword('setup', 1000));
    await createAccount(kv, { username: 'skier', password: 'correct horse battery', accessCode: 'code' });
    const env = { SNOW_KV: kv, STATS_DB: fakeD1().db };
    const stats = async (username?: string) => {
      let Cookie = '';
      if (username) {
        const r = await accountApi.request('https://powdayz.test/api/account/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'correct horse battery' }) }, env);
        Cookie = r.headers.get('Set-Cookie')!.split(';')[0];
      }
      return accountApi.request('https://powdayz.test/api/admin/stats', { headers: { Cookie } }, env);
    };
    expect((await stats()).status).toBe(401);
    expect((await stats('skier')).status).toBe(403);
    const ok = await stats('mxk');
    expect(ok.status).toBe(200);
    expect(ok.headers.get('Cache-Control')).toBe('no-store');
    expect(await ok.json()).toMatchObject({ people: { error: expect.stringContaining('not connected') }, bots: { day: 0 } });
  });
});

describe('_routes.json', () => {
  it('covers the API and every page, and nothing that does not exist', () => {
    const { include } = JSON.parse(readFileSync('public/_routes.json', 'utf8')) as { include: string[] };
    const pages = readdirSync('public').filter((f) => f.endsWith('.html') && f !== '404.html').map((f) => (f === 'index.html' ? '/' : `/${f.slice(0, -5)}`));
    expect([...include].sort()).toEqual(['/api/*', ...pages].sort());
    expect(existsSync('pages/functions/_middleware.ts')).toBe(true);
  });
});
