import { describe, expect, it } from 'vitest';
import { LIVE_CAMS } from '../src/data/live-cams';
import { RESORTS } from '../src/data/resorts';
import { camsFor, isAutoStill, type CamsSnapshot } from '../src/lib/cams';

const now = Date.parse('2026-12-31T21:00:00Z');
const at = (hoursAgo: number) => new Date(now - hoursAgo * 3600_000).toISOString();
const SUMMIT = '9E00W9R_Cnc'; // Stratton
const snap = (checked: number, changed: number): CamsSnapshot => ({ checkedAt: at(checked), stills: { [SUMMIT]: { etag: '5', changedAt: at(changed), size: 'sddefault' } } });
const summit = (s: CamsSnapshot | null) => camsFor('stratton', s, now).find((c) => c.name === 'Summit');

describe('live cams', () => {
  it('belong to known resorts, with unique YouTube ids', () => {
    const known = new Set(RESORTS.map((r) => r.id));
    const ids = Object.values(LIVE_CAMS).flat().map((c) => c.youtubeId);
    for (const id of Object.keys(LIVE_CAMS)) expect(known.has(id), id).toBe(true);
    for (const id of ids) expect(id).toMatch(/^[\w-]{11}$/);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of Object.values(LIVE_CAMS).flat()) if (c.embed) expect(c.embed).toMatch(/^https:\/\/camstreamer\.com\/embed\//);
  });

  it('shows a still only while it keeps changing', () => {
    expect(summit(snap(0.5, 0.5))?.still).toBe(`https://i.ytimg.com/vi/${SUMMIT}/sddefault_live.jpg`);
    expect(summit(snap(0.5, 1.5))).toMatchObject({ still: null }); // stopped an hour ago: plain tile
    expect(summit(snap(0.5, 30))).toBeUndefined(); // stopped a day ago: hidden
  });

  it('shows plain tiles when nothing has been checked lately', () => {
    expect(summit(null)).toMatchObject({ still: null });
    expect(summit(snap(13, 13))).toMatchObject({ still: null });
    expect(summit(snap(13, 60))).toMatchObject({ still: null });
  });

  it('tells YouTube stills from pictures the resort uploaded', () => {
    expect(isAutoStill('404109')).toBe(true);
    for (const e of ['0', '1796945819', '', 'abc']) expect(isAutoStill(e), e).toBe(false);
  });

  it('has no cams for a resort without its own streams', () => {
    expect(camsFor('vail', null, now)).toEqual([]);
  });
});
