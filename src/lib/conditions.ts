import { ACCUWEATHER } from '../data/accuweather';
import { AVALANCHE, AVALANCHE_DEFAULT, CONDITION_SOURCES, ROAD_CAMS } from '../data/conditions';
import { inEurope, isOverseas, stateOf, type Resort } from '../data/resorts';

export interface ConditionLink {
  label: string;
  url: string;
  note?: string;
}

export interface ConditionLinks {
  webcams: ConditionLink[];
  forecasts: ConditionLink[];
}

export { stateOf };

/** Webcam and forecast links for a resort page. Plain links: no keys, no API calls. */
export function conditionLinks(resort: Resort): ConditionLinks {
  const src = CONDITION_SOURCES[resort.id];
  const webcams: ConditionLink[] = [];
  const forecasts: ConditionLink[] = [];
  const lat = resort.lat.toFixed(4);
  const lon = resort.lon.toFixed(4);

  const europe = inEurope(resort);
  if (src && europe) {
    webcams.push({ label: `${resort.name} cams on skiresort.com`, url: src.cams, note: "The resort's official cams on one page" });
  } else if (src) {
    webcams.push({ label: `${resort.name} official cams`, url: src.cams, note: 'Live views from the resort' });
  }
  if (src?.openSnow) webcams.push({ label: 'OpenSnow cams', url: `https://opensnow.com/location/${src.openSnow}/cams`, note: 'Resort and nearby cams on one page' });
  const road = ROAD_CAMS[stateOf(resort)];
  if (road) webcams.push({ label: road.label, url: road.url, note: 'Highway cams for the drive up' });

  if (isOverseas(resort)) {
    forecasts.push({ label: 'Meteoblue', url: `https://www.meteoblue.com/en/weather/week/${lat}N${lon}E`, note: '7-day mountain forecast for the area' });
    // Chile has no public avalanche bulletin to link to.
    if (europe) {
      const av = AVALANCHE[stateOf(resort)] ?? AVALANCHE_DEFAULT;
      forecasts.push({ label: av.label, url: av.url, note: 'Avalanche danger, worth a look before going off piste' });
    }
  } else if (resort.country === 'US') {
    forecasts.push({ label: 'National Weather Service', url: `https://forecast.weather.gov/MapClick.php?lat=${lat}&lon=${lon}`, note: '7-day point forecast with snow totals' });
  } else {
    forecasts.push({ label: 'Environment Canada', url: `https://weather.gc.ca/en/location/index.html?coords=${lat},${lon}`, note: '7-day forecast for the area' });
  }
  if (src?.openSnow) {
    forecasts.push({ label: 'OpenSnow', url: `https://opensnow.com/location/${src.openSnow}/snow-summary`, note: 'Snow forecast and local forecaster notes' });
  }
  if (src) {
    forecasts.push({ label: 'Snow-Forecast.com', url: `https://www.snow-forecast.com/resorts/${src.snowForecast}/6day/mid`, note: 'Base, mid and summit forecasts' });
  }
  const accu = ACCUWEATHER[resort.id];
  if (accu) forecasts.push({ label: 'AccuWeather', url: `https://www.accuweather.com/en/${accu}`, note: 'Hourly and daily forecasts' });
  return { webcams, forecasts };
}
