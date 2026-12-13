import { describe, expect, it } from 'vitest';
import { RESORTS } from '../src/data/resorts';
import { ONTHESNOW_PATHS, parseReport } from '../src/lib/lifts';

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
