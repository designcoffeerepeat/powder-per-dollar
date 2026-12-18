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

/** Percent of trails open, or null when unknown or closed. */
export function openPct(t) {
  if (!t || t.open === false || !t.trailsTotal || t.trailsOpen == null) return null;
  return Math.round((100 * t.trailsOpen) / t.trailsTotal);
}

const level = (pct) => (pct == null ? 'none' : pct < 25 ? 'low' : pct < 60 ? 'mid' : 'high');

/** Prominent open-terrain block: big percent, meter, lift and trail counts, and timestamps. */
export function terrainHero(t, checkedAt, { big = false } = {}) {
  const s = terrainSummary(t);
  if (!s) return '';
  const pct = openPct(t);
  const counts = [count(t.liftsOpen, t.liftsTotal, 'lifts'), count(t.trailsOpen, t.trailsTotal, 'trails')].filter(Boolean).join(' · ');
  const when = [terrainAge(t), checkedAt ? `checked ${ago(checkedAt)}` : ''].filter(Boolean).join(', ');
  const head = pct != null
    ? `<span class="pct"><b>${pct}%</b> terrain open</span><i class="meter" style="--w:${pct}%"></i>`
    : `<span class="pct"><b>${t.open === false ? 'Closed' : 'Open'}</b>${t.open === false ? ' today' : ''}</span>`;
  return `<div class="terrain-hero lvl-${level(pct)}${big ? ' big' : ''}" title="From the resort's own report, read via OnTheSnow">
    <div class="hero-top">${head}</div>
    <div class="hero-sub"><span class="counts">${esc(t.open === false && !t.liftsOpen ? `${t.liftsTotal ?? '?'} lifts, ${t.trailsTotal ?? '?'} trails when open` : counts)}</span><span class="when">${esc(when)}</span></div>
  </div>`;
}
