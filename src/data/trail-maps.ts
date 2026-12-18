// Official trail maps. Where the resort publishes a live interactive map that marks open trails
// and lifts, we show that same map on the resort page (framed as the resort embeds it on its own
// site), so the open and closed status comes straight from the resort and we copy no data.
//
//   embed: the resort's own live map, as framed on its official trail map page
//   page:  the resort's official trail map page
//   pdf:   the resort's printable trail map for this season
//
// Checked on the live sites in December 2026. Stratton is the first one; more can be added as we
// confirm each resort's map can be framed.
export interface TrailMap {
  embed?: string;
  page: string;
  pdf?: string;
  provider?: string; // who runs the live map, for the credit line
}

export const TRAIL_MAPS: Record<string, TrailMap> = {
  stratton: {
    embed: 'https://vicomap.resorts-interactive.com/map/35?menu=3.14,3.7,3.11&openLiftAnimation=true&openLiftColor=green&liftHighlightOpacity=0.2&backgroundOpacity=0.2&hideControls=true',
    page: 'https://www.stratton.com/the-mountain/interactive-trail-map',
    pdf: 'https://www.stratton.com/-/media/stratton/pdfs/maps/260811_trailmap_26_27.pdf',
    provider: 'Resorts Interactive',
  },
};
