// Accounts: sign up, log in, saved mountains and the admin's account list.
// Accounts live in Workers KV, one key per account ("acct:<username>"), so two people saving
// mountains at the same time never overwrite each other. Passwords are hashed with PBKDF2-SHA256
// and a random salt; the plain password is never stored. Nothing here talks to an outside service.

import { RESORT_BY_ID } from '../data/resorts';
import { deleteSettings } from './settings';

/** Most accounts the site will hold, the admin included. */
export const MAX_ACCOUNTS = 100;
/** The one admin account. It can see and delete every other account. */
export const ADMIN_USERNAME = 'mxk';
/** Most mountains one account can save. */
export const MAX_FAVORITES = 30;
export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 200;
/** PBKDF2 rounds for new passwords. Kept moderate so a login fits the Workers free plan CPU limit;
 * each account stores its own count, so this can be raised later without breaking old passwords. */
export const PBKDF2_ITERATIONS = 50_000;
export const SESSION_DAYS = 30;

const PREFIX = 'acct:';

/** Admin setup code, stored only as a salted PBKDF2 hash. It replaces the ADMIN_SETUP_CODE secret,
 * which is no longer read. Only needed to sign up as mxk while that account does not exist. */
export const ADMIN_SETUP_HASH = { salt: 'FEyjk/fAbqASqefdZq2YOw==', hash: 'bkoNX5ofqV35hxfSdt3/TiQD6/HMc7ZS+fP5QIZfcIE=', iterations: 50_000 };

/** Access code everyone needs to create an account, stored only as a salted PBKDF2 hash. Letters
 * are not case sensitive and spaces are ignored. Signing up as mxk takes the admin setup code in the
 * same field instead. */
export const ACCESS_CODE_HASH = { salt: 'woCDiQF5orTaixASy9n0hw==', hash: 'KEJ4eBU4dGrHz6ZtEwbka0Y28iXh/GmGuZEa4is+kFQ=', iterations: 50_000 };
/** The hash sign ups are checked against: ACCESS_CODE_HASH, or null to close sign ups. Tests swap it. */
export const accessCheck: { hash: Pick<Account, 'salt' | 'hash' | 'iterations'> | null } = { hash: ACCESS_CODE_HASH };
/** Access codes as typed: spaces dropped, lower case. */
export const normalizeAccessCode = (raw: unknown) => (typeof raw === 'string' ? raw.replace(/\s+/g, '').toLowerCase().slice(0, 64) : '');

/** Starting password for the admin account, stored only as a salted PBKDF2 hash (never the password).
 * The first log in as mxk creates the account from it; after that the stored account is used, so
 * changing the password on the account page replaces this for good. */
export const ADMIN_SEED = { salt: 'OQDM0Ttrz+x8gqBBslZnBA==', hash: 'wlaK6Zb9Djs5SUfJqlACuUE4QiBnp0yoX1OGlW1Efc0=', iterations: 50_000 };
const SECRET_KEY = 'auth:session-secret';

/** The subset of Workers KV used here, so tests can pass a plain in-memory store. */
export interface Store {
  get(key: string, type: 'json'): Promise<unknown>;
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string; cursor?: string }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}

export interface Account {
  username: string;
  /** base64 salt and hash */
  salt: string;
  hash: string;
  iterations: number;
  /** Random id baked into session cookies; a new one logs out every device. */
  sid: string;
  createdAt: string;
  favorites: string[];
}

/** What the browser is allowed to see about an account. */
export interface PublicAccount {
  username: string;
  createdAt: string;
  favorites: string[];
  admin: boolean;
}

export class AccountError extends Error {
  constructor(message: string, public status: 400 | 401 | 403 | 404 | 409 = 400) {
    super(message);
  }
}

const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
const randomB64 = (bytes: number) => b64(crypto.getRandomValues(new Uint8Array(bytes)));

/** Lowercase letters, digits, dot, dash and underscore; 3 to 24 characters; starts with a letter or digit. */
export function normalizeUsername(raw: unknown): string {
  const u = String(raw ?? '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,23}$/.test(u)) {
    throw new AccountError('Usernames are 3 to 24 characters: letters, numbers, dots, dashes or underscores.');
  }
  return u;
}

