// ---- Enemies and bosses for the five newer planets ----
// Each planet has its own walking enemy and flying enemy (built on the robot, drone, alien and UFO bodies,
// with the planet's colors and their own extra parts), and its own boss.

let graySkinTexture = null;
function getGraySkin() {                       // the spotted alien skin in gray, so any color can tint it
  if (graySkinTexture) return graySkinTexture;
  graySkinTexture = noiseTexture(256, (u, v) => {
    const n = fbm(u * 8, v * 8, 4, 8), spot = fbm(u * 16 + 3, v * 16, 3, 16) > 0.62 ? 0.6 : 1, c = (175 + n * 70) * spot;
    return [c, c, c];
  }, 1);
  graySkinTexture.encoding = THREE.sRGBEncoding;
  return graySkinTexture;
}
const solidMat = (color, roughness = 0.5, metalness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const flameMat = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
// A lumpy rock shape.
function lumpyGeo(r, seed, detail = 20) {
  const g = new THREE.SphereGeometry(r, detail, Math.round(detail * 0.7)), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.8 + fbm(v.x / r * 1.3 + seed, v.y / r * 1.3 + v.z / r + seed * 2, 3) * 0.45);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
// Places a part so it sticks out from a point, pointing along `dir`.
function along(mesh, dir) { mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()); return mesh; }

// How each planet's enemies look. `like` is the body they are built on.
const LOOKS = {
  // Pyros-3: black basalt robots with glowing lava cracks, and drones with a flame underneath.
  magma:     { like: "walker", metal: 0x2e2826, dark: 0x141110, trim: 0x4a1c0c, glow: 0xff6a1a, eye: 0xffb02a },
  ember:     { like: "drone",  metal: 0x2e2826, dark: 0x141110, trim: 0x5a200c, glow: 0xff6a1a, eye: 0xffb02a },
  // Verdania: mossy robots wrapped in vines with a flower on top, and beetle drones with shiny green shells.
  vinebot:   { like: "walker", metal: 0x5f7048, dark: 0x2a3020, trim: 0x6a4a2a, glow: 0x9dff5a, eye: 0xffe04a },
  beetle:    { like: "drone",  metal: 0x1f6a3a, dark: 0x1a2418, trim: 0xc8a030, glow: 0xd8ff6a, eye: 0xd8ff6a },
  // Nyx-4: dark purple shadow aliens with horns and floating orbs, and UFOs with glowing moth wings.
  shade:     { like: "alien",  skin: 0x5a4088, dark: 0x140e22, glow: 0xc04aff, eye: 0xff6ad5 },
  moth:      { like: "ufo",    hull: 0x3a3058, dark: 0x140e22, pilot: 0x5a4088, glow: 0xc04aff, eye: 0xff6ad5, lights: [0xc04aff, 0xff6ad5, 0x6a8aff] },
  // Toxica: green aliens with gas masks and poison tanks, and squishy spore pods.
  toxic:     { like: "alien",  skin: 0x7ab048, dark: 0x262c16, glow: 0xb0ff3a, eye: 0xeaff6a },
  spore:     { like: "ufo",    hull: 0x5e6e32, dark: 0x262c16, pilot: 0x7ab048, glow: 0x9aff3a, eye: 0xeaff6a, lights: [0x9aff3a, 0xeaff6a, 0x3aff9a], organic: true },
  // Luminar-5: white and gold moon robots with a gold visor, and satellite drones with solar panels.
  moonbot:   { like: "walker", metal: 0xe6e6e2, dark: 0x3a3a42, trim: 0xd8a83a, glow: 0x8ad8ff, eye: 0x8ad8ff },
  satellite: { like: "drone",  metal: 0xe6e6e2, dark: 0x3a3a42, trim: 0xd8a83a, glow: 0x8ad8ff, eye: 0x8ad8ff }
};

