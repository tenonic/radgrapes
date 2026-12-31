// Ion Overdrive: stunts on the daily level (TRACK.stunts, made from the date in src/tracks.js).
//  - Ramp over spikes: drive up the ramp fast enough (at least 65 km/h) and you fly over the pit of spikes
//    and land on the ramp down. Too slow, and you drop into the spikes: you start again a bit before the ramp.
//  - Loop-the-loop: a big ring standing on the road. Drive in fast enough (at least 75 km/h) and you go
//    all the way round upside down. Too slow, and you slide back down: you start again a bit before the loop.
//  - Barrel roll jump: like the ramp over spikes, but you spin all the way round in the air, through a glowing ring.
//  - Bumps: a row of yellow-and-black humps. Hit them fast and the car bounces into the air over them.
//  - Boost pads: glowing arrows on the road. Drive over one for a quick turbo.
//  - Cliff jump (the final level, Hyper Core): the road climbs a tall rock and stops at a cliff over a lake of lava.
//    Fast enough (at least 80 km/h) and you fly off the cliff and land on the road far below, in slow motion,
//    filmed by a movie camera from the side. Too slow, and you fall into the lava: you start again before the cliff.
//  - The AI cars do the stunts too.
// Uses scene, along, N, TRACK_W from src/map.js, car, speed, heading, moveDir from src/car.js,
// racers and nearestPiece from src/racers.js.

const JUMP_MIN = 18, LOOP_MIN = 21;                        // (meters per second: 65 and 75 km/h)
const RAMP_LEN = 10, PIT_LEN = 22, RAMP_H = 2.4, FLY_H = 4;   // (meters)
const LOOP_R = 9;
const BUMPS = 5, BUMP_LEN = 6, BUMP_GAP = 3, BUMP_H = 1.1;    // (5 humps, each 6 m long and 1.1 m high, 3 m apart)
const BUMPS_LEN = BUMPS * BUMP_LEN + (BUMPS - 1) * BUMP_GAP;
function bumpY(u) {                                         // (the height of the road over the bumps, u meters in)
  if (u < 0 || u > BUMPS_LEN) return 0;
  const k = u % (BUMP_LEN + BUMP_GAP);
  return k < BUMP_LEN ? BUMP_H * Math.sin(Math.PI * k / BUMP_LEN) : 0;
}
const isJump = (s) => s.kind === "jump" || s.kind === "roll" || s.kind === "cliff";
// The size of a jump: ramp up (rl long, rh high), the gap you fly over (pl long, fh: how much higher you fly),
// the ramp down (dl long, starting dh high), and the speed you need (min). A cliff has no ramp down: you land on the road.
const CLIFF = { rl: 60, rh: 14, pl: 48, fh: 5, dl: 0, dh: 0, min: 22 };
const JUMP = { rl: RAMP_LEN, rh: RAMP_H, pl: PIT_LEN, fh: FLY_H, dl: RAMP_LEN, dh: RAMP_H, min: JUMP_MIN };
const dims = (s) => s.kind === "cliff" ? CLIFF : JUMP;
const jumpEnd = (s) => { const j = dims(s); return j.rl + j.pl + j.dl; };
const stunts = (TRACK.stunts || []).map((s) => {
  const i = Math.floor(s.at * N), p = along[i].clone();
  const K = s.kind === "cliff" ? Math.round(110 / (curve.getLength() / N)) : 4;   // (a long cliff lines up with the next 110 m of road)
  const f = along[(i + K) % N].clone().sub(along[(i + N - (s.kind === "cliff" ? 0 : 4)) % N]).setY(0).normalize();   // (forward along the road)
  return { ...s, i, p, f, side: new THREE.Vector3(-f.z, 0, f.x), yaw: Math.atan2(f.x, f.z) };
});

