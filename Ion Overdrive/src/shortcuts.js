// Ion Overdrive: secret shortcuts (on seven levels: Green Valley, Snow Peak, Neon Harbor, Coral Reef Road, Inferno Pass, Black Ice
// and Hyper Core).
// A narrow dirt path cuts across from one part of the track to a later part. It is hidden: a hedge of bushes
// stands where it leaves the road, with no sign. Drive straight through the hedge (the bushes are soft) to find it.
//  - Faster: the path is much shorter than the road, though dirt is a little slower than asphalt.
//  - Risky: it is half as wide as the road, it bends left and right, and rocks stand on it. Hit a rock and you
//    lose most of your speed. Off the path is grass, which is slow too.
//  - The AI cars don't know about it. Finding it the first time earns the "Secret Finder" badge.
//  - Laps still count: while you're on it, your place in the race moves along the road it skips (see shortcutIdx).
//    (A shortcut never skips a stunt: the daily levels have none, and Hyper Core's comes after its last cliff jump.)
// The path's shape (SC, onShortcut) is in src/map.js, so trees and buildings stay off it.
// Hyper Core's shortcut is a secret TUNNEL instead (TRACK.shortcut[3] === "tunnel"):
//  - A dark hole in the ground hides behind a row of blue crystal rocks (solid: drive through the wide gap on the right).
//  - A smooth ramp goes down from the hole into a glowing tunnel 9 m underground, and another comes back up out of
//    a hole near the road. The holes are really cut out of the ground (a stencil mask), and the camera stays above the
//    ramp and under the roof, so it never ends up inside the ground.
//  - Four rows of spikes stick up from the tunnel floor, each with a wide gap. Touch one and you're teleported back
//    to the start of the shortcut (stopped), so you have to try again.
//  - The walls keep you in.

