// Trail maps on every resort page.
//
// Live maps: where a resort shows a live interactive map on its own site that marks which trails
// and lifts are open, we show that same map (framed the way the resort frames it), so open and
// closed status comes straight from the resort and we copy no data. All of these are Resorts
// Interactive maps; the query string turns on its "open trails" and "open lifts" layers.
//
// Links: every resort also gets map links. Official trail map pages and PDFs are listed where we
// found them on the resort's own site; every resort with an OnTheSnow page also gets its trail map
// there (see trailMapLinks in src/lib/trail-maps.ts).
//
// Checked on the live sites in December 2026. Vail Resorts' own interactive maps (mountain.live)
// only load inside their sites, so those resorts get links only.
export interface TrailMap {
  embed?: string; // the resort's own live map
  page?: string; // the resort's official trail map page
  pdf?: string; // the resort's printable trail map for this season
  provider?: string; // who runs the live map, for the credit line
}

const OPEN_LAYERS = 'menu=3.14,3.7,3.11&openLiftAnimation=true&openLiftColor=green&liftHighlightOpacity=0.2&backgroundOpacity=0.2&hideControls=true';
const vico = (id: number) => `https://vicomap-cdn.resorts-interactive.com/map/${id}?${OPEN_LAYERS}`;
const RI = 'Resorts Interactive';

export const TRAIL_MAPS: Record<string, TrailMap> = {
  stratton: {
    embed: `https://vicomap.resorts-interactive.com/map/35?${OPEN_LAYERS}`,
    page: 'https://www.stratton.com/the-mountain/interactive-trail-map',
    pdf: 'https://www.stratton.com/-/media/stratton/pdfs/maps/260811_trailmap_26_27.pdf',
    provider: RI,
  },
  'winter-park': { embed: vico(38), page: 'https://www.winterparkresort.com/the-mountain/mountain-information/winter-grooming-map', provider: RI },
  'palisades-tahoe': {
    embed: vico(1446),
    page: 'https://www.palisadestahoe.com/mountain-information/trail-maps',
    pdf: 'https://www.palisadestahoe.com/-/media/palisades-tahoe/pdfs/trail-maps/palisadesmaintrailmap.pdf',
    provider: RI,
  },
  'deer-valley': { embed: vico(1815), page: 'https://www.deervalley.com/explore-the-mountain/interactive-grooming-map', provider: RI },
  mammoth: {
    embed: vico(1812),
    page: 'https://www.mammothmountain.com/on-the-mountain/winter-trail-map',
    pdf: 'https://sc.mammothmountain.com/-/media/project/mammoth/library/pdfs/maps/26-27_mmsa_trailmap_brochure_web.pdf',
    provider: RI,
  },
  tremblant: { embed: vico(1711), page: 'https://www.tremblant.ca/mountain-village/maps', pdf: 'https://medias.tremblant.ca/pdf/cartes/carte-pistes-tremblant.pdf', provider: RI },
  'bear-mountain': { embed: vico(1808), page: 'https://www.bigbearmountainresort.com/mountain-information/trail-maps', provider: RI },

  // Official map pages and PDFs, no live map we can show.
  vail: { page: 'https://www.vail.com/the-mountain/about-the-mountain/trail-map.aspx' },
  'beaver-creek': {
    page: 'https://www.beavercreek.com/the-mountain/about-the-mountain/trail-map.aspx',
    pdf: 'https://www.beavercreek.com/-/aemasset/digital-experience-assets-library/destination-resorts/beaver-creek/mountain-operations/winter-2026-2027/20261110_BC_winter-trail_map_001.pdf',
  },
  breckenridge: {
    page: 'https://www.breckenridge.com/the-mountain/about-the-mountain/trail-map.aspx',
    pdf: 'https://www.breckenridge.com/-/aemasset/digital-experience-assets-library/destination-resorts/breckenridge/mountain-operations/winter-2026-2027/20261103_BR_winter-trail_map_001.pdf',
  },
  hunter: { page: 'https://www.huntermtn.com/the-mountain/about-the-mountain/trail-map.aspx' },
  'crested-butte': { page: 'https://www.skicb.com/the-mountain/about-the-mountain/trail-maps.aspx' },
  northstar: { page: 'https://www.northstarcalifornia.com/the-mountain/about-the-mountain/trail-map.aspx' },
  'arapahoe-basin': { page: 'https://www.arapahoebasin.com/trail-maps/' },
  steamboat: { page: 'https://www.steamboat.com/the-mountain/trail-map' },
  crystal: { page: 'https://www.crystalmountainresort.com/the-mountain/trail-maps' },
  'valle-nevado': { page: 'https://www.vallenevado.com/en/winter-map/' },
  'la-parva': { page: 'https://laparva.cl/en/mountain-report/maps/' },
  'el-colorado': { page: 'https://elcolorado.cl/mapa-de-pistas' },
  portillo: { page: 'https://skiportillo.com/en/our-mountain/ski-slopes-skiable-terrain/' },
};
