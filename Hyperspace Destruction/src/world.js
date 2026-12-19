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

// How high the ground is at a spot. Flat-ish in the middle, hills around, mountains at the edge.
function heightAt(x, z) {
  const d = Math.hypot(x, z);
  let h = (fbm(x * 0.0045 + 10, z * 0.0045 + 10, 5) - 0.45) * 46;
  h += (1 - Math.abs(noise2(x * 0.012, z * 0.012) * 2 - 1)) * 7;       // sharp ridges
  h += fbm(x * 0.06, z * 0.06, 3) * 1.4;                              // small bumps
  h *= 0.35 + 0.65 * smooth(20, 90, d);                                // the start is flatter
  h += smooth(CFG.world.edge - 20, CFG.world.edge + 80, d) * (70 + fbm(x * 0.01, z * 0.01, 4) * 60);               // mountains all around the edge
  return h;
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
  tex.anisotropy = 8;
  return tex;
}
// Grainy sand and pebbles (gray, so the ground's own colors show through).
function groundTextures() {
  const P = 8, grain = (u, v) => fbm(u * P, v * P, 6, P) * 0.7 + hash2(Math.floor(u * 512), Math.floor(v * 512)) * 0.3;
  const color = noiseTexture(512, (u, v) => { const n = grain(u, v), c = 150 + n * 105; return [c, c * 0.97, c * 0.94]; }, 110);
  color.encoding = THREE.sRGBEncoding;
  const bump = noiseTexture(512, (u, v) => { const n = grain(u, v) * 255; return [n, n, n]; }, 110);
  return { color, bump };
}
function rockTexture() {
  const P = 4;
  const tex = noiseTexture(256, (u, v) => {
    const n = fbm(u * P, v * P, 6, P), streak = noise2(u * 2, v * 24, 0) * 0.25;
    const c = 120 + (n + streak) * 110;
    return [c * 1.05, c * 0.86, c * 0.76];
  }, 1);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// ---- The world ----
function createWorld(scene, renderer) {
  const W = CFG.world, rand = mulberry(7);
  const world = { obstacles: [], solids: [], heightAt };

  // The sky: dusty orange at the horizon, deep blue-violet above, and a glow around the sun.
  const sunDir = new THREE.Vector3(-0.45, 0.42, -0.78).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 horizon = vec3(0.86, 0.52, 0.34), mid = vec3(0.42, 0.30, 0.42), top = vec3(0.07, 0.07, 0.20);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        col = mix(col, top, smoothstep(0.25, 0.9, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.75, 0.5) * (pow(s, 8.0) * 0.35 + pow(s, 300.0) * 3.0);
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat);
  scene.add(sky);

  // A ringed planet and two moons hanging in the sky.
  const bands = noiseTexture(256, (u, v) => { const n = noise2(0, v * 18) * 0.6 + noise2(u * 6, v * 60, 6) * 0.15; return [150 + n * 90, 110 + n * 70, 90 + n * 60]; }, 1);
  bands.encoding = THREE.sRGBEncoding;
  const giant = new THREE.Mesh(new THREE.SphereGeometry(170, 48, 32), new THREE.MeshStandardMaterial({ map: bands, roughness: 1, fog: false }));
  giant.position.set(700, 520, -1100);
  giant.rotation.z = 0.35;
  scene.add(giant);
  const ringTex = noiseTexture(256, (u) => { const n = noise2(u * 40, 0) * 0.7 + 0.3; return [210 * n, 180 * n, 150 * n]; }, 1);
  const ring = new THREE.Mesh(new THREE.RingGeometry(220, 360, 96, 1), new THREE.MeshBasicMaterial({ map: ringTex, side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false }));
  // Map the ring texture across the ring's width.
  const pos = ring.geometry.attributes.position, uv = ring.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - 220) / 140, 0.5);
  ring.position.copy(giant.position);
  ring.rotation.set(-1.25, 0.2, 0.35);
  scene.add(ring);
  for (const [x, y, z, r, c] of [[-900, 300, -700, 28, 0xcfc8c0], [-300, 650, -1200, 16, 0xb8c8d8]]) {
    const moon = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshStandardMaterial({ color: c, roughness: 1, fog: false }));
    moon.position.set(x, y, z);
    scene.add(moon);
  }

  // Light: warm low sun with soft shadows, plus light from the sky.
  scene.fog = new THREE.FogExp2(0xc98f6a, 0.0026);
  const hemi = new THREE.HemisphereLight(0xf0c8a8, 0x4a2c22, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2c0, 2.6);
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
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
  const geo = new THREE.PlaneGeometry(W.size, W.size, W.segments, W.segments);
  geo.rotateX(-Math.PI / 2);
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, heightAt(gp.getX(i), gp.getZ(i)));
  geo.computeVertexNormals();
  const colors = new Float32Array(gp.count * 3), gn = geo.attributes.normal;
  const sand = new THREE.Color(0xc07a4e), dust = new THREE.Color(0xd9a074), rock = new THREE.Color(0x5e4036), c = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), y = gp.getY(i), slope = 1 - gn.getY(i);
    c.copy(sand).lerp(dust, fbm(x * 0.02, z * 0.02, 3));
    c.lerp(rock, smooth(0.12, 0.35, slope));
    c.multiplyScalar(0.8 + 0.25 * smooth(-12, 12, y));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const tex = groundTextures();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.color, bumpMap: tex.bump, bumpScale: 0.02, roughness: 0.97, metalness: 0 }));
  ground.receiveShadow = true;
  scene.add(ground);
  world.ground = ground;

  // Boulders: lumpy rocks of a few shapes, scattered around. Robots and the player can't walk through them.
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTexture(), roughness: 0.9, metalness: 0.02, color: 0xd8b8a8 });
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
  for (let i = 0, tries = 0; i < W.rocks && tries < W.rocks * 8; tries++) {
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
  const crystalMats = [0x4ff2e6, 0xb46bff, 0x7dffb0].map((col) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 }));
  const crystalGeo = new THREE.CylinderGeometry(0, 0.32, 2.2, 6, 1);
  crystalGeo.translate(0, 1.1, 0);
  for (let i = 0; i < W.crystals; i++) {
    const x = (rand() - 0.5) * W.edge * 1.9, z = (rand() - 0.5) * W.edge * 1.9;
    if (!free(x, z, 1.5)) continue;
    const mat = crystalMats[i % crystalMats.length], group = new THREE.Group();
    for (let k = 0, n = 3 + Math.floor(rand() * 5); k < n; k++) {
      const m = new THREE.Mesh(crystalGeo, mat);
      const s = 0.5 + rand() * 1.1;
      m.scale.set(s, s * (0.8 + rand()), s);
      m.position.set((rand() - 0.5) * 1.4, 0, (rand() - 0.5) * 1.4);
      m.rotation.set((rand() - 0.5) * 0.9, rand() * 3, (rand() - 0.5) * 0.9);
      m.castShadow = true;
      group.add(m);
    }
    group.position.set(x, heightAt(x, z) - 0.2, z);
    scene.add(group);
    world.obstacles.push({ x, z, r: 1.2, top: group.position.y + 2 });
  }

  // Alien plants: tall bendy stalks with glowing bulbs.
  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x3d5a3a, roughness: 0.7 });
  const bulbMats = [0xff6ad5, 0xffb347, 0x6affd2].map((col) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.4 }));
  for (let i = 0; i < W.plants; i++) {
    const x = (rand() - 0.5) * W.edge * 1.9, z = (rand() - 0.5) * W.edge * 1.9;
    if (Math.hypot(x, z) < 10) continue;
    const tall = 1.2 + rand() * 2.6, lean = (rand() - 0.5) * 0.8;
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.3, tall * 0.6, 0), new THREE.Vector3(lean, tall, lean * 0.4));
    const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.05 + rand() * 0.04, 5), stalkMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16 + rand() * 0.18, 12, 8), bulbMats[i % bulbMats.length]);
    bulb.position.copy(curve.getPoint(1));
    bulb.scale.y = 1.4;
    const plant = new THREE.Group();
    plant.add(stalk, bulb);
    plant.position.set(x, heightAt(x, z), z);
    plant.rotation.y = rand() * Math.PI * 2;
    stalk.castShadow = true;
    scene.add(plant);
  }

  // Moves the sun's shadow area along with the player, so shadows are sharp where you are.
  world.follow = (p) => {
    sun.target.position.set(p.x, p.y, p.z);
    sun.position.copy(p).addScaledVector(sunDir, 150);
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
