// Ion Overdrive: the tracks, and the screen where you pick one.
//  - Each track has its own shape (points the road goes through, in meters), sky, ground and trees
//    (Neon City has buildings instead, and it's night there: see `night` in src/map.js).
//  - The track to race is in the page address (index.html?track=2). Picking a different track reloads the page.
//  - The menu shows every time the page is loaded or refreshed.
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
];

const params = new URLSearchParams(location.search);

// ---- Your own track, drawn in the track maker (src/trackmaker.js). It becomes track 5. ----
// A drawn track is { points: [[x, z], ...], look: 0..3 } (the look borrows sky, ground, trees and song from a track above).
// Online, the host's own track is sent to the friend, who races it as "Friend's track" (kept in sessionStorage).
const BUILT_IN = TRACKS.length, MY_TRACK_NUM = BUILT_IN + 1, MAP_LIMIT = 300;   // (drawn points stay within 300 m of the middle)
function checkTrackData(d) {
  if (!d || !Array.isArray(d.points) || d.points.length < 5 || d.points.length > 40) return null;
  if (!d.points.every((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Math.abs(v) <= MAP_LIMIT))) return null;
  const look = Math.round(d.look);
  return { points: d.points.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]), look: look >= 0 && look < BUILT_IN ? look : 0 };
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

const TRACK_NUM = Math.max(1, Math.min(TRACKS.length, parseInt(params.get("track")) || 1));
const TRACK = TRACKS[TRACK_NUM - 1];
let menuOpen = !params.has("go");                         // (right after picking a track or "race again" the menu is skipped)
// Online races (src/online.js): "host" makes a room, "join" joins one by its room code.
const ONLINE = menuOpen ? null : params.get("online");
const ROOM = (params.get("room") || "").toUpperCase();
let onlineWaiting = !!ONLINE;                              // (online, the countdown waits for both players)
// Take "go" out of the address again, so refreshing the page always shows the menu.
if (params.has("go")) history.replaceState(null, "", "?track=" + TRACK_NUM);

// Your best lap on each track, saved in the browser (src/bestlap.js saves it).
const bestKey = (n) => "ionOverdriveBest" + n;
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
function levelRow() {
  return `<div class="level-row"><label>AI cars</label>` + Object.entries(LEVELS).map(([k, l]) =>
    `<button class="opt${k === difficulty ? " on" : ""}" data-level="${k}">${l.name}</button>`).join("") + "<small>(D)</small></div>";
}

// ---- The menu: pick a track, or host / join an online race ----
const menuEl = document.getElementById("menu");
let hosting = false;                                       // (true after "Host online race": the next track picked is hosted)
let inGarage = false;                                      // (true while the garage is open: src/garage.js)
let inTrackMaker = false;                                  // (true while the track maker is open: src/trackmaker.js)
const extra = params.has("peerhost") ? "&peerhost=" + params.get("peerhost") + "&peerport=" + params.get("peerport") : "";  // (for testing)
function pickTrack(n) {
  if (!menuOpen || inGarage || inTrackMaker) return;
  if (hosting) location.search = "?track=" + n + "&online=host&go" + extra;
  else if (n === TRACK_NUM) { menuOpen = false; menuEl.style.display = "none"; }   // this track is already built: just start
  else location.search = "?track=" + n + "&go";
}
function showMenu() {
  menuEl.innerHTML = (hosting ? "<h2>Pick a track to host</h2>" : "<h2>Choose a track</h2>") +
    (!hosting && typeof garageButton === "function" ? `<div class="top-row">${garageButton()}` +
      `<button class="maker-btn" data-act="trackmaker"><b>Track maker</b><span>Draw a track (K)</span></button></div>` : "") +
    levelRow() + TRACKS.map((t, i) =>
    `<button data-n="${i + 1}"><b>${i + 1}. ${t.name}</b><span>${t.about}${bestLapText(i + 1)}</span></button>`).join("") +
    (hosting ? `<p>Click a track or press 1 to ${TRACKS.length} &nbsp;·&nbsp; Esc: back</p>` :
      `<div class="online-row"><button data-act="host"><b>Host online race</b><span>Get a room code</span></button>` +
      `<button data-act="join"><b>Join online race</b><span>Type a room code</span></button></div>` +
      `<div class="join-row" style="display:none"><input id="roomcode" maxlength="4" placeholder="CODE" autocomplete="off"><button data-act="go"><b>Join</b></button></div>` +
      `<p>Click a track or press 1 to ${TRACKS.length} to race the computer</p>`);
}
if (menuEl) {
  showMenu();
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.n) pickTrack(+b.dataset.n);
    else if (b.dataset.level) setDifficulty(b.dataset.level);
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
  if (e.key === "Escape" && hosting && menuOpen) { hosting = false; showMenu(); }
  if (e.code === "KeyD" && menuOpen && !inGarage && !inTrackMaker) {   // (D: the next difficulty)
    const k = Object.keys(LEVELS); setDifficulty(k[(k.indexOf(difficulty) + 1) % k.length]);
  }
  const n = parseInt(e.key);
  if (n >= 1 && n <= TRACKS.length) pickTrack(n);
});
