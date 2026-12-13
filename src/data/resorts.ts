// Destination ski resorts for the MVP. All prices are USD estimates as of Dec 2026
// and must be spot-checked before launch. Pass membership reflects the 2026/27
// season as best known; verify against each pass's official resort list.

export type Pass = 'epic' | 'ikon' | 'indy' | 'mountain_collective';
export type CarNeeded = 'no' | 'recommended' | 'required';
export type Region =
  | 'colorado'
  | 'southern-rockies'
  | 'utah'
  | 'northern-rockies'
  | 'california'
  | 'pnw'
  | 'western-canada'
  | 'northeast'
  | 'eastern-canada';

export interface Gateway {
  iata: string;
  driveMin: number; // normal conditions
  stormMin: number; // realistic storm-day time
}

export interface Resort {
  id: string;
  name: string;
  town: string; // used for lodging searches
  region: Region;
  country: 'US' | 'CA';
  lat: number;
  lon: number;
  baseM: number;
  summitM: number;
  liftTicketUsd: number; // walk-up day ticket estimate
  hotelNightlyUsd: number; // mid-range hotel room, regular season
  carNeeded: CarNeeded;
  carNote: string;
  shuttleUsd: number | null; // one-way per person from the first gateway, null if none
  passes: Pass[];
  gateways: Gateway[];
}

export const REGION_LABELS: Record<Region, string> = {
  colorado: 'Colorado',
  'southern-rockies': 'Southern Rockies',
  utah: 'Utah',
  'northern-rockies': 'Northern Rockies',
  california: 'California and Nevada',
  pnw: 'Pacific Northwest',
  'western-canada': 'Western Canada',
  northeast: 'Northeast US',
  'eastern-canada': 'Eastern Canada',
};

const r = (x: Resort) => x;