const scRocks = [], scHedges = [], scSpikes = [], scHoles = [];
const TUN = !!(SC && TRACK.shortcut[3] === "tunnel");
const TUN_DEEP = 9, TUN_HALF = 5.5, TUN_IN = 4.6, TUN_RAMP = 24;   // (how deep; where the walls are; how far to the side you can drive; ramp length in path points 2 m apart)
let tunA = 0, tunD = 0, tunR0 = 0, tunR1 = 0;               // (path points: the tunnel's two ends, and where the roof starts and stops)
function tunFloor(k) {                                      // (the floor under path point k: 0 up top, smooth ramps, -9 in the tunnel)
  if (!TUN || k <= tunA || k >= tunD) return 0;
  const s = (u) => u * u * (3 - 2 * u);
  if (k < tunA + TUN_RAMP) return -TUN_DEEP * s((k - tunA) / TUN_RAMP);
  if (k > tunD - TUN_RAMP) return -TUN_DEEP * s((tunD - k) / TUN_RAMP);
  return -TUN_DEEP;
}
const tunRoofAt = (k) => TUN && k >= tunR0 && k <= tunR1;   // (is there a roof over path point k? 1 m under the ground)
let scLeftOf = null;
if (SC) {
  const pts = SC.pts, M = pts.length;
  const dir = (k) => pts[Math.min(M - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).setY(0).normalize();
  const leftOf = (k) => { const d = dir(k); return new THREE.Vector3(-d.z, 0, d.x); };
  scLeftOf = leftOf;
  const offRoad0 = (k) => { let best = Infinity; for (let i = 0; i < N; i += 2) best = Math.min(best, Math.hypot(along[i].x - pts[k].x, along[i].z - pts[k].z)); return best > TRACK_W / 2 + 4; };
  if (TUN) {
    let a = 0; while (a < M / 3 && !offRoad0(a)) a++;
    let d = M - 1; while (d > M * 2 / 3 && !offRoad0(d)) d--;
    tunA = a + 3; tunD = d - 2;
    tunR0 = tunA; while (tunFloor(tunR0) > -7) tunR0++;
    tunR1 = tunD; while (tunFloor(tunR1) > -7) tunR1--;
  }
  // The dirt: a picture of packed earth with pebbles and two darker wheel tracks, repeated along the path.
  const dirtTex = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 128;
    const g = c.getContext("2d");
    const snow = TRACK.ground === 0xf0f4f8, night = !!TRACK.night;
    g.fillStyle = snow ? "#b9b0a4" : night ? "#5a4a5e" : "#8a6a44"; g.fillRect(0, 0, 64, 128);
    for (let k = 0; k < 500; k++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,240,210,0.12)";
      g.fillRect(Math.random() * 64, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.fillStyle = "rgba(40,25,10,0.22)"; g.fillRect(14, 0, 9, 128); g.fillRect(41, 0, 9, 128);   // (wheel tracks)
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  const pos = [], uv = [], idx = [];
  let dist = 0;
  for (let k = 0; k < M; k++) {
    if (k) dist += pts[k].distanceTo(pts[k - 1]);
    const l = leftOf(k);
    for (const s of [1, -1]) pos.push(pts[k].x + l.x * s * SC_W / 2, 0.035 + tunFloor(k), pts[k].z + l.z * s * SC_W / 2);
    uv.push(0, dist / 14, 1, dist / 14);
    if (k < M - 1) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const dirt = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1 }));
  dirt.receiveShadow = true; scene.add(dirt);

  if (TUN) buildTunnel(pts, M, leftOf);
  else {
  // Hedges: a row of round bushes across the path, just off the road, where it leaves and where it comes back.
  const offRoad = (k) => { let best = Infinity; for (let i = 0; i < N; i += 2) best = Math.min(best, Math.hypot(along[i].x - pts[k].x, along[i].z - pts[k].z)); return best > TRACK_W / 2 + 4; };
  let kIn = 0; while (kIn < M / 3 && !offRoad(kIn)) kIn++;
  let kOut = M - 1; while (kOut > M * 2 / 3 && !offRoad(kOut)) kOut--;
  const bushMat = new THREE.MeshStandardMaterial({ color: TRACK.ground === 0xf0f4f8 ? 0x2a5a3e : (TRACK.leaves || 0x2f7a2e), flatShading: true, roughness: 0.9,
    emissive: TRACK.night ? (TRACK.leaves || 0x2f7a2e) : 0x000000, emissiveIntensity: TRACK.night ? 0.25 : 0 });
  const bushGeo = new THREE.IcosahedronGeometry(1.4, 0);
  for (const k of [kIn, kOut]) {
    const l = leftOf(k), bushes = [];
    for (let s = -SC_W / 2 - 4; s <= SC_W / 2 + 4.01; s += 1.6) {
      const b = new THREE.Mesh(bushGeo, bushMat), size = 0.9 + Math.random() * 0.35;
      b.position.set(pts[k].x + l.x * s, 0.9, pts[k].z + l.z * s);
      b.scale.setScalar(size); b.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      b.castShadow = true; scene.add(b);
      bushes.push({ mesh: b, size, wobble: 0 });
    }
    scHedges.push({ at: pts[k], bushes, hit: false });
  }

  // Rocks: four rocks on the path, left and right in turn, so you have to weave between them.
  const rockMat = new THREE.MeshStandardMaterial({ color: TRACK.night ? 0x6a6a80 : 0x8a8580, flatShading: true, roughness: 1 });
  [0.3, 0.45, 0.6, 0.75].forEach((u, n) => {
    const k = Math.round(u * (M - 1)), l = leftOf(k), side = n % 2 ? 1 : -1;
    const p = pts[k].clone().addScaledVector(l, side * 1.6);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), rockMat);
    rock.position.set(p.x, 0.55, p.z); rock.scale.set(1.1, 0.75, 1); rock.rotation.set(Math.random(), Math.random() * 3, Math.random());
    rock.castShadow = true; scene.add(rock);
    scRocks.push({ p, hitWait: 0 });
  });
  }
}

// For src/race.js: while a car is on the shortcut (and not on the road), where along the road it counts as being.
function shortcutIdx(p) {
  if (!SC) return -1;
  const u = onShortcut(p.x, p.z);
  if (TUN && tunUnder && p === car.position) return Math.round(SC.a + tunNearest(p).k / (SC.pts.length - 1) * (SC.b - SC.a)) % N;   // (in the tunnel)
  if (u < 0 || onRoad(p.x, p.z)) return -1;
  return Math.round(SC.a + u * (SC.b - SC.a)) % N;
}