function makeLook(kind) {
  const L = LOOKS[kind];
  const m = { walker: makeWalker, drone: makeDrone, alien: makeAlien, ufo: makeUfo }[L.like]();
  // New colors: the main materials, then every glowing part (eyes get the eye color).
  if (L.like === "walker" || L.like === "drone") {
    m.mats[0].color.set(L.metal); m.mats[1].color.set(L.dark); m.mats[2].color.set(L.trim);
    if (kind === "moonbot" || kind === "satellite") { m.mats[0].roughness = 0.45; m.mats[0].metalness = 0.2; m.mats[2].metalness = 0.9; m.mats[2].roughness = 0.25; }
    if (kind === "magma" || kind === "ember") { m.mats[0].roughness = 0.85; m.mats[0].metalness = 0.15; }
    if (kind === "vinebot") { m.mats[0].roughness = 0.8; m.mats[0].metalness = 0.1; }
  } else if (L.like === "alien") {
    m.mats[0].map = getGraySkin(); m.mats[0].color.set(L.skin); m.mats[1].color.set(L.dark);
  } else {
    m.mats[0].color.set(L.hull); m.mats[1].color.set(L.dark);
    if (L.organic) { m.mats[0].roughness = 0.75; m.mats[0].metalness = 0; }
  }
  let light = 0;
  m.root.traverse((o) => {
    const mat = o.material;
    if (!mat || m.mats.includes(mat)) return;
    if (mat.map && mat.map === alienSkinTexture) { mat.map = getGraySkin(); mat.color.set(L.pilot); return; }    // the alien flying the UFO
    if (mat.transparent && !mat.emissive?.getHex()) { mat.color.set(L.glow).multiplyScalar(0.6); return; }     // the UFO's glass dome
    if (!mat.emissive || !mat.emissive.getHex() || mat.emissiveIntensity < 1) return;
    if (o.name === "head") o.material = MAT.glow(L.eye);
    else if (L.lights && o.parent === m.lights) o.material = MAT.glow(L.lights[light++ % L.lights.length]);
    else { mat.color.set(L.glow); mat.emissive.set(L.glow); }
  });
  const glow = MAT.glow(L.glow), P = (geo, mat, x, y, z, parent) => part(geo, mat, x, y, z, parent);
  const rnd = mulberry(kind.length * 31);
  const base = m.anim;          // walkers and drones have no anim of their own: the game animates them
  let extra = null;
  if (kind === "magma") {
    for (let i = 0; i < 9; i++) {                                              // glowing lava cracks
      const side = i % 3, crack = P(new THREE.BoxGeometry(0.04, 0.2 + rnd() * 0.35, 0.02), glow, 0, 0, 0, m.torso);
      if (side === 0) crack.position.set((rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.5, -0.385);
      else if (side === 1) crack.position.set((rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.5, 0.385);
      else { crack.position.set(0.51 * (rnd() < 0.5 ? -1 : 1), (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.5); crack.rotation.y = Math.PI / 2; }
      crack.rotation.z = (rnd() - 0.5) * 1.2;
    }
    const rock = solidMat(0x2a2422, 0.95, 0);
    for (const s of [-1, 1]) {
      P(lumpyGeo(0.26, s + 3, 10), rock, s * 0.62, 0.38, 0, m.torso);              // rocks on the shoulders
      P(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 10), m.mats[1], s * 0.25, 0.55, 0.3, m.torso);   // smoke stacks
      P(new THREE.SphereGeometry(0.08, 10, 8), glow, s * 0.25, 0.82, 0.3, m.torso);
    }
    m.knees.forEach((k) => (k.children[0].material = glow));
  } else if (kind === "ember") {
    const flame = P(new THREE.ConeGeometry(0.28, 0.9, 14, 1, true), flameMat(0xff7a2a), 0, -0.75, 0, m.body);
    flame.rotation.x = Math.PI;
    const inner = P(new THREE.ConeGeometry(0.14, 0.55, 12, 1, true), flameMat(0xffd27a), 0, -0.6, 0, m.body);
    inner.rotation.x = Math.PI;
    P(new THREE.TorusGeometry(0.3, 0.05, 8, 20), glow, 0, -0.33, 0, m.body).rotation.x = Math.PI / 2;
    extra = (t) => { const f = 1 + Math.sin(t * 31) * 0.15 + Math.sin(t * 17) * 0.1; flame.scale.set(1, f, 1); inner.scale.set(1, f * 1.1, 1); };
  } else if (kind === "vinebot") {
    const leaf = new THREE.MeshStandardMaterial({ color: 0x3f8a2a, roughness: 0.6, side: THREE.DoubleSide });
    const vine = solidMat(0x2f5a22, 0.7, 0);
    for (const [r, tilt] of [[0.62, 0.5], [0.6, -0.6]]) {
      const v = P(new THREE.TorusGeometry(r, 0.035, 6, 24), vine, 0, -0.05, 0, m.torso);
      v.rotation.set(Math.PI / 2, tilt, 0); v.scale.set(1, 0.75, 1);
    }
    for (let i = 0; i < 8; i++) {
      const l = P(new THREE.SphereGeometry(0.13, 10, 6), leaf, 0, 0, 0, i < 5 ? m.torso : m.head);
      l.scale.set(1, 0.18, 0.55);
      if (i < 5) l.position.set((rnd() - 0.5) * 1.1, 0.25 + rnd() * 0.2, (rnd() - 0.5) * 0.7);
      else l.position.set((rnd() - 0.5) * 0.4, 0.18, (rnd() - 0.5) * 0.4);
      l.rotation.set(rnd() - 0.5, rnd() * 3, rnd() - 0.5);
    }
    const petal = MAT.glow(0xff6ad5); petal.emissiveIntensity = 0.6;
    for (let i = 0; i < 5; i++) {                                              // a flower on its head
      const a = i / 5 * Math.PI * 2, p = P(new THREE.SphereGeometry(0.07, 10, 6), petal, Math.cos(a) * 0.08, 0.26, Math.sin(a) * 0.08 + 0.05, m.head);
      p.scale.set(1, 0.3, 1.6); p.rotation.y = -a;
    }
    P(new THREE.SphereGeometry(0.05, 10, 8), MAT.glow(0xffe04a), 0, 0.28, 0.05, m.head);
  } else if (kind === "beetle") {
    const shell = new THREE.MeshPhysicalMaterial({ color: 0x1f8a4a, roughness: 0.2, metalness: 0.7, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 });
    for (const s of [-1, 1]) {
      const half = P(new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI), shell, s * 0.2, 0.22, 0.05, m.body);
      half.rotation.set(0, s * Math.PI / 2, s * -0.35); half.scale.set(1, 0.7, 1.3);
      const ant = P(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5), m.mats[1], s * 0.1, 0.25, -0.55, m.body);
      ant.rotation.set(-1.0, 0, s * 0.35);
    }
  } else if (kind === "shade") {
    for (const s of [-1, 1]) {
      const horn = P(new THREE.ConeGeometry(0.035, 0.28, 8), m.mats[1], s * 0.08, 0.24, 0.16, m.head);
      horn.rotation.set(0.9, 0, s * -0.3);
      const spike = P(new THREE.ConeGeometry(0.04, 0.2, 6), m.mats[1], s * 0.24, 0.62, 0, m.chest);
      spike.rotation.z = s * -0.6;
    }
    const orbit = joint(0, 0.4, 0, m.chest);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; P(new THREE.SphereGeometry(0.05, 10, 8), MAT.glow(L.glow), Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45, orbit); }
    extra = (t) => { orbit.rotation.y = t * 2.2; orbit.position.y = 0.4 + Math.sin(t * 1.7) * 0.08; };
  } else if (kind === "moth") {
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x5a3a8a, emissive: 0x6a2aaa, emissiveIntensity: 0.5, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.6 });
    const wings = [];
    for (const s of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.bezierCurveTo(s * 0.6, 0.9, s * 1.8, 0.9, s * 1.9, 0.2); shape.bezierCurveTo(s * 1.6, -0.4, s * 1.0, -0.9, s * 0.4, -0.7); shape.lineTo(0, 0);
      const geo = new THREE.ShapeGeometry(shape, 16); geo.rotateX(-Math.PI / 2);
      const w = joint(s * 0.3, 0.15, 0.1, m.body);
      P(geo, wingMat, 0, 0, 0, w);
      P(new THREE.CircleGeometry(0.2, 16), MAT.glow(0xff6ad5), s * 1.2, 0.01, -0.15, w).rotation.x = -Math.PI / 2;   // eye spots
      wings.push(w);
    }
    extra = (t) => { const f = Math.sin(t * 5) * 0.4; wings[0].rotation.z = -f; wings[1].rotation.z = f; };
  } else if (kind === "toxic") {
    const tank = P(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 14), m.mats[1], 0, 0.38, 0.17, m.chest);
    tank.rotation.x = 0.1;
    P(new THREE.CylinderGeometry(0.092, 0.092, 0.12, 14), glow, 0, 0.38, 0.17, m.chest);
    P(roundBox(0.12, 0.08, 0.08, 0.03), m.mats[1], 0, -0.04, -0.17, m.head);       // gas mask
    for (const s of [-1, 1]) P(new THREE.CylinderGeometry(0.03, 0.035, 0.06, 10), glow, s * 0.06, -0.06, -0.2, m.head).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) P(new THREE.SphereGeometry(0.025 + rnd() * 0.025, 8, 6), glow, (rnd() - 0.5) * 0.4, 0.3 + rnd() * 0.3, 0.05 + rnd() * 0.08, m.chest);
  } else if (kind === "spore") {
    const sacs = [];
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.3;
      const sac = P(new THREE.SphereGeometry(0.11 + rnd() * 0.08, 12, 8), MAT.glow(L.lights[i % 3]), Math.cos(a) * 0.75, -0.28, Math.sin(a) * 0.75, m.body);
      sac.material.emissiveIntensity = 1.2; sacs.push(sac);
      P(new THREE.ConeGeometry(0.03, 0.6, 5), m.mats[0], Math.cos(a + 0.5) * 0.5, -0.6, Math.sin(a + 0.5) * 0.5, m.body).rotation.x = Math.PI;   // tendrils
    }
    extra = (t) => sacs.forEach((s, i) => s.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.15));
  } else if (kind === "moonbot") {
    const gold = solidMat(0xd8a83a, 0.2, 1);
    const visor = P(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 0, -0.2, m.head);
    visor.rotation.x = -Math.PI / 2; visor.scale.set(1.15, 1, 0.5);
    const dish = P(new THREE.ConeGeometry(0.14, 0.08, 16, 1, true), m.mats[0], -0.22, 0.32, 0.05, m.head);
    dish.rotation.z = 0.6; dish.material = Object.assign(m.mats[0].clone(), { side: THREE.DoubleSide });
    P(roundBox(0.7, 0.6, 0.3, 0.06), m.mats[0], 0, 0.05, 0.52, m.torso);          // backpack with two gold tanks
    for (const s of [-1, 1]) P(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 12), gold, s * 0.24, 0.05, 0.72, m.torso);
  } else if (kind === "satellite") {
    const panel = new THREE.MeshStandardMaterial({ color: 0x1a2a6a, roughness: 0.25, metalness: 0.7, emissive: 0x0a1a4a, emissiveIntensity: 0.4 });
    for (const s of [-1, 1]) {
      P(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), m.mats[1], s * 0.65, 0, 0, m.body).rotation.z = Math.PI / 2;
      for (let i = 0; i < 2; i++) P(new THREE.BoxGeometry(0.5, 0.02, 0.42), panel, s * (1.0 + i * 0.54), 0, 0, m.body);
    }
    const dish = P(new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, 0.9), Object.assign(m.mats[0].clone(), { side: THREE.DoubleSide }), 0, 0.85, 0, m.body);
    dish.rotation.x = Math.PI;
    P(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), m.mats[1], 0, 0.5, 0, m.body);
  }
  if (typeof MORE_LOOK_PARTS !== "undefined" && MORE_LOOK_PARTS[kind]) extra = MORE_LOOK_PARTS[kind](m, L, P, rnd) || null;   // the newest planets' enemies (more-bosses.js)
  if (L.rough) { m.mats[0].roughness = L.rough; m.mats[0].metalness = 0.35; }
  dimReflections(m.root, 0.4);
  if (L.like === "drone" || L.like === "walker") {
    const anim = L.like === "drone" ? (mm, s, mv, time) => animateDrone(mm, time) : (mm, s, mv) => animateWalker(mm, s, mv);
    m.anim = (mm, s, mv, time) => { anim(mm, s, mv, time); if (extra) extra(time); };
  } else m.anim = (mm, s, mv, time) => { base(mm, s, mv, time); if (extra) extra(time); };
  return m;
}