// ---- Building them ----
const spikeMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.8, roughness: 0.3 });
const rampMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6 });
const pitMat = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 1 });
const loopMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.8, side: THREE.DoubleSide });
const loopEdgeMat = new THREE.MeshBasicMaterial({ color: 0xff3ad8, side: THREE.DoubleSide });
const LOOP_W = 6.5;                                        // (the loop's road is half as wide as the track, plus a bit)
const loopLat = (t) => -3.5 + 7 * t;                       // (where across the road the loop is: it shifts one lane as it goes round)
const stuntSpan = (s) => isJump(s) ? [-100, jumpEnd(s) + 12] : s.kind === "bumps" ? [-100, BUMPS_LEN + 12] : [-100, 14];   // (meters along it with the invisible barrier)
function placeOnStunt(m, s, u, lat, y) {                    // (u meters along the stunt, lat meters to the side)
  m.position.copy(s.p).addScaledVector(s.f, u).addScaledVector(s.side, lat); m.position.y = y;
  m.rotation.y = s.yaw; scene.add(m); return m;
}
const cliffMat = new THREE.MeshStandardMaterial({ color: 0x1e1822, roughness: 0.95, flatShading: true });
const cliffRoadMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.8 });
const lavaMat = new THREE.MeshStandardMaterial({ color: 0xff4a0a, emissive: 0xff3a00, emissiveIntensity: 1.1, roughness: 0.6 });
const rollMat = new THREE.MeshStandardMaterial({ color: 0x8a4aff, emissive: 0x4a1aa0, emissiveIntensity: 0.4, roughness: 0.5 });
const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ad8ff });
const bumpTex = (() => {                                    // (yellow and black stripes)
  const c = document.createElement("canvas"); c.width = 128; c.height = 16; const x = c.getContext("2d");
  for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? "#111" : "#ffd23a"; x.beginPath(); x.moveTo(k * 16, 0); x.lineTo(k * 16 + 16, 0); x.lineTo(k * 16 + 8, 16); x.lineTo(k * 16 - 8, 16); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); return t;
})();
const bumpMat = new THREE.MeshStandardMaterial({ map: bumpTex, roughness: 0.7 });
const spinRings = [];
for (const s of stunts) {
  if (s.kind === "bumps") {
    // Each hump: a half-round bump across the whole road (a squashed half cylinder), striped yellow and black.
    const g = new THREE.CylinderGeometry(1, 1, TRACK_W, 24, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2);   // (lying across the road, round side up)
    for (let k = 0; k < BUMPS; k++) {
      const m = placeOnStunt(new THREE.Mesh(g, bumpMat), s, k * (BUMP_LEN + BUMP_GAP) + BUMP_LEN / 2, 0, 0.02);
      m.scale.set(1, BUMP_H, BUMP_LEN / 2); m.castShadow = m.receiveShadow = true;
    }
  } else if (s.kind === "cliff") {
    // A tall rock with the road climbing it, a sheer cliff, and a glowing lake of lava below. You land on the road after it.
    const j = CLIFF, w = TRACK_W;
    const side = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(j.rl, j.rh), new THREE.Vector2(j.rl, 0)]);   // (the rock from the side)
    const rockGeo = new THREE.ExtrudeGeometry(side, { depth: w + 14, bevelEnabled: false });
    rockGeo.translate(0, 0, -(w + 14) / 2); rockGeo.rotateY(-Math.PI / 2);
    const rock = placeOnStunt(new THREE.Mesh(rockGeo, cliffMat), s, 0, 0, -0.05); rock.castShadow = rock.receiveShadow = true;
    const roadGeo = new THREE.BoxGeometry(w, 0.3, Math.hypot(j.rl, j.rh));
    const top = placeOnStunt(new THREE.Mesh(roadGeo, cliffRoadMat), s, j.rl / 2, 0, j.rh / 2 + 0.12);
    top.rotation.order = "YXZ"; top.rotation.x = -Math.atan2(j.rh, j.rl); top.receiveShadow = true;
    for (const e of [-1, 1]) {                              // (glowing edges up the rock)
      const edge = placeOnStunt(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, Math.hypot(j.rl, j.rh)), loopEdgeMat), s, j.rl / 2, e * (w / 2 + 0.2), j.rh / 2 + 0.3);
      edge.rotation.order = "YXZ"; edge.rotation.x = -Math.atan2(j.rh, j.rl);
    }
    placeOnStunt(new THREE.Mesh(new THREE.BoxGeometry(w + 60, 0.1, j.pl), lavaMat), s, j.rl + j.pl / 2, 0, 0.06);   // the lava
    const crust = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.4, 0), cliffMat, 26), m = new THREE.Matrix4();
    for (let k = 0; k < 26; k++) {                          // (dark rocks floating on the lava)
      const v = s.p.clone().addScaledVector(s.f, j.rl + 4 + ((k * 37) % 40)).addScaledVector(s.side, ((k * 53) % 66) - 33);
      m.compose(v.setY(0.2), new THREE.Quaternion(), new THREE.Vector3(1 + (k % 3) * 0.5, 0.4, 1 + (k % 4) * 0.4)); crust.setMatrixAt(k, m);
    }
    scene.add(crust);
    const crag = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), cliffMat, 22);   // (rough rocks all over the cliff face)
    for (let k = 0; k < 22; k++) {
      const h = ((k * 29) % 11) / 11, l = ((k * 17) % 22) / 21 - 0.5, r = 1.6 + ((k * 7) % 5) * 0.5;
      const v = s.p.clone().addScaledVector(s.f, j.rl - 0.6 + (k % 3) * 0.4).addScaledVector(s.side, l * (w + 12));
      m.compose(v.setY(h * (j.rh - 2)), new THREE.Quaternion().setFromEuler(new THREE.Euler(k, k * 2, k * 3)), new THREE.Vector3(r, r * 1.3, r * 0.8)); crag.setMatrixAt(k, m);
    }
    crag.castShadow = true; scene.add(crag);
    const glow = new THREE.PointLight(0xff5a1a, 2.2, 90); glow.position.copy(s.p).addScaledVector(s.f, j.rl + j.pl / 2).setY(6); scene.add(glow);
  } else if (isJump(s)) {
    // A ramp up, a dark pit full of spikes, and a ramp down.
    const w = TRACK_W, rampGeo = new THREE.BoxGeometry(w, 0.4, Math.hypot(RAMP_LEN, RAMP_H));
    const mat = s.kind === "roll" ? rollMat : rampMat;
    const up = placeOnStunt(new THREE.Mesh(rampGeo, mat), s, RAMP_LEN / 2, 0, RAMP_H / 2);
    up.rotation.order = "YXZ"; up.rotation.x = -Math.atan2(RAMP_H, RAMP_LEN);
    const down = placeOnStunt(new THREE.Mesh(rampGeo, mat), s, RAMP_LEN * 1.5 + PIT_LEN, 0, RAMP_H / 2);
    down.rotation.order = "YXZ"; down.rotation.x = Math.atan2(RAMP_H, RAMP_LEN);
    const pit = placeOnStunt(new THREE.Mesh(new THREE.BoxGeometry(w + 8, 0.1, PIT_LEN), pitMat), s, RAMP_LEN + PIT_LEN / 2, 0, 0.1);
    pit.receiveShadow = true;
    const spike = new THREE.ConeGeometry(0.45, 1.8, 6); spike.translate(0, 0.9, 0);
    const cols = 9, rows = 9, spikes = new THREE.InstancedMesh(spike, spikeMat, cols * rows), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw);
    for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) {
      const v = s.p.clone().addScaledVector(s.f, RAMP_LEN + 1.5 + a * (PIT_LEN - 3) / (rows - 1)).addScaledVector(s.side, (b - (cols - 1) / 2) * (w + 6) / cols);
      m.compose(v.setY(0.1), q, new THREE.Vector3(1, 0.8 + ((a * 7 + b * 3) % 5) * 0.12, 1)); spikes.setMatrixAt(a * cols + b, m);
    }
    spikes.castShadow = true; scene.add(spikes);
    if (s.kind === "roll") {                                // (a glowing ring in the middle of the jump, to fly through)
      const ring = placeOnStunt(new THREE.Mesh(new THREE.TorusGeometry(5, 0.3, 8, 40), ringMat), s, RAMP_LEN + PIT_LEN / 2, 0, RAMP_H + FLY_H - 0.6);
      for (const side of [-1, 1]) placeOnStunt(new THREE.Mesh(new THREE.BoxGeometry(0.3, RAMP_H + FLY_H - 5.6, 0.3), ringMat), s, RAMP_LEN + PIT_LEN / 2, side * 5.6, (RAMP_H + FLY_H - 5.6) / 2);
      spinRings.push(ring);
    }
  } else {
    // A real road loop: a strip of road that climbs, goes over the top upside down and comes back down.
    // It twists sideways by one lane as it goes round, so you come out beside where you went in.
    const segs = 72, roadPos = [], edgePos = [];
    const pt = (a, l) => s.p.clone().addScaledVector(s.f, LOOP_R * Math.sin(a)).addScaledVector(s.side, l).setY(LOOP_R * (1 - Math.cos(a)) + 0.06);
    for (let k = 0; k <= segs; k++) {
      const a = (k / segs) * Math.PI * 2, mid = loopLat(k / segs);
      roadPos.push(pt(a, mid - LOOP_W / 2), pt(a, mid + LOOP_W / 2));
      for (const e of [-1, 1]) edgePos.push(pt(a, mid + e * (LOOP_W / 2)), pt(a, mid + e * (LOOP_W / 2 + 0.6)));
    }
    const strip = (verts, pairs) => {                       // (triangles between each pair of points and the next pair)
      const g = new THREE.BufferGeometry().setFromPoints(verts), idx = [];
      const stride = pairs * 2;
      for (let k = 0; k < segs; k++) for (let q = 0; q < pairs; q++) {
        const a = k * stride + q * 2, b = a + stride;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    const loopRoad = new THREE.Mesh(strip(roadPos, 1), loopMat); loopRoad.castShadow = true; scene.add(loopRoad);
    scene.add(new THREE.Mesh(strip(edgePos, 2), loopEdgeMat));
  }
  // (Both sides of the road around every stunt have an invisible barrier, about 120 cars high: see updateStunts.)
}

// ---- Boost pads: glowing arrows across the middle of the road ----
const boostTex = (() => {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#0a3a4a"; x.fillRect(0, 0, 64, 128);
  x.fillStyle = "#4ad8ff";
  for (let k = 0; k < 3; k++) { const y = 110 - k * 40; x.beginPath(); x.moveTo(6, y); x.lineTo(32, y - 26); x.lineTo(58, y); x.lineTo(58, y - 12); x.lineTo(32, y - 38); x.lineTo(6, y - 12); x.fill(); }
  return new THREE.CanvasTexture(c);
})();
const boostMat = new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, opacity: 0.95 });
const BOOST_W = 8, BOOST_L = 5;
const boostPads = (TRACK.boosts || []).map((at) => {
  const i = Math.floor(at * N), p = along[i].clone(), f = along[(i + 3) % N].clone().sub(along[(i + N - 3) % N]).setY(0).normalize();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(BOOST_W, BOOST_L), boostMat);
  m.rotation.order = "YXZ"; m.rotation.y = Math.atan2(f.x, f.z) + Math.PI; m.rotation.x = -Math.PI / 2;   // (the arrows point the way you drive)
  m.position.set(p.x, 0.08, p.z); scene.add(m);
  return { p, f, side: new THREE.Vector3(-f.z, 0, f.x), m };
});
function updateBoosts(dt) {
  if (!boostPads.length) return;
  boostMat.opacity = 0.75 + 0.25 * Math.sin(performance.now() / 120);   // (the arrows pulse)
  for (const c of [{ pos: car.position, fx: playerFx, me: true }, ...racers.map((r) => ({ pos: r.group.position, fx: r.fx }))]) {
    if (!POWERUPS) c.fx.turbo = Math.max(0, c.fx.turbo - dt);   // (with power-ups on, src/powerups.js wears the turbo off)
    for (const b of boostPads) {
      const dx = c.pos.x - b.p.x, dz = c.pos.z - b.p.z, u = dx * b.f.x + dz * b.f.z, lat = dx * b.side.x + dz * b.side.z;
      if (Math.abs(u) < BOOST_L / 2 && Math.abs(lat) < BOOST_W / 2 && c.pos.y < 0.5) {
        if (c.me && c.fx.turbo < 1.2) toastStunt("Boost!");
        c.fx.turbo = Math.max(c.fx.turbo, 1.5);
      }
    }
  }
}

