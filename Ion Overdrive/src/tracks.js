// Ion Overdrive: the tracks, and the screen where you pick one.
//  - Each track has its own shape (points the road goes through, in meters), sky, ground and trees
//    (Neon City has buildings instead, and it's night there: see `night` in src/map.js).
//  - The track to race is in the page address (index.html?track=2). Picking a different track reloads the page.
//  - The menu shows every time the page is loaded or refreshed. Its "Levels" button (L) opens the list of all 19 tracks:
//    the first 4, then 15 more levels that get harder (easy 5-9, medium 10-14, hard 15-19).
//  - The menu also has "Host online race" and "Join online race" (see src/online.js).
//  - src/map.js builds whichever track is picked (TRACK).

const TRACKS = [
  {
    name: "Green Valley",
    shortcut: [0.3567, 0.6533, 0.5],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "Grass, round trees and smooth curves.",
    points: [[0, -150], [150, -160], [230, -90], [210, 10], [120, 40], [90, 120], [160, 190], [60, 240], [-90, 210], [-140, 110], [-230, 60], [-220, -80], [-120, -140]],
    sky: 0x9fd0f5, ground: 0x5f9a45, hemiGround: 0x4a6a3a,
    trees: "round", trunk: 0x6a4a2a, leaves: 0x2f7a2e, treeCount: 420,
  },
  {
    name: "Desert Canyon",
    about: "Long and fast, through sand and cactuses.",
    points: [[0, -200], [180, -210], [280, -120], [260, 0], [290, 120], [200, 230], [60, 200], [-20, 110], [-120, 200], [-250, 170], [-290, 40], [-200, -60], [-260, -160], [-140, -220]],
    sky: 0xf4d9a6, ground: 0xd9b778, hemiGround: 0x9a7a4a,
    trees: "cactus", trunk: 0x3f8a3a, leaves: 0x3f8a3a, treeCount: 260,
  },
  {
    name: "Snow Peak",
    shortcut: [0.23, 0.4867, 0.4],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "Short and twisty, in the snow between pine trees.",
    points: [[0, -120], [110, -130], [170, -60], [100, -10], [160, 60], [120, 150], [20, 120], [-30, 180], [-130, 160], [-110, 70], [-180, 20], [-170, -90], [-90, -130]],
    sky: 0xcfdbe6, ground: 0xf0f4f8, hemiGround: 0xb8c4d0,
    trees: "pine", trunk: 0x5a3f28, leaves: 0x1f5a3a, treeCount: 480,
  },
  {
    name: "Neon City",
    about: "A glowing city at night, with neon lights.",
    points: [[0, -160], [140, -160], [185, -120], [185, -30], [110, 10], [105, 95], [185, 135], [180, 205], [120, 235], [-40, 235], [-85, 190], [-85, 100], [-175, 65], [-200, -40], [-160, -120], [-95, -160]],
    sky: 0x070818, ground: 0x080a14, hemiGround: 0x140c26,
    night: true, curbs: [[0.1, 0.9, 1], [1, 0.2, 0.85]],   // (glowing cyan and pink curbs)
    trees: "buildings", treeCount: 240,
  },
  // ---- Levels 5 to 19 (added later): they get harder as they go, with tighter and twistier corners. ----
  {
    name: "Autumn Forest",
    about: "Wide, easy bends between orange trees.",
    points: [[-196,11],[-202,-180],[26,-281],[134,-184],[237,51],[83,279],[-86,246]],
    sky: 0xf2c99a, ground: 0x8a7a3a, hemiGround: 0x6a4a2a,
    trees: "round", trunk: 0x5a3a20, leaves: 0xd8702a, treeCount: 420,
  },
  {
    name: "Sunset Beach",
    about: "A fast loop on the sand, past palm trees.",
    points: [[174,181],[-1,212],[-209,145],[-218,-52],[-148,-204],[73,-249],[202,-86]],
    sky: 0xffb48a, ground: 0xe8d29a, hemiGround: 0xb08a5a,
    trees: "palm", trunk: 0x8a6a40, leaves: 0x3a9a3a, treeCount: 260,
  },
  {
    name: "Cherry Hills",
    about: "Pink blossom trees and a few sharper turns.",
    points: [[-95,132],[-218,14],[-233,-99],[-209,-208],[-37,-197],[171,-77],[272,34],[234,179],[92,185]],
    sky: 0xbfe0ff, ground: 0x7aaa5a, hemiGround: 0x5a7a4a,
    trees: "round", trunk: 0x5a3a30, leaves: 0xf2a0c8, treeCount: 420,
  },
  {
    name: "Ice Lake",
    about: "Around a frozen lake, with icy blue ground.",
    points: [[-160,12],[-159,-152],[-105,-277],[12,-275],[129,-153],[172,76],[101,192],[33,245],[-82,208]],
    sky: 0xd8ecf8, ground: 0xb8dcf0, hemiGround: 0x9ab8d0,
    trees: "pine", trunk: 0x5a3f28, leaves: 0x2a6a5a, treeCount: 380,
  },
  {
    name: "Red Mesa",
    about: "Red rocks and red sand under a hot sky.",
    points: [[-54,149],[-165,99],[-279,-48],[-274,-107],[-144,-190],[7,-206],[93,-151],[249,-27],[256,50],[196,115],[41,188]],
    sky: 0xf8c89a, ground: 0xc0603a, hemiGround: 0x8a3a20,
    trees: "rock", trunk: 0x8a3a20, leaves: 0xa04a2a, treeCount: 300,
  },
  {
    name: "Tropical Island",
    about: "Green grass, palm trees and a bright blue sky.",
    points: [[-127,-16],[-111,-192],[-18,-269],[89,-196],[149,-10],[125,161],[4,244],[-79,157]],
    sky: 0x7fd0ff, ground: 0x5ab04a, hemiGround: 0x3a8a4a,
    trees: "palm", trunk: 0x8a6a40, leaves: 0x2a8a2a, treeCount: 320,
  },
  {
    name: "Midnight Dunes",
    about: "The desert at night, under the stars.",
    points: [[-24,202],[-107,158],[-216,75],[-205,-48],[-188,-141],[-100,-176],[18,-179],[117,-181],[213,-94],[220,-31],[211,46],[152,122],[58,186]],
    sky: 0x0a0c22, ground: 0x2a2440, hemiGround: 0x1a1430,
    night: true, curbs: [[1, 0.6, 0.1], [0.3, 0.5, 1]],   // (glowing orange and blue curbs)
    trees: "cactus", trunk: 0x2a5a3a, leaves: 0x2a5a3a, treeCount: 240,
  },
  {
    name: "Jungle Run",
    about: "Thick dark jungle all around. Watch the bends.",
    points: [[225,121],[110,159],[-14,175],[-204,99],[-175,-7],[-108,-121],[2,-154],[94,-172],[198,-46]],
    sky: 0xa8d8b0, ground: 0x3a7a30, hemiGround: 0x2a5a2a,
    trees: "round", trunk: 0x4a3020, leaves: 0x1a5a1a, treeCount: 620,
  },
  {
    name: "Glacier Pass",
    about: "A long, cold road through the mountains.",
    points: [[-37,236],[-209,189],[-245,97],[-243,-126],[-151,-138],[6,-176],[129,-237],[194,-88],[222,-14],[230,129],[61,164]],
    sky: 0xb8cce0, ground: 0xf4f8fc, hemiGround: 0xb0c0d0,
    trees: "pine", trunk: 0x5a3f28, leaves: 0x1a4a3a, treeCount: 520,
  },
  {
    name: "Volcano Ridge",
    about: "Dark rocks under a red sky. Long and tricky.",
    points: [[-255,133],[-205,-8],[-215,-150],[-140,-246],[46,-220],[113,-218],[215,-91],[257,62],[220,214],[119,182],[-30,242],[-139,228]],
    sky: 0xc05a3a, ground: 0x2a2224, hemiGround: 0x4a1a10,
    trees: "rock", trunk: 0x1a1414, leaves: 0x3a2a2a, treeCount: 320,
  },
  {
    name: "Neon Harbor",
    shortcut: [0.4433, 0.68, 0.4],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "City lights by the water, at night.",
    points: [[-152,184],[-216,70],[-218,16],[-156,-99],[-107,-171],[-30,-218],[57,-196],[153,-168],[221,-172],[279,-39],[190,9],[143,144],[39,213],[-42,236],[-89,237]],
    sky: 0x060a1a, ground: 0x0a0e18, hemiGround: 0x0c1426,
    night: true, curbs: [[0.2, 1, 0.4], [1, 0.85, 0.2]],   // (glowing green and yellow curbs)
    trees: "buildings", treeCount: 240,
  },
  {
    name: "Frozen Night",
    about: "Snow and pine trees, in the dark. Tight turns.",
    points: [[-204,168],[-211,63],[-202,-105],[-217,-170],[-59,-209],[70,-284],[156,-165],[281,-80],[220,22],[200,126],[58,198],[-22,247],[-171,250]],
    sky: 0x0c1428, ground: 0x6a7a90, hemiGround: 0x2a3a5a,
    night: true, curbs: [[0.6, 0.9, 1], [1, 1, 1]],   // (glowing ice-blue and white curbs)
    trees: "pine", trunk: 0x3a2a20, leaves: 0x1a3a30, treeCount: 480,
  },
  {
    name: "Moon Base",
    about: "Gray moon rocks and a black sky. Very twisty.",
    points: [[157,116],[26,200],[-47,273],[-158,180],[-246,146],[-229,88],[-222,-34],[-117,-169],[-64,-247],[88,-254],[151,-219],[249,-152],[228,-49],[223,100]],
    sky: 0x05060c, ground: 0x6a6a70, hemiGround: 0x2a2a30,
    night: true, curbs: [[0.9, 0.9, 1], [0.4, 0.4, 0.5]],
    trees: "rock", trunk: 0x5a5a60, leaves: 0x8a8a90, treeCount: 300,
  },
  {
    name: "Crystal Caverns",
    about: "Glowing purple crystals. Hard corners everywhere.",
    points: [[6,268],[-137,156],[-199,161],[-205,26],[-239,-77],[-173,-126],[-61,-257],[10,-202],[77,-188],[183,-100],[279,-14],[260,49],[173,121],[88,232]],
    sky: 0x140a26, ground: 0x1e1430, hemiGround: 0x2a1a4a,
    night: true, curbs: [[0.8, 0.3, 1], [0.3, 1, 0.9]],
    trees: "crystal", trunk: 0x6a3aff, leaves: 0xc070ff, treeCount: 300,
  },
  {
    name: "Thunder Peak",
    about: "The last Hard level: short and full of hairpins.",
    points: [[115,97],[3,173],[-63,197],[-135,157],[-157,74],[-170,43],[-127,-24],[-81,-97],[1,-181],[74,-190],[109,-122],[155,-109],[162,-17],[157,16]],
    sky: 0x5a6478, ground: 0x4a5a4a, hemiGround: 0x2a3030,
    trees: "pine", trunk: 0x3a2a20, leaves: 0x1a3a2a, treeCount: 480,
  },
  // ---- Levels 20 to 29: Insane (20-23), Extreme (24-26) and Ultra (27-29) ----
  {
    name: "Sandstorm Run",
    about: "Orange dust and cactus. Fast and wild.",
    points: [[82,236],[-47,154],[-158,179],[-236,-5],[-133,-54],[-101,-174],[20,-266],[142,-252],[179,-93],[212,16],[216,207]],
    sky: 0xd89a5a, ground: 0xc8904a, hemiGround: 0x8a5a2a,
    trees: "cactus", trunk: 0x3a7a3a, leaves: 0x4a8a3a, treeCount: 360,
  },
  {
    name: "Emerald Swamp",
    about: "Dark green water and twisted trees.",
    points: [[-189,77],[-173,-2],[-259,-136],[-220,-217],[-59,-266],[13,-268],[151,-198],[133,-103],[254,42],[248,151],[175,259],[60,247],[-32,289],[-117,192]],
    sky: 0x6a8a6a, ground: 0x2a4a2a, hemiGround: 0x1a3a1a,
    trees: "pine", trunk: 0x3a2a1a, leaves: 0x1a5a2a, treeCount: 520,
  },
  {
    name: "Coral Reef Road",
    shortcut: [0.3233, 0.6933, 0.4],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "A long, winding road along a bright reef.",
    points: [[226,31],[163,97],[137,122],[67,156],[-79,157],[-108,103],[-164,25],[-223,-7],[-225,-109],[-149,-125],[-42,-141],[85,-128],[153,-84],[225,-39]],
    sky: 0x5ad8e8, ground: 0xf0dca0, hemiGround: 0x3a9ab0,
    trees: "palm", trunk: 0x8a6a3a, leaves: 0x2aa04a, treeCount: 300,
  },
  {
    name: "Storm Coast",
    about: "Gray skies, wind and rocky cliffs.",
    points: [[176,50],[116,135],[55,212],[-55,135],[-138,136],[-168,-5],[-188,-56],[-107,-118],[-37,-169],[73,-206],[187,-108],[207,-11]],
    sky: 0x5a6a7a, ground: 0x4a5a4a, hemiGround: 0x2a3a40,
    trees: "rock", trunk: 0x4a4a50, leaves: 0x6a6a70, treeCount: 340,
  },
  {
    name: "Inferno Pass",
    shortcut: [0.11, 0.4333, 0.5],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "Lava glows in the dark. Sharp turns!",
    points: [[160,44],[52,177],[-33,281],[-148,241],[-134,94],[-151,-70],[-82,-166],[34,-192],[104,-229],[157,-141]],
    sky: 0x1a0604, ground: 0x2a1410, hemiGround: 0x5a1a08,
    night: true, curbs: [[1, 0.35, 0.05], [1, 0.8, 0.1]],
    trees: "rock", trunk: 0x2a1a14, leaves: 0x4a2418, treeCount: 320,
  },
  {
    name: "Aurora Fields",
    about: "Green lights in a night sky over the snow.",
    points: [[-193,-13],[-189,-33],[-166,-116],[-51,-195],[18,-202],[66,-204],[170,-128],[187,-82],[192,35],[167,83],[101,168],[62,191],[-28,226],[-129,146],[-165,133]],
    sky: 0x06201e, ground: 0x8a9aa8, hemiGround: 0x1a4a40,
    night: true, curbs: [[0.3, 1, 0.6], [0.6, 0.4, 1]],
    trees: "pine", trunk: 0x2a2018, leaves: 0x1a3a30, treeCount: 460,
  },
  {
    name: "Cyber Grid",
    about: "Pink neon towers. Long and tricky.",
    points: [[168,164],[140,173],[33,209],[-26,261],[-139,189],[-205,34],[-273,-28],[-242,-123],[-202,-207],[-91,-198],[3,-195],[108,-204],[184,-121],[244,-46],[234,44]],
    sky: 0x10041a, ground: 0x0e0818, hemiGround: 0x2a0a3a,
    night: true, curbs: [[1, 0.2, 0.8], [0.2, 0.9, 1]],
    trees: "buildings", treeCount: 260,
  },
  {
    name: "Black Ice",
    shortcut: [0.35, 0.7133, 0.5],   // (a secret shortcut: where it leaves the road, where it comes back, how round it is; src/shortcuts.js)
    about: "Pitch dark and freezing. Hairpins everywhere.",
    points: [[-134,241],[-135,139],[-188,101],[-203,7],[-161,-91],[-108,-141],[-45,-135],[22,-189],[104,-203],[131,-145],[171,-111],[241,-84],[170,61],[152,112],[73,114],[20,204],[-103,264]],
    sky: 0x02040a, ground: 0x3a4658, hemiGround: 0x101a2a,
    night: true, curbs: [[0.7, 0.9, 1], [0.2, 0.3, 0.5]],
    trees: "pine", trunk: 0x2a2018, leaves: 0x0e2228, treeCount: 480,
  },
  {
    name: "Starfall",
    about: "Shooting stars over purple rocks.",
    points: [[7,151],[-52,147],[-157,176],[-193,63],[-118,12],[-156,-99],[-89,-119],[-41,-115],[20,-201],[96,-181],[159,-95],[176,-61],[182,64],[101,87],[81,159]],
    sky: 0x0a0420, ground: 0x2a1a3a, hemiGround: 0x1a0a3a,
    night: true, curbs: [[1, 0.9, 0.3], [0.7, 0.3, 1]],
    trees: "rock", trunk: 0x3a2a4a, leaves: 0x5a3a7a, treeCount: 300,
  },
  {
    name: "Hyper Core",
    shortcut: [0.28103, 0.30845, 0.4, "tunnel"],   // (a secret tunnel after the last cliff jump, so no jump can be skipped; src/shortcuts.js)
    about: "The final level: one long road from the start to a finish far away, with sharp turns, squiggles and cliff jumps over lava.",
    // (a one-way level: the road goes on and on to the finish line at `finishAt`; the way back round to the start is never
    //  driven and isn't drawn. About 11 km, around 5 minutes.)
    points: [[0,0],[12,0],[24,0],[36,0],[48,0],[60,0],[72,0],[84,0],[97,0],[109,0],[121,0],[133,0],[145,0],[157,0],[169,0],[181,0],[193,0],[205,0],[217,0],[229,0],[241,0],[253,0],[266,0],[278,0],[290,0],[302,0],[314,0],[326,0],[338,0],[350,0],[356,2],[361,6],[373,6],[383,-2],[395,-2],[405,6],[418,6],[427,-2],[433,-4],[439,-4],[452,-4],[464,-4],[477,-4],[489,-4],[502,-4],[514,-4],[527,-4],[539,-4],[552,-4],[564,-4],[577,-4],[589,-4],[602,-4],[614,-4],[627,-4],[639,-4],[652,-4],[664,-4],[677,-4],[689,-4],[702,-1],[712,6],[721,15],[726,27],[728,39],[730,51],[733,63],[735,75],[737,87],[739,99],[741,111],[743,123],[745,135],[747,147],[750,159],[752,171],[754,184],[756,196],[758,208],[760,220],[762,232],[764,244],[767,256],[772,267],[780,276],[791,283],[803,287],[816,287],[828,287],[840,287],[852,287],[864,287],[876,287],[888,287],[900,287],[912,287],[924,287],[936,287],[948,287],[960,287],[972,287],[984,287],[996,287],[1008,287],[1020,287],[1032,287],[1044,287],[1056,287],[1068,287],[1080,287],[1092,287],[1104,287],[1116,287],[1129,280],[1137,268],[1139,254],[1134,240],[1130,229],[1126,218],[1121,206],[1117,195],[1113,184],[1109,173],[1105,161],[1101,150],[1097,139],[1093,127],[1095,113],[1103,101],[1116,95],[1130,95],[1138,97],[1145,101],[1162,101],[1177,93],[1193,93],[1208,101],[1225,101],[1239,93],[1256,93],[1270,101],[1287,101],[1302,93],[1310,91],[1318,91],[1331,91],[1343,91],[1356,91],[1368,91],[1381,91],[1393,91],[1406,91],[1418,91],[1431,91],[1443,91],[1456,91],[1468,91],[1481,91],[1493,91],[1506,91],[1518,91],[1531,91],[1545,91],[1558,91],[1571,91],[1583,91],[1596,91],[1608,91],[1621,91],[1633,91],[1646,91],[1658,91],[1671,91],[1683,91],[1696,91],[1708,91],[1721,91],[1733,91],[1746,91],[1758,91],[1770,93],[1782,97],[1792,103],[1802,111],[1809,120],[1816,131],[1818,140],[1817,149],[1821,160],[1829,170],[1840,175],[1848,184],[1852,195],[1851,208],[1855,219],[1863,228],[1874,234],[1882,243],[1886,254],[1885,266],[1887,275],[1891,283],[1899,293],[1908,301],[1919,307],[1930,311],[1942,313],[1955,313],[1967,313],[1979,313],[1991,313],[2003,313],[2015,313],[2027,313],[2040,313],[2052,313],[2064,313],[2076,313],[2088,313],[2100,313],[2112,313],[2124,313],[2137,313],[2149,313],[2161,313],[2173,313],[2185,313],[2197,313],[2209,313],[2221,313],[2233,313],[2246,313],[2258,313],[2270,313],[2282,313],[2294,313],[2306,313],[2318,313],[2330,313],[2343,313],[2355,313],[2368,305],[2376,291],[2376,276],[2376,263],[2376,251],[2376,238],[2376,226],[2376,213],[2376,201],[2376,188],[2376,176],[2376,163],[2376,151],[2376,138],[2376,126],[2382,113],[2394,105],[2407,103],[2421,107],[2431,116],[2436,129],[2440,141],[2444,153],[2449,164],[2453,176],[2457,188],[2461,200],[2466,211],[2470,223],[2474,235],[2478,247],[2483,258],[2487,270],[2494,280],[2504,287],[2516,291],[2528,291],[2541,291],[2553,291],[2566,291],[2578,291],[2591,291],[2603,291],[2616,291],[2628,291],[2641,291],[2653,291],[2666,291],[2678,291],[2691,291],[2703,291],[2716,291],[2728,291],[2741,291],[2753,291],[2766,291],[2778,291],[2787,292],[2795,296],[2812,296],[2828,289],[2845,289],[2861,296],[2879,296],[2895,289],[2912,289],[2928,296],[2945,296],[2961,289],[2979,289],[2994,296],[3012,296],[3028,289],[3036,287],[3045,287],[3057,287],[3069,287],[3081,287],[3093,287],[3105,287],[3117,287],[3129,287],[3141,287],[3153,287],[3165,287],[3177,287],[3189,287],[3201,287],[3213,287],[3225,287],[3237,287],[3249,287],[3261,287],[3273,287],[3285,287],[3297,287],[3309,287],[3321,287],[3333,287],[3345,287],[3358,287],[3372,287],[3385,287],[3397,287],[3410,287],[3422,287],[3435,287],[3447,287],[3460,287],[3472,287],[3485,287],[3497,287],[3510,287],[3522,287],[3535,287],[3547,287],[3560,287],[3572,287],[3585,287],[3598,288],[3611,291],[3624,296],[3636,302],[3648,309],[3658,317],[3668,327],[3676,335],[3685,344],[3693,352],[3702,361],[3710,369],[3719,378],[3727,386],[3736,395],[3744,403],[3753,412],[3761,420],[3769,429],[3778,437],[3786,446],[3795,454],[3803,463],[3812,471],[3820,479],[3829,488],[3837,496],[3846,505],[3854,513],[3863,522],[3871,530],[3880,539],[3895,543],[3910,539],[3921,528],[3930,519],[3939,510],[3948,501],[3957,492],[3965,484],[3974,475],[3983,466],[3992,457],[4006,449],[4021,445],[4036,445],[4045,448],[4052,454],[4064,456],[4076,454],[4086,446],[4098,444],[4110,446],[4119,454],[4131,456],[4143,454],[4153,446],[4165,444],[4177,446],[4187,454],[4195,457],[4204,457],[4217,457],[4229,457],[4241,457],[4253,457],[4265,457],[4277,457],[4290,457],[4302,457],[4314,457],[4326,457],[4338,457],[4350,457],[4363,457],[4375,457],[4387,457],[4399,457],[4411,457],[4423,457],[4436,457],[4448,457],[4460,457],[4472,457],[4484,457],[4496,457],[4508,457],[4521,457],[4533,457],[4545,457],[4557,457],[4569,457],[4581,457],[4594,457],[4606,457],[4618,457],[4630,457],[4642,457],[4654,457],[4666,462],[4675,472],[4678,485],[4676,498],[4674,510],[4671,523],[4669,536],[4667,548],[4665,561],[4662,574],[4660,586],[4664,599],[4672,609],[4684,615],[4697,615],[4703,617],[4708,621],[4721,621],[4731,612],[4745,612],[4754,621],[4768,621],[4778,612],[4784,610],[4791,610],[4803,610],[4816,610],[4828,610],[4841,610],[4853,610],[4866,610],[4878,610],[4891,610],[4903,610],[4916,610],[4928,610],[4941,610],[4953,610],[4966,610],[4978,610],[4991,610],[5003,610],[5016,610],[5028,610],[5041,610],[5054,610],[5067,610],[5081,610],[5093,610],[5106,610],[5118,610],[5131,610],[5143,610],[5156,610],[5168,610],[5181,610],[5193,610],[5206,610],[5218,610],[5231,610],[5243,610],[5256,610],[5268,610],[5281,610],[5289,612],[5296,617],[5313,617],[5327,608],[5344,608],[5359,617],[5376,617],[5390,608],[5407,608],[5421,617],[5438,617],[5453,608],[5461,605],[5469,605],[5481,602],[5491,595],[5499,585],[5503,574],[5507,562],[5511,550],[5516,538],[5520,527],[5524,515],[5528,503],[5533,491],[5537,480],[5541,468],[5545,456],[5550,444],[5554,433],[5558,421],[5563,409],[5567,397],[5571,386],[5575,374],[5580,362],[5584,350],[5588,339],[5596,329],[5606,322],[5617,318],[5630,318],[5642,318],[5654,318],[5666,318],[5678,318],[5690,318],[5702,318],[5714,318],[5726,318],[5738,318],[5750,318],[5762,318],[5774,318],[5786,318],[5798,318],[5811,318],[5823,318],[5835,318],[5847,318],[5859,318],[5871,318],[5883,318],[5895,318],[5907,318],[5919,318],[5931,318],[5943,318],[5955,318],[5967,318],[5980,318],[5986,320],[5991,324],[6004,324],[6014,316],[6027,316],[6038,324],[6051,324],[6061,316],[6074,316],[6085,324],[6098,324],[6108,316],[6121,316],[6132,324],[6138,326],[6145,326],[6156,331],[6165,340],[6170,352],[6170,364],[6170,377],[6170,389],[6170,401],[6170,414],[6170,426],[6170,438],[6170,451],[6170,463],[6170,475],[6170,487],[6170,500],[6170,512],[6170,524],[6175,536],[6184,545],[6195,550],[6208,550],[6220,550],[6232,550],[6244,550],[6256,550],[6268,550],[6280,550],[6293,550],[6305,550],[6317,550],[6329,550],[6341,550],[6353,550],[6365,550],[6377,550],[6390,550],[6402,550],[6414,550],[6426,550],[6438,550],[6450,550],[6462,550],[6474,550],[6486,550],[6499,550],[6511,550],[6523,550],[6535,550],[6547,550],[6559,550],[6571,550],[6583,550],[6596,550],[6608,550],[6620,544],[6628,534],[6631,521],[6629,509],[6627,497],[6625,484],[6623,472],[6621,460],[6618,448],[6616,436],[6614,424],[6612,412],[6610,400],[6613,388],[6622,378],[6634,372],[6647,372],[6656,375],[6664,381],[6677,383],[6690,381],[6700,373],[6713,370],[6726,373],[6736,381],[6749,383],[6762,381],[6773,373],[6785,370],[6798,373],[6809,381],[6818,384],[6828,384],[6840,384],[6852,384],[6865,384],[6877,384],[6889,384],[6901,384],[6913,384],[6926,384],[6938,384],[6950,384],[6962,384],[6974,384],[6986,384],[6999,384],[7011,384],[7023,384],[7035,384],[7047,384],[7060,384],[7072,384],[7084,384],[7096,384],[7108,384],[7121,384],[7133,384],[7145,384],[7157,384],[7169,384],[7182,384],[7194,384],[7206,384],[7218,384],[7230,384],[7243,384],[7255,384],[7267,384],[7279,384],[7291,384],[7304,384],[7316,384],[7328,384],[7340,386],[7352,391],[7362,399],[7370,408],[7377,419],[7379,427],[7379,436],[7388,451],[7403,460],[7411,475],[7412,492],[7421,507],[7435,517],[7444,531],[7445,549],[7453,564],[7468,573],[7474,579],[7478,587],[7487,596],[7497,603],[7508,609],[7520,611],[7533,611],[7545,611],[7557,611],[7569,611],[7581,611],[7593,611],[7605,611],[7617,611],[7629,611],[7641,611],[7653,611],[7665,611],[7677,611],[7689,611],[7701,611],[7713,611],[7725,611],[7737,611],[7749,611],[7761,611],[7773,611],[7785,611],[7797,611],[7809,611],[7821,611],[7833,611],[7846,618],[7854,630],[7856,644],[7851,657],[7847,669],[7843,680],[7839,691],[7835,703],[7830,714],[7826,725],[7822,736],[7818,748],[7814,759],[7810,770],[7812,784],[7820,796],[7833,803],[7847,803],[7853,805],[7858,810],[7872,810],[7882,801],[7895,801],[7905,810],[7918,810],[7928,801],[7941,801],[7951,810],[7957,812],[7964,812],[7976,812],[7988,812],[8000,812],[8012,812],[8024,812],[8036,812],[8048,812],[8060,812],[8072,812],[8084,812],[8096,812],[8108,812],[8120,812],[8132,812],[8144,812],[8156,812],[8168,812],[8180,812],[8192,812],[8204,812],[8216,812],[8228,812],[8240,812],[8252,812],[8264,812],[8276,817],[8284,827],[8288,839],[8287,851],[8280,862],[8274,874],[8267,885],[8260,897],[8254,908],[8247,920],[8240,931],[8239,944],[8243,956],[8251,965],[8263,970],[8275,970],[8285,972],[8293,977],[8306,979],[8318,977],[8330,971],[8342,969],[8355,971],[8366,977],[8379,979],[8392,977],[8403,971],[8412,969],[8422,969],[8434,969],[8446,969],[8458,969],[8470,969],[8482,969],[8494,969],[8506,969],[8518,969],[8530,969],[8542,969],[8554,969],[8566,969],[8578,969],[8590,969],[8602,969],[8614,969],[8626,969],[8638,969],[8650,969],[8662,969],[8674,969],[8686,969],[8698,969],[8710,969],[8722,969],[8734,969],[8746,969],[8758,969],[8770,969],[8782,969],[8794,969],[8806,969],[8818,969],[8830,969],[8842,969],[8854,969],[8866,969],[8878,969],[8890,969],[8902,969],[8914,969],[8926,969],[8938,969],[8950,969],[8962,969],[8974,969],[8986,969],[8998,969],[9010,969],[9022,969],[9034,969],[9046,969],[9058,969],[9070,969],[9082,969],[9094,969],[9106,969],[9118,969],[9130,969],[9142,969],[9154,969],[9166,969],[9178,969],[9190,969],[9202,969],[9214,969],[9226,969],[9238,969],[9250,969],[9262,969],[9274,969],[9286,969],[9298,969],[9310,969],[9322,969],[9922,969],[10822,1989],[10522,3979],[9057,3979],[7591,3979],[6126,3979],[4661,3979],[3196,3979],[1730,3979],[265,3979],[-1500,1989],[-1200,0],[-500,0],[-150,0]],
    laps: 1, pieces: 8896, finishAt: 0.41805, big: true,
    stunts: [{ kind: "cliff", at: 0.07419 }, { kind: "cliff", at: 0.15771 }, { kind: "cliff", at: 0.23156 }],   // (cliff jumps, src/stunts.js)
    sky: 0x08000a, ground: 0x14060e, hemiGround: 0x3a0820,
    night: true, curbs: [[1, 0.15, 0.3], [0.2, 1, 1]],
    trees: "crystal", trunk: 0xff2a5a, leaves: 0x40f0ff, treeCount: 1500,
  },
];