// ================= The bosses =================

// Pyros-3: THE INFERNO TITAN. A flying giant made of black volcanic rock with glowing lava cracks,
// huge fists, flames roaring underneath, and a magma core in its chest (its weak spot).
const titanTextures = {};
const LAVA_TITAN = { rock: [45, 40, 38], crack: [255, 110, 25], glow: 0xff5a1a, hot: 0xffa02a, flame: 0xff6a1a, flame2: 0xffd27a };
function makeTitan(p = LAVA_TITAN) {                // (also the Thunder Titan, with storm colors)
  const key = p.crack.join();
  if (!titanTextures[key]) {
    const crack = (u, v) => Math.abs(noise2(u * 9, v * 9, 9) - 0.5) < 0.03 || Math.abs(noise2(u * 23 + 5, v * 23, 23) - 0.5) < 0.02;
    const map = noiseTexture(512, (u, v) => { const n = fbm(u * 8, v * 8, 4, 8), R = p.rock; return crack(u, v) ? p.crack.map((c) => c * 0.35) : [R[0] + n * 45, R[1] + n * 38, R[2] + n * 34]; }, 1);
    const glow = noiseTexture(512, (u, v) => crack(u, v) ? p.crack : [0, 0, 0], 1);
    map.encoding = glow.encoding = THREE.sRGBEncoding;
    titanTextures[key] = { map, glow };
  }
  const rock = new THREE.MeshStandardMaterial({ map: titanTextures[key].map, emissive: 0xffffff, emissiveMap: titanTextures[key].glow, emissiveIntensity: 1.4, roughness: 0.95, metalness: 0 });
  const basalt = solidMat(0x1e1a18, 0.9, 0.05), core = MAT.glow(p.glow), hot = MAT.glow(p.hot);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(lumpyGeo(3, 1, 32), rock, 0, 0, 0).scale.set(1.3, 1.1, 1);                    // the big chest
  P(lumpyGeo(2.2, 2, 24), rock, 0, -2.4, 0.2).scale.set(1, 0.7, 0.9);              // the belly
  const head = joint(0, 3.3, -0.5, body);
  P(lumpyGeo(1.2, 3, 20), rock, 0, 0, 0, head);
  for (const s of [-1, 1]) P(new THREE.SphereGeometry(0.22, 12, 8), hot, s * 0.45, 0.15, -1.0, head);
  P(new THREE.BoxGeometry(0.9, 0.12, 0.1), hot, 0, -0.35, -1.05, head);            // glowing mouth
  // The magma core in its chest, inside a ring of rocks.
  const coreJ = joint(0, 0.5, -3.1, body);
  P(new THREE.SphereGeometry(1.1, 24, 16), core, 0, 0, 0, coreJ).name = "head";
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; P(lumpyGeo(0.5, i + 9, 10), basalt, Math.cos(a) * 1.3, Math.sin(a) * 1.3, 0.2, coreJ); }
  // Shoulders, arms and fists.
  const arms = [], fists = [];
  for (const s of [-1, 1]) {
    P(lumpyGeo(1.5, s + 5, 20), rock, s * 3.7, 1.9, 0);
    const arm = joint(s * 3.9, 1.2, 0, body);
    P(lumpyGeo(0.9, s + 7, 16), rock, 0, -1.6, 0, arm).scale.set(1, 1.9, 1);
    const fist = joint(0, -3.6, -0.3, arm);
    P(lumpyGeo(1.35, s + 11, 20), rock, 0, 0, 0, fist);
    P(new THREE.SphereGeometry(0.5, 12, 8), hot, 0, -0.3, -1.1, fist);
    arms.push(arm); fists.push(fist);
  }
  for (let i = 0; i < 6; i++) {                                                     // glowing crystals on its back
    const c = P(new THREE.ConeGeometry(0.35, 1.6 + (i % 3) * 0.5, 6), hot, (i - 2.5) * 0.9, 2.2 + Math.sin(i) * 0.4, 2.3);
    c.rotation.x = 0.6; c.rotation.z = (i - 2.5) * 0.15;
  }
  const flames = [];
  for (const [x, z] of [[-1.2, 0.3], [1.2, 0.3], [0, -0.4]]) {                       // flames underneath keep it flying
    const f = P(new THREE.ConeGeometry(0.8, 3.2, 14, 1, true), flameMat(p.flame), x, -5.0, z); f.rotation.x = Math.PI;
    const g = P(new THREE.ConeGeometry(0.4, 2.2, 12, 1, true), flameMat(p.flame2), x, -4.6, z); g.rotation.x = Math.PI;
    flames.push(f, g);
  }
  const muzzles = [joint(0, 0.5, -4.3, body), joint(0, -1.0, -1.6, fists[0]), joint(0, -1.0, -1.6, fists[1])];
  return { root, body, head, arms, fists, flames, muzzles, core: coreJ, coreMat: core, mats: [basalt], anim: animateTitan };
}
function animateTitan(m, t, charge) {
  m.body.position.y = Math.sin(t * 1.2) * 0.4;
  m.arms[0].rotation.x = Math.sin(t * 0.9) * 0.25 + charge * 0.6;          // fists swing forward when it attacks
  m.arms[1].rotation.x = Math.sin(t * 0.9 + 1.5) * 0.25 + charge * 0.6;
  m.head.rotation.y = Math.sin(t * 0.6) * 0.2;
  m.flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 25 + i * 1.7) * 0.15, 1));
  m.coreMat.emissiveIntensity = 2 + Math.sin(t * 3) * 0.4 + charge * 4;
}

