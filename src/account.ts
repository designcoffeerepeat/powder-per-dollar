// Account and admin API: /api/account/... and /api/admin/..., mounted by worker.ts.
// These answers are per person, so they are never edge cached (see the cache middleware in worker.ts).
import { Hono, type Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import {
  ADMIN_USERNAME, AccountError, MAX_ACCOUNTS, SESSION_DAYS, accountFromSession, addFavorite, adminList, changePassword,
  createAccount, deleteAccount, login, removeFavorite, sessionSecret, sessionValue, setFavorites, toPublic, verifyPassword,
  type Account, type Store,
} from './lib/accounts';
import { getSettings, saveSettings } from './lib/settings';
import { botCounter, type BotCounterNamespace } from './lib/bots';
import { GaError, gaStats } from './lib/ga';

export interface AccountEnv {
  SNOW_KV: KVNamespace;
  /** Optional key for signing session cookies; without it one is made and kept in KV. */
  SESSION_SECRET?: string;
  /** Google service account key file (JSON) that can view the Google Analytics property. */
  GA_SERVICE_ACCOUNT?: string;
  /** Probable bot visits. Only bound on the Pages site. */
  BOTS?: BotCounterNamespace;
}

type Ctx = Context<{ Bindings: AccountEnv; Variables: { acct: Account | null } }>;

export const COOKIE = 'pdz_session';
/** Sign out clears the session cookie, including one set at /pow while the site briefly lived there. */
const clearSession = (c: Ctx) => {
  deleteCookie(c, COOKIE, { path: '/' });
  deleteCookie(c, COOKIE, { path: '/pow' });
};
const store = (c: Ctx) => c.env.SNOW_KV as unknown as Store;
const secret = (c: Ctx) => sessionSecret(store(c), c.env.SESSION_SECRET);

async function startSession(c: Ctx, acct: Account) {
  const secure = new URL(c.req.url).protocol === 'https:';
  await setSignedCookie(c, COOKIE, sessionValue(acct), await secret(c), {
    path: '/', httpOnly: true, secure, sameSite: 'Lax', maxAge: SESSION_DAYS * 86400,
  });
}

async function body(c: Ctx): Promise<Record<string, unknown>> {
  try {
    const b = await c.req.json();
    return b && typeof b === 'object' ? (b as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const fail = (c: Ctx, e: unknown) => {
  if (e instanceof AccountError) return c.json({ error: e.message }, e.status);
  throw e;
};

export const accountApi = new Hono<{ Bindings: AccountEnv; Variables: { acct: Account | null } }>().basePath('/api');

// Never cache, and only take changes sent as JSON from this site. A form on another site cannot
// send JSON without the browser asking first, and SameSite cookies are not sent from other sites.
const guard = async (c: Ctx, next: () => Promise<void>) => {
  c.header('Cache-Control', 'no-store');
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('Origin');
    if (origin && origin !== new URL(c.req.url).origin) return c.json({ error: 'Cross-site request refused.' }, 403);
    if (!(c.req.header('Content-Type') || '').includes('application/json')) return c.json({ error: 'Send JSON.' }, 415);
  }
  const value = await getSignedCookie(c, await secret(c), COOKIE);
  c.set('acct', await accountFromSession(store(c), value));
  await next();
};
// Only these paths: the rest of /api is public and edge cached.
for (const p of ['/account', '/account/*', '/admin/*']) accountApi.use(p, guard);

const me = (c: Ctx) => {
  const a = c.get('acct');
  if (!a) throw new AccountError('Please log in.', 401);
  return a;
};

accountApi.get('/account', async (c) => {
  const a = c.get('acct');
  return c.json({ account: a ? toPublic(a) : null, settings: a ? await getSettings(store(c), a.username) : null, maxAccounts: MAX_ACCOUNTS, admin: ADMIN_USERNAME });
});

accountApi.post('/account/signup', async (c) => {
  try {
    const acct = await createAccount(store(c), await body(c));
    await startSession(c, acct);
    return c.json({ account: toPublic(acct) }, 201);
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.post('/account/login', async (c) => {
  try {
    const acct = await login(store(c), await body(c));
    await startSession(c, acct);
    return c.json({ account: toPublic(acct) });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.post('/account/logout', (c) => {
  clearSession(c);
  return c.json({ ok: true });
});

// Home airport, trip settings, ski passes, currency and units, kept with the account.
accountApi.put('/account/settings', async (c) => {
  try {
    const acct = me(c);
    return c.json({ username: acct.username, settings: await saveSettings(store(c), acct.username, (await body(c)).settings) });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.put('/account/favorites', async (c) => {
  try {
    const acct = await setFavorites(store(c), me(c), (await body(c)).ids);
    return c.json({ account: toPublic(acct) });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.post('/account/favorites/:id', async (c) => {
  try {
    return c.json({ account: toPublic(await addFavorite(store(c), me(c), c.req.param('id'))) });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.delete('/account/favorites/:id', async (c) => {
  try {
    return c.json({ account: toPublic(await removeFavorite(store(c), me(c), c.req.param('id'))) });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.post('/account/password', async (c) => {
  try {
    const b = await body(c);
    const acct = await changePassword(store(c), me(c), b.current, b.password);
    await startSession(c, acct); // other devices are logged out; this one stays in
    return c.json({ account: toPublic(acct) });
  } catch (e) {
    return fail(c, e);
  }
});

// Delete your own account. Needs your password again.
accountApi.delete('/account', async (c) => {
  try {
    const acct = me(c);
    if (!(await verifyPassword(acct, String((await body(c)).password ?? '')))) throw new AccountError('Your password is wrong.', 403);
    await deleteAccount(store(c), acct, acct.username);
    clearSession(c);
    return c.json({ ok: true });
  } catch (e) {
    return fail(c, e);
  }
});

const admin = (c: Ctx) => {
  const a = me(c);
  if (a.username !== ADMIN_USERNAME) throw new AccountError('Admins only.', 403);
  return a;
};

accountApi.get('/admin/accounts', async (c) => {
  try {
    admin(c);
    return c.json(await adminList(store(c)));
  } catch (e) {
    return fail(c, e);
  }
});

// Visitor stats: people from Google Analytics, probable bots from the site's own count. Either half can
// be missing without losing the other.
accountApi.get('/admin/stats', async (c) => {
  try {
    admin(c);
    const { GA_SERVICE_ACCOUNT: key, BOTS: bots } = c.env;
    const why = (e: unknown) => {
      console.error('admin stats', e);
      return { error: e instanceof GaError ? e.message : 'Could not load these numbers.' };
    };
    const [people, probable] = await Promise.all([
      key ? gaStats(key).catch(why) : { error: 'Google Analytics is not connected to this page yet.' },
      bots ? botCounter(bots).stats().catch(why) : { error: 'Bots are only counted at pow.mx-k.com.' },
    ]);
    return c.json({ checkedAt: new Date().toISOString(), people, bots: probable });
  } catch (e) {
    return fail(c, e);
  }
});

accountApi.delete('/admin/accounts/:username', async (c) => {
  try {
    await deleteAccount(store(c), admin(c), c.req.param('username'));
    return c.json(await adminList(store(c)));
  } catch (e) {
    return fail(c, e);
  }
});
