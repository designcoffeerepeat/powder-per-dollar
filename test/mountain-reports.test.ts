import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID, RESORTS } from '../src/data/resorts';
import { MOUNTAIN_REPORTS } from '../src/data/mountain-reports';

describe('mountain report links', () => {
  it('only lists real resorts, each with an https link', () => {
    for (const [id, url] of Object.entries(MOUNTAIN_REPORTS)) {
      expect(RESORT_BY_ID[id], id).toBeTruthy();
      expect(url, id).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//);
    }
  });

  it('covers nearly every resort, including Bear Mountain', () => {
    expect(MOUNTAIN_REPORTS['bear-mountain']).toBeTruthy();
    expect(Object.keys(MOUNTAIN_REPORTS).length).toBeGreaterThanOrEqual(RESORTS.length - 10);
  });
});
