import { describe, expect, it } from 'vitest';
import { RESORTS } from '../src/data/resorts';

describe('resort websites', () => {
  it('gives every resort an https official website', () => {
    for (const r of RESORTS) expect(r.website, r.id).toMatch(/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//);
  });
});
