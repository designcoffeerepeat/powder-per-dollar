// Airports used as trip origins and/or resort gateways.
// fareFactor: how expensive flights into this airport are versus a big hub (1.0).
// carDailyUsd: hand-entered mid-winter SUV/AWD daily estimate. Spot-check monthly.
// Values are estimates as of Dec 2026; verify before relying on them.

export interface Airport {
  iata: string;
  name: string;
  lat: number;
  lon: number;
  origin: boolean; // offered in the "home airport" picker
  fareFactor: number;
  carDailyUsd: number;
}

export const AIRPORTS: Airport[] = [
  // Major origin airports
  { iata: 'ATL', name: 'Atlanta', lat: 33.6407, lon: -84.4277, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'AUS', name: 'Austin', lat: 30.1975, lon: -97.6664, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'BNA', name: 'Nashville', lat: 36.1263, lon: -86.6774, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'BOS', name: 'Boston', lat: 42.3656, lon: -71.0096, origin: true, fareFactor: 1.0, carDailyUsd: 80 },
  { iata: 'BWI', name: 'Baltimore', lat: 39.1754, lon: -76.6683, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'CLE', name: 'Cleveland', lat: 41.4058, lon: -81.8539, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'CLT', name: 'Charlotte', lat: 35.2144, lon: -80.9473, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'CMH', name: 'Columbus', lat: 39.998, lon: -82.8919, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'DCA', name: 'Washington Reagan', lat: 38.8512, lon: -77.0402, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'DFW', name: 'Dallas/Fort Worth', lat: 32.8998, lon: -97.0403, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'DTW', name: 'Detroit', lat: 42.2162, lon: -83.3554, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'EWR', name: 'Newark', lat: 40.6895, lon: -74.1745, origin: true, fareFactor: 1.0, carDailyUsd: 85 },
  { iata: 'IAD', name: 'Washington Dulles', lat: 38.9531, lon: -77.4565, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'IAH', name: 'Houston', lat: 29.9902, lon: -95.3368, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'IND', name: 'Indianapolis', lat: 39.7173, lon: -86.2944, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'JFK', name: 'New York JFK', lat: 40.6413, lon: -73.7781, origin: true, fareFactor: 1.0, carDailyUsd: 90 },
  { iata: 'LGA', name: 'New York LaGuardia', lat: 40.7769, lon: -73.874, origin: true, fareFactor: 1.0, carDailyUsd: 90 },
  { iata: 'LAS', name: 'Las Vegas', lat: 36.084, lon: -115.1537, origin: true, fareFactor: 0.95, carDailyUsd: 65 },
  { iata: 'LAX', name: 'Los Angeles', lat: 33.9416, lon: -118.4085, origin: true, fareFactor: 0.95, carDailyUsd: 75 },
  { iata: 'MCI', name: 'Kansas City', lat: 39.2976, lon: -94.7139, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'MCO', name: 'Orlando', lat: 28.4312, lon: -81.3081, origin: true, fareFactor: 1.0, carDailyUsd: 60 },
  { iata: 'MIA', name: 'Miami', lat: 25.7959, lon: -80.287, origin: true, fareFactor: 1.0, carDailyUsd: 65 },
  { iata: 'MSP', name: 'Minneapolis', lat: 44.8848, lon: -93.2223, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'MSY', name: 'New Orleans', lat: 29.9934, lon: -90.258, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'OAK', name: 'Oakland', lat: 37.7126, lon: -122.2197, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'ORD', name: 'Chicago', lat: 41.9742, lon: -87.9073, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'PHL', name: 'Philadelphia', lat: 39.8744, lon: -75.2424, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'PHX', name: 'Phoenix', lat: 33.4342, lon: -112.0116, origin: true, fareFactor: 0.95, carDailyUsd: 65 },
  { iata: 'PIT', name: 'Pittsburgh', lat: 40.4915, lon: -80.2329, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'RDU', name: 'Raleigh-Durham', lat: 35.8801, lon: -78.788, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'SAN', name: 'San Diego', lat: 32.7338, lon: -117.1933, origin: true, fareFactor: 1.0, carDailyUsd: 70 },
  { iata: 'SAT', name: 'San Antonio', lat: 29.5337, lon: -98.4698, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'SFO', name: 'San Francisco', lat: 37.6213, lon: -122.379, origin: true, fareFactor: 1.0, carDailyUsd: 80 },
  { iata: 'SJC', name: 'San Jose', lat: 37.3639, lon: -121.9289, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'SMF', name: 'Sacramento', lat: 38.6954, lon: -121.5908, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'STL', name: 'St. Louis', lat: 38.7487, lon: -90.37, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'TPA', name: 'Tampa', lat: 27.9755, lon: -82.5332, origin: true, fareFactor: 1.0, carDailyUsd: 65 },
  { iata: 'YYZ', name: 'Toronto', lat: 43.6777, lon: -79.6248, origin: true, fareFactor: 1.05, carDailyUsd: 75 },
  // Origins that are also ski gateways
  { iata: 'DEN', name: 'Denver', lat: 39.8561, lon: -104.6737, origin: true, fareFactor: 1.0, carDailyUsd: 85 },
  { iata: 'SLC', name: 'Salt Lake City', lat: 40.7899, lon: -111.9791, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'SEA', name: 'Seattle', lat: 47.4502, lon: -122.3088, origin: true, fareFactor: 1.0, carDailyUsd: 80 },
  { iata: 'PDX', name: 'Portland', lat: 45.5898, lon: -122.5951, origin: true, fareFactor: 1.0, carDailyUsd: 75 },
  { iata: 'RNO', name: 'Reno-Tahoe', lat: 39.4991, lon: -119.7681, origin: true, fareFactor: 1.1, carDailyUsd: 85 },
  { iata: 'BOI', name: 'Boise', lat: 43.5644, lon: -116.2228, origin: true, fareFactor: 1.15, carDailyUsd: 80 },
  { iata: 'ABQ', name: 'Albuquerque', lat: 35.0402, lon: -106.6091, origin: true, fareFactor: 1.05, carDailyUsd: 70 },
  { iata: 'YVR', name: 'Vancouver', lat: 49.1967, lon: -123.1815, origin: true, fareFactor: 1.05, carDailyUsd: 80 },
  { iata: 'YYC', name: 'Calgary', lat: 51.1215, lon: -114.0076, origin: true, fareFactor: 1.05, carDailyUsd: 80 },
  { iata: 'YUL', name: 'Montreal', lat: 45.4706, lon: -73.7408, origin: true, fareFactor: 1.05, carDailyUsd: 75 },
  { iata: 'BTV', name: 'Burlington', lat: 44.4719, lon: -73.1533, origin: true, fareFactor: 1.3, carDailyUsd: 85 },
  { iata: 'ALB', name: 'Albany', lat: 42.7483, lon: -73.8017, origin: true, fareFactor: 1.15, carDailyUsd: 80 },
  // Mountain gateways only
  { iata: 'EGE', name: 'Eagle/Vail', lat: 39.6426, lon: -106.9177, origin: false, fareFactor: 1.6, carDailyUsd: 150 },
  { iata: 'ASE', name: 'Aspen', lat: 39.2232, lon: -106.8688, origin: false, fareFactor: 1.8, carDailyUsd: 170 },
  { iata: 'HDN', name: 'Hayden/Steamboat', lat: 40.4812, lon: -107.2177, origin: false, fareFactor: 1.5, carDailyUsd: 140 },
  { iata: 'GUC', name: 'Gunnison/Crested Butte', lat: 38.5339, lon: -106.9331, origin: false, fareFactor: 1.6, carDailyUsd: 140 },
  { iata: 'MTJ', name: 'Montrose/Telluride', lat: 38.5098, lon: -107.8938, origin: false, fareFactor: 1.4, carDailyUsd: 130 },
  { iata: 'JAC', name: 'Jackson Hole', lat: 43.6073, lon: -110.7377, origin: false, fareFactor: 1.6, carDailyUsd: 170 },
  { iata: 'BZN', name: 'Bozeman', lat: 45.7775, lon: -111.153, origin: false, fareFactor: 1.25, carDailyUsd: 130 },
  { iata: 'SUN', name: 'Sun Valley/Hailey', lat: 43.5044, lon: -114.2962, origin: false, fareFactor: 1.7, carDailyUsd: 150 },
  { iata: 'RDM', name: 'Redmond/Bend', lat: 44.2541, lon: -121.15, origin: false, fareFactor: 1.3, carDailyUsd: 100 },
  { iata: 'YLW', name: 'Kelowna', lat: 49.9561, lon: -119.3778, origin: false, fareFactor: 1.3, carDailyUsd: 90 },
  { iata: 'SAF', name: 'Santa Fe', lat: 35.6171, lon: -106.0894, origin: false, fareFactor: 1.4, carDailyUsd: 90 },
  { iata: 'PWM', name: 'Portland, Maine', lat: 43.6462, lon: -70.3093, origin: false, fareFactor: 1.2, carDailyUsd: 85 },
  // European ski gateways (not home airports). fareFactor is calibrated so a JFK round trip in
  // winter lands near typical Google Flights prices; real fares from the fare job replace it.
  { iata: 'GVA', name: 'Geneva', lat: 46.2381, lon: 6.109, origin: false, fareFactor: 0.9, carDailyUsd: 75 },
  { iata: 'ZRH', name: 'Zurich', lat: 47.4582, lon: 8.5555, origin: false, fareFactor: 0.9, carDailyUsd: 85 },
  { iata: 'LYS', name: 'Lyon', lat: 45.7256, lon: 5.0811, origin: false, fareFactor: 1.0, carDailyUsd: 65 },
  { iata: 'TRN', name: 'Turin', lat: 45.2008, lon: 7.6497, origin: false, fareFactor: 1.05, carDailyUsd: 60 },
  { iata: 'MXP', name: 'Milan Malpensa', lat: 45.6306, lon: 8.7281, origin: false, fareFactor: 0.8, carDailyUsd: 55 },
  { iata: 'BGY', name: 'Milan Bergamo', lat: 45.6739, lon: 9.7042, origin: false, fareFactor: 1.0, carDailyUsd: 55 },
  { iata: 'VRN', name: 'Verona', lat: 45.3957, lon: 10.8885, origin: false, fareFactor: 1.05, carDailyUsd: 60 },
  { iata: 'VCE', name: 'Venice', lat: 45.5053, lon: 12.3519, origin: false, fareFactor: 0.9, carDailyUsd: 60 },
  { iata: 'INN', name: 'Innsbruck', lat: 47.2602, lon: 11.3439, origin: false, fareFactor: 1.15, carDailyUsd: 75 },
  { iata: 'SZG', name: 'Salzburg', lat: 47.7933, lon: 13.0043, origin: false, fareFactor: 1.1, carDailyUsd: 70 },
  { iata: 'MUC', name: 'Munich', lat: 48.3538, lon: 11.7861, origin: false, fareFactor: 0.85, carDailyUsd: 70 },
  { iata: 'TLS', name: 'Toulouse', lat: 43.6291, lon: 1.3638, origin: false, fareFactor: 1.0, carDailyUsd: 55 },
  { iata: 'BCN', name: 'Barcelona', lat: 41.2974, lon: 2.0833, origin: false, fareFactor: 0.8, carDailyUsd: 50 },
  { iata: 'OSL', name: 'Oslo', lat: 60.1976, lon: 11.1004, origin: false, fareFactor: 0.85, carDailyUsd: 80 },
  { iata: 'ARN', name: 'Stockholm Arlanda', lat: 59.6519, lon: 17.9186, origin: false, fareFactor: 0.85, carDailyUsd: 75 },
  { iata: 'OSD', name: 'Åre Östersund', lat: 63.1944, lon: 14.5003, origin: false, fareFactor: 1.2, carDailyUsd: 85 },
  { iata: 'KTT', name: 'Kittilä', lat: 67.701, lon: 24.8468, origin: false, fareFactor: 1.35, carDailyUsd: 90 },
  { iata: 'KRN', name: 'Kiruna', lat: 67.822, lon: 20.3368, origin: false, fareFactor: 1.35, carDailyUsd: 90 },
  { iata: 'SOF', name: 'Sofia', lat: 42.6967, lon: 23.4114, origin: false, fareFactor: 1.0, carDailyUsd: 40 },
  { iata: 'KRK', name: 'Kraków', lat: 50.0777, lon: 19.7848, origin: false, fareFactor: 0.95, carDailyUsd: 45 },
  // South America. fareFactor puts a JFK round trip near Kayak's $875 yearly average; the car is a 4x4 (Dec 2026).
  { iata: 'SCL', name: 'Santiago', lat: -33.393, lon: -70.7858, origin: false, fareFactor: 0.9, carDailyUsd: 70 },
];