// Verdania: THE HIVE QUEEN. A giant robot wasp in gold and black armor, with four buzzing glass wings,
// a long striped tail with a stinger cannon, and two huge glowing green eyes (its weak spot).
function makeHive() {
  const gold = solidMat(0xc89a2a, 0.3, 0.85), dark = solidMat(0x1a1c14, 0.45, 0.6), eye = MAT.glow(0x9dff5a);
  const wingMat = new THREE.MeshPhysicalMaterial({ color: 0xd8ffe8, roughness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, iridescence: 1 });
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(new THREE.SphereGeometry(1.8, 28, 18), gold, 0, 0, 0).scale.set(1, 0.9, 1.3);           // thorax
  P(new THREE.SphereGeometry(1.85, 28, 18, 0, Math.PI * 2, 0, 0.9), dark, 0, 0.05, 0).scale.set(1, 0.9, 1.3);
  const head = joint(0, 0.3, -2.5, body);
  P(new THREE.SphereGeometry(1.15, 24, 16), dark, 0, 0, 0, head).scale.set(1, 0.95, 0.9);
  for (const s of [-1, 1]) {
    const e = P(new THREE.SphereGeometry(0.7, 20, 14), eye, s * 0.72, 0.25, -0.45, head);
    e.scale.set(0.65, 1, 0.85); e.name = "head";
    const jaw = P(new THREE.ConeGeometry(0.18, 1.1, 8), gold, s * 0.35, -0.75, -0.75, head);
    jaw.rotation.set(-Math.PI / 2 - 0.5, 0, s * 0.45);
    const ant = P(limbGeo(0.05, 0.03, 2.2, 6), dark, s * 0.3, 0.9, -0.5, head);
    ant.rotation.set(-2.3, 0, s * -0.4);
  }
  // The striped tail (it curls under when it shoots) with the stinger cannon.
  const tail = joint(0, -0.2, 1.8, body);
  tail.rotation.x = 0.35;
  for (let i = 0; i < 6; i++) P(new THREE.SphereGeometry(1.45 - i * 0.18, 22, 14), i % 2 ? dark : gold, 0, 0, 0.9 + i * 0.95, tail).scale.set(1, 0.9, 0.85);
  const sting = P(new THREE.ConeGeometry(0.3, 1.6, 10), dark, 0, 0, 6.9, tail);
  sting.rotation.x = Math.PI / 2;
  const stingTip = joint(0, 0, 7.8, tail);
  P(new THREE.SphereGeometry(0.22, 10, 8), eye, 0, 0, 7.6, tail);
  // Four buzzing wings and six legs.
  const wings = [];
  for (const [s, z, len] of [[-1, -0.5, 4.6], [1, -0.5, 4.6], [-1, 0.6, 3.6], [1, 0.6, 3.6]]) {
    const w = joint(s * 0.7, 1.4, z, body);
    const wing = P(new THREE.CircleGeometry(1, 24), wingMat, s * len * 0.5, 0, 0, w);
    wing.rotation.x = -Math.PI / 2; wing.scale.set(len * 0.5, 0.9, 1);
    wings.push({ w, s });
  }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const leg = P(limbGeo(0.14, 0.07, 2.4, 8), dark, s * 1.2, -1.2, -0.8 + i * 0.8);
    leg.rotation.set(0.3, 0, s * 0.5);
  }
  const nest = joint(0, -1.8, 0.5, body);
  dimReflections(root, 0.45);
  return { root, body, head, tail, wings, nest, muzzles: [stingTip, joint(0, -0.6, -1.4, head)], core: head, coreMat: eye, mats: [gold, dark] };
}
function animateHive(m, t, charge) {
  m.wings.forEach(({ w, s }, i) => (w.rotation.z = s * Math.sin(t * 38 + i) * 0.35));
  m.body.position.y = Math.sin(t * 2.3) * 0.35;
  m.tail.rotation.x = 0.35 + charge * 0.7 + Math.sin(t * 1.4) * 0.08;
  m.head.rotation.y = Math.sin(t * 0.8) * 0.15;
  m.coreMat.emissiveIntensity = 1.8 + charge * 3;
}