export const RESORTS: Resort[] = [
  // Colorado
  r({ id: 'vail', name: 'Vail', town: 'Vail, CO', region: 'colorado', country: 'US', lat: 39.6061, lon: -106.355, baseM: 2476, summitM: 3527, liftTicketUsd: 299, hotelNightlyUsd: 520, carNeeded: 'no', carNote: 'Airport shuttles from EGE and DEN; free town buses.', shuttleUsd: 85, passes: ['epic'], gateways: [{ iata: 'EGE', driveMin: 40, stormMin: 60 }, { iata: 'DEN', driveMin: 120, stormMin: 210 }] }),
  r({ id: 'beaver-creek', name: 'Beaver Creek', town: 'Avon, CO', region: 'colorado', country: 'US', lat: 39.6042, lon: -106.5165, baseM: 2473, summitM: 3488, liftTicketUsd: 299, hotelNightlyUsd: 550, carNeeded: 'no', carNote: 'Airport shuttles from EGE and DEN; resort shuttles in the village.', shuttleUsd: 80, passes: ['epic'], gateways: [{ iata: 'EGE', driveMin: 30, stormMin: 45 }, { iata: 'DEN', driveMin: 130, stormMin: 220 }] }),
  r({ id: 'breckenridge', name: 'Breckenridge', town: 'Breckenridge, CO', region: 'colorado', country: 'US', lat: 39.4817, lon: -106.0384, baseM: 2926, summitM: 3914, liftTicketUsd: 279, hotelNightlyUsd: 380, carNeeded: 'recommended', carNote: 'Shuttles from DEN; free Summit Stage buses link towns.', shuttleUsd: 75, passes: ['epic'], gateways: [{ iata: 'DEN', driveMin: 120, stormMin: 210 }] }),
  r({ id: 'keystone', name: 'Keystone', town: 'Keystone, CO', region: 'colorado', country: 'US', lat: 39.6045, lon: -105.944, baseM: 2829, summitM: 3651, liftTicketUsd: 229, hotelNightlyUsd: 300, carNeeded: 'recommended', carNote: 'Shuttles from DEN; I-70 traction law in storms.', shuttleUsd: 75, passes: ['epic'], gateways: [{ iata: 'DEN', driveMin: 100, stormMin: 180 }] }),
  r({ id: 'copper', name: 'Copper Mountain', town: 'Frisco, CO', region: 'colorado', country: 'US', lat: 39.5022, lon: -106.1497, baseM: 2926, summitM: 3753, liftTicketUsd: 229, hotelNightlyUsd: 280, carNeeded: 'recommended', carNote: 'Shuttles from DEN; I-70 traction law in storms.', shuttleUsd: 75, passes: ['ikon'], gateways: [{ iata: 'DEN', driveMin: 100, stormMin: 180 }] }),
  r({ id: 'arapahoe-basin', name: 'Arapahoe Basin', town: 'Dillon, CO', region: 'colorado', country: 'US', lat: 39.6425, lon: -105.8719, baseM: 3286, summitM: 3978, liftTicketUsd: 149, hotelNightlyUsd: 260, carNeeded: 'recommended', carNote: 'Free Summit Stage bus from Dillon and Keystone.', shuttleUsd: 75, passes: ['ikon'], gateways: [{ iata: 'DEN', driveMin: 100, stormMin: 180 }] }),
  r({ id: 'winter-park', name: 'Winter Park', town: 'Winter Park, CO', region: 'colorado', country: 'US', lat: 39.8868, lon: -105.7625, baseM: 2743, summitM: 3676, liftTicketUsd: 219, hotelNightlyUsd: 260, carNeeded: 'recommended', carNote: 'Berthoud Pass can close in storms; weekend ski train from Denver.', shuttleUsd: 70, passes: ['ikon'], gateways: [{ iata: 'DEN', driveMin: 90, stormMin: 150 }] }),
  r({ id: 'steamboat', name: 'Steamboat', town: 'Steamboat Springs, CO', region: 'colorado', country: 'US', lat: 40.4572, lon: -106.8045, baseM: 2103, summitM: 3221, liftTicketUsd: 259, hotelNightlyUsd: 330, carNeeded: 'recommended', carNote: 'Shuttle from HDN; free city buses in town.', shuttleUsd: 45, passes: ['ikon'], gateways: [{ iata: 'HDN', driveMin: 30, stormMin: 45 }, { iata: 'DEN', driveMin: 180, stormMin: 270 }] }),
  r({ id: 'aspen-snowmass', name: 'Aspen Snowmass', town: 'Snowmass Village, CO', region: 'colorado', country: 'US', lat: 39.2084, lon: -106.949, baseM: 2473, summitM: 3813, liftTicketUsd: 249, hotelNightlyUsd: 520, carNeeded: 'no', carNote: 'Free RFTA buses between all four mountains and the airport.', shuttleUsd: 0, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'ASE', driveMin: 15, stormMin: 25 }, { iata: 'EGE', driveMin: 75, stormMin: 110 }, { iata: 'DEN', driveMin: 220, stormMin: 330 }] }),
  // Southern Rockies
  r({ id: 'crested-butte', name: 'Crested Butte', town: 'Crested Butte, CO', region: 'southern-rockies', country: 'US', lat: 38.8991, lon: -106.9658, baseM: 2775, summitM: 3707, liftTicketUsd: 199, hotelNightlyUsd: 300, carNeeded: 'no', carNote: 'Shuttle from GUC; free Mountain Express bus in town.', shuttleUsd: 45, passes: ['epic'], gateways: [{ iata: 'GUC', driveMin: 40, stormMin: 55 }] }),
  r({ id: 'telluride', name: 'Telluride', town: 'Telluride, CO', region: 'southern-rockies', country: 'US', lat: 37.9375, lon: -107.8123, baseM: 2659, summitM: 3831, liftTicketUsd: 239, hotelNightlyUsd: 450, carNeeded: 'no', carNote: 'Shuttle from MTJ; free gondola links town and Mountain Village.', shuttleUsd: 60, passes: ['epic', 'mountain_collective'], gateways: [{ iata: 'MTJ', driveMin: 75, stormMin: 110 }] }),
  r({ id: 'taos', name: 'Taos Ski Valley', town: 'Taos, NM', region: 'southern-rockies', country: 'US', lat: 36.596, lon: -105.4545, baseM: 2804, summitM: 3804, liftTicketUsd: 149, hotelNightlyUsd: 220, carNeeded: 'required', carNote: 'Road from Taos is steep and winding; AWD advised.', shuttleUsd: null, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'SAF', driveMin: 105, stormMin: 150 }, { iata: 'ABQ', driveMin: 165, stormMin: 210 }] }),
  // Utah
  r({ id: 'alta', name: 'Alta', town: 'Sandy, UT', region: 'utah', country: 'US', lat: 40.5884, lon: -111.6386, baseM: 2600, summitM: 3216, liftTicketUsd: 199, hotelNightlyUsd: 280, carNeeded: 'no', carNote: 'UTA ski bus up Little Cottonwood; road closes for avalanche control.', shuttleUsd: 50, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'SLC', driveMin: 45, stormMin: 90 }] }),
  r({ id: 'snowbird', name: 'Snowbird', town: 'Sandy, UT', region: 'utah', country: 'US', lat: 40.583, lon: -111.6556, baseM: 2365, summitM: 3353, liftTicketUsd: 239, hotelNightlyUsd: 300, carNeeded: 'no', carNote: 'UTA ski bus up Little Cottonwood; road closes for avalanche control.', shuttleUsd: 50, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'SLC', driveMin: 45, stormMin: 90 }] }),
  r({ id: 'brighton', name: 'Brighton', town: 'Salt Lake City, UT', region: 'utah', country: 'US', lat: 40.598, lon: -111.5832, baseM: 2652, summitM: 3200, liftTicketUsd: 149, hotelNightlyUsd: 220, carNeeded: 'recommended', carNote: 'Big Cottonwood traction law in storms; UTA ski bus available.', shuttleUsd: 50, passes: ['ikon'], gateways: [{ iata: 'SLC', driveMin: 45, stormMin: 80 }] }),
  r({ id: 'solitude', name: 'Solitude', town: 'Salt Lake City, UT', region: 'utah', country: 'US', lat: 40.6199, lon: -111.5919, baseM: 2442, summitM: 3215, liftTicketUsd: 169, hotelNightlyUsd: 230, carNeeded: 'recommended', carNote: 'Big Cottonwood traction law in storms; UTA ski bus available.', shuttleUsd: 50, passes: ['ikon'], gateways: [{ iata: 'SLC', driveMin: 45, stormMin: 80 }] }),
  r({ id: 'park-city', name: 'Park City', town: 'Park City, UT', region: 'utah', country: 'US', lat: 40.6514, lon: -111.508, baseM: 2080, summitM: 3049, liftTicketUsd: 299, hotelNightlyUsd: 380, carNeeded: 'no', carNote: 'Shuttles from SLC; free Park City buses.', shuttleUsd: 50, passes: ['epic'], gateways: [{ iata: 'SLC', driveMin: 40, stormMin: 70 }] }),
  r({ id: 'deer-valley', name: 'Deer Valley', town: 'Park City, UT', region: 'utah', country: 'US', lat: 40.6374, lon: -111.4783, baseM: 2003, summitM: 2917, liftTicketUsd: 299, hotelNightlyUsd: 520, carNeeded: 'no', carNote: 'Shuttles from SLC; free Park City buses.', shuttleUsd: 55, passes: ['ikon'], gateways: [{ iata: 'SLC', driveMin: 40, stormMin: 70 }] }),
  r({ id: 'snowbasin', name: 'Snowbasin', town: 'Ogden, UT', region: 'utah', country: 'US', lat: 41.216, lon: -111.8569, baseM: 1946, summitM: 2851, liftTicketUsd: 199, hotelNightlyUsd: 200, carNeeded: 'required', carNote: 'Little transit; stay in Ogden and drive.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'SLC', driveMin: 55, stormMin: 80 }] }),
  // Northern Rockies
  r({ id: 'jackson-hole', name: 'Jackson Hole', town: 'Teton Village, WY', region: 'northern-rockies', country: 'US', lat: 43.5875, lon: -110.8279, baseM: 1924, summitM: 3185, liftTicketUsd: 299, hotelNightlyUsd: 420, carNeeded: 'no', carNote: 'START bus links town and Teton Village; shuttles from JAC.', shuttleUsd: 40, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'JAC', driveMin: 25, stormMin: 40 }] }),
  r({ id: 'big-sky', name: 'Big Sky', town: 'Big Sky, MT', region: 'northern-rockies', country: 'US', lat: 45.2857, lon: -111.4012, baseM: 2072, summitM: 3403, liftTicketUsd: 279, hotelNightlyUsd: 380, carNeeded: 'recommended', carNote: 'Skyline bus from Bozeman; Gallatin Canyon is slow in storms.', shuttleUsd: 60, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'BZN', driveMin: 60, stormMin: 90 }] }),
  r({ id: 'sun-valley', name: 'Sun Valley', town: 'Ketchum, ID', region: 'northern-rockies', country: 'US', lat: 43.6971, lon: -114.3517, baseM: 1752, summitM: 2789, liftTicketUsd: 239, hotelNightlyUsd: 380, carNeeded: 'no', carNote: 'Free Mountain Rides buses in Ketchum and Sun Valley.', shuttleUsd: 30, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'SUN', driveMin: 20, stormMin: 30 }, { iata: 'BOI', driveMin: 165, stormMin: 210 }] }),
  r({ id: 'brundage', name: 'Brundage', town: 'McCall, ID', region: 'northern-rockies', country: 'US', lat: 45.0037, lon: -116.1555, baseM: 1765, summitM: 2316, liftTicketUsd: 99, hotelNightlyUsd: 160, carNeeded: 'required', carNote: 'Drive from Boise on Hwy 55; AWD advised.', shuttleUsd: null, passes: ['indy'], gateways: [{ iata: 'BOI', driveMin: 120, stormMin: 160 }] }),
  // California and Nevada
  r({ id: 'palisades-tahoe', name: 'Palisades Tahoe', town: 'Olympic Valley, CA', region: 'california', country: 'US', lat: 39.1969, lon: -120.2357, baseM: 1890, summitM: 2743, liftTicketUsd: 259, hotelNightlyUsd: 330, carNeeded: 'recommended', carNote: 'Chain controls on I-80 in storms; shuttles from RNO.', shuttleUsd: 60, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'RNO', driveMin: 60, stormMin: 120 }] }),
  r({ id: 'northstar', name: 'Northstar', town: 'Truckee, CA', region: 'california', country: 'US', lat: 39.2746, lon: -120.121, baseM: 1929, summitM: 2624, liftTicketUsd: 219, hotelNightlyUsd: 380, carNeeded: 'recommended', carNote: 'Chain controls in storms; shuttles from RNO.', shuttleUsd: 55, passes: ['epic'], gateways: [{ iata: 'RNO', driveMin: 50, stormMin: 100 }] }),
  r({ id: 'heavenly', name: 'Heavenly', town: 'South Lake Tahoe, CA', region: 'california', country: 'US', lat: 38.9353, lon: -119.94, baseM: 1998, summitM: 3068, liftTicketUsd: 219, hotelNightlyUsd: 260, carNeeded: 'recommended', carNote: 'South Tahoe Airporter from RNO; chain controls on passes.', shuttleUsd: 40, passes: ['epic'], gateways: [{ iata: 'RNO', driveMin: 70, stormMin: 120 }] }),
  r({ id: 'kirkwood', name: 'Kirkwood', town: 'Kirkwood, CA', region: 'california', country: 'US', lat: 38.685, lon: -120.0651, baseM: 2376, summitM: 2984, liftTicketUsd: 149, hotelNightlyUsd: 230, carNeeded: 'required', carNote: 'Carson Pass often has chain controls; AWD with chains advised.', shuttleUsd: null, passes: ['epic'], gateways: [{ iata: 'RNO', driveMin: 100, stormMin: 160 }] }),
  r({ id: 'mammoth', name: 'Mammoth Mountain', town: 'Mammoth Lakes, CA', region: 'california', country: 'US', lat: 37.6308, lon: -119.0326, baseM: 2424, summitM: 3369, liftTicketUsd: 229, hotelNightlyUsd: 300, carNeeded: 'recommended', carNote: 'Free town shuttles; US-395 chain controls in storms.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'RNO', driveMin: 180, stormMin: 240 }, { iata: 'LAX', driveMin: 330, stormMin: 420 }] }),
  // Pacific Northwest
  r({ id: 'crystal', name: 'Crystal Mountain', town: 'Enumclaw, WA', region: 'pnw', country: 'US', lat: 46.9282, lon: -121.5045, baseM: 1341, summitM: 2135, liftTicketUsd: 179, hotelNightlyUsd: 220, carNeeded: 'required', carNote: 'Parking reservations on weekends; chains often required.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'SEA', driveMin: 120, stormMin: 170 }] }),
  r({ id: 'stevens-pass', name: 'Stevens Pass', town: 'Leavenworth, WA', region: 'pnw', country: 'US', lat: 47.7448, lon: -121.089, baseM: 1238, summitM: 1784, liftTicketUsd: 149, hotelNightlyUsd: 200, carNeeded: 'required', carNote: 'US-2 traction tires or chains in storms.', shuttleUsd: null, passes: ['epic'], gateways: [{ iata: 'SEA', driveMin: 100, stormMin: 150 }] }),
  r({ id: 'mission-ridge', name: 'Mission Ridge', town: 'Wenatchee, WA', region: 'pnw', country: 'US', lat: 47.2925, lon: -120.3995, baseM: 1392, summitM: 2066, liftTicketUsd: 99, hotelNightlyUsd: 150, carNeeded: 'required', carNote: 'Crosses Stevens or Blewett Pass from Seattle.', shuttleUsd: null, passes: ['indy'], gateways: [{ iata: 'SEA', driveMin: 170, stormMin: 230 }] }),
  r({ id: 'mt-bachelor', name: 'Mt. Bachelor', town: 'Bend, OR', region: 'pnw', country: 'US', lat: 43.9792, lon: -121.6886, baseM: 1738, summitM: 2763, liftTicketUsd: 179, hotelNightlyUsd: 220, carNeeded: 'recommended', carNote: 'Mt. Bachelor Express bus from Bend.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'RDM', driveMin: 45, stormMin: 70 }, { iata: 'PDX', driveMin: 200, stormMin: 260 }] }),
  // Western Canada (prices converted to USD)
  r({ id: 'whistler', name: 'Whistler Blackcomb', town: 'Whistler, BC', region: 'western-canada', country: 'CA', lat: 50.1163, lon: -122.9574, baseM: 675, summitM: 2284, liftTicketUsd: 210, hotelNightlyUsd: 400, carNeeded: 'no', carNote: 'Airport coaches from YVR; walkable village.', shuttleUsd: 60, passes: ['epic'], gateways: [{ iata: 'YVR', driveMin: 140, stormMin: 200 }] }),
  r({ id: 'revelstoke', name: 'Revelstoke', town: 'Revelstoke, BC', region: 'western-canada', country: 'CA', lat: 50.958, lon: -118.1636, baseM: 512, summitM: 2225, liftTicketUsd: 130, hotelNightlyUsd: 220, carNeeded: 'recommended', carNote: 'Trans-Canada Hwy through Rogers Pass can close for avalanche control.', shuttleUsd: null, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'YLW', driveMin: 150, stormMin: 210 }] }),
  r({ id: 'banff-sunshine', name: 'Banff Sunshine', town: 'Banff, AB', region: 'western-canada', country: 'CA', lat: 51.115, lon: -115.763, baseM: 1658, summitM: 2730, liftTicketUsd: 120, hotelNightlyUsd: 280, carNeeded: 'no', carNote: 'Ski shuttles from Banff hotels; airport coaches from YYC.', shuttleUsd: 75, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'YYC', driveMin: 105, stormMin: 150 }] }),
  r({ id: 'lake-louise', name: 'Lake Louise', town: 'Lake Louise, AB', region: 'western-canada', country: 'CA', lat: 51.4419, lon: -116.1622, baseM: 1646, summitM: 2637, liftTicketUsd: 125, hotelNightlyUsd: 280, carNeeded: 'recommended', carNote: 'Ski shuttles from Banff; airport coaches from YYC.', shuttleUsd: 80, passes: ['ikon', 'mountain_collective'], gateways: [{ iata: 'YYC', driveMin: 135, stormMin: 180 }] }),
  r({ id: 'big-white', name: 'Big White', town: 'Kelowna, BC', region: 'western-canada', country: 'CA', lat: 49.7208, lon: -118.9286, baseM: 1508, summitM: 2319, liftTicketUsd: 110, hotelNightlyUsd: 220, carNeeded: 'recommended', carNote: 'Airport shuttle from YLW; ski-in ski-out village.', shuttleUsd: 45, passes: [], gateways: [{ iata: 'YLW', driveMin: 55, stormMin: 80 }] }),
  // Northeast US
  r({ id: 'stowe', name: 'Stowe', town: 'Stowe, VT', region: 'northeast', country: 'US', lat: 44.5303, lon: -72.7814, baseM: 475, summitM: 1339, liftTicketUsd: 209, hotelNightlyUsd: 320, carNeeded: 'recommended', carNote: 'Free Mountain Road shuttle in Stowe.', shuttleUsd: null, passes: ['epic'], gateways: [{ iata: 'BTV', driveMin: 50, stormMin: 80 }, { iata: 'BOS', driveMin: 210, stormMin: 270 }] }),
  r({ id: 'sugarbush', name: 'Sugarbush', town: 'Warren, VT', region: 'northeast', country: 'US', lat: 44.1359, lon: -72.8945, baseM: 483, summitM: 1245, liftTicketUsd: 179, hotelNightlyUsd: 230, carNeeded: 'required', carNote: 'Rural roads; little transit.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'BTV', driveMin: 60, stormMin: 90 }] }),
  r({ id: 'killington', name: 'Killington', town: 'Killington, VT', region: 'northeast', country: 'US', lat: 43.6045, lon: -72.8201, baseM: 355, summitM: 1293, liftTicketUsd: 189, hotelNightlyUsd: 220, carNeeded: 'required', carNote: 'Access Road shuttle in winter; car needed from airports.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'BTV', driveMin: 100, stormMin: 140 }, { iata: 'ALB', driveMin: 115, stormMin: 160 }, { iata: 'BOS', driveMin: 165, stormMin: 220 }] }),
  r({ id: 'stratton', name: 'Stratton', town: 'Stratton, VT', region: 'northeast', country: 'US', lat: 43.1135, lon: -72.9082, baseM: 570, summitM: 1180, liftTicketUsd: 179, hotelNightlyUsd: 260, carNeeded: 'required', carNote: 'Rural roads; little transit.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'ALB', driveMin: 105, stormMin: 150 }, { iata: 'BOS', driveMin: 165, stormMin: 220 }] }),
  r({ id: 'jay-peak', name: 'Jay Peak', town: 'Jay, VT', region: 'northeast', country: 'US', lat: 44.9379, lon: -72.5045, baseM: 549, summitM: 1209, liftTicketUsd: 109, hotelNightlyUsd: 200, carNeeded: 'required', carNote: 'Remote; car needed.', shuttleUsd: null, passes: ['indy'], gateways: [{ iata: 'BTV', driveMin: 75, stormMin: 110 }, { iata: 'YUL', driveMin: 105, stormMin: 150 }] }),
  r({ id: 'bolton-valley', name: 'Bolton Valley', town: 'Bolton, VT', region: 'northeast', country: 'US', lat: 44.4214, lon: -72.8496, baseM: 457, summitM: 958, liftTicketUsd: 89, hotelNightlyUsd: 160, carNeeded: 'required', carNote: 'Steep access road; AWD advised.', shuttleUsd: null, passes: ['indy'], gateways: [{ iata: 'BTV', driveMin: 35, stormMin: 60 }] }),
  r({ id: 'sunday-river', name: 'Sunday River', town: 'Newry, ME', region: 'northeast', country: 'US', lat: 44.4734, lon: -70.8564, baseM: 244, summitM: 957, liftTicketUsd: 149, hotelNightlyUsd: 230, carNeeded: 'required', carNote: 'Resort shuttles on mountain; car needed from airports.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'PWM', driveMin: 85, stormMin: 120 }, { iata: 'BOS', driveMin: 180, stormMin: 240 }] }),
  r({ id: 'sugarloaf', name: 'Sugarloaf', town: 'Carrabassett Valley, ME', region: 'northeast', country: 'US', lat: 45.0314, lon: -70.3131, baseM: 427, summitM: 1291, liftTicketUsd: 149, hotelNightlyUsd: 230, carNeeded: 'required', carNote: 'Remote; car needed.', shuttleUsd: null, passes: ['ikon'], gateways: [{ iata: 'PWM', driveMin: 135, stormMin: 180 }] }),
  // Eastern Canada
  r({ id: 'tremblant', name: 'Tremblant', town: 'Mont-Tremblant, QC', region: 'eastern-canada', country: 'CA', lat: 46.2097, lon: -74.585, baseM: 265, summitM: 875, liftTicketUsd: 120, hotelNightlyUsd: 240, carNeeded: 'recommended', carNote: 'Airport shuttles from YUL; pedestrian village.', shuttleUsd: 75, passes: ['ikon'], gateways: [{ iata: 'YUL', driveMin: 90, stormMin: 130 }] }),
];

export const RESORT_BY_ID: Record<string, Resort> = Object.fromEntries(RESORTS.map((x) => [x.id, x]));

/** Two-letter state or province from the resort's town, e.g. 'Vail, CO' -> 'CO'. */
export const stateOf = (x: Pick<Resort, 'town'>) => x.town.split(',').pop()!.trim();

export const midElevation = (x: Resort) => Math.round((x.baseM + x.summitM) / 2);
