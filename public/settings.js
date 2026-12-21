// Keeps a signed in visitor's settings with their account, so they are the same after signing back
// in and on every device. Pages keep reading and writing the browser's local storage; this module
// copies it to the account after a change and brings newer account settings back on page load.
import { CURRENCY_KEY, TEMP_KEY } from './common.js';
import { ADDRESS_KEY } from './directions.js';

/** Account setting name: local storage key. Matches VALID in src/lib/settings.ts. */
const KEYS = {
  origin: 'origin', address: ADDRESS_KEY, start: 'trip-start', nights: 'trip-nights', group: 'trip-group',
  noflight: 'trip-noflight', owngear: 'trip-owngear', passes: 'ppd-passes',
  currency: CURRENCY_KEY, temp: TEMP_KEY, costOff: 'trip-cost-off',
};
/** What this browser and the account last agreed on: { user, at, values }. */
const SYNCED_KEY = 'ppd-synced';
const DELAY = 800; // ms, so a few quick changes are saved once

let signedIn = false;
let timer = null;

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
function readSynced() {
  try { return JSON.parse(read(SYNCED_KEY)); } catch { return null; }
}
function writeSynced(user, at, values) {
  try { localStorage.setItem(SYNCED_KEY, JSON.stringify({ user, at, values })); } catch { /* storage blocked */ }
}
/** Signed out: settings stay in this browser, except a home address that the account has. It comes
 * back at the next log in, and the next person to use this browser does not see it. */
function forget() {
  signedIn = false;
  clearTimeout(timer);
  timer = null;
  try {
    const address = readSynced()?.values?.address;
    if (address != null && address === read(ADDRESS_KEY)) localStorage.removeItem(ADDRESS_KEY);
    localStorage.removeItem(SYNCED_KEY);
  } catch { /* storage blocked */ }
}

/** Every setting chosen in this browser. */
function local() {
  const out = {};
  for (const [name, key] of Object.entries(KEYS)) {
    const v = read(key);
    if (v != null) out[name] = v;
  }
  return out;
}
const differs = (a, b) => Object.keys(KEYS).some((k) => a[k] !== b?.[k]);

/** Saves one setting in this browser, and with the account when signed in. */
export function saveSetting(key, value) {
  try { localStorage.setItem(key, value); } catch { return; }
  if (!signedIn) return;
  clearTimeout(timer);
  timer = setTimeout(push, DELAY);
}

/** Sends this browser's settings to the account if they changed. A failed save is tried again on the next page. */
async function push() {
  clearTimeout(timer);
  timer = null;
  const values = local();
  if (!signedIn || !differs(values, readSynced()?.values)) return;
  try {
    const res = await fetch('/api/account/settings', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings: values }),
      credentials: 'same-origin', keepalive: true, // finishes even if the page is closing
    });
    if (res.status === 401) forget();
    if (!res.ok) return;
    const out = await res.json();
    if (signedIn) writeSynced(out.username, out.settings.at, values);
  } catch { /* offline */ }
}

/**
 * Loads the account and brings its settings and this browser's in line. On a browser that was not
 * signed in, the account's settings win. After that, only settings changed here since the last sync
 * win over newer ones from another device. Returns the account (null when signed out) and whether
 * any setting in this browser changed, in which case the page should reload to show it.
 */
export async function syncSettings() {
  const res = await fetch('/api/account', { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { account, settings } = await res.json();
  if (!account) { forget(); return { account: null, changed: false }; }
  signedIn = true;
  const kept = readSynced();
  const synced = kept?.user === account.username ? kept : null;
  const mine = local();
  let changed = false;
  // Storage can answer with an old copy for up to a minute; the time tells old from new.
  if (settings && !(synced && settings.at <= synced.at)) {
    for (const [name, value] of Object.entries(settings.values)) {
      if (!(name in KEYS) || mine[name] === value || (synced && mine[name] !== synced.values[name])) continue;
      // An address typed before logging in beats one that was removed from the account.
      if (name === 'address' && !value && !synced) continue;
      try { localStorage.setItem(KEYS[name], value); } catch { continue; }
      changed = true;
    }
    writeSynced(account.username, settings.at, settings.values);
  } else if (!synced) writeSynced(account.username, 0, {});
  await push();
  return { account, changed };
}

/** Saves any last change, then signs out. */
export async function signOut() {
  await push();
  await fetch('/api/account/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', credentials: 'same-origin' }).catch(() => {});
  forget();
}

/** After the account is deleted: settings other than the home address stay in this browser only. */
export const accountGone = forget;

window.addEventListener('pagehide', () => { if (timer) push(); });

// The browser's Back button can show a page exactly as it was left, with old settings in it.
// Load it again if any setting changed since.
let left = null;
window.addEventListener('pagehide', () => { left = local(); });
window.addEventListener('pageshow', (e) => { if (e.persisted && left && differs(local(), left)) location.reload(); });