// Nyx-4: THE VOID WRAITH. A giant glowing purple space jellyfish with a see-through bell, a ring of
// eight waving tentacles, a floating glowing ring, and one huge eye (its weak spot).
function makeWraith() {
  const bellMat = new THREE.MeshPhysicalMaterial({ color: 0x7a4ac8, emissive: 0x5a1aaa, emissiveIntensity: 0.5, transparent: true, opacity: 0.6, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const flesh = new THREE.MeshStandardMaterial({ color: 0x3a2a5a, emissive: 0x2a0a4a, emissiveIntensity: 0.4, roughness: 0.5, map: getGraySkin() });
  const rim = MAT.glow(0xd06aff), white = solidMat(0xf0eaff, 0.3, 0), iris = MAT.glow(0xff4ad5);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(latheGeo([[-0.6, 3.8], [0.3, 3.6], [1.6, 3.0], [2.8, 1.8], [3.3, 0.6], [3.4, 0.001]], 40), bellMat, 0, 0, 0);   // the bell
  P(new THREE.TorusGeometry(3.75, 0.14, 8, 64), rim, 0, -0.55, 0).rotation.x = Math.PI / 2;
  P(new THREE.SphereGeometry(1.6, 24, 16), MAT.glow(0x9a4aff), 0, 1.4, 0);                // the glowing brain inside
  for (let i = 0; i < 12; i++) {                                                         // glowing spots around the bell
    const a = i / 12 * Math.PI * 2;
    P(new THREE.SphereGeometry(0.16, 10, 8), rim, Math.cos(a) * 3.15, 0.9, Math.sin(a) * 3.15);
  }
  // The eye, on the front under the bell.
  const eyeJ = joint(0, -0.9, -2.2, body);
  P(new THREE.SphereGeometry(1.0, 24, 16), white, 0, 0, 0, eyeJ).name = "head";
  P(new THREE.SphereGeometry(0.5, 18, 12), iris, 0, 0, -0.62, eyeJ).name = "head";
  P(new THREE.SphereGeometry(0.22, 12, 8), solidMat(0x05020a, 0.2, 0), 0, 0, -1.0, eyeJ);
  // Tentacles: each is a chain of pieces that wave.
  const tentacles = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2, chain = [];
    let j = joint(Math.cos(a) * 2.6, -0.6, Math.sin(a) * 2.6, body);
    for (let k = 0; k < 6; k++) {
      P(limbGeo(0.34 - k * 0.05, 0.3 - k * 0.05, 1.5, 10), flesh, 0, 0, 0, j);
      if (k % 2 === 0) P(new THREE.SphereGeometry(0.1, 8, 6), rim, 0, -0.75, -0.25 + k * 0.02, j);
      chain.push(j);
      j = joint(0, -1.4, 0, j);
    }
    tentacles.push({ chain, a });
  }
  const halo = joint(0, 0.5, 0, body);
  P(new THREE.TorusGeometry(5.5, 0.1, 6, 80), rim, 0, 0, 0, halo).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P(new THREE.OctahedronGeometry(0.4), rim, Math.cos(a) * 5.5, 0, Math.sin(a) * 5.5, halo); }
  return { root, body, eye: eyeJ, tentacles, halo, muzzles: [joint(0, 0, -1.2, eyeJ)], core: eyeJ, coreMat: iris, mats: [white, flesh] };
}
function animateWraith(m, t, charge) {
  const pulse = Math.sin(t * 1.8);
  m.body.position.y = pulse * 0.6;
  m.body.scale.set(1 + pulse * 0.04, 1 - pulse * 0.05, 1 + pulse * 0.04);
  m.tentacles.forEach(({ chain, a }, i) => chain.forEach((j, k) => {
    j.rotation.x = Math.sin(t * 1.6 + i + k * 0.6) * 0.18 + (k === 0 ? Math.sin(a) * 0.3 : 0);
    j.rotation.z = Math.cos(t * 1.3 + i * 0.7 + k * 0.5) * 0.18 - (k === 0 ? Math.cos(a) * 0.3 : 0);
  }));
  m.halo.rotation.y = t * 0.5; m.halo.rotation.x = Math.sin(t * 0.4) * 0.2;
  m.coreMat.emissiveIntensity = 2 + charge * 4;
  m.eye.scale.setScalar(1 + charge * 0.15);
}

