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
    // Europe: ENSO has little reliable effect; the North Atlantic Oscillation matters more and is not predictable this far out.
    'french-alps': 0,
    'swiss-alps': 0,
    'austrian-alps': 0,
    'italian-alps': 0,
    pyrenees: 0,
    nordics: 0,
    'eastern-europe': 0,
    // Chile: El Nino winters run snowy, but NOAA favors neutral by May to July 2027, so no tilt. Look again in May 2027.
    'chilean-andes': 0,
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
    'french-alps': 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    'swiss-alps': 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    'austrian-alps': 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    'italian-alps': 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds. Southern-side storms from the Mediterranean can favor the Dolomites and Aosta Valley.',
    pyrenees: 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    nordics: 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    'eastern-europe': 'Weak El Nino signal in Europe. Winter snow here follows the North Atlantic Oscillation, which is hard to call more than two weeks out, so this uses normal odds.',
    'chilean-andes': 'El Nino winters often bring above-normal snow to central Chile, but this El Nino is expected to fade to neutral by the time the 2027 season opens in June, so this uses normal odds.',
  } as Record<Region, string>,
};
