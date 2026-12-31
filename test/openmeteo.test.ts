import { afterEach, describe, expect, it, vi } from 'vitest';
import { getJson } from '../scripts/openmeteo';

afterEach(() => vi.unstubAllGlobals());

describe('getJson', () => {
  it('tries again after a dropped connection', async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValue(Response.json({ ok: 1 }));
    vi.stubGlobal('fetch', f);
    expect(await getJson('https://example.com', 3, 1)).toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('gives up with the real error after the last try', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(getJson('https://example.com', 2, 1)).rejects.toThrow('fetch failed');
  });
});