// Toxica: THE PLAGUE HYDRA. A flying three-headed swamp serpent with green scaly skin, see-through
// wings, a long tail, and glowing yellow eyes on every head (its weak spots). It spits acid.
function makeHydra() {
  const skin = new THREE.MeshPhysicalMaterial({ color: 0x5f9a3a, map: getGraySkin(), roughness: 0.45, clearcoat: 0.4, envMapIntensity: 0.4 });
  const belly = solidMat(0xc8c878, 0.6, 0), dark = solidMat(0x22281a, 0.5, 0.2), eye = MAT.glow(0xeaff3a), acid = MAT.glow(0x9aff3a);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x6a8a3a, emissive: 0x2a4a10, emissiveIntensity: 0.4, transparent: true, opacity: 0.7, side: THREE.DoubleSide, roughness: 0.6 });
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(new THREE.SphereGeometry(2.1, 28, 18), skin, 0, 0, 0).scale.set(1, 0.85, 1.6);
  P(new THREE.SphereGeometry(1.8, 24, 14), belly, 0, -0.6, 0).scale.set(0.95, 0.6, 1.5);
  for (let i = 0; i < 7; i++) P(new THREE.ConeGeometry(0.25, 0.9, 6), dark, 0, 1.75, -2 + i * 0.7).rotation.x = 0.4;   // back spikes
  const necks = [], heads = [], muzzles = [];
  for (const s of [-1, 0, 1]) {
    const neck = joint(s * 1.1, 0.6, -2.4, body);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.6, 1.8, -0.8), new THREE.Vector3(s * 1.2, 2.4, -2.6));
    P(new THREE.TubeGeometry(curve, 16, 0.45, 12), skin, 0, 0, 0, neck);
    const head = joint(s * 1.2, 2.4, -2.6, neck);
    P(new THREE.SphereGeometry(0.75, 20, 14), skin, 0, 0, -0.3, head).scale.set(0.85, 0.7, 1.4);
    const jaw = P(new THREE.SphereGeometry(0.55, 16, 10), belly, 0, -0.35, -0.55, head); jaw.scale.set(0.75, 0.45, 1.3);
    for (const e of [-1, 1]) P(new THREE.SphereGeometry(0.16, 12, 8), eye, e * 0.35, 0.22, -0.8, head).name = "head";
    for (const e of [-1, 1]) { const horn = P(new THREE.ConeGeometry(0.1, 0.7, 6), dark, e * 0.3, 0.45, 0.1, head); horn.rotation.x = 0.9; }
    P(new THREE.SphereGeometry(0.15, 10, 8), acid, 0, -0.2, -1.3, head);               // dripping acid in its mouth
    necks.push(neck); heads.push(head); muzzles.push(joint(0, -0.2, -1.5, head));
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.6); shape.lineTo(s * 3, -2.2); shape.lineTo(s * 6.5, 0.6); shape.lineTo(s * 4.5, 0.2); shape.lineTo(s * 3.2, 1.4); shape.lineTo(s * 1.6, 0.8); shape.lineTo(0, 1.8); shape.lineTo(0, -1.6);
    const geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2);
    const w = joint(s * 1.5, 0.8, -0.2, body);
    P(geo, wingMat, 0, 0, 0, w);
    P(limbGeo(0.12, 0.06, 6.6, 6), dark, 0, 0, 0, w).rotation.set(0, 0, s * (Math.PI / 2 + 0.35));   // the wing's bone
    wings.push(w);
  }
  const tail = joint(0, -0.2, 3.2, body);
  P(limbGeo(0.7, 0.08, 6.5, 14), skin, 0, 0, 0, tail).rotation.x = -Math.PI / 2;
  P(new THREE.ConeGeometry(0.4, 1.2, 6), dark, 0, 0, 6.6, tail).rotation.x = Math.PI / 2;
  dimReflections(root, 0.35);
  return { root, body, necks, heads, wings, tail, muzzles, core: heads[1], coreMat: eye, mats: [skin, belly] };
}
function animateHydra(m, t, charge) {
  const flap = Math.sin(t * 1.5);
  m.wings[0].rotation.z = flap * 0.4; m.wings[1].rotation.z = -flap * 0.4;
  m.body.position.y = -flap * 0.5;
  m.necks.forEach((n, i) => { n.rotation.x = Math.sin(t * 1.3 + i * 2) * 0.12 - charge * 0.25; n.rotation.y = Math.sin(t * 0.9 + i) * 0.15; });
  m.heads.forEach((h, i) => (h.rotation.y = Math.sin(t * 1.7 + i * 1.3) * 0.3));
  m.tail.rotation.y = Math.sin(t * 1.1) * 0.3;
  m.coreMat.emissiveIntensity = 2 + charge * 4;
}

