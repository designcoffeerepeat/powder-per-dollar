import { CONDITION_SOURCES, ROAD_CAMS } from '../data/conditions';
import type { Resort } from '../data/resorts';

export interface ConditionLink {
  label: string;
  url: string;
  note?: string;
}

export interface ConditionLinks {
  webcams: ConditionLink[];
  forecasts: ConditionLink[];
}

/** Two-letter state or province from the resort's town, e.g. 'Vail, CO' -> 'CO'. */
export function stateOf(resort: Resort): string {
  return resort.town.split(',').pop()!.trim();
}

/** Webcam and forecast links for a resort page. Plain links: no keys, no API calls. */
export function conditionLinks(resort: Resort): ConditionLinks {
  const src = CONDITION_SOURCES[resort.id];
  const webcams: ConditionLink[] = [];
  const forecasts: ConditionLink[] = [];
  const lat = resort.lat.toFixed(4);
  const lon = resort.lon.toFixed(4);

  if (src) {
    webcams.push({ label: `${resort.name} official cams`, url: src.cams, note: 'Live views from the resort' });
    webcams.push({ label: 'OpenSnow cams', url: `https://opensnow.com/location/${src.openSnow}/cams`, note: 'Resort and nearby cams on one page' });
  }
  const road = ROAD_CAMS[stateOf(resort)];
  if (road) webcams.push({ label: road.label, url: road.url, note: 'Highway cams for the drive up' });

  if (resort.country === 'US') {
    forecasts.push({ label: 'National Weather Service', url: `https://forecast.weather.gov/MapClick.php?lat=${lat}&lon=${lon}`, note: '7-day point forecast with snow totals' });
  } else {
    forecasts.push({ label: 'Environment Canada', url: `https://weather.gc.ca/en/location/index.html?coords=${lat},${lon}`, note: '7-day forecast for the area' });
  }
  if (src) {
    forecasts.push({ label: 'OpenSnow', url: `https://opensnow.com/location/${src.openSnow}/snow-summary`, note: 'Snow forecast and local forecaster notes' });
    forecasts.push({ label: 'Snow-Forecast.com', url: `https://www.snow-forecast.com/resorts/${src.snowForecast}/6day/mid`, note: 'Base, mid and summit forecasts' });
  }
  return { webcams, forecasts };
}