// ---- Every car (you and the AI cars) has a stunt state: { s, mode: "air" | "loop", t } ----
function stuntCars() {
  return [{ g: car, me: true, get v() { return speed; } },
    ...racers.map((r) => ({ g: r.group, r, get v() { return r.speed; } }))];
}
const stuntState = new Map();
const toastStunt = (text) => { const el = document.getElementById("toast"); if (el) { el.textContent = text; setTimeout(() => { if (el.textContent === text) el.textContent = ""; }, 1800); } };

function respawn(c, s, text) {                             // (back on the road a bit before the stunt, standing still)
  const back = s.p.clone().addScaledVector(s.f, s.kind === "cliff" ? -90 : -55);
  if (c.me && s.kind === "cliff") endClip();
  c.g.position.set(back.x, 0, back.z); c.g.rotation.x = 0;
  c.g.userData.idx = nearestPiece(back, c.g.userData.idx || 0, 60);
  if (c.me) { speed = 0; heading = moveDir = s.yaw; toastStunt(text); }
  else { c.r.speed = 0; c.r.heading = s.yaw; c.r.idx = nearestPiece(back, c.r.idx, 60); }
  stuntState.delete(c.g); c.g.userData.rampU = undefined;
}

// No skipping: every stunt is a checkpoint. A car that gets past a stunt any other way (on the grass, say)
// without doing it goes back to before it. (`done` holds the stunts it has done since it last came up to them.)
const PIECE = curve.getLength() / N;
function checkSkips(c) {
  const ud = c.g.userData;
  ud.idx = nearestPiece(c.g.position, ud.idx === undefined ? nearestPiece(c.g.position, 0, N) : ud.idx, 40);
  if (!ud.done) {                                          // (at the start: stunts the car is already past count as done)
    ud.done = new Set();
    stunts.forEach((s, k) => { if ((ud.idx - s.i + N) % N < N / 2) ud.done.add(k); });
  }
  for (let k = 0; k < stunts.length; k++) {
    const s = stunts[k], d = (ud.idx - s.i + N) % N, past = Math.ceil(stuntSpan(s)[1] / PIECE);
    if (d > N - 40) ud.done.delete(k);                   // (coming up to it)
    if (d > N - 40 || d <= past) barrier(c, ud.idx);       // (from 100 m before the stunt to just after it)
    if (d > past && d < past + 40 && !ud.done.has(k)) {
      respawn(c, s, { loop: "No skipping the loop!", bumps: "No skipping the bumps!", cliff: "No skipping the cliff!" }[s.kind] || "No skipping the spikes!");
      return true;
    }
  }
  return false;
}
// The invisible barrier on both sides of the road (as high as 120 cars, so even a car in the air can't get over it).
// It follows the road's own edge. A car that touches it is kept on the road and loses a little speed.
function barrier(c, i) {
  const a = along[i], b = along[(i + 1) % N], fx = b.x - a.x, fz = b.z - a.z, l = Math.hypot(fx, fz);
  const sx = -fz / l, sz = fx / l, pos = c.g.position, lat = (pos.x - a.x) * sx + (pos.z - a.z) * sz, edge = TRACK_W / 2 - 0.9;
  if (Math.abs(lat) <= edge || Math.abs(lat) > TRACK_W / 2 + 12) return;   // (far out on the grass: the no-skipping check catches it)
  const push = Math.sign(lat) * edge - lat;
  pos.x += sx * push; pos.z += sz * push;
  if (c.v > 10 && Math.random() < 0.5) sparks(pos.x + sx * Math.sign(lat) * 1.1, 0.4, pos.z + sz * Math.sign(lat) * 1.1, 3);   // (scraping the barrier)
  if (c.me) speed *= 0.985; else c.r.speed *= 0.985;
}
const markDone = (c, s) => { if (c.me) badgeStunt(s.kind); c.g.userData.done = c.g.userData.done || new Set(); c.g.userData.done.add(stunts.indexOf(s)); };

