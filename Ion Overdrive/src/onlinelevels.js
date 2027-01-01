// Ion Overdrive: online levels. Share a track you drew, and play tracks other people shared.
//  - In the track maker, "Share" asks for a name (the game picks the difficulty: Easy to Extreme), then
//    "Publish" opens a GitHub page with the level already filled in: press "Create" there (signed in to GitHub)
//    and a robot in the repo (.github/workflows/ion-levels.yml) checks the level and adds it to the online list
//    within a few minutes. Sharing is up to you: nothing is sent unless you press Create.
//  - "Online levels" in the menu (key O): pick a difficulty (or All), then type a name to find a level, or press
//    Random for a group of random levels. Click a level to race it (as "<name> by <maker>", like a friend's track).
//  - The online list is the file online-levels.json in this folder of the public GitHub repo. The game reads it
//    over the web (LEVELS_URL), so everyone sees the same levels. No password or key is in the game.
//    Levels you shared on this computer show up in the list too ("yours").
//  - Names come from strangers: they are cleaned and always shown as plain text.

const LEVELS_URL = "https://raw.githubusercontent.com/tenonic/radgrapes/main/Ion%20Overdrive/online-levels.json";
const LEVELS_NEW = "https://github.com/tenonic/radgrapes/issues/new";   // (where Publish sends a level)
// The starter levels (a copy of online-levels.json as it shipped), shown when the online list can't be reached.
const OLV_STARTER = [
{"name":"Sunny Loop","by":"Ion Team","diff":"easy","look":0,"points":[[201,0],[141,145],[0,206],[-143,147],[-201,0],[-141,-145],[0,-206],[143,-147]],"t":1798761600000},
{"name":"Pebble Path","by":"Ion Team","diff":"medium","look":1,"points":[[235,0],[211,195],[35,216],[-115,218],[-251,100],[-190,-76],[-119,-227],[47,-290],[148,-136]],"t":1798761599000},
{"name":"Lazy River","by":"Ion Team","diff":"easy","look":2,"points":[[162,0],[164,132],[99,219],[21,269],[-66,269],[-119,162],[-144,54],[-173,-65],[-136,-185],[-61,-245],[22,-282],[100,-223],[130,-105]],"t":1798761598000},
{"name":"Twisty Town","by":"Ion Team","diff":"medium","look":3,"points":[[256,19],[252,160],[159,238],[-11,218],[-175,164],[-209,81],[-236,-58],[-212,-184],[-84,-269],[-14,-225],[185,-201],[257,-105]],"t":1798761597000},
{"name":"Hill Hopper","by":"Ion Team","diff":"medium","look":0,"points":[[123,68],[14,156],[-79,208],[-177,235],[-190,110],[-201,10],[-111,-138],[20,-234],[110,-243],[133,-90],[160,-54]],"t":1798761596000},
{"name":"Neon Noodle","by":"Ion Team","diff":"easy","look":1,"points":[[-210,171],[-205,-45],[15,-222],[175,-201],[223,17],[51,213]],"t":1798761595000},
{"name":"Snake Bend","by":"Ion Team","diff":"hard","look":2,"points":[[172,0],[199,45],[208,100],[186,149],[137,176],[79,176],[29,158],[-9,141],[-43,136],[-86,142],[-141,142],[-195,122],[-228,79],[-229,26],[-199,-22],[-158,-55],[-123,-78],[-102,-104],[-86,-142],[-59,-188],[-14,-222],[42,-229],[91,-202],[120,-154],[129,-103],[132,-63],[145,-33]],"t":1798761594000},
{"name":"Frosty Hook","by":"Ion Team","diff":"hard","look":3,"points":[[247,0],[230,48],[184,80],[136,99],[106,121],[84,158],[51,202],[0,225],[-53,209],[-88,167],[-109,124],[-133,96],[-174,76],[-222,46],[-247,0],[-230,-48],[-184,-80],[-136,-99],[-106,-121],[-84,-158],[-51,-202],[0,-225],[53,-209],[88,-167],[109,-124],[133,-96],[174,-76],[222,-46]],"t":1798761593000},
{"name":"Turbo Tangle","by":"Ion Team","diff":"insane","look":0,"points":[[88,0],[130,61],[150,154],[120,227],[59,227],[8,164],[-16,103],[-35,90],[-75,105],[-130,94],[-163,37],[-152,-34],[-111,-80],[-74,-104],[-53,-139],[-30,-196],[12,-238],[57,-220],[79,-148],[71,-73],[65,-30]],"t":1798761592000},
{"name":"Rocket Ring","by":"Ion Team","diff":"insane","look":1,"points":[[94,0],[113,54],[125,145],[73,206],[0,175],[-39,109],[-75,87],[-146,70],[-195,0],[-158,-76],[-80,-93],[-36,-102],[0,-162],[73,-205],[130,-152],[119,-57]],"t":1798761591000},
{"name":"Mega Knot","by":"Ion Team","diff":"extreme","look":2,"points":[[183,0],[200,51],[133,73],[110,102],[91,142],[38,116],[7,112],[-37,191],[-93,195],[-89,107],[-97,70],[-150,59],[-146,18],[-134,-17],[-184,-72],[-170,-122],[-79,-94],[-42,-89],[-31,-162],[11,-177],[46,-142],[97,-151],[139,-129],[101,-55],[95,-24]],"t":1798761590000},
{"name":"Last Lap Laser","by":"Ion Team","diff":"extreme","look":3,"points":[[145,0],[138,56],[165,151],[128,220],[49,188],[0,166],[-53,204],[-103,178],[-101,92],[-114,46],[-184,0],[-199,-81],[-134,-122],[-90,-155],[-61,-234],[0,-246],[41,-158],[66,-113],[132,-120],[175,-71]],"t":1798761589000}
];
const OLV_DIFFS = ["easy", "medium", "hard", "insane", "extreme"];
const OLV_DIFF_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard", insane: "Insane", extreme: "Extreme" };
const OLV_LOCAL = "ionOverdriveSharedLevels";
let olvLastUrl = "", olvOpen = false, olvDiff = "all", olvQuery = "", olvRandom = null, olvLevels = null, olvStatus = "", olvShareOpen = false;

