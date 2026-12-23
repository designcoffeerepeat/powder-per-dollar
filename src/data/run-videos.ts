// The three best "top to bottom" ski run videos on YouTube for each resort: full runs from the top
// of the mountain to the base, the most watched among titles that name the resort and say "top to
// bottom", preferring different channels. Found by scripts/videos (YouTube search through yt-dlp), and each
// video was checked live and public through YouTube oEmbed in December 2026. Resorts with no such
// video are left out on purpose; their page links to a YouTube search instead.
export interface RunVideo {
  id: string; // YouTube video id
  title: string;
  channel: string;
}

export const RUN_VIDEOS: Record<string, RunVideo[]> = {
  "vail": [
    { id: "RkM2NMkuko0", title: "Skiing Vail Ski Resort Colorado Top to Bottom", channel: "FinerBub" },
    { id: "_4Ud1PR7lsk", title: "Vail top to bottom", channel: "Glenn's Adventurous Life" },
    { id: "LoIs07K_Wbo", title: "Vail + Breck Opening Day Commentary TOP TO BOTTOM!", channel: "Tommie Bennett" },
  ],
  "beaver-creek": [
    { id: "ohhJf-eFqcw", title: "Beaver Creek Summit To Base VIA. Red Buffalo, Cinch, Gold Dust 4K", channel: "Raptor54" },
    { id: "-o0BGbY47rE", title: "Beaver Creek Opening Day Top to Bottom Run", channel: "Johnathan Buckhouse" },
    { id: "cT4N-S7vi30", title: "Beaver Creek Ski Resort Snow Conditions Report | Riding Top to Bottom | Colorado", channel: "Buzz's Boards" },
  ],
  "breckenridge": [
    { id: "yM4MwqDjvVg", title: "Breckenridge Ski Tour: Top to Bottom in 3.8 Miles!", channel: "BreckSnowPro" },
    { id: "eMcQfbmpo_U", title: "Skiing Breckenridge Ski Resort Colorado Top to Bottom", channel: "FinerBub" },
    { id: "1cgIttZ7AHU", title: "Opening Day at Breckenridge Colorado Top to Bottom Run 2016 2017 Ski Season", channel: "Johnathan Buckhouse" },
  ],
  "keystone": [
    { id: "46yf970vyh4", title: "Go Devil, Black Diamond - Keystone - (Top To Bottom)", channel: "Johnathan Buckhouse" },
    { id: "sh9h_yF3WtU", title: "Top to Bottom Schoolmarm! 3.5 miles of Keystone Ski Resort", channel: "Colorado Mallcrawlers" },
    { id: "4o71OQMAV84", title: "Snowboard Commentary Top To Bottom Keystone, Colorado", channel: "Tommie Bennett" },
  ],
  "copper": [
    { id: "efqpLqGOO_w", title: "Copper Mountain Opening Day - (Top to Bottom Run)", channel: "Johnathan Buckhouse" },
    { id: "ZfnZg_d8lEE", title: "COPPER MOUNTAIN | TOP TO BOTTOM COMMENTARY|", channel: "Tommie Bennett" },
    { id: "OPo2tuHRJWc", title: "Copper Mountain Top To Bottom", channel: "Mark Fucinari" },
  ],
  "arapahoe-basin": [
    { id: "owf8BLAu-p8", title: "Arapahoe Basin Opened the Mountain Top - (Snowboarding Top To Bottom)", channel: "Johnathan Buckhouse" },
    { id: "HAKB4FPDDUU", title: "Arapahoe Basin Ski Resort Top To Bottom Run 2021", channel: "Cory Grasser" },
    { id: "oWbnapZHfVQ", title: "beginner skis A-Basin top to bottom", channel: "Searching for Squatchy" },
  ],
  "winter-park": [
    { id: "lNIi3LD8YHQ", title: "Winter Park Opening Day 2019 Ski Season - (Top To Bottom)", channel: "Johnathan Buckhouse" },
    { id: "Rdbj6u6m9c4", title: "Skiing Mary Jane Top to Bottom at Winter Park Ski Resort Colorado", channel: "FinerBub" },
    { id: "syf1Y3WyyM4", title: "Winter Park, CO Top to Bottom Run", channel: "Greg Snow" },
  ],
  "steamboat": [
    { id: "IDq48gvqscY", title: "Steamboat Springs Snowboarding - GoPro Storm Peak Top to Bottom", channel: "Michael Lim" },
    { id: "OdEqDcpYi-U", title: "Steamboat Opening Day 2019/2020 Ski Season - (Top to Bottom)", channel: "Johnathan Buckhouse" },
    { id: "1vnGIxiO4qk", title: "Steamboat Straight Talk 1/12/10: Gondola top to bottom", channel: "Steamboat Resort" },
  ],
  "aspen-snowmass": [
    { id: "wi-aN7IpZM8", title: "Aspen Mountain, CO - Top to Bottom - 1080p60", channel: "James Beatty" },
    { id: "1sQpjfeG8k4", title: "Aspen Mountain Top to Bottom Run", channel: "Tanner Rubinstein" },
    { id: "nTX3rYnqtYA", title: "Snowmass ski Area \"TOP TO BOTTOM RUN\"", channel: "2Old Farts Powder Skiing Powder Skiing Videos" },
  ],
  "crested-butte": [
    { id: "i0uoOlR3rvk", title: "Crested Butte (ski top to bottom)", channel: "John Dugenske" },
    { id: "712BLmge_6k", title: "Top To Bottom Run | North Face Crested Butte Colorado", channel: "Colorado Camera" },
    { id: "F49X-UR-5aY", title: "Doctor Park in Crested Butte, CO Full Top To Bottom Run", channel: "DILLON LEMARR | GINGER VISION" },
  ],
  "telluride": [
    { id: "Kao7QIP-zuI", title: "Telluride - Top to Bottom", channel: "Andy Lewicky" },
    { id: "TlVqZ0z_dWw", title: "4K Telluride ski area top to bottom", channel: "Garrett Simon" },
    { id: "Ro2QUenPvOw", title: "Riding \"The Plunge\" new lift 9 top to bottom West Drain Telluride Ski Resort", channel: "The Dreamologist" },
  ],
  "taos": [
    { id: "PanaMTftxEY", title: "Top to bottom TSV Taos Ski Valley, March 2019, Kachina Peak, steep skiing by Don France", channel: "Don France - The Rocky Mountain Elk & Deer Watch" },
    { id: "C7aWrQJNglM", title: "Taos Ski Valley- Top to Bottom (Lift 2 to Base) feat. Blitz", channel: "Taos Skiers20" },
    { id: "dkmFoYNR-cg", title: "Taos Ski Valley 3/7/2021 Kachina Peak lift, bottom to top to bottom.", channel: "Jasper Wiggins" },
  ],
  "alta": [
    { id: "mzJFH0nsR0w", title: "Alta, UT - Alf's High Rustler, top to bottom from the top of Collins.", channel: "ryguy" },
    { id: "QmVf4U3iUqc", title: "Wildcat (Kitty) Alta Utah. Top to Bottom", channel: "Henry ZakowSki" },
    { id: "rcGAiNYX3l0", title: "Poaching Alta Top-To-Bottom - Snowboarding the SKI ONLY resort", channel: "Bored Progression" },
  ],
  "snowbird": [
    { id: "H7rS2-l5GpE", title: "Snowbird Tram top to bottom - Baby Thor (Eric) Rockin' Gad Valley", channel: "robthoreson19" },
    { id: "ZxO18lkpjqA", title: "Top-to-Bottom SKIING at SNOWBIRD OPENING DAY!", channel: "Lucas Catania" },
    { id: "gRAStU20fe4", title: "Snowboarding Top To Bottom - Snowbird Resort Utah Dec 2024", channel: "Bored Progression" },
  ],
  "brighton": [
    { id: "l_nYaE8s_24", title: "TOP-TO-BOTTOM Follow-Cam from Brighton's HIGHEST Point - RAW AUDIO", channel: "Bored Progression" },
    { id: "odH4uLl9Svs", title: "Skiing Milly Top to Bottom at Brighton Ski Resort Utah", channel: "FinerBub" },
    { id: "vmyrxNkmSQ4", title: "Snowboarding at Brighton Utah : Top to Bottom (CLAYTON PEAK)", channel: "SNOWBOARDING with Dussi" },
  ],
  "solitude": [
    { id: "lriZXfuSKHo", title: "TOP-TO-BOTTOM Follow-Cam - Honeycomb Canyon Solitude - RAW AUDIO", channel: "Bored Progression" },
    { id: "ujmQbQdvsqc", title: "Solitude - Dynamite (Top to Bottom Run)", channel: "Beyond the Lodge" },
    { id: "ujDvXF48oYY", title: "🟦 Brighton to Solitude, SolBright, Top to Bottom", channel: "Jon Dang" },
  ],
  "park-city": [
    { id: "hPFTA_bDjwI", title: "2 Feet of Powder Skiing in the Canyons, Park City [Epic Top to Bottom in Knee Deep Powder]", channel: "Greg Karelitz (Scale Operator)" },
    { id: "pIj-Ys3N65c", title: "Park City: Jupiter top to bottom", channel: "conradmward" },
    { id: "YN6mbr8IZrU", title: "Park City Mountain Resort Skiing - Top To Bottom", channel: "mjmorton82" },
  ],
  "deer-valley": [
    { id: "2GS9KlFmgF0", title: "Deer Valley from TOP to BOTTOM | Homeward Bound | Skiing at DEER VALLEY, UTAH", channel: "Natasha Kolombo" },
    { id: "05NRhAKkTDc", title: "Deer Valley - Top to Bottom POV - Empire", channel: "Trails4Tracy" },
    { id: "N-i-zUBZXWg", title: "Deer Valley Hawkeye Top to Bottom GK2 RK MM 031511", channel: "FOTCHENO4" },
  ],
  "snowbasin": [
    { id: "S4GffsWYM8g", title: "TOP TO BOTTOM Follow Cam - Snowbasin - RAW AUDIO 🎙️ Mic'd Up", channel: "Bored Progression" },
    { id: "9BEoBwrWWgo", title: "Snowbasin - Elk Ridge run top to bottom to Strawberry Lift (3/17/2021)", channel: "Bret C" },
    { id: "WGYr_MYE-ik", title: "Snowbasin Top To Bottom", channel: "Josh Brady" },
  ],
  "jackson-hole": [
    { id: "1XZyf-ePbbI", title: "GoPro | Jackson Hole Top To Bottom | Tim Durtschi", channel: "Powder Magazine" },
    { id: "A_HOz6oQKf0", title: "Jackson Hole Top To Bottom with Cam Fitzpatrick x GoPro HERO7 Black", channel: "Snowboarder Magazine" },
    { id: "LWv9BlGUJf8", title: "Jackson Hole Top To Bottom Run", channel: "Jake Dittus" },
  ],
  "big-sky": [
    { id: "vCWH3TB_BU8", title: "The Ultimate Top to Bottom Run | Big Sky Resort", channel: "Big Sky Resort" },
    { id: "6CuUL0g_BdY", title: "Big Sky - top to bottom", channel: "Ian Fields" },
    { id: "8YZUvS7MjCo", title: "Top to Bottom - Challenger Lift at Big Sky Resort", channel: "Isaac Freeski" },
  ],
  "sun-valley": [
    { id: "FyKP1sB4L-0", title: "Top-to-bottom ski run at Sun Valley Resort", channel: "Idaho Statesman" },
    { id: "ixbq0ZeePxc", title: "Sun Valley Bald Mountain | Top-to-Bottom Ski Run - College to River Run (4K)", channel: "Next Outdoor Adventures" },
    { id: "jSO87bzZe7g", title: "Sun Valley Top to Bottom", channel: "Joe Nugent" },
  ],
  "brundage": [
    { id: "qeEnohR7DI4", title: "Top to bottom Hidden Valley - Brundage", channel: "cody sprinkle" },
  ],
  "palisades-tahoe": [
    { id: "Aa-gWC0vBRE", title: "PALISADES TAHOE | Top to Bottom | California", channel: "SnowStash" },
    { id: "R0MsU3Su6M4", title: "Mountain Run top to bottom at Palisades Tahoe on a sunny Friday December 22, 2023", channel: "Skiing with Pete" },
    { id: "cThu6O39x6k", title: "KT-22 Black Diamond Top to Bottom at Palisades Tahoe", channel: "Outside Office Hours" },
  ],
  "northstar": [
    { id: "embTGS31-nM", title: "Top to Bottom Run at Northstar California", channel: "Johnathan Buckhouse" },
    { id: "ZSHc3Uf9f1E", title: "Northstar OPENING DAY 2022 Top To Bottom Run!", channel: "Casey Willax" },
  ],
  "heavenly": [
    { id: "t59WZ_aJGBE", title: "Skiing Heavenly Top To Bottom POV", channel: "Nick Kyprioti" },
    { id: "gXL3WtQ4-MA", title: "HEAVENLY SKI RESORT | Top to Bottom | Lake Tahoe | California", channel: "SnowStash" },
    { id: "Jze_XjwXcII", title: "Heavenly Lake Tahoe // Top to Bottom", channel: "Fadedkeklol" },
  ],
  "kirkwood": [
    { id: "3yiaxUtXKtI", title: "KIRKWOOD SKI RESORT | Top to Bottom | California", channel: "SnowStash" },
    { id: "-oEzmXBXNWg", title: "Kirkwood Top-to-Bottom: Cornice-Side Wagon Wheel Bowl to The Drain", channel: "PeakRankings" },
    { id: "m_hKEsHLh7w", title: "Snowboarding The Wall top to bottom Kirkwood Mountain Lake Tahoe California Epic Pass guide best hd", channel: "The Dreamologist" },
  ],
  "mammoth": [
    { id: "YZFRdSiRYGY", title: "Average Snowboarder Takes a Top to Bottom Run at Mammoth Mountain", channel: "Nick Logan" },
    { id: "-4WLeK7jQzA", title: "GoPro: Top to Bottom at Mammoth", channel: "GoPro" },
    { id: "QFNHV_BYsfU", title: "One shot top to bottom In Mammoth", channel: "Tim Hollywood" },
  ],
  "bear-mountain": [
    { id: "pisbPX3Hvxw", title: "Taking a Top to Bottom Run at Big Bear Mountain on A Relatively Uncrowded Saturday Morning | RAW", channel: "Nick Logan" },
    { id: "BlAVCFDQIPM", title: "Snowboarding at Snow Summit(Big Bear), CA - Top to Bottom (Summit Run)", channel: "SNOWBOARDING with Dussi" },
    { id: "D0I7YfBdCEE", title: "Bear Mountain opening day | Top to bottom POV run 2024", channel: "Daniel Morello" },
  ],
  "crystal": [
    { id: "6wOLXudPLP4", title: "Crystal Mountain Top to Bottom", channel: "Zach Michelin" },
    { id: "rL5UXKjxNU0", title: "Crystal Mountain: Top to Bottom from Lucky Shot", channel: "Fannyuns" },
    { id: "_O0NHpiSH3I", title: "Crystal Mountain | Green Valley top to bottom", channel: "Soren Jones" },
  ],
  "stevens-pass": [
    { id: "6F3cAFWPWP4", title: "Skiing Powder First Run on Kehr's Chair at Stevens Pass - Top to Bottom Tuesday #1, 12-10-2022", channel: "Ski-Bike-Surf Dad" },
    { id: "Mcyy9BZYXmU", title: "Stevens Pass Skyline Top to Bottom 1:30", channel: "Sean Sanderson" },
    { id: "f8xnbo9FhDw", title: "2023-01-07-Stevens Pass-Snowboarding Jupiter Express Chair Top to Bottom (Glades)", channel: "dizgotti" },
  ],
  "mission-ridge": [
    { id: "qA5IUZjjm8E", title: "Mission Ridge Skiing | Fast Closing Run from Summit to Base | Nov 28, 2026", channel: "Seattle Diver & Skier" },
    { id: "bWho3vLPgRs", title: "Top to bottom run at Mission Ridge", channel: "T90Lizzle" },
    { id: "9I5IO7JC5Xs", title: "Mission Ridge top to bottom", channel: "Matt Zager" },
  ],
  "mt-bachelor": [
    { id: "kfpxXQHMoQ8", title: "Skiing Mt Bachelor - Top to bottom - January 3, 2023 HD 1080p", channel: "Peter Hyland" },
    { id: "v2sTYTswRfQ", title: "Mt. Bachelor Top to Bottom Skiing", channel: "Ted \"Fritz\" Friedli" },
    { id: "3RRjRuDuWXE", title: "Mt Bachelor, top to bottom, east to west with Brad", channel: "roy Hill" },
  ],
  "whistler": [
    { id: "Gkjtsyr-lHA", title: "Skiing Whistler : Whistler Top to Bottom via All Green Runs | 4K Visual Journey", channel: "Nature Thrills BC" },
    { id: "w_JfBReTi4c", title: "WHISTLER BLACKCOMB TOP TO BOTTOM POV 2K 2019", channel: "SnowPOV" },
    { id: "S5g00z4_8QI", title: "Whistler-Blackcomb | Peak to Creek (Top to Bottom run on Whistler Mountain)", channel: "Soren Jones" },
  ],
  "revelstoke": [
    { id: "g6HQiSu5inU", title: "4K Revelstoke | Kill The Banker | Top To Bottom", channel: "Wraaaf" },
    { id: "e1BXaAaeTMU", title: "Revelstoke 2012 Top to Bottom", channel: "jimzcarter1" },
    { id: "ukglqE3weqI", title: "Revelstoke, BC- Pitch Black Top to Bottom 2012", channel: "Roger Brubaker" },
  ],
  "banff-sunshine": [
    { id: "n76XOrJzX-A", title: "BANFF SUNSHINE Ski Resort: Top to Bottom 4K", channel: "Adventures Out Here" },
    { id: "XHZBZr0WHx0", title: "Standish - Sunshine Village - Top to Bottom", channel: "Danielle Skis" },
    { id: "3hmri9gE-xo", title: "Sunshine Banff Skiing | BEST Blue Run?! Top-to-Bottom 4K", channel: "Jackson Huang Skiing" },
  ],
  "lake-louise": [
    { id: "TQuk3JscSNA", title: "Summit to Base | Lake Louise Ski Resort", channel: "The Asphalt Skier" },
    { id: "ZkdB5mYAIjI", title: "Lake Louise Top to Bottom", channel: "Harry Morris" },
    { id: "TJy_3oY_694", title: "Lake Louise - Front Side - Top to Bottom", channel: "Danielle Skis" },
  ],
  "big-white": [
    { id: "RHlyUNmDOrA", title: "Big White Top to Bottom (sort of....) - Feb 2026 - 4K", channel: "C R" },
    { id: "MBwOIsRetM0", title: "Big White Top to Bottom Snowboarding GoPro", channel: "Christian Friedrich" },
    { id: "HsQ9fRQ3G2I", title: "Big White - Exhibition Top To Bottom", channel: "Colton Bartholomew" },
  ],
  "stowe": [
    { id: "CCQtbuyD8rA", title: "Stowe, Vermont - Top to bottom run 4K 2021/2022", channel: "Pure Flow State" },
    { id: "SuIBo2boybE", title: "Skiing Stowe, VT, Mansfield Gondola - Top to Bottom", channel: "Generation Snow" },
    { id: "aHHPWp7nG7Q", title: "Stowe Mountain Resort Top to Bottom 12/21/2022", channel: "MARTYN WANG" },
  ],
  "sugarbush": [
    { id: "_rhUsNVzPXo", title: "Sugarbush Resort Top to Bottom 12/22/2022", channel: "MARTYN WANG" },
    { id: "mHNiNW2YVpY", title: "Sugarbush, VT - ◊◊ FIS Top-to-Bottom (3-29-23) [4K]", channel: "Bram" },
    { id: "0G8jXbierkM", title: "Jester Top to Bottom Sugarbush VT 2022", channel: "Mitch Vanzuilen" },
  ],
  "killington": [
    { id: "4Ve92wurLlo", title: "Top To Bottom at Killington's Peak to Creek", channel: "aMPao" },
    { id: "1ri_lW6UaQQ", title: "Skiing Killington, VT Top to Bottom - Longest Possible Route", channel: "Generation Snow" },
    { id: "VAv-SDnO36s", title: "#Skiing from #Killington mtn from Top to Bottom", channel: "iTrubin" },
  ],
  "stratton": [
    { id: "sJx1Jb4deYQ", title: "Stratton Mountain Top to Bottom - Via Upper Kidderbrook", channel: "Generation Snow" },
    { id: "hdR_OTAOPy4", title: "Stratton Mountain - Black Bear to Downeaster (Top to Bottom Run)", channel: "Beyond the Lodge" },
    { id: "J54YMtFfuEQ", title: "Stratton Mountain, Vermont, Top To Bottom Run (GoPro MAX)", channel: "BK Filmhouse" },
  ],
  "jay-peak": [
    { id: "a1uJaXBaHlo", title: "Jay Peak, VT - 🟦 Ullr's Dream Top-to-Bottom (3-28-23) [4K]", channel: "Bram" },
    { id: "monmusvFltk", title: "Jay Peak Top to Bottom via Vermonter - Jay Peak 2/3/2024", channel: "Mitch Vanzuilen" },
    { id: "Mc9MQ469x68", title: "JAY PEAK : NORTHWAY top to bottom", channel: "EricJohn" },
  ],
  "bolton-valley": [
    { id: "FZDQdzBvg78", title: "Bolton Valley - Vista Top to Bottom - Vista Glades - Sherman's Pass - Enchanted Forest - Indy Pass", channel: "Adirondack Adventures" },
    { id: "4e8qmkB4x74", title: "top to bottom bolton valley in 3 min with coyote/camo guy", channel: "andymac419" },
    { id: "bF2dwTjVfNA", title: "Bolton Valley Resort Top to Bottom 12/26/2022", channel: "MARTYN WANG" },
  ],
  "sunday-river": [
    { id: "Q5g4_SVblyk", title: "Top to bottom run at Sunday River, Maine on Nov. 28, 2010 (to the tune of Unbreakable by Danzig)", channel: "nlavertue" },
    { id: "cwXkV6uXDfI", title: "Sunday River - Jordan Bowl to White Cap (Top to Bottom)", channel: "Tucker" },
    { id: "baNgIL290mk", title: "Sunday River Resort Top to Bottom 01/04/2023", channel: "MARTYN WANG" },
  ],
  "sugarloaf": [
    { id: "Fa2zTdEZgjo", title: "Sugarloaf - Tote Road (Top to Bottom Run)", channel: "Beyond the Lodge" },
    { id: "ej1JjGKWIkI", title: "Snowboarding Sugarloaf, Maine:Top to Bottom GoPro Helmet Cam", channel: "Gulf Coast Diver" },
    { id: "9U_AgThfFAI", title: "Sugarloaf Top to Bottom - November 20th, 2023", channel: "Tucker" },
  ],
  "hunter": [
    { id: "G3tCPEM_bwg", title: "Skiing HUNTER MOUNTAIN, NY - Top To Bottom via Belt Parkway", channel: "Generation Snow" },
    { id: "4eLNsS8U9oM", title: "Hunter Mountain - Belt Parkway (Top to Bottom Run) [Easiest Way Down]", channel: "Beyond the Lodge" },
    { id: "NRtAPMwiB7s", title: "Fastest Hunter Mountain Top To Bottom Snowboarding Run 2019 - GoPro Hero 8 Hypersmooth", channel: "Kwesi Ray" },
  ],
  "tremblant": [
    { id: "P-ydLr8aayo", title: "Mont Tremblant Top to Bottom on Longest Blue Run", channel: "Good Trails" },
    { id: "jjNSJZzNQkU", title: "Mt. Tremblant, Skiing Nansen top to bottom. Long & Easy Green Run.", channel: "Skiers3" },
    { id: "gQO52-HJI_g", title: "SNOWBOARDING TOP TO BOTTOM | MONT-TREMBLANT | EZRIDE-4", channel: "Ezzeldin Ayada" },
  ],
  "chamonix": [
    { id: "pEJmf8NXFh4", title: "Skiing the CLASSIC Vallee Blanche - CHAMONIX | Top to bottom filmed in real time Non-stop!", channel: "ChamonixSkiBum" },
    { id: "hl5ljIZPHSs", title: "Top to Bottom Full Run | Le Tour, Chamonix", channel: "Canyon Adventures" },
    { id: "bAXk_iU8EXg", title: "Skiing Brévent Top to Bottom | Chamonix Mont-Blanc", channel: "Wraaaf" },
  ],
  "val-disere": [
    { id: "OjcTsh386YI", title: "The longest run in Val d'Isere Tignes: Grande Motte glacier to Val Claret village (top to bottom).", channel: "Ivo Koimecs" },
    { id: "MoIRsP4EiZc", title: "[4K] Skiing Val d'Isère, Santons & Fontaine Froide (Red) Full Top to Bottom, France, GoPro HERO11", channel: "Chasing Snow" },
    { id: "oIKQnVohQlU", title: "Tignes | Glacier Top to Bottom | VAL D'ISÈRE to Tignes | Snowboard", channel: "Memories of Snow" },
  ],
  "tignes": [
    { id: "OjcTsh386YI", title: "The longest run in Val d'Isere Tignes: Grande Motte glacier to Val Claret village (top to bottom).", channel: "Ivo Koimecs" },
    { id: "oIKQnVohQlU", title: "Tignes | Glacier Top to Bottom | VAL D'ISÈRE to Tignes | Snowboard", channel: "Memories of Snow" },
    { id: "h5DXO4yhzu8", title: "Johan Clarey (Trolles), Tignes - Top to Bottom", channel: "Billock Dot Com" },
  ],
  "courchevel": [
    { id: "5WFTOKO__p4", title: "SIDE OF SEA - Epic Top to Bottom in Courchevel by Clément Picart", channel: "Scott Sports" },
    { id: "3bg-jnbnRbo", title: "Courchevel top to bottom in Feb 2023 from Saulire (2700m) to Courchevel Village (1550m)", channel: "SDMR" },
    { id: "KYTJXBFa-vA", title: "[4K] Skiing Courchevel Les3Vallées, Saulire to Le-Praz - Long Top to Bottom, France, GoPro HERO11", channel: "Chasing Snow" },
  ],
  "meribel": [
    { id: "8CtqecnzvfQ", title: "Meribel top to bottom 2022", channel: "Gavin Beverley" },
    { id: "g7wcORtjnEA", title: "[4k] Méribel POV run top to bottom - Les 3 Vallées France", channel: "theflatliner" },
    { id: "L6G1W-F08oA", title: "ALTITUDE // NYE Resolutions + top-to-bottom Méribel East ski run!", channel: "KingDepiction" },
  ],
  "val-thorens": [
    { id: "0K4nZ_gdYXc", title: "[4K] Skiing Val Thorens Les3Vallées, Moraine to Moutière Top to Bottom Loop, France, GoPro HERO11", channel: "Chasing Snow" },
    { id: "jPY39rOMaCw", title: "[4K] Skiing Val Thorens Les3Vallées, Col de l'audzin to Boismint Top to Bottom, France, GoPro HERO11", channel: "Chasing Snow" },
    { id: "hGcuZnaHCBo", title: "Top To Bottom à Val Thorens", channel: "Yann Girard" },
  ],
  "les-arcs": [
    { id: "y0AFVl6wRq4", title: "Les Arcs Top to Bottom: Aiguille Rouge to Villaroger", channel: "Adventures Out Here" },
    { id: "P0GWf4QPSxI", title: "Les Arcs | Top to bottom 10km | Snowboard", channel: "Memories of Snow" },
    { id: "ucRjKxhcOCs", title: "Ski Freeride Les Arcs - Couloir de Valdez Aiguille Rouge (3226m) Top to Bottom", channel: "J - L" },
  ],
  "la-plagne": [
    { id: "dkpz6yb4ulE", title: "La Plagne Top to Bottom: Roche de Mio to Champagny via Levasset & Les Bois 4K", channel: "Adventures Out Here" },
    { id: "QVItUxyF5MI", title: "[4K] Skiing La Plagne, Glacier Run - Most Insane Top to Bottom Ever! Paradiski France, GoPro HERO13", channel: "Chasing Snow" },
    { id: "b7BubYt5cco", title: "Paradiski Ski Guide: La Plagne, Plagne Bellecote, Arpette (blue run, top to bottom).", channel: "Ivo Koimecs" },
  ],
  "alpe-dhuez": [
    { id: "SvQBTex8e9k", title: "[4K] Skiing Alpe d'Huez, Dreaded Le Tunnel - Full Top to Bottom, France, GoPro HERO13", channel: "Chasing Snow" },
    { id: "qMvrE7yMyoI", title: "Piste Powder and Ice | Top to Bottom in Alpe d'Huez | Osmo Action 3 | 4k", channel: "Malcolm Moore" },
    { id: "IBPqKNA6_i4", title: "Alpe D'Huez - Le Signal skied from Top to Bottom", channel: "George Mackley" },
  ],
  "les-2-alpes": [
    { id: "BmtKfUIsAHw", title: "Les Deux Alpes - Top to bottom - Skiing 100 km/h!! - Over 2000 Meters Vertical Descent", channel: "Alex wrigglesworth" },
    { id: "FoOV0AXGsUc", title: "Les Deux Alpes top to bottom 3400 to 1300", channel: "Wicked Angle" },
    { id: "NaINJ-ZiTaY", title: "Les Deux Alpes - Top to Bottom 1080 60 FPS - Stabilized", channel: "Alexandru Comsa" },
  ],
  "avoriaz": [
    { id: "CupPGPEz8WI", title: "The Stash Avoriaz | Top to Bottom (Full Run)", channel: "ski archive" },
    { id: "-VpQGXq6FJI", title: "Snowboarding Top to Bottom of Avoriaz France", channel: "Misfits Snowboarding" },
  ],
  "serre-chevalier": [
    { id: "EZa9R1WoDrg", title: "Serre Chevalier - Briancon area | 4k | Top to Bottom all open ski slopes for season opening", channel: "Dragan Nikolic" },
    { id: "t5MWBJq1PcM", title: "Cucumelle/Serre Chevalier - Top to Bottom 60 FPS - Stabilized", channel: "Alexandru Comsa" },
    { id: "LbQluqfF4-E", title: "Top to Bottom in Serre Chevalier. By HLMBM.", channel: "Side Lakers" },
  ],
  "zermatt": [
    { id: "AF3IVemQP0o", title: "[4K] Skiing Zermatt, 14.5 km World's Longest Top to Bottom - Klein Matterhorn, Schweiz, GoPro HERO13", channel: "Chasing Snow" },
    { id: "DmAS9TTcH1A", title: "Zermatt Glacier Days: Top To Bottom", channel: "LINE Skis" },
    { id: "yQec-wFyf4M", title: "Zermatt, Gornergrat Top to Bottom", channel: "shoneyman" },
  ],
  "verbier": [
    { id: "NLG_Bhamo-8", title: "Verbier Ski Route Chassoure to Tortin (top to bottom GoPro Ski) SFS", channel: "Nicolas Deckert (Nico Decks FS)" },
    { id: "Fqp39CK8ips", title: "[4K] Skiing Verbier 4Vallées, 10km Easiest Top to Bottom to Médran, Valais Switzerland, GoPro HERO11", channel: "Chasing Snow" },
    { id: "BsG64mJ-QAc", title: "Skiing Verbier - Tortin, fresh snow, top to bottom.", channel: "Nik Hazell" },
  ],
  "st-moritz": [
    { id: "v2H43TqSaew", title: "Top to bottom Corvatsch, Nira Alpina, St. Moritz", channel: "Edward Toogood" },
    { id: "zgF1zzalVsI", title: "Olympia Trail St Moritz Top to Bottom", channel: "Angelo Molteni" },
    { id: "drHPf3QQc_g", title: "ST MORITZ TOP TO BOTTOM", channel: "Silver Snowboarder" },
  ],
  "davos-klosters": [
    { id: "HdcmnSemNAY", title: "davos ski top to bottom", channel: "StorytellerEmily" },
    { id: "42_5DLo-DZo", title: "Skiing Davos Top To Bottom 1km Descent", channel: "vSuperb Travel" },
    { id: "BHQ5JjbnWx8", title: "2015 Klosters top to bottom", channel: "Chris Wilson" },
  ],
  "laax": [
    { id: "DN-6v7feBu8", title: "Laax - Nagens (2127M) to Films (1100M) | Top to bottom", channel: "Snowboarder HK Man" },
  ],
  "andermatt": [
    { id: "jUgT0C7lJlg", title: "Andermatt pre-season top to bottom run | Top to bottom", channel: "Snowboarder HK Man" },
    { id: "_siVWV1bqWY", title: "Andermatt ski resort, Gemstock from top to bottom", channel: "Don Wilson" },
    { id: "wSPMr7uuptY", title: "Andermatt Gemsstock // Top to bottom via Gurschen - Gletscher (1500m in 9 minutes)", channel: "Alpine Drift" },
  ],
  "crans-montana": [
    { id: "tME7aBL17Us", title: "[4K] Skiing Crans-Montana, Black Col du Pochet Full Top to Bottom, Valais Switzerland, GoPro HERO10", channel: "Chasing Snow" },
    { id: "ps6uczuw00U", title: "[4K] Skiing Crans-Montana, Plaine Morte Kandahar Full Top to Bottom, Valais Switzerland GoPro HERO10", channel: "Chasing Snow" },
    { id: "Lr2lJOjNOy4", title: "[4K] Skiing Crans-Montana, Bellalui via Amoureux Top to Bottom, Valais Switzerland, GoPro HERO10", channel: "Chasing Snow" },
  ],
  "saas-fee": [
    { id: "kB-p3ezDXHg", title: "[4K] Skiing Saas-Fee, New Metro Alpin - 8.8 km Full Glacier Top to Bottom, Switzerland, GoPro HERO13", channel: "Chasing Snow" },
    { id: "y76kZFP0N5M", title: "Saas-Fee 7 Minutes 38 Seconds Over 1,500 Vertical Metres Top to Bottom 6.12.2019", channel: "Alain Brouillaud" },
    { id: "IWTUiJBWi40", title: "Skiing Saas-Fee (Switzerland) Top to Bottom FPV", channel: "The Alpine Traveler" },
  ],
  "engelberg": [
    { id: "bqhNS-_nndA", title: "Steinberg Titlis - from top to bottom", channel: "Christian Berner" },
  ],
  "grindelwald": [
    { id: "TpfL0cyrGRI", title: "[4K] Skiing Grindelwald, Scenic 9 km Top to Bottom via Red 21, Jungfrau Switzerland, GoPro HERO13", channel: "Chasing Snow" },
    { id: "lkK5jkV9iWY", title: "Piste 3 red (top to bottom), Grindelwald-Wengen, Switzerland", channel: "skiflicks.com" },
    { id: "_qEryNsWIfM", title: "Top to bottom Männlichen to Grund. Wengen Skiing winter 2021", channel: "DHO Wengen" },
  ],
  "st-anton": [
    { id: "qgpnLWTTqc8", title: "[4K] Skiing St. Anton am Arlberg, Valluga I 2650m Full Top to Bottom Back to Stuben, GoPro HERO11", channel: "Chasing Snow" },
    { id: "EiZZktPY-hc", title: "[4K] Skiing St. Anton am Arlberg, Top to Bottom from Alpe Rauz Pistes 50 52 55 57 78, GoPro HERO11", channel: "Chasing Snow" },
    { id: "5MRJQ8Mi0EE", title: "[4K] Skiing St. Anton am Arlberg, Blue Route Top to Bottom From Kapall Pistes 43 31 27, GoPro HERO11", channel: "Chasing Snow" },
  ],
  "lech-zurs": [
    { id: "pJkL4lwJ3KA", title: "Ski Arlberg Austria / ski run 201 Schlegelkopf - Rudalpe - Lech, from top to bottom", channel: "skicrown" },
    { id: "v_Z8ioSGvFM", title: "Zurs top to bottom non-stop", channel: "Chris Wilson" },
  ],
  "ischgl": [
    { id: "9DQ8iJdoBEw", title: "[4K] Skiing Ischgl, 10km Continuous Top to Bottom From Palinkopf 2864m, Austria, GoPro HERO11", channel: "Chasing Snow" },
    { id: "E7Kdjjd38WU", title: "[4K] Skiing Ischgl, Skiing Top to Bottom starting at Palinkopf 2864m, Austria, GoPro HERO11", channel: "Chasing Snow" },
    { id: "KYE7s7roOVw", title: "[4K] Skiing Ischgl, Longest!? 10 km Top to Bottom - Palinkopf, Silvretta Arena Austria, GoPro HERO13", channel: "Chasing Snow" },
  ],
  "kitzbuhel": [
    { id: "Ox3aousGmxY", title: "[4K] Skiing Kitzbühel KitzSki, Entire Blue Piste 25 Fleck Full Top to Bottom, Austria, GoPro HERO11", channel: "Chasing Snow" },
    { id: "Lf24Kr8nqRc", title: "Skiing in Kitzbühel, Austria - Kirchberg Top to Bottom to Maierlbahn - 4K with GoPro Hero11", channel: "Ege Geçyatan" },
    { id: "MNv8nwXnyk4", title: "[4K] Skiing Kitzbühel KitzSki, 3S-Bahn to Pengelstein Top to Bottom, Austria, GoPro HERO11", channel: "Chasing Snow" },
  ],
  "solden": [
    { id: "0W-PCnaipzQ", title: "[4K] Skiing Sölden, Incredible 11.7 km Glacier Top to Bottom - Austria's Longest, GoPro HERO13", channel: "Chasing Snow" },
    { id: "CErusldB7K0", title: "Solden- From top to bottom 2020 Gopro Hero 5", channel: "Dominik Melo" },
    { id: "jGqDhU4vRO8", title: "Solden LONGEST RUN 12km Top To Bottom | Piste 33, 30, 7, 9 | Snowboard", channel: "Memories of Snow" },
  ],
  "obergurgl": [
    { id: "D_Hwyj1NGsM", title: "Obergurgl Top to Bottom", channel: "Stewart Rolfe" },
    { id: "G7wbiJFxc1I", title: "Obergurgl top to bottom (skiing)(austria)", channel: "cammyammy" },
    { id: "hZCVCxnbiJk", title: "Obergurgl Skiing Top to Bottom April 2022", channel: "The Cycling Giraffe | 6'8 Cyclist" },
  ],
  "mayrhofen": [
    { id: "gI87l7HuNEs", title: "Ahornbahn, Mayrhofen - Skiing Top to Bottom", channel: "Mark Burley" },
    { id: "zHLF0ZrUNdE", title: "Skiing Top to Bottom in Zillertal Arena, Austria - Zell am Ziller Valley Run - 4K with GoPro Hero 11", channel: "Ege Geçyatan" },
    { id: "LtK9exGnY-0", title: "Mayrhofen, Austria: Ahorn Mountain Top to Bottom Run", channel: "SnowStash" },
  ],
  "saalbach": [
    { id: "5IgKbgFKoqs", title: "[4K] Skiing Hinterglemm, Top to Bottom - Spieleck & Zwölferkogel, Saalbach Austria, GoPro HERO13", channel: "Chasing Snow" },
    { id: "E88TqnC06_I", title: "Saalbach Hinterglemm Austria / ski run 30 - Familienabfahrt, from top to bottom", channel: "skicrown" },
    { id: "9meWWgnHxt0", title: "[4K] Skiing Saalbach, Epic Top to Bottom - Pistes 122 123 & 124, Glemmtal Austria, GoPro HERO13", channel: "Chasing Snow" },
  ],
  "kaprun": [
    { id: "o9KuzJaUnlk", title: "Zell am See, EPIC RUN! Top to bottom", channel: "SamRoubaix _" },
    { id: "RxLDeK0oPAw", title: "Zell am See - BRILLIANT NON STOP Ski run | Top to Bottom", channel: "The Edge S&C (The Edge Strength)" },
    { id: "vaO-lXmvYy0", title: "Top to Bottom Piste blue 1,2 and 3a Red 4 Zell am See ski", channel: "Remco van Leeuwen" },
  ],
  "pitztal": [
    { id: "c9-kbt60-pw", title: "Pitztal Top to Bottom秘密路线大公开，小雪崩，Wildspitze奥地利最高滑雪场，滑雪攻略Vlog", channel: "楚格山里人" },
    { id: "fZX-OVjTBJo", title: "Pitztal Gletscher Top to Bottom Snowboard, Wildspitze Lift. 3440m 单板滑雪，奥地利最高冰川滑雪场", channel: "楚格山里人" },
  ],
  "montafon": [
    { id: "TCKyqyJL1pQ", title: "Silvretta Montafon / #2 of TOP 10 longest ski runs in Austria - Schruns 12 km, from top to bottom", channel: "skicrown" },
    { id: "GyPPjOZzR_c", title: "Silvretta Montafon Austria / ski run 21 - St. Gallenkirch , from top to bottom", channel: "skicrown" },
    { id: "tSaccJBzvrs", title: "Silvretta Montafon Austria / ski run 50, Schruns - Gaschurn, from top to bottom", channel: "skicrown" },
  ],
  "garmisch": [
    { id: "LjENHf3DWpY", title: "Zugspitze Top to Bottom", channel: "Andy Penn" },
    { id: "VdohPvmqPJA", title: "1350m Top to Bottom | Garmisch Partenkirchen | Germany", channel: "SnowStash" },
  ],
  "cortina": [
    { id: "PkvzsyEQYAI", title: "Cortina d'Ampezzo Italy / ski run 2 Falzarego - Lagazuoi, from top to bottom", channel: "skicrown" },
    { id: "nz552UXRUog", title: "Cortina ďAmpezzo / #6 of TOP 10 black ski runs in Italy -51 Forcella Rossa, from top to bottom", channel: "skicrown" },
    { id: "HeQ0Q7BSup8", title: "Skiing top to bottom Cortina March 2019", channel: "George Mackley" },
  ],
  "val-gardena": [
    { id: "rUIyf3OoOH4", title: "Val Gardena Italy / ski run Ciampinoi 4, Selva Wolkenstein - from top to bottom", channel: "skicrown" },
    { id: "xV2LNA0UzEs", title: "Val Gardena Italy / ski run Piz Sella 5, from top to bottom", channel: "skicrown" },
    { id: "ftvI-iONdFA", title: "Val Gardena Italy / ski run Saslong B - St. Christina, from top to bottom", channel: "skicrown" },
  ],
  "alta-badia": [
    { id: "CCpi702yKjE", title: "Alta Badia Italy / ski run 45a+45 - Variante Col Pradat + Colfosco 2, from top to bottom", channel: "skicrown" },
    { id: "MV17isGqDks", title: "Alta Badia Corvara Italy / ski run 1 - Boé, from top to bottom", channel: "skicrown" },
    { id: "r_lwIIj50Io", title: "Skiing Top To Bottom From Dantercepies To Colfosco, Alta Badia, 13th March 2023", channel: "Today's New Ride" },
  ],
  "madonna-di-campiglio": [
    { id: "b1XtuNr3IKg", title: "Skiing 7km Top to Bottom in Madonna di Campiglio via Pistes 60 and 66", channel: "Ivo Koimecs" },
    { id: "CKlrnDz0yVA", title: "Madonna di Campiglio Italy / ski run 45 Genziana, from top to bottom", channel: "skicrown" },
    { id: "OFHXI0Y_0AU", title: "Top to Bottom, Skiing in Folgarida Marilleva - Skiarea MADONNA DI CAMPIGLIO pov HD", channel: "Promescaiol Outdoor Adventure Life" },
  ],
  "cervinia": [
    { id: "qiMcftT1MPU", title: "[4K] Skiing Cervinia, Epic 3481m Elevation - 7.3 km Top to Bottom, Aosta Valley Italy, GoPro HERO13", channel: "Chasing Snow" },
    { id: "jlWkBc5ba_I", title: "Matterhorn Glacier Paradise (3883m) to Cervinia (2050m) | Top to bottom | Ski Progress", channel: "My ski diary" },
    { id: "iiDpWp4-VxM", title: "Ventina top to bottom - 7.7km slope Cervinia", channel: "tobitobi" },
  ],
  "courmayeur": [
    { id: "eB_AZw8qiMY", title: "[4K] Skiing Courmayeur, Majestic Mont Blanc - Full Top to Bottom, Aosta Valley Italy, GoPro HERO13", channel: "Chasing Snow" },
    { id: "pCDx7lJkUW0", title: "Courmayeur Italy - Dolonne (Home Run) | Full Top to Bottom Ski Run", channel: "DVlogs" },
    { id: "HHrgYPQs8Lg", title: "Courmayeur Youla (21) ski trail Video-Must have top to bottom ski trail (piste) for intermediate", channel: "Next Outdoor Adventures" },
  ],
  "livigno": [
    { id: "tcJxbdaMbbY", title: "Livigno Ski Guide #05: Carosello, Centrale (top to bottom, run #1)", channel: "Ivo Koimecs" },
    { id: "Yeh1AyhJ20E", title: "Livigno Ski Guide: Mottolino, Monte della Neve, Degli Amanti (the longest run, top to bottom)", channel: "Ivo Koimecs" },
    { id: "Af-sIL0OkBk", title: "First open slopes in Livigno. POV - From Top to bottom", channel: "Carosello 3000 - Livigno" },
  ],
  "sestriere": [
    { id: "GtBInABJs9M", title: "Top To Bottom of Sestriere", channel: "rickyent" },
    { id: "JyLfBjgYAjM", title: "Paul and Vez ski from top to bottom of Cit Roc Chair Sestriere 8th March 2022", channel: "Paul Birrell OutdoorsOAP" },
  ],
  "grandvalira": [
    { id: "LWBzb-zuBDo", title: "Grandvalira - Gall de Bosc (8km long easy blue run) top to bottom", channel: "Paul Stephenson" },
    { id: "EDZuWpHAgvY", title: "Grandvalira Pas De La Casa - Grau Roig Top to Bottom Ski Run Down Cami", channel: "DVlogs" },
    { id: "Dw1ZxVfE8bM", title: "Ski Andorra Grandvilla Gall De Bosc Os Soldeu top to bottom", channel: "Galwayfilmuser" },
  ],
  "baqueira": [
    { id: "sMPRVFu7N2Q", title: "Baqueira: 1000m de desnivel en 5 minutos y 20 segundos", channel: "110% SKI" },
  ],
  "are": [
    { id: "UgsISVpAD2s", title: "Skiing Åre Top to Bottom - 100 KM/H + Crash", channel: "burperaja" },
    { id: "TGcB5bEr0r0", title: "Skiing in Åre, Sweden; Åreskutan (1420m) to Åre Village (389m) from top to bottom", channel: "Resekanal1" },
    { id: "-20XOF5IW_c", title: "Åreskutan top to bottom follow Jacob Wester", channel: "Tomtube" },
  ],
  "hemsedal": [
    { id: "w_aVYLBc2RI", title: "Hemsedal skiing Totten - Lodgen non stop. Top to bottom 810 m vertical drop", channel: "Simen Berg Photography" },
    { id: "8L8MQyNLlaI", title: "Hemsedal skiing from Totten, Top-To-Bottom run", channel: "Resekanal1" },
    { id: "WlOmgC2LsGM", title: "Skiing Hemsedal Top to Bottom Without Stopping", channel: "Oscar Emilian" },
  ],
  "trysil": [
    { id: "oucMTYh7XZ0", title: "Trysil Skiing March 2022 - Ski Runs - Top to Bottom - Red 4, Blue 61, Green 39 into Radisson Blu", channel: "RandM - Ski" },
    { id: "BIHn03pX7wM", title: "Top to bottom - Høgegga Trysil", channel: "Aage Nymark" },
    { id: "HEcEejyShzE", title: "Skiing In Trysil: Spring Skiing Top To Bottom", channel: "SkiTripsEats" },
  ],
  "bansko": [
    { id: "HIwbvNgnvSU", title: "[4K] Skiing Bansko, Stunning 11.7 km Top to Bottom Before the Big Melt, Bulgaria, GoPro Hero11", channel: "Chasing Snow" },
    { id: "4NOo8jm-7TM", title: "Bansko Top to Bottom (Banderitza - Balkaniada - Kolarski - Ski Road) with GoPro Hero 7 Telemetry", channel: "ARKOUDA SKI TEAM" },
    { id: "3nC6ta3q2J8", title: "Bansko 2021: Ski Road Top to Bottom - in 4K", channel: "Bansko Blog" },
  ],
  "jasna": [
    { id: "ZZCgqFAcZG4", title: "Jasna Chopok sever / the longest ski run in Slovakia 1c+11a+5a+5+14 - from top to bottom", channel: "skicrown" },
    { id: "ImOpsbVDEJc", title: "Jasna ski 2024, piste 34c blue (not easy), top to bottom, other side of the mountain", channel: "Freedomizer" },
    { id: "q-hkJTLJyOQ", title: "Chopok / Jasna [1a, 1b, 1, 2b, 13] Top to Bottom North", channel: "SNOWLOG" },
  ],
  "valle-nevado": [
    { id: "WZeVSjHL_WY", title: "SKI CHILE - Valle Nevado Skiing Experience - Full ski ride, from top to bottom", channel: "Snowboard #Shorts" },
    { id: "qkw7tIpHVlo", title: "Andes top to bottom Valle Nevado 23", channel: "Luis Botelho" },
  ],
};