// ---- The cliff jump clip: slow motion, black bars like a movie, and a camera beside the lava watching you fly ----
const cineEl = document.createElement("div"); cineEl.id = "cine"; cineEl.innerHTML = "<div></div><div></div><b>CLIFF JUMP!</b>"; document.body.appendChild(cineEl);
let clip = null;
function startClip(s) {
  if (shot) endShot();
  clip = { s, t: 0, side: Math.random() < 0.5 ? 1 : -1 };
  cineEl.querySelector("b").textContent = "CLIFF JUMP!";
  timeScale = 0.4; document.body.classList.add("cine");
}
function filmClip(s, dt) {
  clip.t += dt;
  const j = CLIFF, cam = s.p.clone().addScaledVector(s.f, j.rl + j.pl + 14 - clip.t * 5).addScaledVector(s.side, clip.side * (30 - clip.t * 4));
  cam.y = 3.5;                                             // (low down beside the landing, looking back up at the cliff as you fly towards it)
  camera.position.lerp(cam, clip.t < 0.05 ? 1 : 0.12);
  camera.lookAt(car.position);
}
function endClip() {
  if (!clip) return;
  clip = null; timeScale = 1; document.body.classList.remove("cine");
  camReady = false;                                        // (the camera jumps back behind your car)
}

