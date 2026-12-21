import { describe, expect, it } from 'vitest';
import { accountApi } from '../src/account';
import { ADMIN_USERNAME, MAX_ACCOUNTS, accessCheck, createAccount, hashPassword, login, normalizeUsername, type Store } from '../src/lib/accounts';
import { RESORT_BY_ID } from '../src/data/resorts';
import { mountainCard } from '../src/lib/mountains';
import type { ResortWeather } from '../src/lib/types';

/** In-memory stand-in for Workers KV. */
function memStore(): Store & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async get(key: string, type?: 'json') {
      const v = map.get(key);
      if (v == null) return null;
      return type === 'json' ? JSON.parse(v) : v;
    },
    async put(key: string, value: string) { map.set(key, value); },
    async delete(key: string) { map.delete(key); },
    async list({ prefix }: { prefix: string }) {
      return { keys: [...map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true };
    },
  } as Store & { map: Map<string, string> };
}

const SETUP = 'test-setup-code-123';
const SETUP_HASH = await hashPassword(SETUP, 1000);
/** Makes the admin account directly, with a test setup code. */
const makeAdmin = (kv: Store) => createAccount(kv, { username: ADMIN_USERNAME, password: PW, setupCode: SETUP }, SETUP_HASH);
const PW = 'correct horse battery';
const ACCESS = 'test-access-code';
accessCheck.hash = await hashPassword(ACCESS, 1000);

