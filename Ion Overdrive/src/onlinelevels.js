// Ion Overdrive: online levels. Share a track you drew, and play tracks other people shared.
//  - In the track maker, "Share" asks for a name and a difficulty (Easy, Medium, Hard, Insane or Extreme), then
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
{"name":"Sunny Loop","by":"Ion Team","diff":"easy","look":0,"points":[[-117,106],[-130,-26],[-63,-191],[83,-92],[133,36],[52,143]],"t":1798761600000},
{"name":"Pebble Path","by":"Ion Team","diff":"easy","look":1,"points":[[-190,22],[-160,-146],[-152,-274],[-1,-282],[121,-245],[259,-46],[221,112],[185,271],[61,234],[-77,241],[-206,168]],"t":1798761599000},
{"name":"Lazy River","by":"Ion Team","diff":"easy","look":2,"points":[[-214,21],[-151,-98],[-52,-164],[76,-121],[137,-29],[163,84],[54,126],[-39,175],[-144,82]],"t":1798761598000},
{"name":"Twisty Town","by":"Ion Team","diff":"medium","look":3,"points":[[256,19],[252,160],[159,238],[-11,218],[-175,164],[-209,81],[-236,-58],[-212,-184],[-84,-269],[-14,-225],[185,-201],[257,-105]],"t":1798761597000},
{"name":"Hill Hopper","by":"Ion Team","diff":"medium","look":0,"points":[[123,68],[14,156],[-79,208],[-177,235],[-190,110],[-201,10],[-111,-138],[20,-234],[110,-243],[133,-90],[160,-54]],"t":1798761596000},
{"name":"Neon Noodle","by":"Ion Team","diff":"medium","look":1,"points":[[-210,171],[-205,-45],[15,-222],[175,-201],[223,17],[51,213]],"t":1798761595000},
{"name":"Snake Bend","by":"Ion Team","diff":"hard","look":2,"points":[[102,191],[-84,223],[-189,113],[-208,-59],[-97,-228],[32,-225],[178,-95],[206,88]],"t":1798761594000},
{"name":"Frosty Hook","by":"Ion Team","diff":"hard","look":3,"points":[[162,156],[-22,211],[-199,42],[-192,-81],[-115,-197],[59,-177],[189,22]],"t":1798761593000},
{"name":"Turbo Tangle","by":"Ion Team","diff":"insane","look":0,"points":[[10,194],[-226,143],[-278,73],[-279,-46],[-135,-202],[32,-187],[187,-152],[261,-39],[287,80],[155,163]],"t":1798761592000},
{"name":"Rocket Ring","by":"Ion Team","diff":"insane","look":1,"points":[[-172,41],[-101,-101],[-90,-224],[35,-262],[142,-163],[194,14],[109,134],[43,186],[-19,208],[-143,129]],"t":1798761591000},
{"name":"Mega Knot","by":"Ion Team","diff":"extreme","look":2,"points":[[-63,158],[-88,127],[-123,12],[-109,-56],[-41,-126],[40,-236],[70,-166],[90,-86],[149,-18],[125,87],[40,178]],"t":1798761590000},
{"name":"Last Lap Laser","by":"Ion Team","diff":"extreme","look":3,"points":[[115,7],[71,165],[-10,181],[-112,176],[-182,-1],[-88,-199],[25,-178],[148,-130]],"t":1798761589000}
];
const OLV_DIFFS = ["easy", "medium", "hard", "insane", "extreme"];
const OLV_DIFF_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard", insane: "Insane", extreme: "Extreme" };
const OLV_LOCAL = "ionOverdriveSharedLevels";
let olvLastUrl = "", olvOpen = false, olvDiff = "all", olvQuery = "", olvRandom = null, olvLevels = null, olvStatus = "", olvShareOpen = false, olvShareDiff = "medium";

const olvClean = (s, n) => String(s || "").replace(/[<>&"'`\\|;]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const olvEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function olvCheck(id, l) {                                  // (a level from the list, checked; null if it's broken)
  if (!l || typeof l !== "object") return null;
  const d = checkTrackData({ points: l.points, look: l.look });
  const name = olvClean(l.name, 24), diff = OLV_DIFFS.includes(l.diff) ? l.diff : null;
  if (!d || !name || !diff) return null;
  return { id: String(id), name, by: olvClean(l.by, 16) || "Someone", diff, points: d.points, look: d.look, t: +l.t || 0 };
}
function olvLocal() { try { return JSON.parse(localStorage.getItem(OLV_LOCAL)) || {}; } catch (e) { return {}; } }

// ---- A level packed as text ("ION1-" and then the level), for the GitHub page that publishes it ----
// (.github/workflows/ion-levels.yml unpacks it the same way.)
function olvToCode(l) {
  const txt = ["1", l.name, l.by, l.diff, l.look, l.points.map(([x, z]) => x + "," + z).join(";")].join("|");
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
function olvShare(name, diff) {
  const d = checkTrackData(draft);
  if (!d || !analyzeTrack(d.points).ok) return { err: "Fix the track first (it needs to be OK to race)." };
  name = olvClean(name, 24);
  if (!name) return { err: "Give your level a name." };
  const level = { name, by: olvClean(typeof userName !== "undefined" && userName ? userName : "Player", 16), diff, points: d.points, look: d.look, t: Date.now() };   // (only the user name goes online, nothing else from the account)
  try { const all = olvLocal(); all["mine" + level.t] = level; localStorage.setItem(OLV_LOCAL, JSON.stringify(all)); } catch (e) {}
  olvLevels = null;                                         // (load the list again next time)
  const body = "Please add my level to the Ion Overdrive online levels!\n\n" + olvToCode(level) +
    "\n\n(Made in the Ion Overdrive track maker. Just press Create: a robot checks it and adds it.)";
  return { url: LEVELS_NEW + "?title=" + encodeURIComponent("Level: " + level.name) + "&body=" + encodeURIComponent(body), level };
}
function olvPlay(l) {
  try {
    sessionStorage.setItem("ionOverdriveSharedTrack", JSON.stringify({ points: l.points, look: l.look }));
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
    `<span>by ${olvEsc(l.by)}${l.mine ? (l.waiting ? " (yours, going online soon)" : " (yours)") : ""} · ${OLV_DIFF_NAMES[l.diff]} · ${olvEsc(TRACKS[l.look].name)}</span></button>`).join("");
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
    `<label>Difficulty</label><div class="olv-sdiffs">` + OLV_DIFFS.map((d) => `<button class="opt${olvShareDiff === d ? " on" : ""}" data-sdiff="${d}">${OLV_DIFF_NAMES[d]}</button>`).join("") + `</div>` +
    `<div class="btn-row"><button class="small" data-olv="send"><b>Publish</b></button><button class="small" data-olv="cancel"><b>Cancel</b></button></div>` +
    `<p class="olv-msg">${olvEsc(msg || "Everyone will be able to find and race it.")}</p></div>`;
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
    else if (b.dataset.sdiff) { olvShareDiff = b.dataset.sdiff; olvShareBox("", true); }
    else if (b.dataset.olv === "send") {
      const r = olvShare(menuEl.querySelector("#olv-name") ? menuEl.querySelector("#olv-name").value : "", olvShareDiff);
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