// ---- More clips on a one-way level: a drone shot on the sharpest turns, and crossing the finish line ----
// The sharpest turns: the biggest change of direction over 45 m, at least 600 m apart, away from the cliffs.
const sharpTurns = [];
if (FIN) {
  const W = 15, turnAt = (i) => { const a = along[i - W], b = along[i], c = along[i + W];
    let d = Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x); while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
  const cand = [];
  for (let i = 250; i < FIN - 250; i += 3) cand.push([turnAt(i), i]);
  cand.sort((a, b) => b[0] - a[0]);
  const cliffIdx = (TRACK.stunts || []).map((t) => Math.round(t.at * N));
  for (const [, i] of cand) {
    if (sharpTurns.length >= 4) break;
    if (sharpTurns.some((j) => Math.abs(j - i) < 200) || cliffIdx.some((j) => Math.abs(j - i) < 120)) continue;
    sharpTurns.push(i);
  }
}
let shot = null;                                           // (the clip that's on now: { kind, at, t })
const shotsSeen = new Set();
function startShot(kind, at, label) {
  shot = { kind, at, t: 0, side: Math.random() < 0.5 ? 1 : -1 };
  cineEl.querySelector("b").textContent = label;
  timeScale = kind === "finish" ? 0.35 : 0.55; document.body.classList.add("cine");
}
function endShot() { shot = null; if (!clip) { timeScale = 1; document.body.classList.remove("cine"); camReady = false; } }
function updateShots(dt) {
  if (!FIN || clip || typeof runners === "undefined") return;
  const me = runners[0];
  if (!shot && me.crossings >= 1 && !me.finished) {
    if (me.idx >= FIN - 30 && me.idx < FIN && !shotsSeen.has("fin")) { shotsSeen.add("fin"); startShot("finish", FIN, "FINISH!"); }
    else for (const i of sharpTurns) if (me.idx >= i - 22 && me.idx < i && !shotsSeen.has(i)) { shotsSeen.add(i); startShot("turn", i, "SHARP TURN!"); break; }
  }
  if (!shot) return;
  shot.t += dt;
  if (shot.kind === "finish") {                            // (a camera low down just past the finish line, looking back through the gate at you)
    const t = curve.getTangentAt(FIN / N), l = new THREE.Vector3(-t.z, 0, t.x), p = along[FIN];
    if (shot.t === dt) shot.side = (car.position.x - p.x) * l.x + (car.position.z - p.z) * l.z > 0 ? -1 : 1;   // (the other side of the road from you)
    camera.position.set(p.x + t.x * 24 + l.x * shot.side * 4.5, 1.2, p.z + t.z * 24 + l.z * shot.side * 4.5);
    camera.lookAt(car.position.x, car.position.y + 0.8, car.position.z);
    if ((me.finished && (shot.done = (shot.done || 0) + dt) > 0.6) || shot.t > 6) endShot();
  } else {                                                 // (a drone high above the corner's outside, turning to follow you through it)
    const i = shot.at, a = along[i - 20], c = along[i + 20], b = along[i];
    const out = new THREE.Vector3(b.x - (a.x + c.x) / 2, 0, b.z - (a.z + c.z) / 2).normalize();
    const cam = new THREE.Vector3(b.x + out.x * 26, 16, b.z + out.z * 26);
    camera.position.lerp(cam, shot.t < 0.05 ? 1 : 0.15);
    camera.lookAt(car.position);
    if (me.idx > i + 22 || me.idx < i - 40 || shot.t > 3.5) endShot();
  }
}

