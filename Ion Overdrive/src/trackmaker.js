// Ion Overdrive: the track maker. Draw your own track, pick how it looks, and race it.
//  - Open it from the menu ("Track maker", or press K there).
//  - Click to add a point. The road goes from point 1 (the start line) through the points in order and back to 1.
//    Click near the road to add a point in between. Drag a point to move it. Right-click a point to remove it.
//  - Pick a background (the sky and what's far away: mountains, dunes, the ocean, a city skyline, volcanoes, planets,
//    Brick Land or a giant mountain; some are at night) and a foreground (the ground and what's beside the road:
//    trees, pines, palms, cactuses, rocks, crystals, buildings or toy bricks). The song comes with the foreground.
//  - The maker checks your track: at least 5 points, the road may not cross or come too close to itself (shown red),
//    no corner too sharp for a car (shown orange), and between 500 and 3000 m long.
//  - "Race it!" saves your track as track 5 ("Your track") and starts a race on it against the AI cars.
//    You can also host it in an online race: your friend gets your track too.
// Uses menuEl, showMenu, inTrackMaker, checkTrackData, MY_TRACK_NUM, MAP_LIMIT, TRACKS, MAKER_LOOKS from src/tracks.js.

const TM_SIZE = 560, TM_SCALE = TM_SIZE / (MAP_LIMIT * 2 + 40);   // the drawing (pixels), and pixels per meter
const MIN_GAP = 26, MIN_RADIUS = 12, MIN_LEN = 500, MAX_LEN = 3000;
let draft = null;                                          // the track being drawn: { points, look }

// The map is seen from above like the map in the corner of the race: +z is up, +x is to the left.
const toPx = (x, z) => [TM_SIZE / 2 - x * TM_SCALE, TM_SIZE / 2 - z * TM_SCALE];
const toWorld = (px, py) => [(TM_SIZE / 2 - px) / TM_SCALE, (TM_SIZE / 2 - py) / TM_SCALE];

// Check a track. Returns its length, the smooth road (like src/map.js builds it) and the problem spots.
function analyzeTrack(points) {
  if (points.length < 3) return { ok: false, problem: "Click on the map to add points (at least 5).", road: null };
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  const n = 600, road = curve.getSpacedPoints(n), len = curve.getLength();
  const close = new Set(), sharp = new Set();
  for (let i = 0; i < n; i += 3) for (let j = i + 60; j < n; j += 3) {   // (parts of the road that aren't neighbours)
    if (n - (j - i) < 60) continue;
    if (road[i].distanceTo(road[j]) < MIN_GAP) { close.add(i); close.add(j); }
  }
  const step = 20 / len;                                   // corners: how much the road turns over 20 m
  for (let i = 0; i < n; i += 2) {
    const a = curve.getTangentAt(i / n), b = curve.getTangentAt((i / n + step) % 1);
    const turn = Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z)));
    if (turn > 1e-4 && 20 / turn < MIN_RADIUS) sharp.add(i);
  }
  let problem = "";
  if (points.length < 5) problem = `Add ${5 - points.length} more point${points.length === 4 ? "" : "s"} (at least 5).`;
  else if (close.size) problem = "The road crosses itself or comes too close (red). Move the points apart.";
  else if (sharp.size) problem = "A corner is too sharp (orange). Spread those points out.";
  else if (len < MIN_LEN) problem = "The track is too short. Make it bigger.";
  else if (len > MAX_LEN) problem = "The track is too long. Make it smaller.";
  return { ok: !problem, problem, road, len, close, sharp };
}