function client(kv = memStore()) {
  const env = { SNOW_KV: kv };
  let cookie = '';
  const call = async (method: string, path: string, json?: unknown, headers: Record<string, string> = {}) => {
    const res = await accountApi.request(`https://powdayz.test/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: json === undefined ? undefined : JSON.stringify(json),
    }, env);
    const set = res.headers.get('Set-Cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: res.status, body: (await res.json()) as any, setCookie: set };
  };
  return { kv, call, logout: () => { cookie = ''; } };
}

describe('accounts', () => {
  it('signs up, stays logged in, saves mountains and logs out', async () => {
    const { call } = client();
    expect((await call('GET', '/account')).body.account).toBeNull();
    const s = await call('POST', '/account/signup', { username: 'Skier_1', password: PW, accessCode: ACCESS });
    expect(s.status).toBe(201);
    expect(s.setCookie).toMatch(/HttpOnly/i);
    expect(s.setCookie).toMatch(/SameSite=Lax/i);
    expect(s.setCookie).toMatch(/Secure/i);
    expect(s.body.account).toMatchObject({ username: 'skier_1', favorites: [], admin: false });
    expect((await call('POST', '/account/favorites/vail')).body.account.favorites).toEqual(['vail']);
    expect((await call('POST', '/account/favorites/zermatt')).body.account.favorites).toEqual(['vail', 'zermatt']);
    expect((await call('POST', '/account/favorites/not-a-mountain')).status).toBe(400);
    expect((await call('DELETE', '/account/favorites/vail')).body.account.favorites).toEqual(['zermatt']);
    expect((await call('GET', '/account')).body.account.username).toBe('skier_1');
    await call('POST', '/account/logout', {});
    expect((await call('GET', '/account')).body.account).toBeNull();
    expect((await call('POST', '/account/favorites/vail')).status).toBe(401);
  });

  it('never stores the password and rejects a wrong one', async () => {
    const { kv, call } = client();
    await call('POST', '/account/signup', { username: 'alice', password: PW, accessCode: ACCESS });
    expect(kv.map.get('acct:alice')).not.toContain(PW);
    expect((await call('POST', '/account/login', { username: 'alice', password: 'wrong password!!' })).status).toBe(401);
    expect((await call('POST', '/account/login', { username: 'nobody', password: PW })).body.error).toBe('Wrong username or password.');
    expect((await call('POST', '/account/login', { username: 'ALICE', password: PW })).status).toBe(200);
  });

  it('checks usernames and passwords', async () => {
    const { call } = client();
    expect((await call('POST', '/account/signup', { username: 'ab', password: PW, accessCode: ACCESS })).status).toBe(400);
    expect((await call('POST', '/account/signup', { username: 'bob', password: 'short', accessCode: ACCESS })).status).toBe(400);
    await call('POST', '/account/signup', { username: 'bob', password: PW, accessCode: ACCESS });
    expect((await call('POST', '/account/signup', { username: 'BOB', password: PW, accessCode: ACCESS })).status).toBe(409);
    expect(normalizeUsername(' Jo.Ski ')).toBe('jo.ski');
  });

  it('refuses requests from other sites and non-JSON posts', async () => {
    const { call } = client();
    expect((await call('POST', '/account/signup', { username: 'eve', password: PW, accessCode: ACCESS }, { Origin: 'https://evil.test' })).status).toBe(403);
    expect((await call('POST', '/account/signup', { username: 'eve', password: PW, accessCode: ACCESS }, { 'Content-Type': 'text/plain' })).status).toBe(415);
  });

  it('a forged or tampered cookie does not log anyone in', async () => {
    const { kv, call } = client();
    await call('POST', '/account/signup', { username: 'carol', password: PW, accessCode: ACCESS });
    const env = { SNOW_KV: kv };
    const res = await accountApi.request('https://powdayz.test/api/account', { headers: { Cookie: 'pdz_session=carol.x.99999999999999.AAAA' } }, env);
    expect(((await res.json()) as any).account).toBeNull();
  });
});

describe('account settings', () => {
  const values = { origin: 'JFK-LGA', address: '12 Main St, Albany, NY', passes: 'ikon,epic', currency: 'eur', temp: 'c', nights: '4', group: '2', noflight: '0', owngear: '1', start: '2027-01-10', costOff: '["flight"]' };

  it('are the same after signing out and in, and on another device', async () => {
    const kv = memStore();
    const a = client(kv), b = client(kv);
    await a.call('POST', '/account/signup', { username: 'nina', password: PW, accessCode: ACCESS });
    expect((await a.call('GET', '/account')).body.settings).toBeNull();
    expect((await a.call('PUT', '/account/settings', { settings: values })).body.settings.values).toEqual(values);
    await a.call('POST', '/account/logout', {});
    expect((await a.call('GET', '/account')).body.settings).toBeNull();
    await b.call('POST', '/account/login', { username: 'nina', password: PW });
    expect((await b.call('GET', '/account')).body.settings.values).toEqual(values);
  });

  it('keep "no pass" as a choice, keep settings not sent, and drop bad values', async () => {
    const { call } = client();
    await call('POST', '/account/signup', { username: 'omar', password: PW, accessCode: ACCESS });
    await call('PUT', '/account/settings', { settings: values });
    const out = await call('PUT', '/account/settings', { settings: { passes: '', origin: 'NOPE', nights: '99', currency: 5, costOff: '<b>', extra: 'x', address: 'a'.repeat(201) } });
    expect(out.body.settings.values).toEqual({ ...values, passes: '' });
    expect((await call('PUT', '/account/settings', { settings: { address: '' } })).body.settings.values.address).toBe(''); // removed
  });

  it('need a log in, leave the account alone and are deleted with it', async () => {
    const { kv, call } = client();
    expect((await call('PUT', '/account/settings', { settings: values })).status).toBe(401);
    await call('POST', '/account/signup', { username: 'pia', password: PW, accessCode: ACCESS });
    const before = kv.map.get('acct:pia');
    await call('PUT', '/account/settings', { settings: values });
    expect(kv.map.get('acct:pia')).toBe(before);
    await call('DELETE', '/account', { password: PW });
    expect([...kv.map.keys()].filter((k) => k.endsWith(':pia'))).toEqual([]);
  });
});

describe('admin', () => {
  it('only takes the username mxk with the setup code', async () => {
    const { call } = client();
    expect((await call('POST', '/account/signup', { username: ADMIN_USERNAME, password: PW })).status).toBe(403);
    expect((await call('POST', '/account/signup', { username: ADMIN_USERNAME, password: PW, setupCode: 'guess' })).status).toBe(403);
    await expect(createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, setupCode: 'guess' }, SETUP_HASH)).rejects.toThrow(/reserved/);
    expect((await makeAdmin(memStore())).username).toBe(ADMIN_USERNAME);
  });

  it('cannot be created when no setup code is configured', async () => {
    await expect(createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, setupCode: 'x' }, null)).rejects.toThrow(/not set up/);
  });

  it('lists and deletes other accounts; others cannot', async () => {
    const kv = memStore();
    const user = client(kv);
    await user.call('POST', '/account/signup', { username: 'dave', password: PW, accessCode: ACCESS });
    expect((await user.call('GET', '/admin/accounts')).status).toBe(403);
    expect((await user.call('DELETE', '/admin/accounts/erin')).status).toBe(403);

    const adm = client(kv);
    await makeAdmin(kv);
    await adm.call('POST', '/account/login', { username: ADMIN_USERNAME, password: PW });
    await client(kv).call('POST', '/account/signup', { username: 'erin', password: PW, accessCode: ACCESS });
    const list = await adm.call('GET', '/admin/accounts');
    expect(list.body.accounts.map((a: any) => a.username)).toEqual(['dave', 'erin', 'mxk']);
    expect(list.body.max).toBe(MAX_ACCOUNTS);
    const after = await adm.call('DELETE', '/admin/accounts/erin');
    expect(after.body.accounts.map((a: any) => a.username)).toEqual(['dave', 'mxk']);
    expect((await adm.call('DELETE', `/admin/accounts/${ADMIN_USERNAME}`)).status).toBe(403);
    // A deleted account's cookie stops working.
    await adm.call('DELETE', '/admin/accounts/dave');
    expect((await user.call('GET', '/account')).body.account).toBeNull();
  });

  it('people can delete their own account with their password', async () => {
    const { kv, call } = client();
    await call('POST', '/account/signup', { username: 'frank', password: PW, accessCode: ACCESS });
    expect((await call('DELETE', '/account', { password: 'nope nope nope' })).status).toBe(403);
    expect((await call('DELETE', '/account', { password: PW })).status).toBe(200);
    expect(kv.map.has('acct:frank')).toBe(false);
  });
});

describe('access code', () => {
  it('is needed for every new account', async () => {
    const { call } = client();
    const none = await call('POST', '/account/signup', { username: 'ivy', password: PW });
    expect(none.status).toBe(403);
    expect(none.body.error).toMatch(/access code/);
    expect((await call('POST', '/account/signup', { username: 'ivy', password: PW, accessCode: 'wrong-code' })).status).toBe(403);
    expect((await call('POST', '/account/signup', { username: 'ivy', password: PW, accessCode: ' TEST-ACCESS-CODE ' })).status).toBe(201);
  });

  it('is not the admin setup code, and the access code does not unlock mxk', async () => {
    await expect(createAccount(memStore(), { username: 'joe', password: PW, accessCode: SETUP }, SETUP_HASH)).rejects.toThrow(/not right/);
    await expect(createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, accessCode: ACCESS }, SETUP_HASH)).rejects.toThrow(/reserved/);
    expect((await createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, accessCode: SETUP }, SETUP_HASH)).username).toBe(ADMIN_USERNAME);
  });

  it('closes sign ups when no access code is set', async () => {
    const saved = accessCheck.hash;
    accessCheck.hash = null;
    try {
      await expect(createAccount(memStore(), { username: 'kim', password: PW, accessCode: ACCESS })).rejects.toThrow(/closed/);
    } finally {
      accessCheck.hash = saved;
    }
  });
});

describe('admin setup code', () => {
  it('the real setup code is checked against the stored hash', async () => {
    const code = process.env.ADMIN_TEST_SETUP;
    await expect(createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, setupCode: 'nope' })).rejects.toThrow(/reserved/);
    if (!code) return; // the real code is not kept in the repo
    expect((await createAccount(memStore(), { username: ADMIN_USERNAME, password: PW, setupCode: code })).username).toBe(ADMIN_USERNAME);
  });
});

describe('admin starting password', () => {
  it('first log in as mxk with the starting password creates the admin account', async () => {
    const kv = memStore();
    const pw = process.env.ADMIN_TEST_PASSWORD;
    await expect(login(kv, { username: ADMIN_USERNAME, password: 'not the password' })).rejects.toThrow(/Wrong/);
    expect(kv.map.has('acct:mxk')).toBe(false);
    if (!pw) return; // the real password is not kept in the repo
    expect((await login(kv, { username: ADMIN_USERNAME, password: pw })).username).toBe(ADMIN_USERNAME);
    expect(kv.map.has('acct:mxk')).toBe(true);
  });
});

describe('account limit', () => {
  it('stops at 100 accounts and keeps one place for the admin', async () => {
    const kv = memStore();
    const stub = JSON.stringify({ username: 'x', salt: '', hash: '', iterations: 1, sid: 's', createdAt: '', favorites: [] });
    for (let i = 0; i < MAX_ACCOUNTS - 1; i++) kv.map.set(`acct:user${i}`, stub);
    await expect(createAccount(kv, { username: 'one-too-many', password: PW, accessCode: ACCESS }, SETUP_HASH)).rejects.toThrow(/limited to 100 accounts/);
    await makeAdmin(kv);
    expect([...kv.map.keys()].filter((k) => k.startsWith('acct:')).length).toBe(MAX_ACCOUNTS);
    await expect(createAccount(kv, { username: 'late', password: PW, accessCode: ACCESS }, SETUP_HASH)).rejects.toThrow(/limited to 100 accounts/);
  });

  it('logs in after the limit is reached', async () => {
    const kv = memStore();
    await createAccount(kv, { username: 'gina', password: PW, accessCode: ACCESS });
    expect((await login(kv, { username: 'gina', password: PW })).username).toBe('gina');
  });

  it('changing the password logs out other devices', async () => {
    const kv = memStore();
    const a = client(kv), b = client(kv);
    await a.call('POST', '/account/signup', { username: 'hank', password: PW, accessCode: ACCESS });
    await b.call('POST', '/account/login', { username: 'hank', password: PW });
    expect((await a.call('POST', '/account/password', { current: PW, password: 'a brand new password' })).status).toBe(200);
    expect((await a.call('GET', '/account')).body.account.username).toBe('hank');
    expect((await b.call('GET', '/account')).body.account).toBeNull();
  });
});

describe('mountainCard', () => {
  it('adds the next days of weather, webcams, forecasts and the website', () => {
    const dates = Array.from({ length: 10 }, (_, i) => `2027-01-0${i}`.replace(/-0(\d\d)$/, '-$1'));
    const w: ResortWeather = { dates, todayIndex: 2, snowCm: dates.map((_, i) => i), tmaxC: dates.map(() => -3), rainMm: dates.map(() => 0), depthCm: 100, seasonCm: 200 };
    const card = mountainCard(RESORT_BY_ID.vail, w, undefined, undefined);
    expect(card.website).toBe('https://www.vail.com/');
    expect(card.forecast.map((d) => d.snowCm)).toEqual([2, 3, 4, 5, 6]);
    expect(card.webcams.length).toBeGreaterThan(0);
    expect(card.forecasts.length).toBeGreaterThan(0);
    expect(mountainCard(RESORT_BY_ID.vail, undefined, undefined, undefined).forecast).toEqual([]);
  });
});
