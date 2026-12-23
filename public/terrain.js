// Lifts and trails open, shared by the results list and the resort page.
import { ago, esc, fmtDay } from './common.js';

const STALE_H = 36;
/** "9 of 33 lifts", or just the half we know: "9 lifts open", "33 lifts in total". */
const count = (open, total, noun) => {
  if (open != null && total != null) return `${open} of ${total} ${noun}`;
  if (open != null) return `${open} ${open === 1 ? noun.slice(0, -1) : noun} open`;
  return total != null ? `${total} ${noun} in total` : '';
};
/** "33 lifts, 277 trails when open", or '' when we know neither total. */
const whenOpen = (t) => {
  const parts = [t.liftsTotal && `${t.liftsTotal} lifts`, t.trailsTotal && `${t.trailsTotal} trails`].filter(Boolean).join(', ');
  return parts && `${parts} when open`;
};

/** "9 of 33 lifts, 45 of 277 trails" or "Closed today", or '' when we have nothing. */
export function terrainSummary(t) {
  if (!t) return '';
  const parts = [count(t.liftsOpen, t.liftsTotal, 'lifts'), count(t.trailsOpen, t.trailsTotal, 'trails')].filter(Boolean).join(', ');
  if (t.open === false && !t.liftsOpen) return `Closed today${whenOpen(t) ? ` (${whenOpen(t)})` : ''}`;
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
export function terrainHero(t, checkedAt, { big = false, season = null } = {}) {
  if (season?.closedNow) {
    // Between seasons (Southern Hemisphere): the last report is months old, so show when it opens instead.
    return `<div class="terrain-hero lvl-none${big ? ' big' : ''}" title="Usual season, not a confirmed opening date">
    <div class="hero-top"><span class="pct"><b>Closed</b> for the season</span></div>
    <div class="hero-sub"><span class="counts">${esc((t && whenOpen(t)) || '')}</span><span class="when">usually reopens around ${esc(fmtDay(season.opens))}</span></div>
  </div>`;
  }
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
    <div class="hero-sub"><span class="counts">${esc(t.open === false && !t.liftsOpen ? whenOpen(t) : counts)}</span><span class="when">${esc(when)}</span></div>
  </div>`;
}
