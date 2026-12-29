// Ion Overdrive: stunts on the daily level (TRACK.stunts, made from the date in src/tracks.js).
//  - Ramp over spikes: drive up the ramp fast enough (at least 65 km/h) and you fly over the pit of spikes
//    and land on the ramp down. Too slow, and you drop into the spikes: you start again a bit before the ramp.
//  - Loop-the-loop: a big ring standing on the road. Drive in fast enough (at least 75 km/h) and you go
//    all the way round upside down. Too slow, and you slide back down: you start again a bit before the loop.
//  - Barrel roll jump: like the ramp over spikes, but you spin all the way round in the air, through a glowing ring.
//  - Bumps: a row of yellow-and-black humps. Hit them fast and the car bounces into the air over them.
//  - Boost pads: glowing arrows on the road. Drive over one for a quick turbo.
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
const isJump = (s) => s.kind === "jump" || s.kind === "roll";
const stunts = (TRACK.stunts || []).map((s) => {
  const i = Math.floor(s.at * N), p = along[i].clone();
  const f = along[(i + 4) % N].clone().sub(along[(i + N - 4) % N]).setY(0).normalize();   // (forward along the road)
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
const stuntSpan = (s) => isJump(s) ? [-100, 2 * RAMP_LEN + PIT_LEN + 12] : s.kind === "bumps" ? [-100, BUMPS_LEN + 12] : [-100, 14];   // (meters along it with the invisible barrier)
function placeOnStunt(m, s, u, lat, y) {                    // (u meters along the stunt, lat meters to the side)
  m.position.copy(s.p).addScaledVector(s.f, u).addScaledVector(s.side, lat); m.position.y = y;
  m.rotation.y = s.yaw; scene.add(m); return m;
}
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
  const back = s.p.clone().addScaledVector(s.f, -55);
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
      respawn(c, s, { loop: "No skipping the loop!", bumps: "No skipping the bumps!" }[s.kind] || "No skipping the spikes!");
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
const markDone = (c, s) => { c.g.userData.done = c.g.userData.done || new Set(); c.g.userData.done.add(stunts.indexOf(s)); };

function updateStunts(dt) {
  updateBoosts(dt);
  for (const m of spinRings) m.rotation.z += dt * 1.5;
  if (!stunts.length) return;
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
      if (u < from || u > to || Math.abs(lat) > TRACK_W / 2 + 5) continue;
      if (u < -6 || u > (s.kind === "bumps" ? BUMPS_LEN + 10 : 2 * RAMP_LEN + PIT_LEN + 2)) break;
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
      const onRamp = Math.abs(lat) < TRACK_W / 2;
      let y = 0, pitch = 0;
      if (st && st.mode === "air") {
        const k = (u - RAMP_LEN) / PIT_LEN;
        if (k >= 1) { stuntState.delete(c.g); markDone(c, s); sparks(pos.x, 0.2, pos.z, 24); }   // (a hard landing)
        else if (u < RAMP_LEN - 1) stuntState.delete(c.g);
        else {
          y = RAMP_H + FLY_H * Math.sin(Math.PI * Math.max(0, k)); pitch = -Math.atan(FLY_H * Math.PI / PIT_LEN * Math.cos(Math.PI * k)) * 0.6;
          if (s.kind === "roll") c.g.rotation.z = Math.PI * 2 * Math.min(1, Math.max(0, k * 1.15));   // (one full spin, done just before landing)
        }
      }
      if (!stuntState.has(c.g)) {
        if (s.kind === "roll") c.g.rotation.z = 0;
        if (onRamp && u >= 0 && u < RAMP_LEN) { y = RAMP_H * u / RAMP_LEN; pitch = -Math.atan2(RAMP_H, RAMP_LEN); }
        else if (onRamp && u >= RAMP_LEN + PIT_LEN && u < 2 * RAMP_LEN + PIT_LEN) { y = RAMP_H * (1 - (u - RAMP_LEN - PIT_LEN) / RAMP_LEN); pitch = Math.atan2(RAMP_H, RAMP_LEN); }
        else if (u >= RAMP_LEN && u < RAMP_LEN + PIT_LEN && Math.abs(lat) < TRACK_W / 2 + 4) {
          // Off the end of the ramp: fast enough flies, too slow (or coming from the side) falls into the spikes.
          const wasOnRamp = c.g.userData.rampU !== undefined && c.g.userData.rampU < RAMP_LEN;   // (it was on the ramp a moment ago)
          if (onRamp && wasOnRamp && c.v >= JUMP_MIN) { stuntState.set(c.g, { s, mode: "air" }); y = RAMP_H; }
          else { c.g.rotation.z = 0; respawn(c, s, "Ouch! Spikes! Hit the ramp faster."); break; }
        }
      }
      pos.y = y; c.g.rotation.x = pitch;
      c.g.userData.rampU = onRamp && u >= 0 ? u : undefined;
      break;
    }
    if (!handled) { stuntState.delete(c.g); pos.y = 0; c.g.rotation.x = 0; c.g.rotation.z = c.me ? c.g.rotation.z : 0; c.g.userData.rampU = undefined; c.g.userData.vy = 0; }
  }
}