export function checkPassword(raw: unknown): string {
  const p = typeof raw === 'string' ? raw : '';
  if (p.length < MIN_PASSWORD) throw new AccountError(`Passwords need at least ${MIN_PASSWORD} characters.`);
  if (p.length > MAX_PASSWORD) throw new AccountError(`Passwords can be at most ${MAX_PASSWORD} characters.`);
  return p;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

/** Compares two byte strings in time that does not depend on where they first differ. */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export const sameText = (a: string, b: string) => sameBytes(enc.encode(a), enc.encode(b));

export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: b64(salt), hash: b64(await derive(password, salt, iterations)), iterations };
}

export async function verifyPassword(acct: Pick<Account, 'salt' | 'hash' | 'iterations'>, password: string): Promise<boolean> {
  const got = await derive(password, unb64(acct.salt), acct.iterations);
  return sameBytes(got, unb64(acct.hash));
}

export const toPublic = (a: Account): PublicAccount => ({ username: a.username, createdAt: a.createdAt, favorites: a.favorites, admin: a.username === ADMIN_USERNAME });

export async function getAccount(store: Store, username: string): Promise<Account | null> {
  return ((await store.get(PREFIX + username, 'json')) as Account | null) ?? null;
}

async function saveAccount(store: Store, a: Account) {
  await store.put(PREFIX + a.username, JSON.stringify(a));
}

/** Every account's username. */
export async function listUsernames(store: Store): Promise<string[]> {
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await store.list({ prefix: PREFIX, cursor });
    names.push(...page.keys.map((k) => k.name.slice(PREFIX.length)));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return names.sort();
}

/**
 * Creates an account. Everyone needs the access code (checked against accessCheck.hash), except
 * mxk, which takes the admin setup code (checked against ADMIN_SETUP_HASH) in the same field so
 * nobody else can claim it. The total never passes MAX_ACCOUNTS, and one of those places is held
 * for the admin until the admin account exists.
 */
export async function createAccount(store: Store, input: { username?: unknown; password?: unknown; accessCode?: unknown; setupCode?: unknown }, setupHash: Pick<Account, 'salt' | 'hash' | 'iterations'> | null = ADMIN_SETUP_HASH): Promise<Account> {
  const username = normalizeUsername(input.username);
  const password = checkPassword(input.password);
  const typed = input.accessCode ?? input.setupCode;
  if (username === ADMIN_USERNAME) {
    if (!setupHash) throw new AccountError('The admin account is not set up on this server yet.', 403);
    const code = typeof typed === 'string' ? typed.trim().slice(0, MAX_PASSWORD) : '';
    if (!code || !(await verifyPassword(setupHash, code))) throw new AccountError('That username is reserved.', 403);
  } else {
    const code = normalizeAccessCode(typed);
    if (!accessCheck.hash) throw new AccountError('Sign ups are closed right now.', 403);
    if (!code) throw new AccountError('Enter the access code you were given to create an account.', 403);
    if (!(await verifyPassword(accessCheck.hash, code))) throw new AccountError('That access code is not right.', 403);
  }
  if (await getAccount(store, username)) throw new AccountError('That username is taken.', 409);
  const names = await listUsernames(store);
  const adminExists = names.includes(ADMIN_USERNAME);
  const limit = username === ADMIN_USERNAME || adminExists ? MAX_ACCOUNTS : MAX_ACCOUNTS - 1;
  if (names.length >= limit) throw new AccountError(`Sign ups are closed: Powdayz is limited to ${MAX_ACCOUNTS} accounts.`, 403);
  const acct: Account = { username, ...(await hashPassword(password)), sid: randomB64(12), createdAt: new Date().toISOString(), favorites: [] };
  await saveAccount(store, acct);
  return acct;
}