let scFound = false;
function updateShortcuts(dt) {
  if (!SC) return;
  if (TUN) updateTunnel(dt);
  const x = car.position.x, z = car.position.z;
  for (const h of scHedges) {                                // (driving through a hedge: the bushes shake and leaves fly)
    const near = Math.hypot(h.at.x - x, h.at.z - z) < SC_W / 2 + 1;
    if (near && !h.hit && Math.abs(speed) > 3) {
      h.hit = true; speed *= 0.92;
      for (const b of h.bushes) if (b.mesh.position.distanceTo(car.position) < 4) b.wobble = 1;
      if (typeof puff === "function") for (let n = 0; n < 6; n++) puff(x + (Math.random() - 0.5) * 3, 1 + Math.random(), z + (Math.random() - 0.5) * 3, bushMatColor(), 1.1, 0.8, 0.8, 0, 0);
    }
    if (!near) h.hit = false;
    for (const b of h.bushes) if (b.wobble > 0) {
      b.wobble = Math.max(0, b.wobble - dt * 1.5);
      b.mesh.scale.set(b.size * (1 + 0.25 * Math.sin(b.wobble * 20) * b.wobble), b.size * (1 - 0.3 * b.wobble), b.size);
    }
  }
  for (const r of scRocks) {                                 // (hitting a rock: you lose most of your speed)
    r.hitWait = Math.max(0, r.hitWait - dt);
    const dx = x - r.p.x, dz = z - r.p.z, d = Math.hypot(dx, dz);
    if (d < 2.1) {
      car.position.x = r.p.x + dx / (d || 1) * 2.1; car.position.z = r.p.z + dz / (d || 1) * 2.1;   // (pushed back out)
      if (!r.hitWait && Math.abs(speed) > 4) {
        speed *= 0.3; r.hitWait = 1;
        if (typeof sparks === "function") sparks(r.p.x, 0.8, r.p.z, 14);
        if (typeof beep === "function") beep(70, 0.12);
      }
    }
  }
  if (!scFound && (TUN ? car.position.y < -2 : onShortcut(x, z) > 0.1 && !onRoad(x, z))) {   // (the tunnel counts once you're inside)              // (found it!)
    scFound = true;
    if (typeof badgeEvent === "function") badgeEvent("shortcut");
  }
}
function bushMatColor() { return TRACK.ground === 0xf0f4f8 ? 0x2a5a3e : (TRACK.leaves || 0x2f7a2e); }

