// Webcam and snow forecast sources for each resort. All free, no API keys.
// Checked Dec 2026: every URL below loaded with the right resort.
//   cams: the resort's official webcam page (taken from OpenSnow's cam credits)
//   openSnow: slug in https://opensnow.com/location/<slug>/ (forecast and cams pages)
//   snowForecast: slug in https://www.snow-forecast.com/resorts/<slug>/6day/mid

export interface ConditionSources {
  cams: string;
  openSnow?: string; // North America and part of Chile
  snowForecast: string;
}

/** A live cam the resort streams itself, shown on the resort page in the stream host's own player. */
export interface LiveCam {
  name: string;
  elevationFt?: number;
  embed: string;
  /** YouTube video id of the stream, for the still on the tile. */
  youtubeId: string;
}

/**
 * Live cam players, by resort id. Only embed players the resort itself uses on its webcam page.
 * Do not use OpenSnow's cams: it blocks framing and its terms do not allow reusing its content (checked Dec 2026).
 * Stratton: from https://www.stratton.com/the-mountain/webcams. If a cam stops playing, copy its new address from there.
 * CamStreamer addresses redirect to a YouTube player: that is where their video ids come from.
 */
export const LIVE_CAMS: Record<string, LiveCam[]> = {
  stratton: [
    { name: 'Summit', elevationFt: 3875, embed: 'https://www.youtube.com/embed/9E00W9R_Cnc?autoplay=1&mute=1', youtubeId: '9E00W9R_Cnc' },
    { name: 'Snow Bowl', elevationFt: 2600, embed: 'https://www.youtube.com/embed/ildHe_RG1Mk?autoplay=1&mute=1', youtubeId: 'ildHe_RG1Mk' },
    { name: 'Mid Mountain', elevationFt: 2575, embed: 'https://camstreamer.com/embed/6d876e50aed9a9f/S-10051?autoplay=1&mute=1', youtubeId: 'AhcH03HwuH0' },
    { name: 'Main Base Lodge', elevationFt: 2124, embed: 'https://camstreamer.com/embed/70ccf46040b5642/S-19241?autoplay=1&mute=1', youtubeId: 'H-_sGi4Sbtk' },
    { name: 'Sun Bowl', embed: 'https://www.youtube.com/embed/ATM2utwOLOE?autoplay=1&mute=1', youtubeId: 'ATM2utwOLOE' },
    { name: 'Golf Course', embed: 'https://camstreamer.com/embed/51a3cf116dea6bf/S-61347?autoplay=1&mute=1', youtubeId: 'SqWPtm63rJc' },
  ],
};

/** European resorts: webcams from skiresort.com (it gathers each resort's official cams on one page). */
const sr = (slug: string, snowForecast: string): ConditionSources => ({ cams: `https://www.skiresort.com/en/ski-resort/${slug}/webcams/`, snowForecast });

