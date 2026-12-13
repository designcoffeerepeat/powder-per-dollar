// Lifts and trails open, shared by the results list and the resort page.
import { ago, esc } from './common.js';

const STALE_H = 36;
const count = (open, total, noun) => (open == null && total == null ? '' : `${open ?? '?'} of ${total ?? '?'} ${noun}`);

/** "9 of 33 lifts, 45 of 277 trails" or "Closed today", or '' when we have nothing. */
export function terrainSummary(t) {
  if (!t) return '';
  const parts = [count(t.liftsOpen, t.liftsTotal, 'lifts'), count(t.trailsOpen, t.trailsTotal, 'trails')].filter(Boolean).join(', ');
  if (t.open === false && !t.liftsOpen) return `Closed today${t.liftsTotal ? ` (${t.liftsTotal} lifts, ${t.trailsTotal ?? '?'} trails when open)` : ''}`;
  return parts ? `Open: ${parts}` : '';
}

/** "resort report 4 h ago" plus a stale warning. */
export function terrainAge(t) {
  if (!t?.reportedAt) return '';
  const h = (Date.now() - Date.parse(t.reportedAt)) / 36e5;
  return `resort reported ${ago(t.reportedAt)}${h > STALE_H ? ' (may be out of date)' : ''}`;
}

/** One line for a results card. */
export function terrainLine(t, checkedAt) {
  const s = terrainSummary(t);
  if (!s) return '';
  const pct = t.trailsTotal && t.trailsOpen != null ? Math.round((100 * t.trailsOpen) / t.trailsTotal) : null;
  const when = [terrainAge(t), checkedAt ? `checked ${ago(checkedAt)}` : ''].filter(Boolean).join(', ');
  return `<div class="terrain" title="From the resort's own report, read via OnTheSnow"><b>${esc(s)}</b>${pct != null && t.open !== false ? ` <i style="--w:${pct}%"></i>` : ''} <span>${esc(when)}</span></div>`;
}
