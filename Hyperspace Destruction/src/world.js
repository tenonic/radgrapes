// The alien planet: rolling red-rock ground, boulders, glowing crystals, alien plants,
// a dusty sky with a ringed planet and two moons, sunlight with shadows, and haze in the distance.

// ---- Noise: smooth random bumps, used for the ground and the textures ----
function hash2(x, y, period) {
  if (period) { x = ((x % period) + period) % period; y = ((y % period) + period) % period; }
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise2(x, y, period) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, period), b = hash2(xi + 1, yi, period), c = hash2(xi, yi + 1, period), d = hash2(xi + 1, yi + 1, period);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// Several layers of noise, each smaller: big hills with little bumps on them.
function fbm(x, y, octaves = 5, period = 0) {
  let sum = 0, amp = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) { sum += amp * noise2(x * f, y * f, period ? period * f : 0); f *= 2; amp *= 0.5; }
  return sum;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The planet being played (picked in the main menu).
let PLANET = CFG.maps.kessara;
function setPlanet(id) {
  PLANET = CFG.maps[id] || CFG.maps.kessara;
  if (PLANET.world) Object.assign(CFG.world, PLANET.world);           // (BASE is a much bigger world)
}

// How high the ground is at a spot. Flat-ish in the middle, hills around, mountains at the edge.
// On a planet with a frozen lake, you walk on the ice over the low places.
// BASE (the metal city): its layout. Roads every 80 m both ways, canals of sea water between them,
// and the open sea all around the city. A huge bridge goes east from the city, over the sea, to an island.
// West of the city, on land of its own, is the airport (a runway, a terminal, a control tower and airplanes).
const CITY = { half: 1640, roads: [], roadW: 14, canals: [-1320, -920, -520, -120, 120, 520, 920, 1320], canalW: 24, top: 2,
  bridge: { x0: 1640, x1: 2640, width: 26, rise: 26 }, island: { x: 2840, z: 0, half: 200 },
  airport: { x0: -2900, x1: -1640, z0: -560, z1: 400, rz: -380 } };       // (rz: where the runway is)
