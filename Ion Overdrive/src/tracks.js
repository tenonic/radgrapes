// Ion Overdrive: the tracks, and the screen where you pick one.
//  - Each track has its own shape (points the road goes through, in meters), sky, ground and trees.
//  - The track to race is in the page address (index.html?track=2). Picking a different track reloads the page.
//  - The menu shows every time the page is loaded or refreshed.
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
];

const params = new URLSearchParams(location.search);
const TRACK_NUM = Math.max(1, Math.min(TRACKS.length, parseInt(params.get("track")) || 1));
const TRACK = TRACKS[TRACK_NUM - 1];
let menuOpen = !params.has("go");                         // (right after picking a track or "race again" the menu is skipped)
// Take "go" out of the address again, so refreshing the page always shows the menu.
if (params.has("go")) history.replaceState(null, "", "?track=" + TRACK_NUM);

// ---- The track menu ----
const menuEl = document.getElementById("menu");
function pickTrack(n) {
  if (!menuOpen) return;
  if (n === TRACK_NUM) { menuOpen = false; menuEl.style.display = "none"; }   // this track is already built: just start
  else location.search = "?track=" + n + "&go";
}
if (menuEl) {
  menuEl.innerHTML = "<h2>Choose a track</h2>" + TRACKS.map((t, i) =>
    `<button data-n="${i + 1}"><b>${i + 1}. ${t.name}</b><span>${t.about}</span></button>`).join("") +
    "<p>Click a track or press 1, 2 or 3</p>";
  menuEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pickTrack(+b.dataset.n); });
  menuEl.style.display = menuOpen ? "flex" : "none";
}
window.addEventListener("keydown", (e) => {
  const n = parseInt(e.key);
  if (n >= 1 && n <= TRACKS.length) pickTrack(n);
});