// ---- Hyper Core's secret tunnel: blue crystals, the holes, the tunnel walls and roof, its lights and the spikes ----
function buildTunnel(pts, M, leftOf) {
  const strip = (from, to, mat, corner) => {                // (a long strip along the path: corner(k) gives its two edge points)
    const pos = [], idx = [];
    for (let k = from; k <= to; k++) {
      const [p1, p2] = corner(k); pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      if (k < to) { const a = (k - from) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); scene.add(m); return m;
  };
  const at = (k, lat, y) => pts[k].clone().addScaledVector(leftOf(k), lat).setY(y);
  const R = -1, fl = (k) => tunFloor(k), top = () => 0;   // (the walls go up to the ground; the roof sits between them)
  const rock = new THREE.MeshStandardMaterial({ color: 0x2a2238, emissive: 0x140a24, roughness: 1, side: THREE.DoubleSide });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x3ae8ff, side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    strip(tunA, tunD, rock, (k) => [at(k, s * TUN_HALF, fl(k)), at(k, s * TUN_HALF, top(k))]);              // (the walls)
    strip(tunA, tunD, rock, (k) => [at(k, s * TUN_HALF, fl(k) + 0.02), at(k, s * SC_W / 2, fl(k) + 0.02)]);   // (floor beside the dirt)
    strip(tunA, tunD, cyan, (k) => [at(k, s * (TUN_HALF - 0.05), fl(k) + 1.0), at(k, s * (TUN_HALF - 0.05), fl(k) + 1.25)]);   // (glowing strips)
  }
  strip(tunR0, tunR1, rock, (k) => [at(k, TUN_HALF, R), at(k, -TUN_HALF, R)]);                             // (the roof)
  strip(tunR0, tunR1, new THREE.MeshBasicMaterial({ color: 0xff4ad8, side: THREE.DoubleSide }), (k) => [at(k, 0.3, R - 0.05), at(k, -0.3, R - 0.05)]);
  for (const k of [tunR0, tunR1]) strip(0, 1, rock, (j) => [at(k, j ? -TUN_HALF : TUN_HALF, R), at(k, j ? -TUN_HALF : TUN_HALF, 0)]);   // (the roof's front edge)
  // The holes: a stencil mask drawn just before the ground, so the ground isn't drawn there (a real hole).
  const mask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1,
    stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  for (const [a, b] of [[tunA, tunR0], [tunR1, tunD]]) { const m = strip(a, b, mask, (k) => [at(k, TUN_HALF, 0.06), at(k, -TUN_HALF, 0.06)]); m.renderOrder = -2; }
  Object.assign(ground.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.KeepStencilOp });
  ground.renderOrder = -1;
  // Blue crystal rocks in front of the entrance hole, so you can't see it from the road. They're solid: the way in
  // is a wide gap on the right-hand side of the path, between the row and one big crystal.
  const crystal = new THREE.MeshStandardMaterial({ color: 0x3a8cff, emissive: 0x1a4cff, emissiveIntensity: 0.6, flatShading: true, roughness: 0.4 });
  const kc = Math.max(1, tunA - 5), l = leftOf(kc);
  const addCrystal = (lat, size) => {
    const p = pts[kc].clone().addScaledVector(l, lat), c = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0).scale(1, 1.6, 1), crystal);
    c.position.set(p.x, 1.3 * size, p.z); c.scale.setScalar(size); c.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 3, (Math.random() - 0.5) * 0.4);
    c.castShadow = true; scene.add(c); scRocks.push({ p, hitWait: 0 });
  };
  for (let lat = -11.5; lat <= -2.2; lat += 2.3) addCrystal(lat, 1.2 + Math.random() * 0.5);
  addCrystal(7.5, 2);
  // Spikes: four rows across the tunnel floor, each with a wide gap. (lat from, lat to) is where the spikes are.
  const rows = [[[-4.6, -0.6]], [[0.6, 4.6]], [[-1.4, 1.4]], [[-4.6, -2.4], [2.4, 4.6]]];
  const spots = [];
  rows.forEach((parts, n) => {
    const k = Math.round(tunA + 25 + (n + 0.5) * (tunD - tunA - 50) / rows.length);
    for (const [a, b] of parts) {
      scSpikes.push({ k, a, b });
      for (let lat = a; lat <= b + 0.01; lat += 0.7) for (const fwd of [-0.4, 0.4]) spots.push(at(k, lat, -TUN_DEEP).addScaledVector(dir2(pts, M, k), fwd));
    }
  });
  const spikeMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1.1, 6).translate(0, 0.55, 0),
    new THREE.MeshStandardMaterial({ color: 0xc8ccd6, metalness: 0.7, roughness: 0.3, emissive: 0x501020 }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((p, i) => spikeMesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  scene.add(spikeMesh);
}
function dir2(pts, M, k) { return pts[Math.min(M - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]).setY(0).normalize(); }
function tunNearest(p) {                                    // (the nearest path point to p, and how far to the side of it p is)
  const pts = SC.pts; let best = Infinity, k = 0;
  for (let i = 0; i < pts.length; i++) { const d = (pts[i].x - p.x) ** 2 + (pts[i].z - p.z) ** 2; if (d < best) { best = d; k = i; } }
  const l = scLeftOf(k);
  return { k, dist: Math.sqrt(best), lat: (p.x - pts[k].x) * l.x + (p.z - pts[k].z) * l.z };
}

// Each frame: the car's height on the ramps (only once it has gone in through a hole), the walls and the spikes.
let tunFlash = 0, tunUnder = false;                         // (tunUnder: you went in through a hole, so the floor holds you)
const tunFlashEl = (() => { if (!TUN) return null; const d = document.createElement("div");
  d.style.cssText = "position:fixed;inset:0;opacity:0;pointer-events:none;z-index:5"; document.body.appendChild(d); return d; })();
function flashTunnel(col) { tunFlash = 0.9; tunFlashEl.style.background = col; }
function moveCarTo(k, lat, y) {                             // (points you along the path)
  const pts = SC.pts, d = dir2(pts, pts.length, k), l = scLeftOf(k);
  car.position.set(pts[k].x + l.x * lat, y, pts[k].z + l.z * lat); car.rotation.x = 0;
  heading = moveDir = Math.atan2(d.x, d.z); camReady = false;
}
// Where the camera can be (src/car.js asks while you're below the ground): inside the tunnel's walls, above the
// floor under it, and under the roof if there is one. It also comes a bit closer to the car down there.
function tunCamFix(cam, carPos) {
  cam.x = carPos.x + (cam.x - carPos.x) * 0.75; cam.z = carPos.z + (cam.z - carPos.z) * 0.75;
  cam.y = carPos.y + 3.6;
  const n = tunNearest(cam);
  if (n.dist > TUN_HALF + 4) return;
  const lim = TUN_HALF - 1.2;
  if (Math.abs(n.lat) > lim) { const l = scLeftOf(n.k), s = Math.sign(n.lat) * lim - n.lat; cam.x += l.x * s; cam.z += l.z * s; }
  cam.y = Math.max(cam.y, tunFloor(n.k) + 2.4);
  if (tunRoofAt(n.k)) cam.y = Math.min(cam.y, -1.5);
}
function updateTunnel(dt) {
  const n = tunNearest(car.position), inside = Math.abs(n.lat) < TUN_HALF;
  if (!tunUnder && inside && n.k > tunA && n.k < tunD && !tunRoofAt(n.k)) tunUnder = true;   // (drove into a hole)
  if (tunUnder && (n.k <= tunA || n.k >= tunD)) tunUnder = false;                            // (out of the tunnel at either end)
  if (tunUnder) {
    if (Math.abs(n.lat) > TUN_IN) {                         // (the walls keep you in)
      const l = scLeftOf(n.k), s = Math.sign(n.lat) * TUN_IN - n.lat; car.position.x += l.x * s; car.position.z += l.z * s; speed *= 0.985;
    }
    const k0 = Math.max(0, n.k - 1), k1 = Math.min(SC.pts.length - 1, n.k + 1);
    const t = (car.position.x - SC.pts[n.k].x) * dir2(SC.pts, SC.pts.length, n.k).x + (car.position.z - SC.pts[n.k].z) * dir2(SC.pts, SC.pts.length, n.k).z;
    const y = tunFloor(n.k) + (tunFloor(k1) - tunFloor(k0)) / 4 * t;   // (smooth between path points)
    const fwd = Math.sin(heading) * dir2(SC.pts, SC.pts.length, n.k).x + Math.cos(heading) * dir2(SC.pts, SC.pts.length, n.k).z;
    car.position.y = y; car.rotation.x = -Math.atan((tunFloor(k1) - tunFloor(k0)) / 4 * Math.sign(fwd || 1)) * 0.8;
    if (y < -7) for (const sp of scSpikes) {               // (touching a spike: back to the start of the shortcut)
      const pts = SC.pts, d = dir2(pts, pts.length, sp.k), l = scLeftOf(sp.k);
      const f = (car.position.x - pts[sp.k].x) * d.x + (car.position.z - pts[sp.k].z) * d.z;
      const lat = (car.position.x - pts[sp.k].x) * l.x + (car.position.z - pts[sp.k].z) * l.z;
      if (Math.abs(f) < 1.5 && lat > sp.a - 0.55 && lat < sp.b + 0.55) { tunnelRestart(); break; }
    }
  }
  if (tunFlash > 0) { tunFlash = Math.max(0, tunFlash - dt * 2); tunFlashEl.style.opacity = tunFlash.toFixed(2); }
}
function tunnelRestart() {
  moveCarTo(Math.max(0, tunA - 14), 0, 0); speed = 0; tunUnder = false;
  if (typeof you !== "undefined") you.idx = nearestPiece(car.position, SC.a, 40);
  flashTunnel("#b8f4ff");
  if (typeof beep === "function") beep(180, 0.15);
}
