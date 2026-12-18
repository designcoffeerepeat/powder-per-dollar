import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID, RESORTS } from '../src/data/resorts';
import { TRAIL_MAPS } from '../src/data/trail-maps';
import { onTheSnowMapUrl, trailMapFor } from '../src/lib/trail-maps';

describe('trail maps', () => {
  it('only lists real resorts, with https links', () => {
    for (const [id, m] of Object.entries(TRAIL_MAPS)) {
      expect(RESORT_BY_ID[id], id).toBeTruthy();
      for (const url of [m.page, m.embed, m.pdf].filter(Boolean)) expect(url, id).toMatch(/^https:\/\//);
      if (m.embed) expect(m.page, `${id} live map needs the resort's own page too`).toBeTruthy();
    }
  });

  it('has live maps for Stratton and Winter Park', () => {
    expect(TRAIL_MAPS.stratton?.embed).toContain('resorts-interactive.com');
    expect(TRAIL_MAPS['winter-park']?.embed).toContain('resorts-interactive.com/map/38');
  });

  it('gives every resort at least one map link', () => {
    for (const r of RESORTS) {
      const m = trailMapFor(r.id, r.name, null);
      expect(m?.links.some((l) => /map/i.test(l.label)), r.id).toBe(true);
    }
  });

  it('uses OnTheSnow trailmap pages in North America and pistemap pages in Europe', () => {
    expect(onTheSnowMapUrl('vail')).toBe('https://www.onthesnow.com/colorado/vail/trailmap');
    expect(onTheSnowMapUrl('zermatt')).toBe('https://www.onthesnow.co.uk/valais/zermatt/pistemap');
  });

  it('adds the lift and trail report link when there is one', () => {
    expect(trailMapFor('vail', 'Vail', 'https://example.com/report')!.links.at(-1)).toEqual({ label: 'Lifts and trails open today', url: 'https://example.com/report' });
  });
});
