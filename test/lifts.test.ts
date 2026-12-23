import { describe, expect, it } from 'vitest';
import { RESORTS } from '../src/data/resorts';
// @ts-expect-error browser module without types
import { terrainHero } from '../public/terrain.js';
import { TERRAIN_TOTALS } from '../src/data/terrain-totals';
import { ONTHESNOW_PATHS, parseReport, withTotals } from '../src/lib/lifts';

// Build a page the way OnTheSnow's Next.js app streams it: chunks of "<id>:<json>" lines
// pushed through self.__next_f, with objects pointing at each other by "$<id>".
const push = (s: string) => `<script>self.__next_f.push([1,${JSON.stringify(s)}])</script>`;
const rows = [
  '14d:{"open":9,"total":33,"details":null}',
  '14e:{"open":45,"openPercent":16,"total":277,"details":null}',
  '14f:{"openFlag":1,"openingDate":"2026-11-13","closingDate":"2027-04-11"}',
  // A nearby resort on the same page must not be picked up.
  '150:{"uuid":"36","title":"Beaver Creek","slug":"beaver-creek","lifts":"$151","runs":"$151","status":"$14f","updatedAt":"2026-12-13T12:40:55+00:00"}',
  '151:{"open":1,"total":2}',
  '149:{"uuid":"482","title":"Vail","slug":"vail","snow":"$62","lifts":"$14d","runs":"$14e","status":"$14f","updatedAt":"2026-12-13T12:40:02+00:00","terrain":"$154"}',
].join('\n') + '\n';
// Split mid-line across two pushes, as the real page does.
const page = `<html><body>${push('0:["$","html",null,{}]\n' + rows.slice(0, 60))}${push(rows.slice(60))}</body></html>`;
const url = 'https://www.onthesnow.com/colorado/vail/skireport';

describe('parseReport', () => {
  it('reads lifts and trails for the page resort', () => {
    expect(parseReport(page, 'vail', url)).toEqual({
      liftsOpen: 9,
      liftsTotal: 33,
      trailsOpen: 45,
      trailsTotal: 277,
      open: true,
      reportedAt: '2026-12-13T12:40:02+00:00',
      url,
    });
  });

  // Since Dec 22, 2026 the resort object is nested in a component's row with its counts inline, and a
  // text row before it runs straight into the next row with no newline.
  it('reads a resort nested inside a component row', () => {
    const text = '<p>Vail\u2019s\nback bowls</p>';
    const resort = { slug: 'vail', lifts: { open: 18, total: 33 }, runs: { open: 144, openPercent: 52, total: 277 }, status: { openFlag: 1 }, updatedAt: '2026-12-23T12:43:48+00:00' };
    const flight = `21:T${new TextEncoder().encode(text).length.toString(16)},${text}5:${JSON.stringify(['$', '$L11', null, { pathInfo: { slug: 'vail' }, children: [['$', '$L18', null, { fullResort: resort }]] }])}\n`;
    expect(parseReport(push(flight), 'vail', url)).toEqual({ liftsOpen: 18, liftsTotal: 33, trailsOpen: 144, trailsTotal: 277, open: true, reportedAt: '2026-12-23T12:43:48+00:00', url });
  });

  it('marks a resort closed when its open flag is not 1', () => {
    const closed = page.replace('{\\"openFlag\\":1', '{\\"openFlag\\":2');
    expect(parseReport(closed, 'vail', url)?.open).toBe(false);
  });

  it('keeps a missing open count as null', () => {
    const p = page.replace('14d:{\\"open\\":9,', '14d:{\\"open\\":null,');
    const t = parseReport(p, 'vail', url)!;
    expect(t.liftsOpen).toBeNull();
    expect(t.liftsTotal).toBe(33);
  });

  it('falls back to JSON-LD open counts', () => {
    const ld = { '@type': 'SkiResort', additionalProperty: [{ name: 'Resort status', value: 'Open' }, { name: 'Last snow report update', value: '2026-12-13' }, { name: 'Open trails', value: 45 }, { name: 'Open lifts', value: 9 }] };
    const html = `<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
    expect(parseReport(html, 'vail', url)).toEqual({ liftsOpen: 9, liftsTotal: null, trailsOpen: 45, trailsTotal: null, open: true, reportedAt: '2026-12-13', url });
  });

  it('returns null for an unrelated page', () => {
    expect(parseReport('<html>nothing</html>', 'vail', url)).toBeNull();
  });
});

it('maps every resort to an OnTheSnow page', () => {
  expect(RESORTS.filter((r) => !ONTHESNOW_PATHS[r.id]).map((r) => r.id)).toEqual([]);
});

describe('totals', () => {
  const t = { liftsOpen: 13, liftsTotal: null, trailsOpen: 100, trailsTotal: null, open: true, reportedAt: null, url };

  it('has a saved total for every resort', () => {
    expect(RESORTS.filter((r) => !TERRAIN_TOTALS[r.id]).map((r) => r.id)).toEqual([]);
  });

  it('uses the saved total only when the report has none', () => {
    expect(withTotals(t, { lifts: 15, trails: 131 })).toMatchObject({ liftsTotal: 15, trailsTotal: 131 });
    expect(withTotals({ ...t, liftsTotal: 16, trailsTotal: 140 }, { lifts: 15, trails: 131 })).toMatchObject({ liftsTotal: 16, trailsTotal: 140 });
  });

  it('drops a total smaller than the open count', () => {
    expect(withTotals({ ...t, trailsTotal: 90 }, { lifts: 15, trails: 95 })).toMatchObject({ liftsTotal: 15, trailsTotal: null });
  });

  it('never shows a question mark', () => {
    expect(terrainHero(t, null)).toContain('13 lifts open · 100 trails open');
    expect(terrainHero({ ...t, liftsTotal: 15, trailsTotal: 131 }, null)).toContain('13 of 15 lifts · 100 of 131 trails');
    for (const open of [true, false]) for (const liftsOpen of [null, 0, 1]) for (const liftsTotal of [null, 9]) for (const trailsOpen of [null, 4]) for (const trailsTotal of [null, 50]) {
      expect(terrainHero({ ...t, open, liftsOpen, liftsTotal, trailsOpen, trailsTotal }, null)).not.toContain('?');
    }
  });
});