/** The account for a username and password, or an error that does not say which one was wrong. */
export async function login(store: Store, input: { username?: unknown; password?: unknown }): Promise<Account> {
  const bad = new AccountError('Wrong username or password.', 401);
  let username: string;
  try {
    username = normalizeUsername(input.username);
  } catch {
    throw bad;
  }
  const password = typeof input.password === 'string' ? input.password.slice(0, MAX_PASSWORD) : '';
  let acct = await getAccount(store, username);
  if (!acct && username === ADMIN_USERNAME && (await verifyPassword(ADMIN_SEED, password))) {
    acct = { username, ...ADMIN_SEED, sid: randomB64(12), createdAt: new Date().toISOString(), favorites: [] };
    await saveAccount(store, acct);
    return acct;
  }
  if (!acct) {
    await hashPassword(password || 'x'); // same work either way, so timing does not reveal which usernames exist
    throw bad;
  }
  if (!(await verifyPassword(acct, password))) throw bad;
  return acct;
}

export async function setFavorites(store: Store, acct: Account, ids: unknown): Promise<Account> {
  if (!Array.isArray(ids)) throw new AccountError('Send a list of mountain ids.');
  const clean = [...new Set(ids.map(String))];
  const unknown = clean.filter((id) => !RESORT_BY_ID[id]);
  if (unknown.length) throw new AccountError(`Unknown mountain: ${unknown[0]}`);
  if (clean.length > MAX_FAVORITES) throw new AccountError(`You can save up to ${MAX_FAVORITES} mountains.`);
  const next = { ...acct, favorites: clean };
  await saveAccount(store, next);
  return next;
}

export async function addFavorite(store: Store, acct: Account, id: string): Promise<Account> {
  return acct.favorites.includes(id) ? acct : setFavorites(store, acct, [...acct.favorites, id]);
}

export async function removeFavorite(store: Store, acct: Account, id: string): Promise<Account> {
  return setFavorites(store, acct, acct.favorites.filter((f) => f !== id));
}

export async function changePassword(store: Store, acct: Account, current: unknown, next: unknown): Promise<Account> {
  if (!(await verifyPassword(acct, typeof current === 'string' ? current : ''))) throw new AccountError('Your current password is wrong.', 403);
  const updated: Account = { ...acct, ...(await hashPassword(checkPassword(next))), sid: randomB64(12) };
  await saveAccount(store, updated);
  return updated;
}

/** Deletes an account. Only the admin may delete someone else, and the admin account itself is never deleted. */
export async function deleteAccount(store: Store, actor: Account, username: string): Promise<void> {
  const target = String(username ?? '').toLowerCase();
  if (target !== actor.username && actor.username !== ADMIN_USERNAME) throw new AccountError('Only the admin can delete other accounts.', 403);
  if (target === ADMIN_USERNAME) throw new AccountError('The admin account cannot be deleted.', 403);
  if (!(await getAccount(store, target))) throw new AccountError('No such account.', 404);
  await store.delete(PREFIX + target);
  await deleteSettings(store, target);
}

/** Admin view: every account with when it was made and how many mountains it saved. */
export async function adminList(store: Store) {
  const names = await listUsernames(store);
  const accts = await Promise.all(names.map((n) => getAccount(store, n)));
  return {
    max: MAX_ACCOUNTS,
    accounts: accts.filter((a): a is Account => !!a).map((a) => ({ username: a.username, createdAt: a.createdAt, saved: a.favorites.length, admin: a.username === ADMIN_USERNAME })),
  };
}

/** Key for signing session cookies: the SESSION_SECRET secret if set, else one made once and kept in KV. */
export async function sessionSecret(store: Store, configured?: string): Promise<string> {
  if (configured) return configured;
  const kept = await store.get(SECRET_KEY);
  if (kept) return kept;
  const made = randomB64(32);
  await store.put(SECRET_KEY, made);
  return made;
}

/** Cookie payload: who, which login generation and when it expires. The cookie itself is HMAC signed. */
export const sessionValue = (a: Account, now = Date.now()) => `${a.username}.${a.sid}.${now + SESSION_DAYS * 864e5}`;

export async function accountFromSession(store: Store, value: string | false | undefined, now = Date.now()): Promise<Account | null> {
  if (!value) return null;
  const parts = value.split('.');
  const exp = parts.pop();
  const sid = parts.pop();
  const username = parts.join('.'); // usernames may contain dots, so read from the right
  if (!username || !sid || !(Number(exp) > now)) return null;
  const acct = await getAccount(store, username);
  return acct && sameText(acct.sid, sid) ? acct : null;
}
