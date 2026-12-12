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
];

export const AIRPORT_BY_IATA: Record<string, Airport> = Object.fromEntries(AIRPORTS.map((a) => [a.iata, a]));
