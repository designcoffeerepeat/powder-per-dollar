import type { Region } from './resorts';

// Seasonal tilt applied to climatology for trips more than 16 days out.
// Source: WMO ENSO update (Nov 2026) and NOAA CPC discussion: a very strong
// El Nino is near certain through Jan-Mar 2027. Typical El Nino winter pattern:
// wetter southern tier, drier northern tier. Update this weekly by hand (MVP)
// or from the CPC 90-day outlook (V2).
export const OUTLOOK = {
  updated: '2026-12-12',
  phase: 'El Nino (very strong)',
  tilt: {
    colorado: 0,
    'southern-rockies': 0.1,
    utah: 0,
    'northern-rockies': -0.1,
    california: 0.05,
    pnw: -0.1,
    'western-canada': -0.1,
    northeast: 0,
    'eastern-canada': 0,
  } as Record<Region, number>,
  summary: {
    colorado: 'Near normal odds. El Nino has a weak signal for central and northern Colorado.',
    'southern-rockies': 'Favored. El Nino winters often bring above-normal snow to southern Colorado and northern New Mexico.',
    utah: 'Near normal odds. Utah sits between the wet south and dry north in El Nino years.',
    'northern-rockies': 'Below-normal snow is more likely in El Nino winters, especially in Montana and Wyoming.',
    california: 'Slightly favored. Strong El Nino winters can be wet, more reliably in Southern than Northern California.',
    pnw: 'Below-normal snow and warmer storms are more likely in El Nino winters.',
    'western-canada': 'Warmer and drier than normal is more likely in El Nino winters.',
    northeast: 'Weak signal. Storm tracks vary; watch the 2-week forecast.',
    'eastern-canada': 'Weak signal; often milder than normal in strong El Nino winters.',
  } as Record<Region, string>,
};
