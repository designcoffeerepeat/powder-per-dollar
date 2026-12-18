import { describe, expect, it } from 'vitest';
import { RESORT_BY_ID } from '../src/data/resorts';
import { TRAIL_MAPS } from '../src/data/trail-maps';

describe('trail maps', () => {
  it('only lists real resorts, with https links', () => {
    for (const [id, m] of Object.entries(TRAIL_MAPS)) {
      expect(RESORT_BY_ID[id], id).toBeTruthy();
      for (const url of [m.page, m.embed, m.pdf].filter(Boolean)) expect(url, id).toMatch(/^https:\/\//);
    }
  });

  it('has a live map for Stratton', () => {
    expect(TRAIL_MAPS.stratton?.embed).toContain('resorts-interactive.com');
  });
});
