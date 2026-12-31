// Small Open-Meteo client used by the ingest and climatology jobs (Node 22, runs in GitHub Actions).
// Free tier is non-commercial only; data is CC-BY 4.0 (attribution shown in the site footer).

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';

export const SEASONAL_URL = 'https://seasonal-api.open-meteo.com/v1/seasonal';

export interface Loc {
  lat: number;
  lon: number;
  elev: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET with retries on 429/5xx and dropped connections. Returns parsed JSON. */
export async function getJson(url: string, tries = 4, waitMs = 2000): Promise<any> {
  for (let i = 0; i < tries; i++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: { 'User-Agent': 'powder-per-dollar ingest (non-commercial)' } });
      if (res.ok) return await res.json();
    } catch (e) {
      // Connection timed out or dropped: one bad moment shouldn't lose a run of many batches.
      if (i === tries - 1) throw e;
      await sleep(waitMs * 2 ** i);
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      await sleep(waitMs * 2 ** i);
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}: ${(await res.text()).slice(0, 300)}`);
  }
  throw new Error(`Gave up after ${tries} tries: ${url}`);
}

export function locParams(locs: Loc[]) {
  return {
    latitude: locs.map((l) => l.lat.toFixed(4)).join(','),
    longitude: locs.map((l) => l.lon.toFixed(4)).join(','),
    elevation: locs.map((l) => String(l.elev)).join(','),
  };
}

/** Open-Meteo returns an object for one location and an array for several. */
export const asArray = (x: any): any[] => (Array.isArray(x) ? x : [x]);

export function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

export { sleep };