for (let r = -1600; r <= 1600; r += 80) CITY.roads.push(r);
const inAirport = (x, z) => { const A = CITY.airport; return x > A.x0 && x <= A.x1 + 8 && z > A.z0 && z < A.z1; };
// The bridge's road height: it rises in a long gentle arch over the sea and comes back down.
function bridgeY(x) {
  const B = CITY.bridge, t = Math.min(1, Math.max(0, (x - B.x0) / (B.x1 - B.x0)));
  return CITY.top + Math.sin(Math.PI * t) * B.rise;
}
function cityHeight(x, z) {
  const C = CITY, B = C.bridge, I = C.island, m = Math.max(Math.abs(x), Math.abs(z));
  if (x > B.x0 && x < B.x1 && Math.abs(z) < B.width / 2) return bridgeY(x);                  // on the bridge
  if (Math.abs(x - I.x) < I.half && Math.abs(z - I.z) < I.half) return C.top;              // the island at the end of the bridge
  if (inAirport(x, z)) return C.top;                                                        // the airport's land
  if (m > C.half) return C.top - Math.min(1, (m - C.half) / 3) * 42;                 // the city's edge, then the deep sea
  const road = C.roads.some((r) => Math.abs(x - r) < C.roadW / 2 + 1 || Math.abs(z - r) < C.roadW / 2 + 1);
  let cd = Infinity;
  for (const c of C.canals) cd = Math.min(cd, Math.abs(x - c), Math.abs(z - c));
  if (cd < C.canalW / 2 && !road) return C.top - Math.min(1, (C.canalW / 2 - cd) / 2.5) * 10;   // a canal (roads cross on bridges)
  return C.top;
}
// Can a boat be here? (Water that's deep enough. Boats go under the canal bridges, and under the big bridge where it's high enough.)
function boatWater(x, z) {
  const C = CITY, B = C.bridge;
  if (!PLANET.metal) return inWater(x, z);
  if (x > B.x0 && x < B.x1 && Math.abs(z) < B.width / 2 && bridgeY(x) - 3 < 2.5) return false;   // the big bridge is too low here
  const I = C.island, m = Math.max(Math.abs(x), Math.abs(z));
  if (Math.abs(x - I.x) < I.half + 1 && Math.abs(z - I.z) < I.half + 1) return false;
  const A = C.airport; if (x > A.x0 - 1 && x < A.x1 + 9 && z > A.z0 - 1 && z < A.z1 + 1) return false;
  if (m > C.half + 1) return true;                                              // the open sea
  let cd = Infinity;
  for (const c of C.canals) cd = Math.min(cd, Math.abs(x - c), Math.abs(z - c));
  return cd < C.canalW / 2 - 1.5;                                               // a canal
}
// A metal floor plate pattern (u, v from 0 to 1, repeating): 2 x 2 plates with grooves between them and rivets.
// Returns [height 0..1, shade 0..1].
function metalPanel(u, v) {
  const N = 2, pu = u * N, pv = v * N, cu = pu - Math.floor(pu), cv = pv - Math.floor(pv);
  const edge = Math.min(cu, cv, 1 - cu, 1 - cv);
  let h = smooth(0.004, 0.02, edge);                                   // the groove between plates
  const ru = Math.min(cu, 1 - cu), rv = Math.min(cv, 1 - cv);
  if (Math.hypot(ru - 0.05, rv - 0.05) < 0.014) h = 1.25;              // rivets in the corners
  const plate = hash2(Math.floor(pu), Math.floor(pv), N);
  const brushed = noise2(u * 3, v * 400, 0) * 0.5 + noise2(u * 300, v * 2, 0) * 0.15;
  const shade = 0.78 + plate * 0.18 + brushed * 0.14 + fbm(u * 8, v * 8, 4, 8) * 0.1 - (1 - h) * 0.35;
  return [h, shade];
}
function heightAt(x, z) {
  if (PLANET.metal) return cityHeight(x, z);
  if (!PLANET.country) return terrainHeight(x, z);
  // A country: the land around its airport (and the town by it) is flattened to one level.
  const F = PLANET.country.flat, dx = Math.max(F[0] - x, 0, x - F[1]), dz = Math.max(F[2] - z, 0, z - F[3]);
  const f = 1 - smooth(0, 90, Math.hypot(dx, dz)), h = terrainHeight(x, z);
  return h + (PLANET.country.y - h) * f;
}
function terrainHeight(x, z) {
  const P = PLANET, o = P.offset, d = Math.hypot(x, z);
  let h = (fbm(x * 0.0045 + o, z * 0.0045 + o, 5) - 0.45) * P.hills;
  h += (1 - Math.abs(noise2(x * 0.012 + o, z * 0.012) * 2 - 1)) * P.ridges;   // sharp ridges
  h += fbm(x * 0.06, z * 0.06, 3) * 1.4;                              // small bumps
  h *= 0.35 + 0.65 * smooth(20, 90, d);                                // the start is flatter
  h += smooth(CFG.world.edge - 20, CFG.world.edge + 80, d) * (70 + fbm(x * 0.01, z * 0.01, 4) * 60);               // mountains all around the edge
  if (P.lake == null) return h;
  if (P.lakeType && P.lakeType !== "ice") h = Math.max(h, (P.water ?? P.lake) + 2.5 - smooth(20, 50, d) * 9 + fbm(x * 0.06, z * 0.06, 3) * 1.4);   // you start on dry land, not in water or lava
  if (P.water != null && h < P.water) h = P.water + (h - P.water) * (P.deepen || 1);   // very deep seas: the seabed drops away fast
  return Math.max(h, P.lake);
}
// The top of the water on this planet (seas, lakes and acid), or null if there is none.
function waterTop() {
  const P = PLANET;
  if (P.water != null) return P.water;
  return P.lakeType === "water" || P.lakeType === "acid" ? P.lake + 0.7 : null;
}
// Is this spot under water?
function inWater(x, z) {
  const top = waterTop();
  return top != null && heightAt(x, z) < top - 0.05;
}
// Where you (and robots, shots and pickups) stand. Usually the ground, but in a deep sea you swim
// at the top of the water instead of walking on the seabed far below.
function standAt(x, z) {
  const h = heightAt(x, z);
  return PLANET.water != null ? Math.max(h, PLANET.water - 1.2) : h;
}