function updateStunts(dt) {
  updateBoosts(dt);
  updateShots(dt);
  for (const m of spinRings) m.rotation.z += dt * 1.5;
  if (!stunts.length) return;
  if (clip && !stuntState.has(car)) endClip();             // (the clip ends whenever you're not flying off a cliff any more)
  for (const c of stuntCars()) {
    if (!stuntState.has(c.g) && checkSkips(c)) continue;
    const pos = c.g.position, st = stuntState.get(c.g);
    c.g.rotation.order = "YXZ";
    if (st && st.mode === "loop") {                        // going round the loop: the car follows the ring
      const s = st.s;
      st.t += Math.max(c.v, 8) * dt / (2 * Math.PI * LOOP_R);
      if (st.slow && st.t > 0.2) { respawn(c, s, "Too slow for the loop!"); continue; }
      const a = Math.min(1, st.t) * Math.PI * 2;
      const k = Math.min(1, st.t), lat = loopLat(k) + (st.lat - loopLat(0)) * Math.max(0, 1 - k * 8);   // (slides onto the loop's road first)
      pos.copy(s.p).addScaledVector(s.f, LOOP_R * Math.sin(a)).addScaledVector(s.side, lat);
      pos.y = LOOP_R * (1 - Math.cos(a));
      c.g.rotation.x = -a;
      if (c.me) {                                          // (your camera watches from the side, through the open ring)
        const cam = s.p.clone().addScaledVector(s.side, 34).addScaledVector(s.f, -2); cam.y = LOOP_R + 3;
        camera.position.lerp(cam, Math.min(1, dt * 6));
        camera.lookAt(pos);
      }
      if (st.t >= 1) {                                     // (out of the loop: back on the road, still going forward)
        pos.addScaledVector(s.f, 3.5);                     // (just past the loop's entry, so it doesn't start again)
        pos.y = 0; c.g.rotation.x = 0; stuntState.delete(c.g); markDone(c, s);
        if (c.me) heading = moveDir = s.yaw; else c.r.heading = s.yaw;
      }
      continue;
    }
    // Where is the car compared to each stunt? u: meters along it, lat: meters to the side.
    let handled = false;
    for (const s of stunts) {
      const dx = pos.x - s.p.x, dz = pos.z - s.p.z, u = dx * s.f.x + dz * s.f.z, lat = dx * s.side.x + dz * s.side.z;
      const [from, to] = stuntSpan(s);
      const flying = st && st.mode === "air" && st.s === s;
      if (u < from || u > to || (!flying && Math.abs(lat) > TRACK_W / 2 + 5)) continue;
      if (u < -6 || u > (s.kind === "bumps" ? BUMPS_LEN + 10 : jumpEnd(s) + 2)) break;
      handled = true;
      if (s.kind === "bumps") {                            // (the car bounces: it falls, and the bumps throw it up)
        const ud = c.g.userData, ground = Math.abs(lat) < TRACK_W / 2 ? bumpY(u) : 0;
        const slope = (bumpY(u + 0.3) - bumpY(u - 0.3)) / 0.6;
        ud.vy = (ud.vy || 0) - 26 * dt; pos.y += ud.vy * dt;
        if (pos.y <= ground) {
          if (ud.vy < -6) sparks(pos.x, 0.2, pos.z, 6);    // (a hard bounce)
          pos.y = ground; ud.vy = Math.max(0, slope * Math.min(c.v, 10) * 0.8); c.g.rotation.x = -Math.atan(slope) * 0.8;
        } else c.g.rotation.x += (-Math.atan(ud.vy / Math.max(8, c.v)) * 0.6 - c.g.rotation.x) * Math.min(1, dt * 6);
        if (u > BUMPS_LEN) { markDone(c, s); if (pos.y <= 0.01) { pos.y = 0; c.g.rotation.x = 0; ud.vy = 0; } }
        break;
      }
      if (s.kind === "loop") {
        if (u >= 0 && u < 3 && c.v > 0 && !st) {          // (the whole road goes into the loop)
          stuntState.set(c.g, { s, mode: "loop", t: 0, lat, slow: c.v < LOOP_MIN });
        }
        break;
      }
      // The jump: on the ramp up, in the air, or on the ramp down.
      const J = dims(s), onRamp = Math.abs(lat) < TRACK_W / 2;
      let y = 0, pitch = 0;
      if (st && st.mode === "air") {
        const k = (u - J.rl) / J.pl;
        if (k >= 1) {                                        // (a hard landing)
          stuntState.delete(c.g); markDone(c, s); sparks(pos.x, 0.2, pos.z, s.kind === "cliff" ? 60 : 24);
          if (c.me && s.kind === "cliff") endClip();
        }
        else if (u < J.rl - 1) { stuntState.delete(c.g); if (c.me && s.kind === "cliff") endClip(); }
        else {
          const edge = TRACK_W / 2 - 1.2;                    // (in the air you can't steer off the side: you land on the road)
          if (Math.abs(lat) > edge) pos.addScaledVector(s.side, Math.sign(lat) * edge - lat);
          const kk = Math.max(0, k);                         // (flies in an arc from the top of the ramp down to the landing)
          y = J.rh + (J.dh - J.rh) * kk + J.fh * Math.sin(Math.PI * kk);
          pitch = -Math.atan(((J.dh - J.rh) + J.fh * Math.PI * Math.cos(Math.PI * kk)) / J.pl) * 0.6;
          if (s.kind === "roll") c.g.rotation.z = Math.PI * 2 * Math.min(1, Math.max(0, k * 1.15));   // (one full spin, done just before landing)
          if (c.me && s.kind === "cliff") filmClip(s, dt);
        }
      }
      if (!stuntState.has(c.g)) {
        if (s.kind === "roll") c.g.rotation.z = 0;
        if (onRamp && u >= 0 && u < J.rl) { y = J.rh * u / J.rl; pitch = -Math.atan2(J.rh, J.rl); }
        else if (onRamp && J.dl && u >= J.rl + J.pl && u < J.rl + J.pl + J.dl) { y = J.dh * (1 - (u - J.rl - J.pl) / J.dl); pitch = Math.atan2(J.dh, J.dl); }
        else if (u >= J.rl && u < J.rl + J.pl && Math.abs(lat) < TRACK_W / 2 + 4) {
          // Off the end of the ramp: fast enough flies, too slow (or coming from the side) falls into the spikes (or the lava).
          const wasOnRamp = c.g.userData.rampU !== undefined && c.g.userData.rampU < J.rl;   // (it was on the ramp a moment ago)
          if (onRamp && wasOnRamp && c.v >= J.min) {
            stuntState.set(c.g, { s, mode: "air" }); y = J.rh;
            if (c.me && s.kind === "cliff") startClip(s);
          }
          else { c.g.rotation.z = 0; respawn(c, s, s.kind === "cliff" ? "Into the lava! Go faster up the cliff." : "Ouch! Spikes! Hit the ramp faster."); break; }
        }
      }
      pos.y = y; c.g.rotation.x = pitch;
      c.g.userData.rampU = onRamp && u >= 0 ? u : undefined;
      break;
    }
    if (!handled) { stuntState.delete(c.g); pos.y = 0; c.g.rotation.x = 0; c.g.rotation.z = c.me ? c.g.rotation.z : 0; c.g.userData.rampU = undefined; c.g.userData.vy = 0; }
  }
}