// ---- Drawing the map ----
function drawMaker() {
  const cv = document.getElementById("tm-canvas"); if (!cv) return;
  const c = cv.getContext("2d"), pts = draft.points, fg = FOREGROUNDS[draft.fg], ground = (fg.own && fg.own.ground) || TRACKS[fg.from].ground;
  c.fillStyle = BACKGROUNDS[draft.bg].night ? "#0a0d1c" : "#" + ground.toString(16).padStart(6, "0");
  c.fillRect(0, 0, TM_SIZE, TM_SIZE);
  c.strokeStyle = "rgba(0,0,0,0.18)"; c.lineWidth = 1;     // a grid line every 50 m
  for (let m = -MAP_LIMIT; m <= MAP_LIMIT; m += 50) {
    const [x] = toPx(m, 0), [, y] = toPx(0, m);
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, TM_SIZE); c.moveTo(0, y); c.lineTo(TM_SIZE, y); c.stroke();
  }
  const a = analyzeTrack(pts);
  if (a.road) {                                            // the road, as wide as the real one
    const line = (w, color, only) => {
      c.strokeStyle = color; c.lineWidth = w; c.lineJoin = c.lineCap = "round";
      if (!only) {
        c.beginPath();
        a.road.forEach((p, i) => { const [x, y] = toPx(p.x, p.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
        c.closePath(); c.stroke(); return;
      }
      for (const i of only) {                              // (just the problem spots)
        const p = a.road[i], q = a.road[(i + 3) % a.road.length], [x1, y1] = toPx(p.x, p.z), [x2, y2] = toPx(q.x, q.z);
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
    };
    line((14 + 3.2) * TM_SCALE + 2, "#f2f2f2");
    line(14 * TM_SCALE, "#3a3d42");
    if (a.close) line(14 * TM_SCALE, "#ff3a3a", a.close);
    if (a.sharp) line(14 * TM_SCALE, "#ffa01a", a.sharp);
    // The start line and an arrow showing which way you drive.
    const p0 = a.road[0], p1 = a.road[8], [x0, y0] = toPx(p0.x, p0.z), [x1, y1] = toPx(p1.x, p1.z);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    c.save(); c.translate(x0, y0); c.rotate(ang);
    c.fillStyle = "#fff"; c.fillRect(-2, -10, 4, 20);
    c.fillStyle = "#6ae8ff"; c.beginPath(); c.moveTo(26, 0); c.lineTo(14, -7); c.lineTo(14, 7); c.closePath(); c.fill();
    c.restore();
  }
  pts.forEach(([x, z], i) => {                             // the points: 1 is the start
    const [px, py] = toPx(x, z);
    c.beginPath(); c.arc(px, py, i === 0 ? 10 : 8, 0, Math.PI * 2);
    c.fillStyle = i === 0 ? "#3ae87a" : "#ffd27a"; c.fill();
    c.strokeStyle = "#000"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#000"; c.font = "bold 10px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(i + 1, px, py + 0.5);
  });
  const st = document.getElementById("tm-status"), go = document.getElementById("tm-race");
  if (st) {
    st.innerHTML = a.ok ? `Length ${Math.round(a.len)} m &nbsp;·&nbsp; <b>Ready to race!</b>` : (a.len ? `Length ${Math.round(a.len)} m &nbsp;·&nbsp; ` : "") + a.problem;
    st.className = a.ok ? "ok" : "";
  }
  if (go) go.disabled = !a.ok;
  try { localStorage.setItem("ionOverdriveTrackDraft", JSON.stringify(draft)); } catch (e) {}
}

// ---- The track maker screen ----
function showTrackMaker() {
  inTrackMaker = true;
  if (!draft) {
    let d = null;
    try { d = JSON.parse(localStorage.getItem("ionOverdriveTrackDraft")); } catch (e) {}
    draft = (d && Array.isArray(d.points) && { points: d.points.filter((p) => Array.isArray(p) && p.length === 2 && p.every((v) => Math.abs(v) <= MAP_LIMIT)).slice(0, 40), look: TRACKS[d.look] && d.look < MAKER_LOOKS ? d.look : 0 })
      || (myTrack ? { points: myTrack.points.map((p) => p.slice()), look: myTrack.look, bg: myTrack.bg, fg: myTrack.fg } : { points: [], look: 0 });
    if (d && BACKGROUNDS[d.bg] && FOREGROUNDS[d.fg]) { draft.bg = d.bg; draft.fg = d.fg; }
    if (!BACKGROUNDS[draft.bg] || !FOREGROUNDS[draft.fg]) [draft.bg, draft.fg] = [[0, 0], [2, 6], [3, 4], [6, 11]][draft.look] || [0, 0];   // (a track from before: the nearest background and foreground)
  }
  draft.look = Math.max(0, [0, 6, 4, 11].indexOf(draft.fg));   // (older games only know the 4 looks: the nearest one)
  menuEl.classList.add("trackmaker"); document.body.classList.add("in-garage");
  menuEl.innerHTML = `<div class="tm"><canvas id="tm-canvas" width="${TM_SIZE}" height="${TM_SIZE}"></canvas><div class="tm-side">` +
    "<h2>Track maker</h2>" +
    "<p class='tm-help'>Click to add a point. The road goes from point 1 (the start) through the points in order.<br>" +
    "Click near the road to add a point in between. Drag a point to move it. Right-click a point to remove it.</p>" +
    "<div class='opt-row'><label>Background</label></div><div class='tm-looks'>" + BACKGROUNDS.map((b, i) =>
      `<button class="opt${draft.bg === i ? " on" : ""}" data-bg="${i}">${b.name}</button>`).join("") + "</div>" +
    "<div class='opt-row'><label>Foreground</label></div><div class='tm-looks'>" + FOREGROUNDS.map((f, i) =>
      `<button class="opt${draft.fg === i ? " on" : ""}" data-fg="${i}">${f.name}</button>`).join("") + "</div>" +
    "<div id='tm-status'></div>" +
    `<button id="tm-race" class="small" data-tm="race"><b>Race it!</b></button>` +
    `<div class="btn-row"><button class="small" data-tm="clear"><b>Start over</b></button><button class="small" data-tm="back"><b>Back</b></button></div>` +
    "<p>Esc: back to the menu</p></div></div>";
  drawMaker();
}
function closeTrackMaker() {
  inTrackMaker = false;
  menuEl.classList.remove("trackmaker"); document.body.classList.remove("in-garage");
  showMenu();
}
function raceMyTrack() {
  const d = checkTrackData(draft);
  if (!d || !analyzeTrack(d.points).ok) return;
  try {
    if (JSON.stringify(d) !== JSON.stringify(myTrack)) localStorage.removeItem(bestKey(MY_TRACK_NUM));   // (a new track: the old best lap doesn't count)
    localStorage.setItem("ionOverdriveMyTrack", JSON.stringify(d));
  } catch (e) {}
  location.search = "?track=" + MY_TRACK_NUM + (hosting ? "&online=host" : "") + "&go" + extra;
}

// Mouse: add, drag and remove points.
let dragging = -1;
function pointAt(px, py) {
  return draft.points.findIndex(([x, z]) => { const [qx, qy] = toPx(x, z); return Math.hypot(qx - px, qy - py) < 12; });
}
function mousePos(e) {
  const r = e.target.getBoundingClientRect();
  return [(e.clientX - r.left) * TM_SIZE / r.width, (e.clientY - r.top) * TM_SIZE / r.height];
}
const clampW = (v) => Math.max(-MAP_LIMIT, Math.min(MAP_LIMIT, Math.round(v)));
if (menuEl) {
  menuEl.addEventListener("mousedown", (e) => {
    if (e.target.id !== "tm-canvas" || e.button !== 0) return;
    const [px, py] = mousePos(e), hit = pointAt(px, py);
    if (hit >= 0) { dragging = hit; return; }
    if (draft.points.length >= 40) return;
    const [x, z] = toWorld(px, py).map(clampW), pts = draft.points;
    let at = pts.length;                                   // (add at the end, or in between two points if you click near that part)
    if (pts.length >= 3) {
      let best = 30;
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = toPx(...pts[i]), [bx, by] = toPx(...pts[(i + 1) % pts.length]);
        const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
        const d = Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py);
        if (d < best) { best = d; at = i + 1; }
      }
    }
    pts.splice(at, 0, [x, z]);
    dragging = at;
    drawMaker();
  });
  window.addEventListener("mousemove", (e) => {
    if (dragging < 0 || !inTrackMaker) return;
    const cv = document.getElementById("tm-canvas"), r = cv.getBoundingClientRect();
    const [x, z] = toWorld((e.clientX - r.left) * TM_SIZE / r.width, (e.clientY - r.top) * TM_SIZE / r.height).map(clampW);
    draft.points[dragging] = [x, z];
    drawMaker();
  });
  window.addEventListener("mouseup", () => { dragging = -1; });
  menuEl.addEventListener("contextmenu", (e) => {
    if (e.target.id !== "tm-canvas") return;
    e.preventDefault();
    const hit = pointAt(...mousePos(e));
    if (hit >= 0) { draft.points.splice(hit, 1); drawMaker(); }
  });
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "trackmaker") showTrackMaker();
    else if (b.dataset.bg) { draft.bg = +b.dataset.bg; showTrackMaker(); }
    else if (b.dataset.fg) { draft.fg = +b.dataset.fg; showTrackMaker(); }
    else if (b.dataset.tm === "clear") { draft.points = []; drawMaker(); }
    else if (b.dataset.tm === "back") closeTrackMaker();
    else if (b.dataset.tm === "race") raceMyTrack();
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || hosting || inGarage || e.target.tagName === "INPUT") return;
    if (e.code === "KeyK" && !inTrackMaker) showTrackMaker();
    else if (e.key === "Escape" && inTrackMaker) closeTrackMaker();
  });
}
