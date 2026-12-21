// Settings kept with an account: home airport, home address, trip settings, ski passes, currency and units.
// They live under their own KV key ("prefs:<username>") instead of inside the account, so a settings
// change can never write back an old copy of the password hash or the saved mountains.
import { originAirports } from '../data/airports';
import type { Store } from './accounts';
import { isIsoDate } from './dates';

const PREFIX = 'prefs:';
const PASSES = ['epic', 'ikon', 'indy', 'mountain_collective'];

/** Values are the same strings the browser keeps, keyed the same way as in public/settings.js. */
export type Settings = Record<string, string>;
export interface SavedSettings {
  values: Settings;
  /** When they were saved (ms), so a browser can tell newer settings from ones it already has. */
  at: number;
}

const whole = (max: number) => (v: string) => /^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= max;
const flag = (v: string) => v === '0' || v === '1';

const VALID: Record<string, (v: string) => boolean> = {
  origin: (v) => originAirports(v) != null,
  /** Free text for Google Maps directions; empty means it was removed. */
  address: (v) => v.length <= 200 && !/[\u0000-\u001f\u007f]/.test(v),
  start: (v) => isIsoDate(v),
  nights: whole(10),
  group: whole(8),
  noflight: flag,
  owngear: flag,
  /** Comma separated; empty means "no pass", which is a choice too. */
  passes: (v) => v === '' || v.split(',').every((p) => PASSES.includes(p)),
  currency: (v) => v === 'usd' || v === 'eur',
  temp: (v) => v === 'f' || v === 'c',
  /** Trip cost lines left out of the total, as a JSON list of line names. */
  costOff: (v) => v.length <= 200 && /^\[("[a-z]+"(,"[a-z]+")*)?\]$/.test(v),
};

/** Keeps the known, valid settings and drops anything else. */
export function cleanSettings(raw: unknown): Settings {
  const out: Settings = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, ok] of Object.entries(VALID)) {
    const v = (raw as Record<string, unknown>)[k];
    if (typeof v === 'string' && ok(v)) out[k] = v;
  }
  return out;
}

export async function getSettings(store: Store, username: string): Promise<SavedSettings | null> {
  return ((await store.get(PREFIX + username, 'json')) as SavedSettings | null) ?? null;
}

/** Saves settings over the ones already there. A setting that is missing keeps its saved value. */
export async function saveSettings(store: Store, username: string, raw: unknown, now = Date.now()): Promise<SavedSettings> {
  const next = { values: { ...(await getSettings(store, username))?.values, ...cleanSettings(raw) }, at: now };
  await store.put(PREFIX + username, JSON.stringify(next));
  return next;
}

export const deleteSettings = (store: Store, username: string) => store.delete(PREFIX + username);
