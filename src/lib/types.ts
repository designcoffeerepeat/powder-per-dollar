/** Per-resort weather written by the ingest job. */
export interface ResortWeather {
  dates: string[]; // consecutive local dates: past days, today, forecast days
  todayIndex: number; // index of "today" in dates
  snowCm: (number | null)[]; // daily snowfall
  tmaxC: (number | null)[]; // daily max temperature at mid-mountain
  rainMm?: (number | null)[]; // daily rain at mid-mountain
  tminC?: (number | null)[]; // daily min temperature at mid-mountain
  sunPct?: (number | null)[]; // share of daylight with sunshine
  depthCm: number | null; // modeled snow depth today
  seasonCm: number | null; // snowfall since Nov 1
}

export interface Snapshot {
  generatedAt: string; // ISO timestamp
  source: string;
  resorts: Record<string, ResortWeather>;
}

/** Monthly mean snowfall (cm) at mid-mountain, index 0 = January. */
export interface Climatology {
  generatedAt: string;
  years: string; // e.g. '2005/06-2024/25'
  resorts: Record<string, number[]>;
}
