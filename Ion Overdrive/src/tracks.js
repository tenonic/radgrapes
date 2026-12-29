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
    about: "The last and hardest level: short and full of hairpins.",
    points: [[115,97],[3,173],[-63,197],[-135,157],[-157,74],[-170,43],[-127,-24],[-81,-97],[1,-181],[74,-190],[109,-122],[155,-109],[162,-17],[157,16]],
    sky: 0x5a6478, ground: 0x4a5a4a, hemiGround: 0x2a3030,
    trees: "pine", trunk: 0x3a2a20, leaves: 0x1a3a2a, treeCount: 480,
  },
];

const params = new URLSearchParams(location.search);

// ---- Your own track, drawn in the track maker (src/trackmaker.js). It comes after the levels (track 20). ----
// A drawn track is { points: [[x, z], ...], look: 0..3 } (the look borrows sky, ground, trees and song from one of the first 4 tracks).
// Online, the host's own track is sent to the friend, who races it as "Friend's track" (kept in sessionStorage).
const BUILT_IN = TRACKS.length, MY_TRACK_NUM = BUILT_IN + 1, MAP_LIMIT = 300;   // (drawn points stay within 300 m of the middle)
const MAKER_LOOKS = 4;                                     // (the track maker offers the looks of the first 4 tracks)
// Your track used to be track 5. Its best lap moves along with it, once (track 5 is now Autumn Forest).
try {
  if (!localStorage.getItem("ionOverdriveLevels19")) {
    const old = localStorage.getItem("ionOverdriveBest5");
    if (old) { localStorage.setItem("ionOverdriveBest" + MY_TRACK_NUM, old); localStorage.removeItem("ionOverdriveBest5"); }
    localStorage.setItem("ionOverdriveLevels19", "1");
  }
} catch (e) {}
function checkTrackData(d) {
  if (!d || !Array.isArray(d.points) || d.points.length < 5 || d.points.length > 40) return null;
  if (!d.points.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Math.abs(v) <= MAP_LIMIT))) return null;
  const look = Math.round(d.look);
  return { points: d.points.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), look: look >= 0 && look < MAKER_LOOKS ? look : 0 };
}
function readTrack(store, key) { try { return checkTrackData(JSON.parse(store.getItem(key))); } catch (e) { return null; } }
function trackFromData(d, name, about) {
  const t = TRACKS[d.look];
  return { ...t, name, about, points: d.points, song: t.name, custom: d };
}
const sharedTrack = params.has("shared") ? readTrack(sessionStorage, "ionOverdriveSharedTrack") : null;
const myTrack = readTrack(localStorage, "ionOverdriveMyTrack");
if (sharedTrack) TRACKS.push({ ...trackFromData(sharedTrack, "Friend's track", "Your friend made this one."), shared: true });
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
function levelButton(t, i) {
  const n = i + 1, best = loadBest(n);
  const tag = i < 4 ? "" : i < 9 ? "easy" : i < 14 ? "medium" : i < BUILT_IN ? "hard" : "";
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
    `<button class="levels-btn" data-act="levels"><b>Levels</b><span>${BUILT_IN} tracks, from easy to hard (L)</span></button>` +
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