// ---- Textures, drawn in code (no picture files). They repeat without seams. ----
function noiseTexture(size, paint, repeat) {
  const can = document.createElement("canvas");
  can.width = can.height = size;
  const ctx = can.getContext("2d"), img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b] = paint(x / size, y / size), i = (y * size + x) * 4;
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(can);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 16;
  return tex;
}
// Grainy sand and pebbles (gray, so the ground's own colors show through).
function groundTextures(tint = [1, 0.97, 0.94]) {
  const P = 8, grain = (u, v) => fbm(u * P, v * P, 6, P) * 0.7 + hash2(Math.floor(u * 512), Math.floor(v * 512)) * 0.3;
  const color = noiseTexture(512, (u, v) => { const n = grain(u, v), c = 150 + n * 105; return [c * tint[0], c * tint[1], c * tint[2]]; }, 110);
  color.encoding = THREE.sRGBEncoding;
  const bump = noiseTexture(512, (u, v) => { const n = grain(u, v) * 255; return [n, n, n]; }, 110);
  return { color, bump };
}
function rockTexture(tint = [1.05, 0.86, 0.76]) {
  const P = 4;
  const tex = noiseTexture(512, (u, v) => {
    const n = fbm(u * P, v * P, 6, P), streak = noise2(u * 2, v * 24, 0) * 0.25;
    const c = 120 + (n + streak) * 110;
    return [c * tint[0], c * tint[1], c * tint[2]];
  }, 1);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// ---- The world ----
function createWorld(scene, renderer) {
  const W = CFG.world, P = PLANET, rand = mulberry(P.seed);
  const v3 = (a) => `vec3(${a.map((n) => n.toFixed(3)).join(",")})`;
  const world = { obstacles: [], solids: [], heightAt };

  // The sky: dusty orange at the horizon, deep blue-violet above, and a glow around the sun.
  const sunDir = new THREE.Vector3(...P.sunDir).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir }, night: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir; uniform float night;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 horizon = ${v3(P.sky.horizon)}, mid = ${v3(P.sky.mid)}, top = ${v3(P.sky.top)};
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        col = mix(col, top, smoothstep(0.25, 0.9, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        float low = clamp(1.0 - abs(sunDir.y) * 4.0, 0.0, 1.0) * (1.0 - night);              // sunrise and sunset: orange near the sun
        col = mix(col, vec3(1.0, 0.55, 0.3), low * pow(s, 3.0) * 0.55 * (1.0 - smoothstep(0.0, 0.5, h)));
        col += ${v3(P.sky.glow)} * (pow(s, 8.0) * 0.35 + pow(s, 300.0) * 3.0) * (1.0 - night);
        vec3 dark = mix(vec3(0.09, 0.12, 0.22), vec3(0.02, 0.03, 0.08), smoothstep(0.0, 0.6, h));    // the night sky
        col = mix(col, dark, night);
        gl_FragColor = vec4(pow(max(col, 0.0), vec3(2.2)) * 1.35, 1.0);   // (in linear light: the camera look in post.js finishes it)
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat);
  scene.add(sky);
  const skyThings = new THREE.Group();                 // the sky, planet and moons move with you (they are very far away)
  scene.add(skyThings);

  // A ringed planet and two moons hanging in the sky.
  if (P.giant) {                                         // (the countries on Earth-like worlds have no giant planet in the sky)
  const bands = noiseTexture(1024, (u, v) => { const n = noise2(0, v * 18) * 0.6 + noise2(u * 6, v * 60, 6) * 0.15; const B = P.giant.bands, S = P.giant.shade; return [B[0] + n * S[0], B[1] + n * S[1], B[2] + n * S[2]]; }, 1);
  bands.encoding = THREE.sRGBEncoding;
  const giant = new THREE.Mesh(new THREE.SphereGeometry(170, 128, 64), new THREE.MeshStandardMaterial({ map: bands, roughness: 1, fog: false }));
  giant.position.set(700, 520, -1100);
  giant.rotation.z = 0.35;
  giant.scale.setScalar(P.giant.size || 1);
  skyThings.add(giant);
  const ringTex = noiseTexture(1024, (u) => { const n = noise2(u * 40, 0) * 0.7 + 0.3; return [210 * n, 180 * n, 150 * n]; }, 1);
  const ring = new THREE.Mesh(new THREE.RingGeometry(220, 360, 256, 1), new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false }));
  // Map the ring texture across the ring's width.
  const pos = ring.geometry.attributes.position, uv = ring.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 220) / 140, 0.5);
  ring.position.copy(giant.position);
  ring.rotation.set(-1.25, 0.2, 0.35);
  ring.scale.setScalar(P.giant.size || 1);
  if (P.giant.ring) skyThings.add(ring);
  }
  for (const [x, y, z, r, c] of P.moons) {
    const moon = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 48), new THREE.MeshStandardMaterial({ color: c, roughness: 1, fog: false }));
    moon.position.set(x, y, z);
    skyThings.add(moon);
  }

  // Light: warm low sun with soft shadows, plus light from the sky.
  scene.fog = new THREE.FogExp2(P.fog, P.fogDensity);
  const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, 0.55);
  world.hemi = hemi;
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(P.sun, P.sunPower);
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);                  // sharp shadows
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 320 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  world.sun = sun;
  world.sunDir = sunDir;

  // Reflections: shiny things (robots, the visor) reflect this sky.
  const skyScene = new THREE.Scene();
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyScene, 0.04).texture;

  // The ground. Its color: red sand on flat parts, dark rock on slopes, darker in the low places.
  const GS = P.metal ? CITY.half * 2 + 16 : W.size, GN = P.metal ? Math.round(GS / 4) : W.segments;   // (BASE: the ground covers the city in 4 m pieces)
  world.groundRepeat = GS / (900 / 110);                                  // (the ground's pattern is always the same size)
  const geo = new THREE.PlaneGeometry(GS, GS, GN, GN);
  geo.rotateX(-Math.PI / 2);
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, heightAt(gp.getX(i), gp.getZ(i)));
  geo.computeVertexNormals();
  const colors = new Float32Array(gp.count * 3), gn = geo.attributes.normal;
  const sand = new THREE.Color(P.sand), dust = new THREE.Color(P.dust), rock = new THREE.Color(P.rock), c = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), y = gp.getY(i), slope = 1 - gn.getY(i);
    c.copy(sand).lerp(dust, fbm(x * 0.02, z * 0.02, 3));
    c.lerp(rock, smooth(0.12, 0.35, slope));
    c.multiplyScalar(0.8 + 0.25 * smooth(-12, 12, y));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const tex = groundTextures(P.grain);
  if (P.metal) {                                       // BASE: metal floor plates
    tex.color = noiseTexture(512, (u, v) => { const c = 120 + metalPanel(u, v)[1] * 110; return [c * P.grain[0], c * P.grain[1], c * P.grain[2]]; }, world.groundRepeat);
    tex.color.encoding = THREE.sRGBEncoding;
  }
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.color, bumpMap: tex.bump, bumpScale: 0.02,
    roughness: P.metal ? 0.42 : 0.97, metalness: P.metal ? 0.6 : 0, envMapIntensity: P.metal ? 1.0 : 0.4 }));
  ground.receiveShadow = true;
  scene.add(ground);
  world.ground = ground;

  // Boulders: lumpy rocks of a few shapes, scattered around. Robots and the player can't walk through them.
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTexture(P.rockTint), roughness: 0.9, metalness: 0.02, color: P.rockColor });
  const shapes = [];
  for (let k = 0; k < 6; k++) {
    const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      const n = fbm(v.x * 1.4 + k * 9, v.y * 1.4 + v.z * 1.1 + k * 3, 4);
      v.multiplyScalar(0.65 + n * 0.7);
      if (v.y < -0.2) v.y = -0.2 + (v.y + 0.2) * 0.3;                // flatter underneath
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    shapes.push(g);
  }
  const free = (x, z, r) => Math.hypot(x, z) > 14 && world.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1);
  for (let i = 0, tries = 0, nRocks = P.rocks ?? W.rocks; i < nRocks && tries < nRocks * 8; tries++) {
    const x = (rand() - 0.5) * W.edge * 2, z = (rand() - 0.5) * W.edge * 2;
    const big = rand() < 0.12, s = big ? 4 + rand() * 6 : 0.6 + rand() * 2.4;
    if (Math.hypot(x, z) > W.edge || !free(x, z, s)) continue;
    const m = new THREE.Mesh(shapes[i % shapes.length], rockMat);
    m.scale.set(s * (0.8 + rand() * 0.5), s * (0.6 + rand() * 0.6), s * (0.8 + rand() * 0.5));
    m.rotation.y = rand() * Math.PI * 2;
    m.position.set(x, heightAt(x, z) - s * 0.15, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    world.solids.push(m);
    world.obstacles.push({ x, z, r: Math.max(m.scale.x, m.scale.z) * 0.85, top: m.position.y + m.scale.y * 0.9 });
    i++;
  }

  // Clusters of glowing crystals.
  const crystalMats = P.crystals.map((col) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 }));
  const crystalGeo = new THREE.CylinderGeometry(0, 0.32, 2.2, 6, 1);
  crystalGeo.translate(0, 1.1, 0);
  for (let i = 0; i < P.crystalCount; i++) {
    const x = (rand() - 0.5) * W.edge * 1.9, z = (rand() - 0.5) * W.edge * 1.9;
    if (!free(x, z, 1.5)) continue;
    const mat = crystalMats[i % crystalMats.length], group = new THREE.Group();
    for (let k = 0, n = 3 + Math.floor(rand() * 5); k < n; k++) {
      const m = new THREE.Mesh(crystalGeo, mat);
      const s = (0.5 + rand() * 1.1) * P.crystalSize;
      m.scale.set(s, s * (0.8 + rand()), s);
      m.position.set((rand() - 0.5) * 1.4, 0, (rand() - 0.5) * 1.4);
      m.rotation.set((rand() - 0.5) * 0.9, rand() * 3, (rand() - 0.5) * 0.9);
      m.castShadow = true;
      group.add(m);
    }
    group.position.set(x, heightAt(x, z) - 0.2, z);
    scene.add(group);
    world.obstacles.push({ x, z, r: 1.2 * P.crystalSize, top: group.position.y + 2 * P.crystalSize });
  }

  // Alien plants: tall bendy stalks with glowing bulbs.
  const stalkMat = new THREE.MeshStandardMaterial({ color: P.stalk, roughness: 0.7 });
  const bulbMats = P.bulbs.map((col) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.4 }));
  const plantSize = P.plantSize || 1;
  for (let i = 0; i < (P.plants ?? W.plants); i++) {
    const x = (rand() - 0.5) * W.edge * 1.9, z = (rand() - 0.5) * W.edge * 1.9;
    if (Math.hypot(x, z) < 10) continue;
    if (P.plantType === "mushroom") { addMushroom(x, z, i); continue; }
    const tall = (1.2 + rand() * 2.6) * plantSize, lean = (rand() - 0.5) * 0.8 * plantSize;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.3, tall * 0.6, 0), new THREE.Vector3(lean, tall, lean * 0.4));
    const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, (0.05 + rand() * 0.04) * plantSize, 5), stalkMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry((0.16 + rand() * 0.18) * plantSize, 12, 8), bulbMats[i % bulbMats.length]);
    bulb.position.copy(curve.getPoint(1));
    bulb.scale.y = 1.4;
    const plant = new THREE.Group();
    plant.add(stalk, bulb);
    plant.position.set(x, heightAt(x, z), z);
    plant.rotation.y = rand() * Math.PI * 2;
    stalk.castShadow = true;
    scene.add(plant);
  }

  // Giant mushrooms (on Fungara): a pale stem, a colored cap with glowing spots. The big ones block your way.
  function addMushroom(x, z, i) {
    if (!free(x, z, 1)) return;
    const big = rand() < 0.35, tall = big ? 5 + rand() * 9 : 0.8 + rand() * 2.2, r = tall * (0.07 + rand() * 0.03), capR = tall * (0.4 + rand() * 0.2);
    const color = P.bulbs[i % P.bulbs.length], m = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 1.2, tall, 12), stalkMat);
    stem.position.y = tall / 2;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(capR, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, roughness: 0.6 }));
    cap.position.y = tall - capR * 0.15; cap.scale.y = 0.55;
    m.add(stem, cap);
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4, d = capR * (0.25 + (k % 3) * 0.22), spot = new THREE.Mesh(new THREE.SphereGeometry(capR * 0.09, 8, 6), bulbMats[(i + 1) % bulbMats.length]);
      spot.position.set(Math.cos(a) * d, tall - capR * 0.15 + Math.sqrt(Math.max(0, 1 - (d / capR) ** 2)) * capR * 0.55, Math.sin(a) * d);
      spot.scale.y = 0.4;
      m.add(spot);
    }
    m.position.set(x, heightAt(x, z) - 0.1, z);
    m.rotation.z = (rand() - 0.5) * 0.15;
    stem.castShadow = cap.castShadow = true;
    scene.add(m);
    if (big) world.obstacles.push({ x, z, r: r * 1.2 + 0.3, top: m.position.y + tall });
  }

  // A lake over the low places: shiny ice you can walk on, shallow water or acid you wade through,
  // or glowing lava (it burns!).
  if (P.lake != null) {
    const type = P.lakeType || "ice", plane = new THREE.PlaneGeometry(W.size, W.size, Math.max(120, Math.ceil(W.size / 20)), Math.max(120, Math.ceil(W.size / 20)));   // (many pieces, so it curves with the round planet)
    let mat, y = P.lake + 0.02;
    if (type === "deep") { y = P.water; mat = new THREE.MeshStandardMaterial({ color: 0x0a3a6a, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.88, envMapIntensity: 0.35 }); }
    else if (type === "ice") mat = new THREE.MeshStandardMaterial({ color: 0x9cc8e8, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.92 });
    else if (type === "lava") {
      const lava = noiseTexture(256, (u, v) => {
        const n = fbm(u * 8, v * 8, 4, 8), crack = Math.abs(noise2(u * 14, v * 14, 14) - 0.5) < 0.05;
        const hot = Math.min(1, Math.max(0, (n - 0.45) * 3) + (crack ? 0.5 : 0));
        return [40 + hot * 215, 6 + hot * 100, 2 + hot * 14];
      }, 40);
      lava.encoding = THREE.sRGBEncoding;
      mat = new THREE.MeshStandardMaterial({ color: 0x401008, roughness: 0.9, emissive: 0xffffff, emissiveMap: lava, emissiveIntensity: 1.1, envMapIntensity: 0 });
      world.lava = lava;
    } else {
      y = P.lake + 0.7;                                   // knee deep
      mat = type === "acid"
        ? new THREE.MeshStandardMaterial({ color: 0x5ad82a, emissive: 0x3aff2a, emissiveIntensity: 0.3, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.82, envMapIntensity: 0.25 })
        : new THREE.MeshStandardMaterial({ color: 0x1a5a68, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.8, envMapIntensity: 0.25 });
    }
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 16 });   // always drawn behind the ground where the ground is higher
    const lake = new THREE.Mesh(plane, mat);
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = y;
    lake.receiveShadow = true;
    scene.add(lake);
    world.lake = lake; world.lakeType = type;
  }
  // An aurora: glowing green and blue curtains high in the sky.
  if (P.aurora) {
    const auroraMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { time: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; uniform float time;
        void main(){
          float wave = sin(vUv.x * 40.0 + time * 0.6) * 0.5 + sin(vUv.x * 17.0 - time * 0.4) * 0.5;
          float rays = 0.6 + 0.4 * sin(vUv.x * 160.0 + wave * 3.0);
          float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.5, 1.0, vUv.y)) * smoothstep(0.0, 0.1, vUv.x) * (1.0 - smoothstep(0.9, 1.0, vUv.x));
          vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.3, 0.5, 1.0), vUv.y);
          gl_FragColor = vec4(pow(col * rays * fade * 0.55, vec3(2.2)) * 1.6, 1.0);
        }`
    });
    world.auroraMat = auroraMat;
    for (const [rad, a0, h] of [[1300, -2.4, 380], [1250, -1.2, 300]]) {
      const geo = new THREE.CylinderGeometry(rad, rad, h, 96, 1, true, a0, 1.6), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(p.getZ(i) * 0.004) * 120);    // wavy
      const m = new THREE.Mesh(geo, auroraMat);
      m.position.y = 520;
      scene.add(m);
    }
  }
  // Snow, ash, pollen, fireflies or spores floating around you.
  const FX = P.particles || (P.snow ? { color: 0xffffff, size: 0.12, speed: 1.5, count: 2500 } : null);
  if (FX) {
    const N = FX.count, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([(rand() - 0.5) * 80, rand() * 40, (rand() - 0.5) * 80], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const dot = document.createElement("canvas"); dot.width = dot.height = 64;         // a soft round dot (not a square)
    const dc = dot.getContext("2d"), grad = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.4, "rgba(255,255,255,0.8)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    dc.fillStyle = grad; dc.fillRect(0, 0, 64, 64);
    world.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: FX.color, size: FX.size * 1.6, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.85, depthWrite: false,
      blending: FX.glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
    world.snow.frustumCulled = false;
    world.snow.material.defines = { FLAT_WORLD: "" };                  // (never bent by the round-planet curve)
    scene.add(world.snow);
  }
  // Moves the snow (and the aurora) along. Called every frame with where the camera is.
  let t = 0;
  world.tick = (dt, cam) => {
    t += dt;
    sky.position.copy(cam); skyThings.position.copy(cam);
    if (world.dayNight) world.dayNight(dt);
    if (world.auroraMat) world.auroraMat.uniforms.time.value = t;
    if (P.lightning) {                  // storms: lightning flashes now and then, then thunder
      world.flash = Math.max(0, (world.flash || 0) - dt * 4);
      if ((world.nextBolt = (world.nextBolt ?? 4) - dt) <= 0) {
        world.nextBolt = 3 + Math.random() * 7; world.flash = 1;
        setTimeout(() => typeof Sound !== "undefined" && Sound.play("thunder"), 300 + Math.random() * 1200);
      }
      const f = world.flash * (0.6 + Math.random() * 0.4);
      hemi.intensity = 0.55 + f * 3.5;
      world.sun.intensity = P.sunPower + f * 2;
    }
    if (world.lava) world.lava.offset.set(Math.sin(t * 0.05) * 0.02, t * 0.004);      // the lava slowly flows
    if (!world.snow) return;
    const p = world.snow.geometry.attributes.position, a = p.array;
    for (let i = 0; i < a.length; i += 3) {                    // each flake falls; flakes too far away wrap around to your other side
      a[i + 1] -= dt * FX.speed * (1 + (i % 7) * 0.1);
      a[i] += Math.sin(t + i) * dt * (FX.glow ? 0.8 : 0.3);
      a[i + 2] += Math.cos(t * 0.7 + i) * dt * (FX.glow ? 0.8 : 0);
      if (a[i + 1] < cam.y - 15) a[i + 1] += 40;
      if (a[i + 1] > cam.y + 25) a[i + 1] -= 40;
      if (a[i] < cam.x - 40) a[i] += 80; else if (a[i] > cam.x + 40) a[i] -= 80;
      if (a[i + 2] < cam.z - 40) a[i + 2] += 80; else if (a[i + 2] > cam.z + 40) a[i + 2] -= 80;
      const dx = a[i] - cam.x, dy = a[i + 1] - cam.y, dz = a[i + 2] - cam.z;
      if (dx * dx + dy * dy + dz * dz < 6) a[i + 1] = cam.y - 14;          // keep them off the camera (up close they look like big blobs)
    }
    p.needsUpdate = true;
  };

  // Moves the sun's shadow area along with the player, so shadows are sharp where you are.
  // Day and night (BASE): the sun goes across the sky, then night comes with stars and moonlight.
  // A whole day takes 6 minutes (the night goes twice as fast).
  const lightDir = sunDir.clone();                       // where the light comes from: the sun, or the moon at night
  world.night = 0;
  if (P.dayNight) {
    const D = { len: 360, f: 0.33 }, sunDay = new THREE.Color(P.sun), sunLow = new THREE.Color(0xffa060), moonC = new THREE.Color(0x9ab4ff);
    const hemiSky = hemi.color.clone(), hemiGround = hemi.groundColor.clone(), fogDay = scene.fog.color.clone(), fogNight = new THREE.Color(0x0a1222), fogIn = new THREE.Color(0x14171c);
    // Stars (only seen at night).
    const N = 2500, sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.95);
      sp.set([Math.sin(v) * Math.cos(u) * 1500, Math.cos(v) * 1500, Math.sin(v) * Math.sin(u) * 1500], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    const dot = document.createElement("canvas"); dot.width = dot.height = 32;
    const dc = dot.getContext("2d"), grad = dc.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.5, "rgba(255,255,255,0.5)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    dc.fillStyle = grad; dc.fillRect(0, 0, 32, 32);
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    stars.material.defines = { FLAT_WORLD: "" };
    skyThings.add(stars);
    let envNight = 0;
    world.clock = () => { const h = D.f * 24; return String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.floor((h % 1) * 60)).padStart(2, "0"); };
    world.setTime = (f) => { D.f = f; dayNight(0); };
    const dayNight = (dt) => {
      D.f = (D.f + dt / D.len * (world.night > 0.5 ? 2 : 1)) % 1;
      const a = (D.f - 0.25) * Math.PI * 2;
      sunDir.set(Math.cos(a), Math.sin(a) * 0.9, -0.35).normalize();          // up in the east, highest at noon, down in the west
      const night = smooth(0.1, -0.12, sunDir.y), up = smooth(-0.03, 0.3, sunDir.y);
      world.night = night;
      skyMat.uniforms.night.value = night;
      if (sunDir.y > -0.03) { lightDir.copy(sunDir); sun.color.copy(sunLow).lerp(sunDay, smooth(0, 0.45, sunDir.y)); sun.intensity = P.sunPower * up; }
      else { lightDir.copy(sunDir).negate(); sun.color.copy(moonC); sun.intensity = 0.85 * night; }   // moonlight
      hemi.intensity = 0.55 - night * 0.3;
      const inside = world.indoor || 0;                                    // indoors and under the ground the sun doesn't reach
      sun.intensity *= 1 - inside * 0.95; hemi.intensity *= 1 - inside * 0.55;
      hemi.color.copy(hemiSky).lerp(moonC, night * 0.7); hemi.groundColor.copy(hemiGround).multiplyScalar(1 - night * 0.7);
      scene.fog.color.copy(fogDay).lerp(fogNight, night).lerp(sunLow, (1 - night) * smooth(0.35, 0.0, Math.abs(sunDir.y)) * 0.35);
      if (inside) scene.fog.color.lerp(fogIn, inside * 0.9);
      stars.material.opacity = night;
      if (Math.abs(night - envNight) > 0.04 || dt === 0) {                 // reflections of the sky change too (made again now and then)
        envNight = night;
        const old = scene.environment;
        scene.environment = pmrem.fromScene(skyScene, 0.04).texture;
        if (old) old.dispose();
      }
    };
    world.dayNight = dayNight;
    dayNight(0);
  }
  world.follow = (p) => {
    sun.target.position.set(p.x, p.y, p.z);
    sun.position.copy(p).addScaledVector(lightDir, 150);
  };
  return world;
}

// A random number maker that gives the same numbers every time (so the planet is always the same).
function mulberry(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