// Luminar-5: THE LUNAR WARDEN. A giant flying robot in white and gold armor: rocket thrusters instead of
// legs, a cannon on each arm, missile pods on its shoulders, a laser in its chest, and a glowing visor (its weak spot).
const MOON_WARDEN = { white: 0xe8e6e0, gold: 0xd8a83a, glow: 0x8ad8ff, visor: 0x6ad8ff, flame: 0x6ac8ff, rough: 0.4 };
function makeWarden(p = MOON_WARDEN) {              // (also the rusty Scrap Tyrant)
  const white = solidMat(p.white, p.rough, 0.25), gold = solidMat(p.gold, 0.25, 0.95), dark = MAT.dark(), cyan = MAT.glow(p.glow), visor = MAT.glow(p.visor);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(roundBox(4.2, 3.2, 2.6, 0.5), white, 0, 0, 0);
  P(roundBox(3.4, 0.4, 2.7, 0.15), gold, 0, 0.9, 0);
  P(roundBox(2.6, 1.6, 2.0, 0.4), white, 0, -2.2, 0);                                // waist
  const chest = joint(0, 0.1, -1.35, body);
  P(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 28), dark, 0, 0, 0, chest).rotation.x = Math.PI / 2;
  P(new THREE.CircleGeometry(0.6, 28), cyan, 0, 0, -0.11, chest).rotation.y = Math.PI;
  const head = joint(0, 2.25, -0.1, body);
  P(roundBox(1.5, 1.2, 1.4, 0.35), white, 0, 0, 0, head);
  P(roundBox(1.25, 0.32, 0.1, 0.05), visor, 0, 0.05, -0.72, head).name = "head";
  P(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), gold, 0.5, 0.9, 0, head);
  P(new THREE.SphereGeometry(0.1, 8, 6), MAT.glow(0xff3a2a), 0.5, 1.42, 0, head);
  const arms = [], muzzles = [];
  for (const s of [-1, 1]) {
    P(roundBox(1.7, 1.3, 1.7, 0.35), gold, s * 3.0, 1.0, 0);                          // shoulder
    const pod = joint(s * 3.0, 2.0, 0.1, body);                                         // missile pod
    P(roundBox(1.3, 0.8, 1.4, 0.2), white, 0, 0, 0, pod);
    for (let i = 0; i < 4; i++) P(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), MAT.glow(0xff5a3a), (i % 2 - 0.5) * 0.6, 0.41, (Math.floor(i / 2) - 0.5) * 0.6, pod);
    const arm = joint(s * 3.0, 0.4, 0, body);
    P(roundBox(1.0, 2.0, 1.0, 0.25), white, 0, -1.0, 0, arm);
    const fore = joint(0, -2.0, 0, arm);
    P(new THREE.CylinderGeometry(0.45, 0.55, 2.8, 16), white, 0, 0, -0.9, fore).rotation.x = Math.PI / 2;
    P(new THREE.TorusGeometry(0.42, 0.08, 8, 20), cyan, 0, 0, -2.3, fore);
    arms.push(arm);
    muzzles.push(joint(0, 0, -2.6, fore));
    muzzles.push(joint(0, 0.6, 0, pod));
  }
  const flames = [];
  for (const [x, z] of [[-0.7, 0.4], [0.7, 0.4], [-0.7, -0.4], [0.7, -0.4]]) {
    P(new THREE.CylinderGeometry(0.35, 0.5, 0.6, 14), dark, x, -3.2, z);
    const f = P(new THREE.ConeGeometry(0.4, 2.4, 14, 1, true), flameMat(p.flame), x, -4.7, z); f.rotation.x = Math.PI;
    flames.push(f);
  }
  dimReflections(root, 0.45);
  return { root, body, head, arms, flames, chest, muzzles, cannons: [joint(0, 0, -0.3, chest)], core: head, coreMat: visor, chestMat: cyan, mats: [white, gold], anim: animateWarden };
}
function animateWarden(m, t, charge) {
  m.body.position.y = Math.sin(t * 1.4) * 0.4;
  m.arms[0].rotation.x = Math.sin(t * 1.1) * 0.08;
  m.arms[1].rotation.x = Math.sin(t * 1.1 + 1) * 0.08;
  m.head.rotation.y = Math.sin(t * 0.7) * 0.25;
  m.flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 28 + i * 2) * 0.15, 1));
  m.chestMat.emissiveIntensity = 1.5 + charge * 5;
  m.coreMat.emissiveIntensity = 2 + Math.sin(t * 2) * 0.3;
}