export const AIRPORT_BY_IATA: Record<string, Airport> = Object.fromEntries(AIRPORTS.map((a) => [a.iata, a]));

/**
 * Home cities with more than one airport. A trip from one of these is priced from every airport
 * in the group, and the cheapest wins. Codes are used like airport codes in the `origin` param.
 */
export interface HomeGroup {
  code: string;
  name: string;
  airports: string[];
}

export const HOME_GROUPS: HomeGroup[] = [
  { code: 'JFK-LGA', name: 'New York JFK + LaGuardia', airports: ['JFK', 'LGA'] },
  { code: 'NYC', name: 'New York area: JFK, LaGuardia, Newark', airports: ['JFK', 'LGA', 'EWR'] },
  { code: 'WAS', name: 'Washington area: Reagan, Dulles, Baltimore', airports: ['DCA', 'IAD', 'BWI'] },
  { code: 'BAY', name: 'SF Bay Area: SFO, Oakland, San Jose', airports: ['SFO', 'OAK', 'SJC'] },
];
const GROUP_BY_CODE: Record<string, HomeGroup> = Object.fromEntries(HOME_GROUPS.map((g) => [g.code, g]));

/** Airports for a home airport or home city code, or null when the code is not a home choice. */
export function originAirports(code: string): Airport[] | null {
  const g = GROUP_BY_CODE[code];
  if (g) return g.airports.map((i) => AIRPORT_BY_IATA[i]);
  const a = AIRPORT_BY_IATA[code];
  return a?.origin ? [a] : null;
}

/** Choices for the home pickers: city groups first, then single airports A to Z. */
export const HOME_CHOICES: { iata: string; name: string; label: string; group: boolean }[] = [
  ...HOME_GROUPS.map((g) => ({ iata: g.code, name: g.name, label: g.name, group: true })),
  ...AIRPORTS.filter((a) => a.origin)
    .map((a) => ({ iata: a.iata, name: a.name, label: `${a.name} (${a.iata})`, group: false }))
    .sort((a, b) => a.name.localeCompare(b.name)),
];