const params = new URLSearchParams(location.search);

// ---- Your own track, drawn in the track maker (src/trackmaker.js). It comes after the levels (track 30). ----
// A drawn track is { points: [[x, z], ...], look: 0..3 } (the look borrows sky, ground, trees and song from one of the first 4 tracks).
// Online, the host's own track is sent to the friend, who races it as "Friend's track" (kept in sessionStorage).
const BUILT_IN = TRACKS.length, MY_TRACK_NUM = BUILT_IN + 1, MAP_LIMIT = 300;   // (drawn points stay within 300 m of the middle)
const MAKER_LOOKS = 4;                                     // (the track maker offers the looks of the first 4 tracks)
// Your track used to be track 5. Its best lap moves along with it, once (track 5 is now Autumn Forest).
// Then it was track 20 until levels 20 to 29 came; its best lap moves to its new number, once, too.
try {
  if (!localStorage.getItem("ionOverdriveLevels29")) {
    if (localStorage.getItem("ionOverdriveLevels19")) {
      const old = localStorage.getItem("ionOverdriveBest20");
      if (old) { localStorage.setItem("ionOverdriveBest" + MY_TRACK_NUM, old); localStorage.removeItem("ionOverdriveBest20"); }
    }
    localStorage.setItem("ionOverdriveLevels29", "1");
  }
  if (!localStorage.getItem("ionOverdriveLevels19")) {
    const old = localStorage.getItem("ionOverdriveBest5");
    if (old) { localStorage.setItem("ionOverdriveBest" + MY_TRACK_NUM, old); localStorage.removeItem("ionOverdriveBest5"); }
    localStorage.setItem("ionOverdriveLevels19", "1");
  }
} catch (e) {}
// ---- Backgrounds and foregrounds for your own tracks (the track maker): pick them separately. ----
// A background is the sky and what's far away (the horizon, drawn in src/scenery.js); it also decides day or night.
// A foreground is the ground and what stands beside the road (trees, rocks, crystals or buildings), borrowed from a level.
const BACKGROUNDS = [
  { name: "Blue Sky",      sky: 0x9fd0f5, horizon: "mountains" },
  { name: "Sunset",        sky: 0xffb48a, horizon: "mountains" },
  { name: "Golden Dunes",  sky: 0xf4d9a6, horizon: "dunes" },
  { name: "Snowy Peaks",   sky: 0xcfdbe6, horizon: "mountains", snow: true },
  { name: "Ocean",         sky: 0xbfe4ff, horizon: "ocean" },
  { name: "Starry Night",  sky: 0x0a0d24, horizon: "mountains", night: true },
  { name: "Neon Skyline",  sky: 0x120a2a, horizon: "skyline", night: true },
  { name: "Volcano",       sky: 0x3a1410, horizon: "volcano", night: true },
  { name: "Outer Space",   sky: 0x04030c, horizon: "planets", night: true },
  { name: "Brick Land",    sky: 0x8ac8ff, horizon: "bricks" },
  { name: "Giant Mountain", sky: 0xb8d8f0, horizon: "giant", snow: true },
];
const FOREGROUNDS = [                                      // (name, and the level it borrows from)
  ["Meadow", "Green Valley"], ["Autumn Forest", "Autumn Forest"], ["Cherry Blossoms", "Cherry Hills"], ["Jungle", "Jungle Run"],
  ["Snowy Pines", "Snow Peak"], ["Ice", "Ice Lake"], ["Cactus Desert", "Desert Canyon"], ["Palm Beach", "Sunset Beach"],
  ["Red Rocks", "Red Mesa"], ["Moon Rocks", "Moon Base"], ["Crystals", "Crystal Caverns"], ["City", "Neon City"],
  ["Brick Land", "Green Valley", { ground: 0x3aa83a, hemiGround: 0x2a7a2a, trees: "bricks", trunk: 0x8a5a2a, leaves: 0x2fbf3a, treeCount: 300 }],   // (toy bricks, our own look)
].map(([name, from, own]) => ({ name, from: TRACKS.findIndex((t) => t.name === from), own }));
function checkTrackData(d) {
  if (!d || !Array.isArray(d.points) || d.points.length < 5 || d.points.length > 40) return null;
  if (!d.points.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Math.abs(v) <= MAP_LIMIT))) return null;
  const look = Math.round(d.look), out = { points: d.points.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), look: look >= 0 && look < MAKER_LOOKS ? look : 0 };
  const bg = Math.round(d.bg), fg = Math.round(d.fg);       // (a track made before backgrounds came has neither: it keeps its look)
  if (bg >= 0 && bg < BACKGROUNDS.length && fg >= 0 && fg < FOREGROUNDS.length) { out.bg = bg; out.fg = fg; }
  return out;
}
function readTrack(store, key) { try { return checkTrackData(JSON.parse(store.getItem(key))); } catch (e) { return null; } }
function trackFromData(d, name, about) {
  const t = TRACKS[d.look];
  const track = { ...t, name, about, points: d.points, song: t.name, custom: d, shortcut: undefined };   // (the level's secret shortcut doesn't fit your track)
  if (d.bg === undefined) return track;
  const b = BACKGROUNDS[d.bg], F = FOREGROUNDS[d.fg], f = { ...TRACKS[F.from], ...(F.own || {}) };
  return { ...track, sky: b.sky, night: !!b.night, horizon: b.horizon, snowCaps: !!b.snow, curbs: b.night ? [[0.1, 0.9, 1], [1, 0.2, 0.85]] : undefined,
    ground: f.ground, hemiGround: f.hemiGround, trees: f.trees, trunk: f.trunk, leaves: f.leaves, treeCount: f.treeCount, song: TRACKS[F.from].name };
}
const sharedTrack = params.has("shared") ? readTrack(sessionStorage, "ionOverdriveSharedTrack") : null;
const myTrack = readTrack(localStorage, "ionOverdriveMyTrack");
const sharedName = (() => { try { return String(sessionStorage.getItem("ionOverdriveSharedName") || "").replace(/[<>&"'`\\]/g, "").slice(0, 44); } catch (e) { return ""; } })();   // (an online level's name, src/onlinelevels.js)
if (sharedTrack) TRACKS.push({ ...trackFromData(sharedTrack, sharedName || "Friend's track", sharedName ? "An online level." : "Your friend made this one."), shared: true });
else if (myTrack) TRACKS.push(trackFromData(myTrack, "Your track", "Made in the track maker."));

// ---- The daily level (src/stunts.js has its stunts): a new track every day, the same for everyone. ----
// It is made from the date: its shape, its look, and where its stunts (loop-the-loops, ramps over spikes,
// barrel roll jumps, bumps) and boost pads go.
// It is always track number 50 (?track=50), so "race again" and the menu work like any other track.
const DAILY_NUM = 50;
const today = new Date(), DAY_KEY = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
const DAY_NAME = today.toLocaleDateString("en-US", { month: "short", day: "numeric" });
function makeDaily(day) {
  let seed = day % 2147483646 + 1;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let tries = 0; tries < 400; tries++) {
    // A loop of 7 to 10 points around the middle, wobbly but never crossing itself.
    const n = 7 + Math.floor(rand() * 4), R = 170 + rand() * 90, wob = 0.15 + rand() * 0.3, sx = 0.75 + rand() * 0.5, rot = rand() * Math.PI;
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.3, r = R * (1 - wob / 2 + rand() * wob);
      const x = Math.cos(a) * r * sx, z = Math.sin(a) * r / sx;
      pts.push([Math.round(x * Math.cos(rot) - z * Math.sin(rot)), Math.round(x * Math.sin(rot) + z * Math.cos(rot))]);
    }
    if (pts.some(([x, z]) => Math.abs(x) > 290 || Math.abs(z) > 290)) continue;
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
    const len = curve.getLength(); if (len < 1200 || len > 2200) continue;
    const road = curve.getSpacedPoints(600);
    let ok = true;                                         // (no two parts of the road closer than 60 m)
    for (let i = 0; i < 600 && ok; i += 4) for (let j = i + 60; j < 600; j += 4) {
      if (600 - (j - i) >= 60 && road[i].distanceTo(road[j]) < 60) { ok = false; break; }
    }
    if (!ok) continue;
    // Stunts go on the straightest parts: the road may bend at most 0.15 radians over 70 m (28 pieces).
    const tan = (i) => curve.getTangentAt(((i % 600) + 600) % 600 / 600);
    const straight = (i) => { const a = tan(i - 10), b = tan(i + 28); return Math.acos(Math.min(1, a.x * b.x + a.z * b.z)) < 0.15; };
    const busy = [0, 150, 300, 450];                        // (keep away from the start and the power-up boxes)
    const spots = [];
    for (let i = 40; i < 560 && spots.length < 4; i += 2) {
      if (!straight(i) || busy.some((b) => Math.abs(b - i) < 36 || Math.abs(b + 600 - i) < 36)) continue;
      if (spots.some((o) => Math.abs(o - i) < 90)) continue;
      spots.push(i);
    }
    if (spots.length < 2) continue;
    // Four kinds of stunt, in a different order every day: a ramp over spikes, a loop-the-loop,
    // a barrel roll jump (you spin round in the air, through a ring) and a row of bumps.
    const KINDS = ["jump", "loop", "roll", "bumps"], kinds = spots.map((_, k) => KINDS[(k + day) % 4]);
    // Boost pads on other straight bits, away from the stunts: drive over one for a quick turbo.
    const boosts = [];
    for (let i = 20; i < 580 && boosts.length < 3; i += 3) {
      if (!straight(i) || busy.some((b) => Math.abs(b - i) < 20 || Math.abs(b + 600 - i) < 20)) continue;
      if (spots.some((o) => (i - o + 600) % 600 < 40 || (o - i + 600) % 600 < 50)) continue;
      if (boosts.some((o) => Math.abs(o - i) < 70)) continue;
      boosts.push(i);
    }
    let look = Math.floor(rand() * 18); if (look >= 16) look++;   // (the look of one of the levels, but not the Moon: 17)
    const t = TRACKS[look];
    return { ...t, name: "Daily level · " + DAY_NAME, about: "A new track every day, with loop-the-loops, ramps over spikes, barrel rolls, bumps and boost pads.",
      points: pts, song: t.name, daily: true, stunts: spots.map((at, k) => ({ kind: kinds[k], at: at / 600 })), boosts: boosts.map((at) => at / 600) };
  }
  return { ...TRACKS[0], name: "Daily level · " + DAY_NAME, daily: true, stunts: [] };
}
const DAILY = makeDaily(DAY_KEY);

const askedNum = parseInt(params.get("track")) || 1;
const TRACK_NUM = askedNum === DAILY_NUM ? DAILY_NUM : Math.max(1, Math.min(TRACKS.length, askedNum));
const TRACK = TRACK_NUM === DAILY_NUM ? DAILY : TRACKS[TRACK_NUM - 1];
let menuOpen = !params.has("go");                         // (right after picking a track or "race again" the menu is skipped)
// Online races (src/online.js): "host" makes a room, "join" joins one by its room code.
const ONLINE = menuOpen ? null : params.get("online");
const ROOM = (params.get("room") || "").toUpperCase();
let onlineWaiting = !!ONLINE;                              // (online, the countdown waits for both players)
// Take "go" out of the address again, so refreshing the page always shows the menu.
if (params.has("go")) history.replaceState(null, "", "?track=" + TRACK_NUM);

// Your best lap on each track, saved in the browser (src/bestlap.js saves it).
const bestKey = (n) => n === DAILY_NUM ? "ionOverdriveDaily" + DAY_KEY : "ionOverdriveBest" + n;   // (the daily best lap is for today only)
function loadBest(n) {
  try { const b = JSON.parse(localStorage.getItem(bestKey(n))); return b && b.time > 0 ? b : null; } catch (e) { return null; }
}
function bestLapText(n) {
  const b = loadBest(n); if (!b) return "";
  const m = Math.floor(b.time / 60), s = (b.time % 60).toFixed(1);
  return ` &nbsp;·&nbsp; <i>Best lap ${m}:${s < 10 ? "0" : ""}${s}</i>`;
}

// ---- Difficulty: how good the AI cars are (src/racers.js uses it). Saved in the browser. D changes it in the menu. ----
const LEVELS = {
  easy:   { name: "Easy",   top: 0.86, accel: 0.85, slow: 1.2, turn: 1.2 },   // slower, and brakes more for corners
  medium: { name: "Medium", top: 1,    accel: 1,   slow: 1,    turn: 1.2 },
  hard:   { name: "Hard",   top: 1.09, accel: 1.25, slow: 0.95, turn: 1.45 }, // faster, and takes corners quicker
  insane:  { name: "Insane",  top: 1.23, accel: 1.65, slow: 0.86, turn: 1.85 },
  extreme: { name: "Extreme", top: 1.27, accel: 1.8, slow: 0.85, turn: 1.95 },
  ultra:   { name: "Ultra",   top: 1.5,  accel: 2.7, slow: 0.72, turn: 2.6 },     // the fastest AI cars of all
};
let difficulty = (() => { try { return localStorage.getItem("ionOverdriveLevel"); } catch (e) { return null; } })();
if (!(difficulty in LEVELS)) difficulty = "medium";
function setDifficulty(d) {
  difficulty = d;
  try { localStorage.setItem("ionOverdriveLevel", d); } catch (e) {}
  showMenu();
}
// Power-ups on or off (src/powerups.js). Saved in the browser. P changes it in the menu. (Off in online races.)
let powerupsOn = (() => { try { return localStorage.getItem("ionOverdrivePowerups") !== "off"; } catch (e) { return true; } })();
let powerupsChanged = false;                                // (the track was built with the old setting: pick it again = reload)
function setPowerups(on) {
  powerupsOn = on; powerupsChanged = true;
  try { localStorage.setItem("ionOverdrivePowerups", on ? "on" : "off"); } catch (e) {}
  showMenu();
}
// Weather (src/weather.js): clear, rain or snow, or a surprise each race. Saved in the browser. No weather online or on the Moon.
const WEATHERS = { clear: "Clear", rain: "Rain", snow: "Snow", random: "Random" };
let weatherPick = (() => { try { return localStorage.getItem("ionOverdriveWeather"); } catch (e) { return null; } })();
if (!(weatherPick in WEATHERS)) weatherPick = "clear";
const WEATHER = ONLINE || TRACK.name === "Moon Base" ? "clear"
  : weatherPick === "random" ? ["clear", "rain", "snow"][Math.floor(Math.random() * 3)] : weatherPick;
function setWeather(w) {
  weatherPick = w; powerupsChanged = true;                 // (the track needs building again with the new weather)
  try { localStorage.setItem("ionOverdriveWeather", w); } catch (e) {}
  showMenu();
}
function levelRow() {
  return `<div class="level-row"><label>AI cars</label>` + Object.entries(LEVELS).map(([k, l]) =>
    `<button class="opt${k === difficulty ? " on" : ""}" data-level="${k}">${l.name}</button>`).join("") + "<small>(D)</small>" +
    `<label class="sep">Power-ups</label><button class="opt${powerupsOn ? " on" : ""}" data-pu="on">On</button>` +
    `<button class="opt${powerupsOn ? "" : " on"}" data-pu="off">Off</button><small>(P)</small></div>` +
    `<div class="level-row"><label>Weather</label>` + Object.entries(WEATHERS).map(([k, n]) =>
    `<button class="opt${k === weatherPick ? " on" : ""}" data-wx="${k}">${n}</button>`).join("") + "<small>(Y)</small></div>";
}

// ---- The menu: the Levels button (every track), the garage, the track maker, or host / join an online race ----
const menuEl = document.getElementById("menu");
let hosting = false;                                       // (true after "Host online race": the next track picked is hosted)
let inGarage = false;                                      // (true while the garage is open: src/garage.js)
let inTrackMaker = false;                                  // (true while the track maker is open: src/trackmaker.js)
let levelsOpen = false;                                    // (true while the Levels list is showing)
const extra = params.has("peerhost") ? "&peerhost=" + params.get("peerhost") + "&peerport=" + params.get("peerport") : "";  // (for testing)
function pickTrack(n) {
  if (!menuOpen || inGarage || inTrackMaker) return;
  if (hosting) location.search = "?track=" + n + "&online=host&go" + extra;
  else if (n === TRACK_NUM && !powerupsChanged) { menuOpen = false; menuEl.style.display = "none"; }   // this track is already built: just start
  else location.search = "?track=" + n + "&go";
}
// The tag of level n (1, 2, ...): its label in the Levels grid. The hard tags also set a level's prize (src/coins.js).
function levelTag(n) {
  const i = n - 1;
  return i < 4 ? "" : i < 9 ? "easy" : i < 14 ? "medium" : i < 19 ? "hard" : i < 23 ? "insane" : i < 26 ? "extreme" : i < BUILT_IN - 1 ? "ultra" : i < BUILT_IN ? "bonus" : "";   // (Hyper Core, the last one, is the bonus level)
}
function levelButton(t, i) {
  const n = i + 1, best = loadBest(n);
  const tag = levelTag(n);
  return `<button data-n="${n}" title="${t.about}"><b>${n}. ${t.name}</b><span>${tag ? `<em class="${tag}">${tag}</em> ` : ""}` +
    (best ? `<i>Best ${Math.floor(best.time / 60)}:${(best.time % 60).toFixed(1).padStart(4, "0")}</i>` : t.about) + "</span></button>";
}
function showMenu() {
  if (levelsOpen || hosting) {                             // the Levels list: every track in a grid
    menuEl.innerHTML = (hosting ? "<h2>Pick a track to host</h2>" : "<h2>Levels</h2>") +
      `<div class="levels-grid">${TRACKS.map(levelButton).join("")}</div>` +
      `<div class="online-row"><button data-act="back"><b>Back</b><span>Esc</span></button></div>` +
      `<p>Click a track, or press 1 to 9 for the first ones</p>`;
    return;
  }
  menuEl.innerHTML = (typeof accountButton === "function" ? accountButton() : "") + "<h2>Ion Overdrive</h2>" +
    (typeof garageButton === "function" ? `<div class="top-row">${garageButton()}` +
      `<button class="maker-btn" data-act="trackmaker"><b>Track maker</b><span>Draw a track (K)</span></button></div>` : "") +
    (typeof showShop === "function" ? `<button class="shop-btn" data-act="shop"><b>Car Shop</b><span>Buy new cars with the coins you win (B)</span></button>` : "") +
    levelRow() +
    `<button class="levels-btn" data-act="levels"><b>Levels</b><span>${BUILT_IN} tracks, from easy to ultra, plus a bonus level (L)</span></button>` +
    `<button class="daily-btn" data-n="${DAILY_NUM}"><b>Daily level · ${DAY_NAME}</b><span>Loops, jumps, barrel rolls and bumps, new every day!${bestLapText(DAILY_NUM)}</span></button>` +
    (TRACKS.length > BUILT_IN ? `<button data-n="${MY_TRACK_NUM}"><b>${TRACKS[BUILT_IN].name}</b><span>${TRACKS[BUILT_IN].about}${bestLapText(MY_TRACK_NUM)}</span></button>` : "") +
    `<div class="online-row"><button data-act="host"><b>Host online race</b><span>Get a room code</span></button>` +
    `<button data-act="join"><b>Join online race</b><span>Type a room code</span></button></div>` +
    `<div class="join-row" style="display:none"><input id="roomcode" maxlength="4" placeholder="CODE" autocomplete="off"><button data-act="go"><b>Join</b></button></div>` +
    `<p>Open Levels to pick a track and race the computer</p>`;
}
if (menuEl) {
  showMenu();
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.n) pickTrack(+b.dataset.n);
    else if (b.dataset.level) setDifficulty(b.dataset.level);
    else if (b.dataset.pu) setPowerups(b.dataset.pu === "on");
    else if (b.dataset.wx) setWeather(b.dataset.wx);
    else if (b.dataset.act === "levels") { levelsOpen = true; showMenu(); }
    else if (b.dataset.act === "back") { levelsOpen = hosting = false; showMenu(); }
    else if (b.dataset.act === "host") { hosting = true; showMenu(); }
    else if (b.dataset.act === "join") { menuEl.querySelector(".join-row").style.display = "flex"; menuEl.querySelector("#roomcode").focus(); }
    else if (b.dataset.act === "go") joinRoom();
  });
  menuEl.addEventListener("keydown", (e) => { if (e.target.id === "roomcode") { e.stopPropagation(); if (e.key === "Enter") joinRoom(); } });
  menuEl.style.display = menuOpen ? "flex" : "none";
}
function joinRoom() {
  const code = menuEl.querySelector("#roomcode").value.trim().toUpperCase();
  if (code.length === 4) location.search = "?online=join&room=" + code + "&go" + extra;
}
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return;
  if (e.key === "Escape" && (hosting || levelsOpen) && menuOpen && !inGarage && !inTrackMaker) { hosting = levelsOpen = false; showMenu(); }
  if (e.code === "KeyL" && menuOpen && !inGarage && !inTrackMaker && !levelsOpen && !hosting) { levelsOpen = true; showMenu(); }
  if (e.code === "KeyD" && menuOpen && !inGarage && !inTrackMaker) {   // (D: the next difficulty)
    const k = Object.keys(LEVELS); setDifficulty(k[(k.indexOf(difficulty) + 1) % k.length]);
  }
  if (e.code === "KeyP" && menuOpen && !inGarage && !inTrackMaker) setPowerups(!powerupsOn);
  if (e.code === "KeyY" && menuOpen && !inGarage && !inTrackMaker) {   // (Y: the next weather)
    const k = Object.keys(WEATHERS); setWeather(k[(k.indexOf(weatherPick) + 1) % k.length]);
  }
  const n = parseInt(e.key);
  if (n >= 1 && n <= TRACKS.length && (levelsOpen || hosting)) pickTrack(n);
});