export const CONDITION_SOURCES: Record<string, ConditionSources> = {
  // Colorado
  vail: { cams: 'https://www.vail.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'vail', snowForecast: 'Vail' },
  'beaver-creek': { cams: 'https://www.beavercreek.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'beavercreek', snowForecast: 'Beaver-Creek' },
  breckenridge: { cams: 'https://www.breckenridge.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'breckenridge', snowForecast: 'Breckenridge' },
  keystone: { cams: 'https://www.keystoneresort.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'keystone', snowForecast: 'Keystone-Resort' },
  copper: { cams: 'https://www.coppercolorado.com/the-mountain/webcams', openSnow: 'copper', snowForecast: 'Copper-Mountain' },
  'arapahoe-basin': { cams: 'https://www.arapahoebasin.com/mountain-cams/', openSnow: 'arapahoebasin', snowForecast: 'Arapahoe-Basin' },
  'winter-park': { cams: 'https://www.winterparkresort.com/the-mountain/mountain-cams', openSnow: 'winterpark', snowForecast: 'Winter-Park' },
  steamboat: { cams: 'https://www.steamboat.com/the-mountain/live-cams', openSnow: 'steamboat', snowForecast: 'Steamboat-Ski' },
  'aspen-snowmass': { cams: 'https://www.aspensnowmass.com/four-mountains/snowmass/mountain-cams', openSnow: 'snowmass', snowForecast: 'Snowmass' },
  'crested-butte': { cams: 'https://www.skicb.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'crestedbutte', snowForecast: 'Crested-Butte-Mountain' },
  telluride: { cams: 'https://tellurideskiresort.com/webcams/', openSnow: 'telluride', snowForecast: 'Telluride' },
  // Southern Rockies
  taos: { cams: 'https://www.skitaos.com/weather', openSnow: 'taos', snowForecast: 'Taos' },
  // Utah
  alta: { cams: 'https://www.alta.com/weather#mountain-cams', openSnow: 'alta', snowForecast: 'Alta' },
  snowbird: { cams: 'https://www.snowbird.com/the-mountain/webcams/view-all-webcams/', openSnow: 'snowbird', snowForecast: 'Snowbird' },
  brighton: { cams: 'https://www.brightonresort.com/conditions#cams', openSnow: 'brighton', snowForecast: 'Brighton-Resort' },
  solitude: { cams: 'https://www.solitudemountain.com/mountain-and-village/webcams', openSnow: 'solitude', snowForecast: 'Solitude' },
  'park-city': { cams: 'https://www.parkcitymountain.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'parkcity', snowForecast: 'Park-City' },
  'deer-valley': { cams: 'https://www.deervalley.com/explore-the-mountain/webcams', openSnow: 'deervalley', snowForecast: 'Deer-Valley' },
  snowbasin: { cams: 'https://www.snowbasin.com/the-mountain/web-cams/', openSnow: 'snowbasin', snowForecast: 'Snow-Basin' },
  // Northern Rockies
  'jackson-hole': { cams: 'https://www.jacksonhole.com/mountain-report#webcams', openSnow: 'jacksonhole', snowForecast: 'Jackson-Hole' },
  'big-sky': { cams: 'https://bigskyresort.com/webcams', openSnow: 'bigsky', snowForecast: 'Big-Sky' },
  'sun-valley': { cams: 'https://www.sunvalley.com/web-cams/', openSnow: 'sunvalley', snowForecast: 'Sun-Valley' },
  brundage: { cams: 'https://brundage.com/live-cams/', openSnow: 'brundage', snowForecast: 'Brundage-Mountain-Resort' },
  // California and Nevada
  'palisades-tahoe': { cams: 'https://www.palisadestahoe.com/mountain-information/webcams', openSnow: 'palisadestahoe', snowForecast: 'Squaw-Valley-USA' },
  northstar: { cams: 'https://www.northstarcalifornia.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'northstar', snowForecast: 'Northstar-at-Tahoe' },
  heavenly: { cams: 'https://www.skiheavenly.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'heavenly', snowForecast: 'Heavenly-Ski' },
  kirkwood: { cams: 'https://www.kirkwood.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'kirkwood', snowForecast: 'Kirkwood-Mountain' },
  mammoth: { cams: 'https://www.mammothmountain.com/on-the-mountain/mammoth-webcam', openSnow: 'mammothmountain', snowForecast: 'Mammoth-Mountain' },
  'bear-mountain': { cams: 'https://www.bigbearmountainresort.com/webcams/bear-mountain', openSnow: 'bearmountain', snowForecast: 'Bear-Mountain' },
  // Pacific Northwest
  crystal: { cams: 'https://www.crystalmountainresort.com/the-mountain/mountain-report-and-webcams/webcams', openSnow: 'crystalmountain', snowForecast: 'Crystal-Mountain' },
  'stevens-pass': { cams: 'https://www.stevenspass.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'stevenspass', snowForecast: 'Stevens-Pass' },
  'mission-ridge': { cams: 'https://www.missionridge.com/mountain-report/#webcam', openSnow: 'missionridge', snowForecast: 'Mission-Ridge' },
  'mt-bachelor': { cams: 'https://www.mtbachelor.com/the-mountain/webcams', openSnow: 'mountbachelor', snowForecast: 'Mt-Bachelor' },
  // Western Canada
  whistler: { cams: 'https://www.whistlerblackcomb.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'cawhistler', snowForecast: 'Whistler-Blackcomb' },
  revelstoke: { cams: 'https://www.revelstokemountainresort.com/mountain/conditions/webcams/', openSnow: 'carevelstoke', snowForecast: 'Revelstoke' },
  'banff-sunshine': { cams: 'https://www.skibanff.com/the-mountain/mountain-report/webcams', openSnow: 'casunshine', snowForecast: 'Sunshine' },
  'lake-louise': { cams: 'https://www.skilouise.com/mountain-cam/', openSnow: 'calouise', snowForecast: 'Lake-Louise' },
  'big-white': { cams: 'https://www.bigwhite.com/mountain-conditions/webcams', openSnow: 'cabigwhite', snowForecast: 'Big-White' },
  // Northeast US
  stowe: { cams: 'https://www.stowe.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'stowe', snowForecast: 'Stowe' },
  sugarbush: { cams: 'https://www.sugarbush.com/mountain/webcams/', openSnow: 'sugarbush', snowForecast: 'Sugarbush' },
  killington: { cams: 'https://www.killington.com/the-mountain/webcams/mountain', openSnow: 'killington', snowForecast: 'Killington' },
  stratton: { cams: 'https://www.stratton.com/the-mountain/webcams', openSnow: 'stratton', snowForecast: 'Stratton-Mountain' },
  'jay-peak': { cams: 'https://jaypeakresort.com/resort/photo-day', openSnow: 'jaypeak', snowForecast: 'Jay-Peak' },
  'bolton-valley': { cams: 'https://www.boltonvalley.com/the-resort/web-cams/', openSnow: 'boltonvalley', snowForecast: 'Bolton-Valley-Resort' },
  'sunday-river': { cams: 'https://www.sundayriver.com/mountain-report', openSnow: 'sundayriver', snowForecast: 'Sunday-River' },
  sugarloaf: { cams: 'https://www.sugarloaf.com/mountain-report#cam', openSnow: 'sugarloaf', snowForecast: 'Sugarloaf' },
  hunter: { cams: 'https://www.huntermtn.com/the-mountain/mountain-conditions/mountain-cams.aspx', openSnow: 'huntermountain', snowForecast: 'Hunter-Mountain' },
  // Eastern Canada
  tremblant: { cams: 'https://www.tremblant.ca/mountain-village/webcams', openSnow: 'catremblant', snowForecast: 'Tremblant' },
  // Europe (checked Dec 2026: every skiresort.com and Snow-Forecast.com slug below loaded)
  chamonix: sr('grands-montets-argentiere-chamonix', 'Chamonix'),
  megeve: sr('megeve-saint-gervais', 'Megeve'),
  'val-disere': sr('tignes-val-disere', 'Val-d-Isere'),
  tignes: sr('tignes-val-disere', 'Tignes'),
  courchevel: sr('les-3-vallees-val-thorens-les-menuires-meribel-courchevel', 'Courchevel'),
  meribel: sr('les-3-vallees-val-thorens-les-menuires-meribel-courchevel', 'Meribel'),
  'val-thorens': sr('les-3-vallees-val-thorens-les-menuires-meribel-courchevel', 'Val-Thorens'),
  'les-arcs': sr('les-arcs-peisey-vallandry-paradiski', 'Les-Arcs'),
  'la-plagne': sr('la-plagne-paradiski', 'La-Plagne'),
  'alpe-dhuez': sr('alpe-dhuez', 'Alpe-d-Huez'),
  'les-2-alpes': sr('les-2-alpes', 'Les-Deux-Alpes'),
  avoriaz: sr('les-portes-du-soleil-morzine-avoriaz-les-gets-chatel-morgins-champery', 'Avoriaz'),
  'serre-chevalier': sr('serre-chevalier-briancon-chantemerle-villeneuve-la-salle-le-monetier-les-bains', 'Serre-Chevalier'),
  zermatt: sr('zermatt-breuil-cervinia-valtournenche-matterhorn', 'Zermatt'),
  verbier: sr('4-vallees-verbier-la-tzoumaz-nendaz-veysonnaz-thyon', 'Verbier'),
  'st-moritz': sr('st-moritz-corviglia', 'St-Moritz'),
  'davos-klosters': sr('parsenn-davos-klosters', 'Davos'),
  laax: sr('laax-flims-falera', 'Flims-Laax'),
  andermatt: sr('andermatt-oberalp-sedrun', 'Andermatt'),
  'crans-montana': sr('crans-montana', 'Crans-Montana'),
  'saas-fee': sr('saas-fee', 'Saas-Fee'),
  engelberg: sr('titlis-engelberg', 'Engelberg'),
  grindelwald: sr('kleine-scheidegg-maennlichen-grindelwald-wengen', 'Grindelwald'),
  'st-anton': sr('st-anton-st-christoph-stuben-lech-zuers-warth-schroecken-ski-arlberg', 'St-Anton'),
  'lech-zurs': sr('st-anton-st-christoph-stuben-lech-zuers-warth-schroecken-ski-arlberg', 'Lech'),
  ischgl: sr('ischgl-samnaun-silvretta-arena', 'Ischgl'),
  kitzbuhel: sr('kitzski-kitzbuehel-kirchberg', 'Kitzbuhel'),
  solden: sr('soelden', 'Solden'),
  obergurgl: sr('gurgl-obergurgl-hochgurgl', 'Obergurgl'),
  mayrhofen: sr('mayrhofen-penken-ahorn-rastkogel-eggalm-mountopolis', 'Mayrhofen'),
  saalbach: sr('saalbach-hinterglemm-leogang-fieberbrunn-skicircus', 'Saalbach'),
  kaprun: sr('kitzsteinhorn-maiskogel-kaprun', 'Kaprun'),
  pitztal: sr('pitztal-glacier-pitztaler-gletscher', 'Pitztal'),
  montafon: sr('silvretta-montafon', 'Montafon'),
  garmisch: sr('garmisch-classic-garmisch-partenkirchen', 'Garmisch-Partenkirchen'),
  cortina: sr('cortina-dampezzo', 'Cortina'),
  'val-gardena': sr('val-gardena-groeden', 'Santa-Cristina'),
  'alta-badia': sr('alta-badia', 'Corvara'),
  'val-di-fassa': sr('belvedere-col-rodella-ciampac-buffaure-canazei-campitello-alba-pozza-di-fassa', 'Canazei'),
  'madonna-di-campiglio': sr('madonna-di-campiglio-pinzolo-folgarida-marilleva', 'Madonna-di-Campiglio'),
  cervinia: sr('zermatt-breuil-cervinia-valtournenche-matterhorn', 'Cervinia'),
  courmayeur: sr('courmayeur-checrouit-val-veny', 'Courmayeur'),
  pila: sr('pila', 'Pila'),
  livigno: sr('livigno', 'Livigno'),
  sestriere: sr('via-lattea-sestriere-sauze-doulx-san-sicario-claviere-montgenevre', 'Sestriere'),
  grandvalira: sr('grandvalira-pas-de-la-casa-grau-roig-soldeu-el-tarter-canillo-encamp', 'Pas-de-la-Casa'),
  baqueira: sr('baqueira-beret', 'Baqueira-Beret'),
  are: sr('aare', 'Are-Duved'),
  hemsedal: sr('hemsedal', 'Hemsedal'),
  trysil: sr('trysil', 'Trysill'),
  levi: sr('levi', 'Levi'),
  riksgransen: sr('riksgraensen', 'Riksgransen'),
  bansko: sr('bansko', 'Bansko'),
  jasna: sr('jasna-nizke-tatry-chopok', 'Jasna-Chopok'),
  // Chile (checked Dec 2026): the resorts' own cam pages. OpenSnow does not list Valle Nevado or Portillo.
  'valle-nevado': { cams: 'https://www.vallenevado.com/en/cameras/', snowForecast: 'Valle-Nevado' },
  'la-parva': { cams: 'https://laparva.cl/en/mountain-report/web-cameras/', openSnow: 'cllaparva', snowForecast: 'La-Parva' },
  'el-colorado': { cams: 'https://elcolorado.cl/live-cam', openSnow: 'clcolorado', snowForecast: 'El-Colorado' },
  portillo: { cams: 'https://skiportillo.com/en/our-mountain/portillo-snow-forecast-conditions/#webcams2', snowForecast: 'Portillo' },
};

// Official road camera pages by state or province (the drive up is often the hard part).
export const ROAD_CAMS: Record<string, { label: string; url: string }> = {
  CO: { label: 'COtrip road cams', url: 'https://www.cotrip.org/list/cameras' },
  NM: { label: 'NMRoads cams', url: 'https://nmroads.com/' },
  UT: { label: 'UDOT road cams', url: 'https://udottraffic.utah.gov/cctv' },
  WY: { label: 'WYDOT road cams', url: 'https://www.wyoroad.info/Highway/webcameras/webcameras.html' },
  MT: { label: 'MDT road cams', url: 'https://www.mdt.mt.gov/travinfo/' },
  ID: { label: 'Idaho 511 road cams', url: 'https://511.idaho.gov/cctv' },
  CA: { label: 'Caltrans road cams', url: 'https://cwwp2.dot.ca.gov/vm/iframemap.htm' },
  WA: { label: 'WSDOT road cams', url: 'https://wsdot.com/travel/real-time/cameras' },
  OR: { label: 'TripCheck road cams', url: 'https://www.tripcheck.com/Pages/Custom-Cameras' },
  BC: { label: 'DriveBC road cams', url: 'https://www.drivebc.ca/' },
  AB: { label: '511 Alberta road cams', url: 'https://511.alberta.ca/cctv' },
  // The site always opens with its map layers off, so the label says which button shows the cams.
  NY: { label: '511NY road cams (tap Traffic Cameras)', url: 'https://511ny.org/' },
  VT: { label: 'New England 511 cams', url: 'https://newengland511.org/cctv' },
  ME: { label: 'New England 511 cams', url: 'https://newengland511.org/cctv' },
  QC: { label: 'Québec 511 cams', url: 'https://www.quebec511.info/en/' },
};

// European national avalanche services (EAWS members). Keyed by the country in the resort's town.
export const AVALANCHE: Record<string, { label: string; url: string }> = {
  Switzerland: { label: 'SLF avalanche bulletin', url: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/' },
  Austria: { label: 'Avalanche.report (Tyrol and neighbors)', url: 'https://avalanche.report/' },
  Italy: { label: 'Avalanche bulletins (EAWS map)', url: 'https://www.avalanches.org/' },
};
export const AVALANCHE_DEFAULT = { label: 'Avalanche bulletins (EAWS map)', url: 'https://www.avalanches.org/' };
