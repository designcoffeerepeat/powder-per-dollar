import type { Pass } from './resorts';

// Resorts the full Ikon Pass or full Epic Pass covers but the cheaper season pass (Ikon Base,
// Epic Local) does not cover at all. A resort the cheaper pass covers with fewer days or blackout
// dates does not belong here. Checked Dec 21, 2026 for the 2026/27 season; recheck every season:
//   Ikon: https://www.ikonpass.com/en/compare-passes
//   Epic: https://www.epicpass.com/regions/europe.aspx and https://tellurideskiresort.com/epic/
export const TOP_PASS_ONLY: Record<string, Extract<Pass, 'epic' | 'ikon'>> = {
  'jackson-hole': 'ikon',
  alta: 'ikon',
  snowbasin: 'ikon',
  'sun-valley': 'ikon',
  telluride: 'epic',
  // Les 3 Vallées
  courchevel: 'epic',
  meribel: 'epic',
  'val-thorens': 'epic',
  // Austrian partners. The Swiss ones (Verbier, Andermatt, Crans-Montana) are on Epic Local too.
  'st-anton': 'epic',
  'lech-zurs': 'epic',
  solden: 'epic',
  mayrhofen: 'epic',
  saalbach: 'epic',
  kaprun: 'epic',
  montafon: 'epic',
  // Skirama Dolomiti
  'madonna-di-campiglio': 'epic',
};

/** Exceptions worth spelling out on the resort page. */
const EXTRA_NOTES: Record<string, string> = {
  telluride: 'Epic Day Passes of 4 to 7 days with All Resort Access also work here.',
  'aspen-snowmass': 'Ikon Base covers Snowmass only. Aspen Mountain, Aspen Highlands and Buttermilk need the full Ikon Pass.',
  'valle-nevado': 'Ikon gives 7 days here and Ikon Base 5, and a 2026/27 pass still works in the 2027 season. Ikon lists July 3 to 18, 2027 as Southern Hemisphere blackout dates, so check your pass type. Skiing over to La Parva costs extra.',
  'la-parva': 'Not on Epic, Ikon, Indy or Mountain Collective. The Power Pass (Purgatory, Arizona Snowbowl and others) includes 10 days shared with Valle Nevado.',
};

export const topPassOnly = (id: string) => TOP_PASS_ONLY[id] ?? null;

/** Sentence for the resort page, or null when the cheaper pass works like the full one or just has fewer days. */
export function passNote(id: string): string | null {
  const top = topPassOnly(id);
  const main = top === 'ikon' ? 'You need the full Ikon Pass here. Ikon Base does not include it.'
    : top === 'epic' ? 'You need the full Epic Pass here. Epic Local does not include it.' : null;
  return [main, EXTRA_NOTES[id]].filter(Boolean).join(' ') || null;
}
