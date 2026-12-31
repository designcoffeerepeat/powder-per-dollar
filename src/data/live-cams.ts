// Live cam players for the resort pages, by resort id.
//
// Only streams the resort or its lift company runs itself on YouTube, checked Dec 2026: the channel is the
// resort's own, the stream was live, and the owner allows embedding. Not used:
//   - OpenSnow's cams: it blocks framing and its terms do not allow reusing its content.
//   - Resorts that pay for a private player (Brownrice, HD Relay, Roundshot, Ozolio, ipcamlive): nothing says
//     other sites may show those, so their pages keep links only.
//   - Cams about a resort that somebody else runs.
//
// A resort that restarts a stream gives it a new id. scripts/cams.ts checks every cam's still each hour and the
// site hides a cam whose still has not changed for a day; the run's log lists them. Find the new id on the
// resort's YouTube channel under Live.

export interface LiveCam {
  name: string;
  elevationFt?: number;
  /** YouTube video id of the stream. */
  youtubeId: string;
  /** Player address, only where the resort uses another one than YouTube's (Stratton's CamStreamer addresses redirect to YouTube). */
  embed?: string;
  /** The resort uploaded its own picture for this stream, so YouTube has no current still of it: show a plain tile. */
  noStill?: true;
}

export const LIVE_CAMS: Record<string, LiveCam[]> = {
  steamboat: [
    { name: 'Steamboat Square', youtubeId: '2UJDLWcSADk' },
    { name: 'Snow stake', youtubeId: 'Vz_BJ5NJOM0' },
    { name: 'Mid-mountain snow stake', youtubeId: 'lKc9xwndUK4' },
    { name: 'Christie Peak Express and Wild Blue Gondola', youtubeId: 'nfTQNv3jdSQ' },
    { name: 'Steamboat Gondola', youtubeId: 'oKKj_upaoCI' },
    { name: 'Thunderhead Lodge', youtubeId: 'nuCNVEHvrHQ' },
    { name: 'Four Points', youtubeId: 'Zf21nwFUyUs' },
  ],
  'winter-park': [
    { name: 'Base', youtubeId: 'vyWAzJAWv4w' },
    { name: 'Snow stake', youtubeId: 'yj-5Q1vBMaA' },
    { name: 'Lunch Rock', youtubeId: 'HfX4H3MSwXs' },
    { name: 'Snoasis', youtubeId: 'Dt_WhmxV0yE' },
    { name: 'Tubing hill', youtubeId: 'jGS0j-viJmM' },
  ],
  'aspen-snowmass': [
    { name: 'Snowmass snow stake', youtubeId: 'AMDEZi3knhg' },
    { name: 'Aspen Mountain snow stake', youtubeId: 'vcc6yoSu3-U' },
    { name: 'Aspen Highlands snow stake', youtubeId: '2pOYcfnVywE' },
    { name: 'Buttermilk snow stake', youtubeId: 'Qqoo-WvGRoM' },
  ],
  brighton: [
    { name: 'Snow stake', youtubeId: 'Td_TS5-mCSI' },
    { name: 'Top of Crest lift', youtubeId: 'Zv8HYwaXjBg' },
    { name: 'Milly Express', youtubeId: 'N-d3MuOagLg' },
    { name: 'Explorer lift', youtubeId: 'vMwQRjlfqtA' },
    { name: 'Majestic', youtubeId: 'Y4jUF38n3gM' },
    { name: 'Molly Greens', youtubeId: 'uZ24vqOWEkQ' },
    { name: 'Parking lot', youtubeId: '4a-3iEM7bHk', noStill: true },
  ],
  solitude: [
    { name: 'Snow stake', youtubeId: 'lkEM6EC8NVA' },
    { name: 'Honeycomb Canyon', youtubeId: 'ta-4QZbfMXc' },
    { name: 'Powderhorn', youtubeId: 'xNER0JHrqLg' },
    { name: 'Powderhorn II lift line', youtubeId: 'yeoBog_kSzc' },
    { name: 'Sunshine Bowl', youtubeId: 'Lnznapxh2xM' },
    { name: 'Moonbeam lift line', youtubeId: 'NSiItCGabfo' },
    { name: 'Eagle Express lift line', youtubeId: 'oWaG8txpW1c', noStill: true },
    { name: 'Apex Express and Sunrise lift lines', youtubeId: 'l2X9DlRzX54', noStill: true },
    { name: 'Link lift line', youtubeId: 'Yx3QmuKfwjY' },
    { name: 'Moonbeam parking lot', youtubeId: 'k5Lg7GsnMRs' },
  ],
  'deer-valley': [
    { name: 'Park Peak snow stake', youtubeId: 'k8NiVrlQACQ' },
    { name: 'Ontario snow stake', youtubeId: '4vi7EiWba7E' },
    { name: 'Empire Express', youtubeId: 'r8qiPv9XCOM' },
    { name: 'Sultan Express', youtubeId: 'sAjdqw-lzgI' },
    { name: 'Sterling Express', youtubeId: 'iNdfTLilLlU' },
    { name: 'Revelator Express', youtubeId: 'XZjubaPbamE' },
    { name: 'Hoodoo Express', youtubeId: 'RaX_MhXETq4' },
    { name: 'Keetley Point', youtubeId: '0shWeR7Fvpg' },
    { name: 'Silver Lake Lodge', youtubeId: 'uE_ent5rC3Y' },
    { name: 'Snow Park Lodge', youtubeId: 'nJ54gJejVu4' },
  ],
  'big-sky': [
    { name: 'Lone Peak Tram', youtubeId: '6iW7bdSavUo' },
    { name: 'Headwaters snow stake', youtubeId: 'TsG0Utw13bs' },
    { name: 'Andesite snow stake', youtubeId: 'usL8La5W0Fw' },
    { name: 'Everett\'s 8800', youtubeId: 'dMr-Jt_K3Cc' },
    { name: 'Golf course', youtubeId: 'jbp_LHziu3E' },
  ],
  brundage: [
    { name: 'Summit', youtubeId: 'tb1p-VdL774' },
    { name: 'Bear', youtubeId: 'gb4P54taaJ8' },
    { name: 'Centennial Express', youtubeId: 'KQuMkATRbKM' },
  ],
  'palisades-tahoe': [
    { name: 'High Camp', youtubeId: '5RjktR2YRNw' },
    { name: 'Palisades base area', youtubeId: 'f6utX07SR7s' },
    { name: 'Far East top', youtubeId: 'ri_zOU5hpiY' },
    { name: 'Alpine Lodge base area', youtubeId: 'iJ4B0i0tkc0' },
    { name: 'Alpine Chalet', youtubeId: 'QNhljtGY6vs' },
    { name: 'Alpine race course', youtubeId: '6p8tWcMkQQ8' },
  ],
  mammoth: [
    { name: 'Summit', youtubeId: 'awxz_oIlJE0' },
    { name: 'McCoy Station', youtubeId: 'jFK8bVYad0M' },
    { name: 'Main Lodge', youtubeId: 'Q1mIJCvtx-8' },
    { name: 'Main Lodge Woolly', youtubeId: 'AXyxIFY3JaA' },
    { name: 'Unbound Main', youtubeId: 'gelXqzE1Xi0' },
    { name: 'Canyon Lodge', youtubeId: '9--ZgYEZBhk' },
    { name: 'Eagle Lodge', youtubeId: 'BH-9QONvk1A' },
    { name: 'Chair 14 Outpost', youtubeId: 'xaf6OzA-i6M' },
    { name: 'Tamarack', youtubeId: 's_lziIKyUT4' },
  ],
  'bear-mountain': [
    { name: 'Bear Peak', youtubeId: 'WmCvQQ2eZxg' },
    { name: 'Midway, Chair 5', youtubeId: 'Y5CWe7XUszQ' },
    { name: 'Base area', youtubeId: 'f_OUEF4csuo' },
  ],
  'mission-ridge': [
    { name: 'Midway', youtubeId: 'AlJPPPl1yIw' },
    { name: 'Sunspot', youtubeId: '28Vhz4mcM64' },
    { name: 'Mimi', youtubeId: 'TERghSgEi_o' },
  ],
  'mt-bachelor': [
    { name: 'Snow stake', youtubeId: 'ORlXPRywWd4' },
    { name: 'West Village', youtubeId: 'jLeTcNuyjVc' },
    { name: 'Mid Mountain', youtubeId: 'lyN2JG7zowo' },
    { name: 'Cloudchaser', youtubeId: 'gAftCYziGW4' },
    { name: 'Sunrise', youtubeId: 'qWKldmEMpbo' },
  ],
  'banff-sunshine': [
    { name: 'Standish and Strawberry', youtubeId: 'MoqbQfOSTF8', noStill: true },
    { name: 'Goat\'s Eye Express top', youtubeId: '_i6YKfZRtNM', noStill: true },
    { name: 'Sunshine Village', youtubeId: 'fiQYxVCs_1I', noStill: true },
    { name: 'Rock Isle Lake', youtubeId: 'q0V9PZ7wBDE', noStill: true },
  ],
  stratton: [
    { name: 'Summit', elevationFt: 3875, youtubeId: '9E00W9R_Cnc' },
    { name: 'Snow Bowl', elevationFt: 2600, youtubeId: 'ildHe_RG1Mk' },
    { name: 'Mid Mountain', elevationFt: 2575, youtubeId: 'AhcH03HwuH0', embed: 'https://camstreamer.com/embed/6d876e50aed9a9f/S-10051?autoplay=1&mute=1' },
    { name: 'Main Base Lodge', elevationFt: 2124, youtubeId: 'H-_sGi4Sbtk', embed: 'https://camstreamer.com/embed/70ccf46040b5642/S-19241?autoplay=1&mute=1' },
    { name: 'Sun Bowl', youtubeId: 'ATM2utwOLOE' },
    { name: 'Golf Course', youtubeId: 'SqWPtm63rJc', embed: 'https://camstreamer.com/embed/51a3cf116dea6bf/S-61347?autoplay=1&mute=1' },
  ],
  sugarbush: [
    { name: 'Heaven\'s Gate snow stake', youtubeId: 'gWPiruOopeE' },
    { name: 'Allyn\'s Lodge snow stake', youtubeId: '2Kjx9cnxRXA' },
    { name: 'Heaven\'s Gate lift', youtubeId: 'phmhwM0XWDw' },
    { name: 'Heaven\'s Gate view', youtubeId: 'F5m1Ac9ZvKc' },
    { name: 'Allyn\'s Lodge view', youtubeId: 'dR2pY9L3md8' },
    { name: 'Walt\'s view', youtubeId: 'umsLot5kKUc' },
    { name: 'Super Bravo lift', youtubeId: '2QRI0htNYP0' },
    { name: 'Green Mountain Express lift', youtubeId: '-b5pqYeUu4o' },
    { name: 'Gate House plaza', youtubeId: 'jhCh3dsEv-M' },
    { name: 'Mt. Ellen base', youtubeId: 'PtDf8UtNe6Q' },
  ],
  'bolton-valley': [
    { name: 'Vista Peak', youtubeId: 'xWdZHDUHjv8' },
    { name: 'Main base area', youtubeId: 'VX9ANOUYO1k' },
  ],
  'sunday-river': [
    { name: 'Jordan 8', youtubeId: 'AtXgvVaqy88', noStill: true },
    { name: 'Barker 6', youtubeId: 'tgBnokdBRmQ' },
    { name: 'White Cap', youtubeId: 'FIMamQdnyIg' },
    { name: 'Peak Lodge', youtubeId: 'J98tW5YX4Z8' },
  ],
  sugarloaf: [
    { name: 'Snow stake', youtubeId: '6fhCC_0q_as' },
    { name: 'Top of Skyline', youtubeId: '4yNO6-W-n2A' },
    { name: 'Bullwinkle\'s', youtubeId: 'be_gqTEj7CU' },
    { name: 'Narrow Gauge', youtubeId: '3INg_0i89WU' },
    { name: 'The Beach', youtubeId: 'j8VVBhJdyqY' },
  ],
  'les-arcs': [
    { name: 'Arc 2000', youtubeId: 'B0vZX9GnpxI' },
    { name: 'Varet', youtubeId: 'BuB981VNriE' },
    { name: 'Vagère', youtubeId: 'SXXHa5SoAHo' },
  ],
  verbier: [
    { name: 'Médran', youtubeId: 'LVlzqBs0r6g' },
    { name: 'Verbier village', youtubeId: '9ljoXhTxjag' },
  ],
  livigno: [
    { name: 'Carosello 3000', youtubeId: '7pscn21DgL4' },
  ],
  levi: [
    { name: 'Top of Levi', youtubeId: 'eXDCi75TjM8' },
    { name: 'Zero Point', youtubeId: 'LwihxyJ4V20' },
    { name: 'South Point', youtubeId: '89vRm9bb9_c' },
    { name: 'Levi West chairlift', youtubeId: 'jQrqWYe5Cn4' },
    { name: 'Glacier Express lift and slopes', youtubeId: 'Wr9b5aYA4mI' },
    { name: 'Gondola lower station', youtubeId: 'gehi4YiVYdY' },
    { name: 'Lifts 13 and 14', youtubeId: 'hWN0iCg8pDY' },
    { name: 'Village', youtubeId: 'X7tdyNFpp1g' },
  ],
  'valle-nevado': [
    { name: 'Gondola', youtubeId: 'nFhaQUonFJE' },
    { name: 'Hotel Puerta del Sol', youtubeId: 'tmS73xQ4zVc' },
  ],
  'la-parva': [
    { name: 'Sector 3100', youtubeId: '4SjBn7MXbaQ' },
    { name: 'Cima Tórtolas', youtubeId: 'ebY0tHOjaXM' },
    { name: 'Mirador de Fabres', youtubeId: 'fiCZYhj2Ymk' },
    { name: 'Ski school', youtubeId: 'SFWOHB7eJRM' },
    { name: 'Parva Chica', youtubeId: 'j-JjlvLkxAQ' },
    { name: 'Base Alpha', youtubeId: 'oCA59qUdDrE' },
    { name: 'Base Manzanito', youtubeId: '85IzX2kG90o', noStill: true },
    { name: 'Village plaza', youtubeId: 'rV6JR-lvNQk' },
  ],
  'el-colorado': [
    { name: 'Parador', youtubeId: 'FWidaf7LWPY' },
    { name: 'Mirador', youtubeId: 'VjSgejxGFEc' },
    { name: 'Liebre', youtubeId: 'TaTjmsSgCs0' },
  ],
};