const olvClean = (s, n) => String(s || "").replace(/[<>&"'`\\|;]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const olvEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function olvCheck(id, l) {                                  // (a level from the list, checked; null if it's broken)
  if (!l || typeof l !== "object") return null;
  const d = checkTrackData({ points: l.points, look: l.look, bg: l.bg, fg: l.fg });
  const name = olvClean(l.name, 24);
  if (!d || !name) return null;
  const diff = olvRate(d.points);                           // (the game picks it, whatever the list says)
  return { id: String(id), name, by: olvClean(l.by, 16) || "Someone", diff, points: d.points, look: d.look, bg: d.bg, fg: d.fg, t: +l.t || 0 };
}
// ---- The game picks each online level's difficulty from the track itself, the same way the main levels
//      get harder: more turning per km and more sharp corners = harder. (Easy main levels score about 4-5,
//      medium 5.4-7.2, hard 7.8-10, and Black Ice / Starfall 13+.)
function olvRate(points) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  const L = c.getLength(), n = Math.max(12, Math.round(L / 5)), p = c.getSpacedPoints(n), ang = [];
  for (let i = 0; i < n; i++) {                             // (how much the road turns every 5 m)
    const a = p[i], b = p[(i + 1) % n], d = p[(i + 2) % n], ux = b.x - a.x, uz = b.z - a.z, vx = d.x - b.x, vz = d.z - b.z;
    ang.push(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
  }
  let total = 0, sharp = 0, inSharp = false;
  for (let i = 0; i < n; i++) {
    total += Math.abs(ang[i]);
    let s = 0; for (let k = 0; k < 6; k++) s += ang[(i + k) % n];   // (a sharp corner: turns a lot within 30 m)
    s = Math.abs(s);
    if (s > 0.7 && !inSharp) { sharp++; inSharp = true; } else if (s < 0.5) inSharp = false;
  }
  const score = 4.2 + (total - Math.PI * 2) / L * 1000 + 0.3 * sharp;   // (one plain loop turns 2 pi; only the extra twists count, so a small loop isn't harder than a big one)
  return score < 4.8 ? "easy" : score < 7.2 ? "medium" : score < 9.6 ? "hard" : score < 12 ? "insane" : "extreme";
}
function olvLocal() { try { return JSON.parse(localStorage.getItem(OLV_LOCAL)) || {}; } catch (e) { return {}; } }

// ---- A level packed as text ("ION1-" and then the level), for the GitHub page that publishes it ----
// (.github/workflows/ion-levels.yml unpacks it the same way.)
function olvToCode(l) {
  const txt = ["1", l.name, l.by, l.diff, l.look, l.points.map(([x, z]) => x + "," + z).join(";"), ...(l.bg === undefined ? [] : [l.bg, l.fg])].join("|");   // (background and foreground at the end, if it has them)
  return "ION1-" + btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ---- Loading the online list (and the levels shared on this computer) ----
async function olvLoad() {
  olvStatus = "Loading levels...";
  let online = [];
  try {
    const r = await fetch(LEVELS_URL + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-cache" });
    if (!r.ok) throw new Error("status " + r.status);
    online = await r.json(); if (!Array.isArray(online)) online = [];
    olvStatus = "";
  } catch (e) { online = OLV_STARTER; olvStatus = "Couldn't reach the online list (no internet?), so these are the starter levels and the ones you shared."; }
  const reached = online !== OLV_STARTER;
  const mine = Object.entries(olvLocal()).map(([id, l]) => { const c = olvCheck(id, l); return c && { ...c, mine: true, waiting: reached }; });
  const seen = new Set(online.map((l) => l && JSON.stringify(l.points)));
  olvLevels = [...mine.filter((l) => l && !seen.has(JSON.stringify(l.points))), ...online.map((l, i) => olvCheck("r" + i, l))]
    .filter((l) => l && analyzeTrack(l.points).ok).sort((a, b) => b.t - a.t);   // (only tracks a car can drive)
}
function olvShare(name) {
  const d = checkTrackData(draft);
  if (!d || !analyzeTrack(d.points).ok) return { err: "Fix the track first (it needs to be OK to race)." };
  name = olvClean(name, 24);
  if (!name) return { err: "Give your level a name." };
  const diff = olvRate(d.points);
  const level = { name, by: olvClean(typeof userName !== "undefined" && userName ? userName : "Player", 16), diff, points: d.points, look: d.look, bg: d.bg, fg: d.fg, t: Date.now() };   // (only the user name goes online, nothing else from the account)
  try { const all = olvLocal(); all["mine" + level.t] = level; localStorage.setItem(OLV_LOCAL, JSON.stringify(all)); } catch (e) {}
  olvLevels = null;                                         // (load the list again next time)
  const body = "Please add my level to the Ion Overdrive online levels!\n\n" + olvToCode(level) +
    "\n\n(Made in the Ion Overdrive track maker. Just press Create: a robot checks it and adds it.)";
  return { url: LEVELS_NEW + "?title=" + encodeURIComponent("Level: " + level.name) + "&body=" + encodeURIComponent(body), level };
}
function olvPlay(l) {
  try {
    sessionStorage.setItem("ionOverdriveSharedTrack", JSON.stringify({ points: l.points, look: l.look, bg: l.bg, fg: l.fg }));
    sessionStorage.setItem("ionOverdriveSharedName", l.name + " by " + l.by);
  } catch (e) {}
  location.search = "?track=" + MY_TRACK_NUM + "&shared&go" + extra;
}

// ---- The Online levels screen ----
function olvShown() {
  if (!olvLevels) return [];
  if (olvRandom) return olvRandom.map((id) => olvLevels.find((l) => l.id === id)).filter(Boolean);
  const q = olvQuery.toLowerCase();
  return olvLevels.filter((l) => (olvDiff === "all" || l.diff === olvDiff) && (!q || l.name.toLowerCase().includes(q))).slice(0, 40);
}
function olvListHtml() {
  if (!olvLevels) return `<p class="olv-empty">Loading levels...</p>`;
  const list = olvShown();
  if (!list.length) return `<p class="olv-empty">${olvQuery ? "No level with that name." : "No levels here yet. Draw one in the Track maker and share it!"}</p>`;
  return list.map((l) => `<button class="olv-card d-${l.diff}" data-oid="${olvEsc(l.id)}"><b>${olvEsc(l.name)}</b>` +
    `<span>by ${olvEsc(l.by)}${l.mine ? (l.waiting ? " (yours, going online soon)" : " (yours)") : ""} · ${OLV_DIFF_NAMES[l.diff]} · ${olvEsc(l.bg === undefined ? TRACKS[l.look].name : BACKGROUNDS[l.bg].name + ", " + FOREGROUNDS[l.fg].name)}</span></button>`).join("");
}
function showOnlineLevels() {
  menuEl.innerHTML = `<h2>Online levels</h2>` +
    `<div class="olv-diffs">` + ["all", ...OLV_DIFFS].map((d) => `<button class="opt${olvDiff === d ? " on" : ""}" data-odiff="${d}">${d === "all" ? "All" : OLV_DIFF_NAMES[d]}</button>`).join("") + `</div>` +
    `<div class="olv-search"><input id="olv-q" maxlength="24" placeholder="Search by name" value="${olvEsc(olvQuery)}" autocomplete="off">` +
    `<button class="opt${olvRandom ? " on" : ""}" data-act="olvrandom">Random</button></div>` +
    `<div class="olv-list">${olvListHtml()}</div>` +

    `<p class="olv-note">${olvEsc(olvStatus)}</p>` +
    `<div class="online-row"><button data-act="olvback"><b>Back</b><span>Esc</span></button></div>`;
  if (!olvLevels) olvLoad().then(() => { if (olvOpen) showMenu(); });
}
function olvRefreshList() { const el = menuEl.querySelector(".olv-list"); if (el) el.innerHTML = olvListHtml(); }

// ---- "Share online" in the track maker ----
function olvShareHtml(msg, url) {
  if (url) return `<div class="olv-share"><label>Almost online!</label>` +
    `<p class="olv-msg ok">${olvEsc(msg || "A GitHub page opened with your level. Press Create there (sign in to GitHub if it asks). Your level shows up in Online levels in a few minutes.")}</p>` +
    `<div class="btn-row"><button class="small" data-olv="reopen"><b>Open it again</b></button><button class="small" data-olv="cancel"><b>Done</b></button></div></div>`;
  if (!olvShareOpen) return `<button class="small" data-olv="open"><b>Share</b></button>`;
  const by = typeof userName !== "undefined" && userName ? userName : "";
  return `<div class="olv-share"><label>Name</label><input id="olv-name" maxlength="24" placeholder="My cool level" autocomplete="off">` +
    `<p class="olv-by">Made by: <b>${olvEsc(by || "Player")}</b>${by ? "" : " (sign in on the menu to put your name on it)"}</p>` +
    `<p class="olv-by">Difficulty: <b>${olvShareRate()}</b> (the game picks it from how twisty your track is)</p>` +
    `<div class="btn-row"><button class="small" data-olv="send"><b>Publish</b></button><button class="small" data-olv="cancel"><b>Cancel</b></button></div>` +
    `<p class="olv-msg">${olvEsc(msg || "Everyone will be able to find and race it.")}</p></div>`;
}
function olvShareRate() {                                 // (the difficulty your track gets, for the share box)
  const d = checkTrackData(draft);
  return d && analyzeTrack(d.points).ok ? OLV_DIFF_NAMES[olvRate(d.points)] : "-";
}
function olvShareBox(msg, keepName, url) {
  const box = menuEl.querySelector("#olv-sharebox"); if (!box) return;
  const old = keepName && menuEl.querySelector("#olv-name") ? menuEl.querySelector("#olv-name").value : "";
  box.innerHTML = olvShareHtml(msg, url);
  menuEl.classList.toggle("olv-sharing", olvShareOpen || !!url);   // (hide the maker's help text to make room)
  const inp = menuEl.querySelector("#olv-name"); if (inp) { inp.value = old; inp.focus(); }
}

if (menuEl) {
  const plain = showMenu;
  showMenu = function () {
    if (olvOpen) { showOnlineLevels(); return; }
    plain();
    const after = menuEl.querySelector(".badge-btn") || menuEl.querySelector(".chase-btn");
    if (after && !menuEl.querySelector(".olv-btn")) after.insertAdjacentHTML("afterend",
      `<button class="olv-btn" data-act="olevels"><b>Online levels</b><span>Play levels other people made, or share yours (O)</span></button>`);
  };
  const plainMaker = showTrackMaker;
  showTrackMaker = function () {
    plainMaker();
    olvShareOpen = false;
    const race = menuEl.querySelector("#tm-race");
    if (race) race.insertAdjacentHTML("afterend", `<div id="olv-sharebox">${olvShareHtml()}</div>`);
  };
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const act = b.dataset.act;
    if (act === "olevels") { olvOpen = true; olvLevels = null; olvRandom = null; showMenu(); }
    else if (act === "olvback") { olvOpen = false; showMenu(); }
    else if (act === "olvrandom") {                         // (a group of 6 random levels, from the picked difficulty)
      const pool = (olvLevels || []).filter((l) => olvDiff === "all" || l.diff === olvDiff).map((l) => l.id);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      olvRandom = pool.slice(0, 6); olvQuery = ""; showMenu();
    }
    else if (b.dataset.odiff) { olvDiff = b.dataset.odiff; olvRandom = null; showMenu(); }
    else if (b.dataset.oid) { const l = (olvLevels || []).find((x) => x.id === b.dataset.oid); if (l) olvPlay(l); }
    else if (b.dataset.olv === "open") { olvShareOpen = true; olvShareBox(); }
    else if (b.dataset.olv === "reopen") { if (olvLastUrl) window.open(olvLastUrl, "_blank", "noopener"); }
    else if (b.dataset.olv === "cancel") { olvShareOpen = false; olvShareBox(); }
    else if (b.dataset.olv === "send") {
      const r = olvShare(menuEl.querySelector("#olv-name") ? menuEl.querySelector("#olv-name").value : "");
      if (r.err) { olvShareBox(r.err, true); return; }
      olvShareOpen = false; olvLastUrl = r.url; olvShareBox("", false, r.url);
      window.open(r.url, "_blank", "noopener");
    }
  });
  menuEl.addEventListener("input", (e) => {
    if (e.target.id === "olv-q") { olvQuery = olvClean(e.target.value, 24); olvRandom = null; olvRefreshList(); }

  });
  menuEl.addEventListener("keydown", (e) => {               // (keys typed in these boxes don't drive the game)
    if (!["olv-q", "olv-name"].includes(e.target.id)) return;
    e.stopPropagation();
    if (e.key === "Enter" && e.target.id === "olv-name") { const s = menuEl.querySelector('[data-olv="send"]'); if (s) s.click(); }

    if (e.key === "Escape") e.target.blur();
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || inGarage || inTrackMaker || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (olvOpen && e.key === "Escape") { olvOpen = false; showMenu(); }
    else if (e.code === "KeyO" && !olvOpen && !levelsOpen && !hosting && !(typeof badgesOpen !== "undefined" && badgesOpen)) { olvOpen = true; olvLevels = null; olvRandom = null; showMenu(); }
  });
  showMenu();
}
