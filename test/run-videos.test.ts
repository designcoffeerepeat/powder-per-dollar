import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID } from '../src/data/resorts';
import { RUN_VIDEOS } from '../src/data/run-videos';

describe('top to bottom run videos', () => {
  it('only lists real resorts, at most 3 distinct YouTube ids each', () => {
    for (const [id, vids] of Object.entries(RUN_VIDEOS)) {
      expect(RESORT_BY_ID[id], id).toBeTruthy();
      expect(vids.length, id).toBeGreaterThan(0);
      expect(vids.length, id).toBeLessThanOrEqual(3);
      expect(new Set(vids.map((v) => v.id)).size, id).toBe(vids.length);
      for (const v of vids) {
        expect(v.id, id).toMatch(/^[A-Za-z0-9_-]{11}$/);
        expect(v.title.toLowerCase(), id).not.toMatch(/bike|toboggan|terrain park/);
        expect(v.title + v.channel, id).not.toMatch(/[\u2013\u2014]/);
      }
    }
  });

  it('covers most resorts', () => {
    expect(Object.keys(RUN_VIDEOS).length).toBeGreaterThanOrEqual(90);
  });
});
