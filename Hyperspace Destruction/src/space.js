// Space Mode: fly your spaceship in open space, fight alien UFOs, and board alien freighters
// (fly into their glowing hangar) to fight the guards on foot and take their resources.

(() => {
  THREE.ColorManagement.legacyMode = false;
  const canvas = document.getElementById("view");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const post = createPost(renderer);                                // the camera look (post.js)
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 30000);
  const $ = (id) => document.getElementById(id);
  const rand = Math.random, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const SPC = CFG.space;

  // ---- Your save: coins, your ship, skin, guns and upgrades (the same as in the main game) ----
  const save = loadSave();                                          // (save.js)
  const store = () => storeSave(save);
  const U = CFG.upgrades, lv = (side, k) => save.upgrades[side + "." + k] || 0, up = (side, k) => 1 + lv(side, k) * U[side][k].times;
  const SHIP = CFG.ships[save.ship] || CFG.ships.hopper, SH = CFG.ship;
  const FAST = 3;
  const stats = {
    shipHealth: SH.health * SHIP.health * up("ship", "armor"),
    // In space your ship is 3 times faster than before (FAST = 3).
    speed: SH.speed * SHIP.speed * up("ship", "engine") * 1.3 * FAST, boost: SH.boost * SHIP.speed * up("ship", "engine") * 1.3 * FAST,
    damage: SH.damage * SHIP.damage * up("ship", "lasers"), every: SH.every * SHIP.every / up("ship", "cooler") * 1.4, laser: SHIP.look.laser,
    health: CFG.player.health + lv("player", "health") * U.player.health.add,
    shield: CFG.player.shield + lv("player", "shield") * U.player.shield.add,
    walk: CFG.player.walk * up("player", "speed"), sprint: CFG.player.sprint * up("player", "speed"), power: up("player", "power")
  };
  const gunType = save.loadout[0] || "pulse", GUN = CFG.guns[gunType];

  const g = window.spaceGame = {
    state: "menu", time: 0, wave: 0, score: 0, coins: 0, toSpawn: 0, spawnTimer: 0, waveTimer: 2,
    keys: {}, fire: false, taken: { crystal: 0, fuel: 0, alloy: 0 }, boarded: 0
  };

  // ---- The space scene: a starry sky with nebulas, the sun, asteroids and the planets ----
  const space = new THREE.Scene();
  const STARS = [];
  const sky = (() => {                                             // real-looking stars and the Milky Way
    const W = 4096, H = 2048, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), rnd = mulberry(77);
    x.fillStyle = "#000003"; x.fillRect(0, 0, W, H);
    const bandY = (u) => H * 0.5 + Math.sin(u * Math.PI * 2 + 0.6) * H * 0.22;
    for (let i = 0; i < 2600; i++) {                                // the glow of the Milky Way
      const u = rnd(), y = bandY(u) + (rnd() + rnd() + rnd() - 1.5) * H * 0.07, r = 30 + rnd() * 90;
      const gr = x.createRadialGradient(u * W, y, 0, u * W, y, r);
      const warm = rnd() < 0.3;
      gr.addColorStop(0, warm ? "rgba(255,225,190,0.035)" : "rgba(200,210,255,0.035)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = gr; x.fillRect(u * W - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 900; i++) {                                 // its dark dust lanes
      const u = rnd(), y = bandY(u) + (rnd() - 0.5) * H * 0.04, r = 20 + rnd() * 50;
      const gr = x.createRadialGradient(u * W, y, 0, u * W, y, r);
      gr.addColorStop(0, "rgba(0,0,3,0.12)"); gr.addColorStop(1, "rgba(0,0,3,0)");
      x.fillStyle = gr; x.fillRect(u * W - r, y - r, r * 2, r * 2);
    }
    const starColor = () => { const k = rnd(); return k < 0.15 ? [255, 210, 170] : k < 0.3 ? [255, 240, 220] : k < 0.85 ? [235, 240, 255] : [190, 210, 255]; };
    for (let i = 0; i < 26000; i++) {                               // stars: most faint, a few bright, more of them along the band
      const u = rnd(), inBand = rnd() < 0.45, y = inBand ? bandY(u) + (rnd() + rnd() - 1) * H * 0.1 : rnd() * H;
      const b = Math.pow(rnd(), 5), [r, g2, bl] = starColor();
      STARS.push([u, y / H, b, r, g2, bl]);                         // (drawn sharp and round on screen; see starField below)
      continue;
      x.fillStyle = `rgba(${r},${g2},${bl},${0.25 + b * 0.75})`;
      const sz = b > 0.7 ? 2.4 : b > 0.3 ? 1.6 : 1;
      x.fillRect(u * W, y, sz, sz);
      if (b > 0.85) {                                               // the brightest ones glow a little
        const gr = x.createRadialGradient(u * W, y, 0, u * W, y, 7);
        gr.addColorStop(0, `rgba(${r},${g2},${bl},0.35)`); gr.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = gr; x.fillRect(u * W - 7, y - 7, 14, 14);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  space.background = sky;
  // The stars: real points of light, perfectly sharp and round at any screen size (not pixels in a picture).
  const starField = (() => {
    const n = STARS.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    STARS.forEach(([u, v, b, r, gg, bl], i) => {
      const lat = (0.5 - v) * Math.PI, lon = (u - 0.5) * Math.PI * 2, R = 20000;
      pos[i * 3] = Math.cos(lat) * Math.cos(lon) * R; pos[i * 3 + 1] = Math.sin(lat) * R; pos[i * 3 + 2] = Math.cos(lat) * Math.sin(lon) * R;
      const lum = 0.08 + b * b * 2.6;                                  // (the brightest ones bloom)
      col[i * 3] = Math.pow(r / 255, 2.2) * lum; col[i * 3 + 1] = Math.pow(gg / 255, 2.2) * lum; col[i * 3 + 2] = Math.pow(bl / 255, 2.2) * lum;
      size[i] = 1.3 + b * 3.2;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { pr: { value: renderer.getPixelRatio() } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC; uniform float pr;
        void main() { vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * pr; }`,
      fragmentShader: `varying vec3 vC;
        void main() { vec2 d = gl_PointCoord - 0.5; float a = 1.0 - smoothstep(0.0, 0.5, length(d)); gl_FragColor = vec4(vC * a * a, 1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = -1;
    space.add(pts);
    return pts;
  })();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(sky).texture;
  space.environment = envMap;
  space.add(new THREE.HemisphereLight(0x8aa8ff, 0x101018, 0.22));   // space is dark: almost all light comes from the sun
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
  sun.position.set(0.6, 0.35, -0.7);
  space.add(sun);
  const fill = new THREE.DirectionalLight(0xa8b8ff, 0.45);          // a soft light from behind you, so your ship is never pitch black
  space.add(fill); space.add(fill.target);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.2, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const sunGlow = new THREE.Group();                                 // the sun: a blinding white disc with a soft glare
  for (const [sz, col, op] of [[420, 0xffffff, 1], [900, 0xfff4e0, 0.9], [3200, 0xffd8a0, 0.35]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, opacity: op, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sp.scale.setScalar(sz); sunGlow.add(sp);
  }
  space.add(sunGlow);
  // A planet's air: a thin glowing edge, brighter on the sunny side.
  function atmosphereMat(color) {
    return new THREE.ShaderMaterial({
      uniforms: { c: { value: color }, sun: { value: sun.position.clone().normalize() } },
      vertexShader: `varying vec3 vN; varying vec3 vV;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
          gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 c; uniform vec3 sun; varying vec3 vN; varying vec3 vV;
        void main() { float rim = 1.0 - max(dot(vN, vV), 0.0); float lit = clamp(dot(vN, sun) * 0.9 + 0.3, 0.0, 1.0);
          float a = pow(rim, 3.0) * lit * 1.6 + rim * lit * 0.08; gl_FragColor = vec4(c * a, 1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
  }
  // Clouds: white swirls (see-through where there are none).
  function cloudTexture(seed) {
    const W = 1024, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"), img = x.createImageData(W, H), o = seed * 5.1;
    for (let y = 0; y < H; y++) for (let u = 0; u < W; u++) {
      const n = fbm(u / W * 10 + o, y / H * 5 + Math.sin(u / W * 6.28 + o) * 0.3, 6, 10), a = Math.max(0, Math.min(1, (n - 0.5) * 3.2));
      const k = (y * W + u) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = a * 235;
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  // A planet's surface picture and height map, painted one row at a time.
  function planetMaps(TW, TH) {
    const cc = document.createElement("canvas"), hc = document.createElement("canvas");
    cc.width = hc.width = TW; cc.height = hc.height = TH;
    const ci = cc.getContext("2d").createImageData(TW, TH), hi = hc.getContext("2d").createImageData(TW, TH), px = [0, 0, 0, 0];
    const api = { TW, TH, y: 0 };
    api.row = (paint, y) => {
      for (let x = 0; x < TW; x++) {
        paint(x / TW, y / TH, px);
        const at = (y * TW + x) * 4;
        ci.data[at] = px[0]; ci.data[at + 1] = px[1]; ci.data[at + 2] = px[2]; ci.data[at + 3] = 255;
        hi.data[at] = hi.data[at + 1] = hi.data[at + 2] = px[3]; hi.data[at + 3] = 255;
      }
    };
    api.done = () => {
      cc.getContext("2d").putImageData(ci, 0, 0); hc.getContext("2d").putImageData(hi, 0, 0);
      api.tex = new THREE.CanvasTexture(cc); api.bump = new THREE.CanvasTexture(hc);
      api.tex.encoding = THREE.sRGBEncoding;
      for (const t of [api.tex, api.bump]) { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.wrapS = THREE.RepeatWrapping; }
    };
    return api;
  }
  // In the background, a few milliseconds each frame, the nearest planet gets a big sharp surface (2048 x 1024).
  let sharpening = null;
  function sharpenPlanets() {
    if (!sharpening) {
      const todo = planets.filter((p) => !p.sharp).sort((a, b) => a.pos.distanceTo(ship.pos) - b.pos.distanceTo(ship.pos));
      if (!todo.length) return;
      sharpening = { p: todo[0], maps: planetMaps(2048, 1024) };
    }
    const S = sharpening, t0 = performance.now();
    while (S.maps.y < S.maps.TH && performance.now() - t0 < 5) S.maps.row(S.p.paint, S.maps.y++);
    if (S.maps.y < S.maps.TH) return;
    S.maps.done();
    const mat = S.p.mesh.material;
    mat.map.dispose(); mat.bumpMap.dispose();
    mat.map = S.maps.tex; mat.bumpMap = S.maps.bump; mat.needsUpdate = true;
    S.p.sharp = true; sharpening = null;
  }
  g.sharpenAll = () => { while (planets.some((p) => !p.sharp)) sharpenPlanets(); };   // (for testing)

  // ---- The planets: every planet from the main game, out in space. Fly close to one and press E to land on it. ----
  const LAKE_COLORS = { water: [42, 106, 168], deep: [12, 58, 110], lava: [255, 96, 30], acid: [140, 230, 60], ice: [215, 236, 255] };
  const planets = [];
  Object.keys(CFG.maps).filter((id) => !CFG.maps[id].country).forEach((id, i, ids) => {     // (the countries are reached by plane, not from space)
    const M = CFG.maps[id], rnd = mulberry(400 + i * 13), R = 600 + rnd() * 400;
    // VERY far away (200 to 600 km): too far to fly. Pick one on the hyperspace map (H) and jump there.
    const a = i / ids.length * Math.PI * 2 + rnd() * 0.25, d = 200000 + rnd() * 400000;
    const pos = V(Math.cos(a) * d, (rnd() - 0.5) * 60000, Math.sin(a) * d);
    const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const sand = rgb(M.sand), rock = rgb(M.rock), lake = M.lakeType ? LAKE_COLORS[M.lakeType] : null, o = i * 7.3;
    const sea = M.lakeType === "deep" ? 0.56 : M.lakeType === "water" ? 0.42 : 0.38;
    const airless = (M.gravity || 1) < 1;                           // moons have no air
    // Land, rock and seas (or lava, acid, ice), plus a height map so mountains catch the sunlight.
    // A small map is made now; a big sharp one is painted in the background later (see sharpenPlanets).
    const TWm = 2048, THm = 1024;                                     // (the lights' grid, the same on small and big pictures)
    const paint = (u, v, out) => {
      const polar = Math.pow(Math.abs(v - 0.5) * 2, 6);
      const n = fbm(u * 8 + o, v * 4 + o, 7, 8), m = fbm(u * 24, v * 12 + o, 4, 24);
      let c, h;
      if (lake && n < sea) { c = lake.map((q) => q * (0.85 + m * 0.3) * (0.8 + (n / sea) * 0.25)); h = 0; }
      else {
        const k = Math.min(1, Math.max(0, (n - 0.42) * 3));
        c = sand.map((q, j) => (q * (1 - k) + rock[j] * k) * (0.75 + m * 0.5));
        h = Math.min(255, Math.max(0, (n - sea) * 600 + m * 60));
      }
      if (M.metal && !(lake && n < sea * 0.75)) {                    // BASE: a planet covered in metal city, with a few seas
        const gu = u * 180, gv = v * 90, fu = gu - Math.floor(gu), fv = gv - Math.floor(gv);
        const street = Math.min(fu, fv, 1 - fu, 1 - fv) < 0.08, block = hash2(Math.floor(gu), Math.floor(gv), 180);
        const g = street ? 70 : 120 + block * 90 + m * 30;
        c = [g * 0.94, g * 0.97, g * 1.02];
        if (street && hash2(Math.floor(u * TWm), Math.floor(v * THm)) > 0.9) c = [255, 230, 170];   // city lights along the streets
        h = street ? 0 : 40 + block * 120;
      } else if (M.metal) { c = lake.map((q) => q * (0.85 + m * 0.3)); h = 0; }
      if (!airless && M.lakeType !== "lava" && !M.metal) c = c.map((q) => q + (235 - q) * polar);       // ice caps at the poles
      out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; out[3] = h;
    };
    const maps = planetMaps(512, 256);
    for (let y = 0; y < 256; y++) maps.row(paint, y);
    maps.done();
    const tex = maps.tex, bump = maps.bump;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 80), new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 2.5, roughness: 0.95, metalness: 0,
      emissive: M.lakeType === "lava" ? 0x5a1a08 : 0x000000 }));
    mesh.position.copy(pos); mesh.rotation.z = (rnd() - 0.5) * 0.6;
    if (!airless) {
      const [hr, hg, hb] = M.sky.horizon;
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 128, 64), atmosphereMat(new THREE.Color(hr, hg, hb))));
      const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 128, 64), new THREE.MeshStandardMaterial({ map: cloudTexture(i), color: M.fog || 0xffffff,
        transparent: true, depthWrite: false, roughness: 1, metalness: 0 }));
      mesh.add(clouds); mesh.userData.clouds = clouds;
    }
    space.add(mesh);
    planets.push({ id, name: M.name, paint, pos, R, mesh, air: airless ? R * 1.02 : R * 1.09, sky: M.fog || 0x9ad8ff });
  });
  // Asteroids (you crash into them, and they block shots).
  const rocks = [];
  // Asteroids: smooth, lumpy rock with craters, a stony texture and fine bumps (no blocky faces).
  const rockTex = rockTexture([0.62, 0.58, 0.54]); rockTex.repeat.set(3, 2);
  const rockBump = noiseTexture(512, (u, v) => { const n = (fbm(u * 16, v * 16, 6, 16) * 0.75 + hash2(Math.floor(u * 512), Math.floor(v * 512)) * 0.25) * 255; return [n, n, n]; }, 3);
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockBump, bumpScale: 0.06, roughness: 0.95, metalness: 0.02 });
  const rockGeos = [0, 1, 2, 3, 4].map((k) => {
    const geo = new THREE.IcosahedronGeometry(1, 24), p = geo.attributes.position, rr = mulberry(50 + k);
    const craters = Array.from({ length: 7 }, () => ({ c: V(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize(), r: 0.15 + rr() * 0.3 }));
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize();
      let n = 0.72 + fbm(v.x * 1.6 + k * 9 + 20, v.y * 1.6 + v.z * 1.3 + 20, 3) * 0.55 + fbm(v.x * 6 + v.z * 3 + 40, v.y * 6 + 40, 4) * 0.12;
      for (const c of craters) { const d = v.distanceTo(c.c) / c.r; if (d < 1.25) n += d < 1 ? -(1 - d * d) * c.r * 0.35 : (1.25 - d) * c.r * 0.25; }
      v.multiplyScalar(n); p.setXYZ(i, v.x * 1.15, v.y * 0.85, v.z);
    }
    smoothNormals(geo);
    return geo;
  });
  // Icosahedron corners are split into separate points (for the texture); give the copies one shared,
  // averaged direction so the rock bends smoothly instead of showing flat faces.
  function smoothNormals(geo) {
    geo.computeVertexNormals();
    const p = geo.attributes.position, nrm = geo.attributes.normal, sum = new Map(), key = (i) => p.getX(i).toFixed(4) + "," + p.getY(i).toFixed(4) + "," + p.getZ(i).toFixed(4);
    for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || V(); v.x += nrm.getX(i); v.y += nrm.getY(i); v.z += nrm.getZ(i); sum.set(k, v); }
    for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).clone().normalize(); nrm.setXYZ(i, v.x, v.y, v.z); }
    nrm.needsUpdate = true;
  }
  // ---- START: the area where Space Mode begins, around a big space station with a glowing START sign ----
  const START = { id: "start", name: "Start", isStart: true, pos: V(0, 0, 0), station: V(40, -20, 260) };
  const station = (() => {
    const root = new THREE.Group(), hull = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.55, roughness: 0.38, envMapIntensity: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2e36, metalness: 0.6, roughness: 0.5 });
    const glow = (c) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 2.2 });
    const add = (geo, mat, x = 0, y = 0, z = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
    add(new THREE.CylinderGeometry(14, 14, 46, 48), hull);                                  // the hub
    add(new THREE.SphereGeometry(14, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), hull, 0, 23, 0);
    add(new THREE.SphereGeometry(14, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), dark, 0, -23, 0);
    add(new THREE.CylinderGeometry(2.5, 4, 26, 16), dark, 0, 44, 0);                          // the antenna spire
    const tip = add(new THREE.SphereGeometry(1.6, 16, 8), glow(0xff3030), 0, 58, 0);
    for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(14.3, 0.6, 8, 64), glow(0x6ad8ff), 0, -12 + i * 12, 0).rotation.x = Math.PI / 2;   // bands of windows
    const wheel = new THREE.Group(); root.add(wheel);                                       // the big turning ring, with spokes
    add(new THREE.TorusGeometry(70, 7, 24, 160), hull, 0, 0, 0, wheel).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(70, 7.15, 6, 160, Math.PI * 2), glow(0xffd890), 0, 0, 0, wheel).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const sp = add(new THREE.CylinderGeometry(2.2, 2.2, 56, 12), dark, 0, 0, 0, wheel);
      sp.rotation.z = Math.PI / 2; sp.rotation.y = i * Math.PI / 4 * 2 + Math.PI / 4;
      sp.position.set(Math.cos(sp.rotation.y) * 42, 0, -Math.sin(sp.rotation.y) * 42);
    }
    for (const side of [-1, 1]) {                                                           // solar wings
      const arm = add(new THREE.BoxGeometry(60, 2, 2), dark, side * 44, 30, 0);
      for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(16, 0.5, 30), new THREE.MeshStandardMaterial({ color: 0x1a2a55, metalness: 0.7, roughness: 0.25, emissive: 0x0a1430 }), side * (24 + k * 18), 30, 0);
      arm.visible = true;
    }
    const lights = [];
    for (let i = 0; i < 12; i++) {                                                          // blinking lights around the ring
      const a = i / 12 * Math.PI * 2;
      lights.push(add(new THREE.SphereGeometry(1.1, 10, 6), glow(i % 2 ? 0x40ff70 : 0xff4040), Math.cos(a) * 70, 7.5, Math.sin(a) * 70, wheel));
    }
    // The big START sign.
    const c = document.createElement("canvas"); c.width = 1024; c.height = 256;
    const x = c.getContext("2d");
    x.font = "900 170px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.shadowColor = "#3ad0ff"; x.shadowBlur = 40; x.fillStyle = "#e8fbff"; x.fillText("START", 512, 140); x.fillText("START", 512, 140);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sign.material.map.encoding = THREE.sRGBEncoding; sign.material.color.setScalar(2.2);
    sign.scale.set(96, 24, 1); sign.position.set(0, 82, 0); root.add(sign);
    root.position.copy(START.station); root.rotation.z = 0.12;
    space.add(root);
    return { root, wheel, lights, tip };
  })();
  station.root.updateMatrixWorld(true);
  const stationSpheres = [{ c: START.station.clone(), r: 24 }, { c: station.root.localToWorld(V(0, 30, 0)), r: 16 },   // (what your ship bumps into)
    ...Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2; return { c: station.root.localToWorld(V(Math.cos(a) * 70, 0, Math.sin(a) * 70)), r: 9 }; })];
  function updateStation(dt) {
    station.wheel.rotation.y += dt * 0.05;
    const on = Math.sin(g.time * 3) > 0;
    station.lights.forEach((l, i) => (l.material.emissiveIntensity = (i % 2 ? on : !on) ? 3 : 0.2));
    station.tip.material.emissiveIntensity = Math.sin(g.time * 2) > 0.6 ? 4 : 0.3;
  }

  function addRocks() {
    const rnd = mulberry(1234);
    for (let i = 0; i < 160; i++) {
      const r = 3 + Math.pow(rnd(), 3) * 30, a = rnd() * Math.PI * 2, d = 180 + rnd() * 1400;
      const m = new THREE.Mesh(rockGeos[i % 5], rockMat);
      m.position.set(Math.cos(a) * d, (rnd() - 0.5) * 500, Math.sin(a) * d);
      if (m.position.distanceTo(START.station) < 140 + r) continue;                 // (keep the station clear)
      m.scale.setScalar(r);
      m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      space.add(m);
      rocks.push({ m, r: r * 1.05, spin: V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.3) });
    }
  }
  addRocks();
  // Space dust that streams past you (so you can feel your speed).
  const dustN = 700, dustPos = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN * 3; i++) dustPos[i] = (rand() - 0.5) * 300;
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.5, map: glowTex, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  dust.frustumCulled = false;
  space.add(dust);

  // ---- Little effects: sparks, explosions, laser lines (each scene has its own) ----
  function makeFx(scene) {
    const N = 900, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), list = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.5, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false;
    scene.add(pts);
    const lines = [], booms = createBooms(scene, { space: scene === space, camera, groundAt: scene === space ? null : () => 0 });
    const lineGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); lineGeo.rotateX(Math.PI / 2); lineGeo.translate(0, 0, 0.5);
    function placeLine(l) {
      const head = Math.min(l.s, l.len), tail = Math.max(0, head - l.streak);
      for (const m of l.parts) { m.position.copy(l.from).addScaledVector(l.dir, tail); m.scale.set(m.userData.w, m.userData.w, Math.max(0.01, head - tail)); }
    }
    return {
      burst(at, count, color, speed = 6, size = 1) {
        const c = new THREE.Color(color);
        for (let i = 0; i < count && list.length < N; i++) list.push({ p: at.clone(), v: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(speed * (0.3 + rand())), life: 0.4 + rand() * 0.6 * size, c });
      },
      booms,
      boom(at, size = 1, quiet) {                                  // a real explosion (boom.js), with its sound
        booms.spawn(at, size);
        this.burst(at, 30 * Math.min(3, size), 0xffc070, 14 * Math.sqrt(size), size);
        if (!quiet) Sound.boom(size, at.distanceTo(camera.position) / (scene === space ? 4 : 1));   // (in space, things are far apart)
      },
      // A shot: a glowing bolt (bright core, soft glow) that flies smoothly from the gun to what it hits.
      line(from, to, color, width = 0.06, life = 0.07) {
        const len = from.distanceTo(to), inSpace = scene === space;
        const mk = (w, op, white) => {
          const m = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
          if (white) m.material.color.lerp(new THREE.Color(0xffffff), 0.45);
          m.userData.w = w; m.lookAt(to.clone().sub(from)); scene.add(m); return m;
        };
        const l = { parts: [mk(width, 1, true), mk(width * 3.5, 0.28)], from: from.clone(), dir: to.clone().sub(from).normalize(), len,
          speed: inSpace ? 1600 : 380, streak: inSpace ? Math.min(40, Math.max(6, len * 0.3)) : Math.min(7, Math.max(1.5, len * 0.35)) };
        l.s = Math.min(len, l.streak);
        lines.push(l); placeLine(l);
      },
      update(dt) {
        for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; if ((s.life -= dt) <= 0) { list.splice(i, 1); continue; } s.p.addScaledVector(s.v, dt); }
        for (let i = 0; i < N; i++) {
          const s = list[i];
          if (!s) { pos[i * 3 + 1] = -1e6; continue; }
          pos.set([s.p.x, s.p.y, s.p.z], i * 3);
          const f = Math.min(1, s.life / 0.3); col.set([s.c.r * f, s.c.g * f, s.c.b * f], i * 3);
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
        geo.setDrawRange(0, Math.min(N, list.length)); pts.visible = list.length > 0;   // (only the sparks in use)
        booms.update(dt);
        for (const l of [...lines]) {
          l.s += l.speed * dt; placeLine(l);
          if (l.s - l.streak >= l.len) { for (const m of l.parts) { scene.remove(m); m.material.dispose(); } lines.splice(lines.indexOf(l), 1); }
        }
      }
    };
  }
  const fx = makeFx(space);

  // ---- Shots that fly (enemy blasters) ----
  const boltGeo = new THREE.CapsuleGeometry(0.25, 2.2, 4, 8); boltGeo.rotateX(Math.PI / 2);
  const boltMats = {};
  const boltMat = (c) => boltMats[c] || (boltMats[c] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  function shootBolt(list, scene, from, to, speed, damage, color, scale = 1) {
    const m = new THREE.Mesh(boltGeo, boltMat(color));
    m.position.copy(from); m.lookAt(to); m.scale.setScalar(scale);
    scene.add(m);
    list.push({ m, v: to.clone().sub(from).normalize().multiplyScalar(speed), life: 4, damage });
  }

  // ---- Your spaceship ----
  const ship = { model: makeShip(save.ship), pos: V(0, 0, 0), quat: new THREE.Quaternion(), speed: stats.speed, health: stats.shipHealth, fireTimer: 0, side: 0, bump: 0 };
  ship.model.legs.forEach((l) => (l.visible = false));
  ship.model.pilot.visible = true;
  space.add(ship.model.root);
  const spaceBolts = [];
  const fwd = () => V(0, 0, -1).applyQuaternion(ship.quat);

  // ---- Alien UFOs (a bigger version of the planet UFOs) ----
  const ufos = [];
  function spawnUfo() {
    const m = makeUfo(), a = rand() * Math.PI * 2, d = 450 + rand() * 250;
    m.root.scale.setScalar(2.6);
    const pos = ship.pos.clone().add(V(Math.cos(a) * d, (rand() - 0.5) * 200, Math.sin(a) * d));
    m.root.position.copy(pos);
    space.add(m.root);
    ufos.push({ m, pos, vel: V(), health: SPC.ufo.health * (1 + g.wave * 0.06), shootT: 2 + rand() * 2, orbit: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), phase: rand() * 6 });
  }

  // ---- Alien freighters: long alien cargo ships with turrets and a glowing hangar you can fly into ----
  const freighters = [];
  function makeFreighter() {
    const root = new THREE.Group();
    const hull = new THREE.MeshStandardMaterial({ color: 0x3c4a50, roughness: 0.45, metalness: 0.7 });
    const plate = new THREE.MeshStandardMaterial({ color: 0x5a4a6a, roughness: 0.5, metalness: 0.6 });
    const dark = MAT.dark(), green = MAT.glow(0x5affc0), purple = MAT.glow(0xc86aff);
    const body = new THREE.Mesh(latheGeo([[-48, 0.01], [-44, 6], [-34, 11], [-10, 14], [14, 13], [34, 10], [44, 7], [48, 0.01]], 40), hull);
    body.geometry.rotateX(Math.PI / 2);
    body.scale.set(1.25, 0.75, 1);
    root.add(body);
    for (let z = -36; z <= 36; z += 12) {                             // armor ribs
      const r = new THREE.Mesh(new THREE.TorusGeometry(13.4 - Math.abs(z) * 0.07, 0.8, 8, 40), plate);
      r.position.z = z; r.scale.set(1.25, 0.75, 1); root.add(r);
    }
    for (let i = 0; i < 40; i++) {                                    // little glowing windows
      const z = -38 + (i % 20) * 4, s = i < 20 ? 1 : -1;
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 1.6), i % 7 === 0 ? purple : green);
      w.position.set(s * 15.6, 3.5, z); root.add(w);
    }
    for (const [x, y, rz] of [[0, 10, 0], [-14, -3, 2.1], [14, -3, -2.1]]) {   // three big fins
      const sh = new THREE.Shape(); sh.moveTo(-18, 0); sh.lineTo(16, 0); sh.lineTo(24, 12); sh.lineTo(6, 12); sh.lineTo(-18, 0);
      const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }), plate);
      fin.geometry.rotateY(-Math.PI / 2); fin.position.set(x, y, 8); fin.rotation.z = rz; root.add(fin);
    }
    const flames = [];
    for (const [x, y] of [[0, 0], [-7, -2], [7, -2]]) {               // engines
      const e = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 8, 20), dark);
      e.rotation.x = Math.PI / 2; e.position.set(x, y, 49); root.add(e);
      const d = new THREE.Mesh(new THREE.CircleGeometry(3, 20), purple); d.position.set(x, y, 53.1); root.add(d);
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xc86aff, blending: THREE.AdditiveBlending, depthWrite: false }));
      f.scale.setScalar(16); f.position.set(x, y, 56); root.add(f); flames.push(f);
    }
    // The hangar on the right side: a dark opening with a glowing green force field.
    const bay = new THREE.Mesh(new THREE.BoxGeometry(4, 10, 20), dark); bay.position.set(16.5, -1, 0); root.add(bay);
    const field = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ color: 0x5affc0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    field.rotation.y = Math.PI / 2; field.position.set(18.6, -1, 0); root.add(field);
    for (const z of [-10.5, 10.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 11, 1), green); b.position.set(18.6, -1, z); root.add(b); }
    for (const y of [-6.5, 4.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 22), green); b.position.set(18.6, y, 0); root.add(b); }
    // Turrets on top and below.
    const turrets = [];
    for (const [x, y, z] of [[0, 11, -20], [0, 11, 24], [0, -11, 0]].slice(0, SPC.freighter.turrets)) {
      const t = new THREE.Group(); t.position.set(x, y, z); root.add(t);
      t.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 14), plate));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 5, 12), dark); barrel.rotation.x = Math.PI / 2; barrel.position.z = -3; t.add(barrel);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), MAT.glow(0xff4a6a)); eye.position.set(0, 0.8, -1.8); t.add(eye);
      turrets.push({ g: t, health: SPC.freighter.turretHealth, timer: 1 + rand() * 2, alive: true });
    }
    dimReflections(root, 0.6);
    return { root, field, flames, turrets, windows: [green, purple] };
  }
  function spawnFreighter() {
    const f = makeFreighter(), a = rand() * Math.PI * 2, d = 650;
    f.pos = ship.pos.clone().add(V(Math.cos(a) * d, (rand() - 0.5) * 120, Math.sin(a) * d));
    for (const p of planets) { const dd = f.pos.distanceTo(p.pos); if (dd < p.R + 120) f.pos.add(f.pos.clone().sub(p.pos).normalize().multiplyScalar(p.R + 120 - dd)); }
    f.root.position.copy(f.pos);
    f.root.rotation.y = rand() * Math.PI * 2;
    f.looted = false;
    f.health = f.maxHealth = SPC.freighter.hullHealth * (1 + g.wave * 0.1);
    space.add(f.root);
    freighters.push(f);
    banner("ALIEN FREIGHTER SPOTTED!", "Fly into its green hangar to board it");
  }
  const hangarPoint = (f) => f.root.localToWorld(V(26, -1, 0));
  // Parts of a freighter you can bump into (spheres along it).
  function freighterSpheres(f) {
    const out = [];
    for (let z = -40; z <= 40; z += 10) out.push({ c: f.root.localToWorld(V(0, 0, z)), r: 14 - Math.abs(z) * 0.18 });
    return out;
  }

  // ---- Inside an alien freighter: a cargo hold with guards and resources ----
  const inside = new THREE.Scene();
  inside.background = new THREE.Color(0x05060a);
  inside.environment = envMap;
  inside.fog = new THREE.Fog(0x05060a, 30, 70);
  const ifx = makeFx(inside);
  const ROOM = { w: 46, d: 34, h: 10 };
  const hold = { group: null, walls: [], guards: [], items: [], bolts: [], exit: V(0, 0, ROOM.d / 2 - 3) };
  function panelTexture(base, lines, size = 256) {                   // metal panels with dark seams
    return noiseTexture(size, (u, v) => {
      const px = u * size, py = v * size, seam = px % 64 < 2 || py % 64 < 2, k = 0.8 + fbm(u * 12, v * 12, 3) * 0.4;
      return seam ? lines : [base[0] * k, base[1] * k, base[2] * k];
    }, 1);
  }
  let floorTex = null, wallTex = null;
  function buildHold() {
    if (hold.group) inside.remove(hold.group);
    for (const gd of hold.guards) inside.remove(gd.m.root);
    for (const b of hold.bolts) inside.remove(b.m);
    hold.guards = []; hold.items = []; hold.bolts = []; hold.walls = [];
    const grp = hold.group = new THREE.Group();
    inside.add(grp);
    floorTex = floorTex || panelTexture([44, 48, 54], [14, 15, 18]);
    wallTex = wallTex || panelTexture([52, 46, 64], [22, 18, 30]);
    const ft = floorTex.clone(); ft.needsUpdate = true; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(ROOM.w / 8, ROOM.d / 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.6, metalness: 0.35, envMapIntensity: 0.25 }));
    floor.rotation.x = -Math.PI / 2; grp.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshStandardMaterial({ color: 0x14121c, roughness: 0.8, metalness: 0.4 }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h; grp.add(ceil);
    const wt = wallTex.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(5, 1.2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.6, metalness: 0.35, envMapIntensity: 0.25 });
    for (const [x, z, ry, len] of [[0, -ROOM.d / 2, 0, ROOM.w], [0, ROOM.d / 2, Math.PI, ROOM.w], [-ROOM.w / 2, 0, Math.PI / 2, ROOM.d], [ROOM.w / 2, 0, -Math.PI / 2, ROOM.d]]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(len, ROOM.h), wallMat);
      w.position.set(x, ROOM.h / 2, z); w.rotation.y = ry; grp.add(w);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.25, 0.1), MAT.glow(0x5affc0));
      strip.position.set(x, 2.6, z); strip.rotation.y = ry; strip.translateZ(0.06); grp.add(strip);
    }
    for (let i = 0; i < 6; i++) {                                     // light panels on the ceiling
      const l = new THREE.Mesh(new THREE.BoxGeometry(6, 0.15, 1), MAT.glow(i % 2 ? 0xc86aff : 0xd8fff0));
      l.position.set(-15 + (i % 3) * 15, ROOM.h - 0.1, i < 3 ? -7 : 7); grp.add(l);
    }
    grp.add(new THREE.HemisphereLight(0xb8c8ff, 0x2a2030, 0.35));
    for (const [x, z, c] of [[-12, -7, 0x9affd8], [12, -7, 0xd8a8ff], [-12, 8, 0xd8a8ff], [12, 8, 0x9affd8]]) {
      const p = new THREE.PointLight(c, 1.1, 34); p.position.set(x, 8, z); grp.add(p);
    }
    // The way out: a glowing pad where you came in.
    const pad = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 40), MAT.glow(0x5affc0)); pad.rotation.x = -Math.PI / 2; pad.position.set(hold.exit.x, 0.03, hold.exit.z); grp.add(pad);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshBasicMaterial({ color: 0x5affc0, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
    door.position.set(0, 3.5, ROOM.d / 2 - 0.05); door.rotation.y = Math.PI; grp.add(door);
    // Pillars and stacks of alien crates (you can hide behind them).
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x4a5a4a, roughness: 0.6, metalness: 0.5 }), edge = MAT.glow(0xffa83a);
    const addBlock = (x, z, w, d, h, mat, glowEdge) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, h / 2, z); grp.add(b);
      if (glowEdge) { const e = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04), edge); e.position.set(x, h - 0.3, z); grp.add(e); }
      hold.walls.push({ x, z, hw: w / 2, hd: d / 2, h });
    };
    for (const x of [-14, 0, 14]) for (const z of [-6, 6]) addBlock(x, z, 1.6, 1.6, ROOM.h, new THREE.MeshStandardMaterial({ color: 0x2a2834, roughness: 0.5, metalness: 0.7 }), false);
    const rnd = mulberry(g.boarded * 31 + 7);
    for (let i = 0; i < 9; i++) {
      const x = (rnd() - 0.5) * (ROOM.w - 10), z = (rnd() - 0.5) * (ROOM.d - 14) - 2;
      if (Math.hypot(x - hold.exit.x, z - hold.exit.z) < 7 || hold.walls.some((w) => Math.abs(w.x - x) < w.hw + 2.5 && Math.abs(w.z - z) < w.hd + 2.5)) continue;
      const s = 1.6 + rnd() * 1.2;
      addBlock(x, z, s * (1 + rnd()), s, s * (0.8 + rnd() * 0.9), crateMat, true);
    }
    // Resources to take.
    const kinds = Object.keys(SPC.resources), weights = [2, 3, 4];
    for (let i = 0; i < 12; i++) {
      let x, z, tries = 0;
      do { x = (rnd() - 0.5) * (ROOM.w - 4); z = (rnd() - 0.5) * (ROOM.d - 4); tries++; }
      while (tries < 30 && (blocked(x, z, 1.2) || Math.hypot(x - hold.exit.x, z - hold.exit.z) < 4));
      let pick = rnd() * 9, k = 0; while ((pick -= weights[k]) > 0) k++;
      const kind = kinds[k], R = SPC.resources[kind], c = R.color;
      const m = new THREE.Group();
      if (kind === "crystal") for (let j = 0; j < 3; j++) { const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), MAT.glow(c)); p.scale.y = 1.8; p.position.set((j - 1) * 0.22, 0.4, (j % 2) * 0.15); p.rotation.z = (j - 1) * 0.3; m.add(p); }
      else if (kind === "fuel") { const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.8, 14), new THREE.MeshStandardMaterial({ color: 0x3a3a40, metalness: 0.8, roughness: 0.3 })); cyl.position.y = 0.45; m.add(cyl);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.3, 14), MAT.glow(c)); band.position.y = 0.45; m.add(band); }
      else for (let j = 0; j < 3; j++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: 0.2 })); bar.position.set(0, 0.1 + j * 0.17, (j % 2) * 0.1); bar.rotation.y = j * 0.3; m.add(bar); }
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6, transparent: true }));
      halo.scale.setScalar(1.8); halo.position.y = 0.5; m.add(halo);
      m.position.set(x, 0, z); grp.add(m);
      hold.items.push({ m, kind, phase: rnd() * 6 });
    }
    // Alien guards.
    const n = Math.min(8, 3 + Math.floor(g.wave / 2));
    for (let i = 0; i < n; i++) {
      let x, z, tries = 0;
      do { x = (rnd() - 0.5) * (ROOM.w - 6); z = -ROOM.d / 2 + 3 + rnd() * (ROOM.d - 14); tries++; } while (tries < 30 && blocked(x, z, 1));
      const m = makeAlien(); m.root.position.set(x, 0, z); inside.add(m.root);
      hold.guards.push({ m, pos: V(x, 0, z), health: SPC.guard.health * (1 + g.wave * 0.05), shootT: 1.5 + rand() * 2, strafe: rand() < 0.5 ? 1 : -1, walk: rand() * 5 });
    }
  }
  function blocked(x, z, r) { return hold.walls.some((w) => Math.abs(w.x - x) < w.hw + r && Math.abs(w.z - z) < w.hd + r); }
  function pushOut(p, r) {                                          // keeps you (or a guard) out of walls and crates
    p.x = Math.max(-ROOM.w / 2 + r, Math.min(ROOM.w / 2 - r, p.x));
    p.z = Math.max(-ROOM.d / 2 + r, Math.min(ROOM.d / 2 - r, p.z));
    for (const w of hold.walls) {
      const cx = Math.max(w.x - w.hw, Math.min(w.x + w.hw, p.x)), cz = Math.max(w.z - w.hd, Math.min(w.z + w.hd, p.z));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < r) {
        if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
        else { const ox = p.x - w.x, oz = p.z - w.z; if (Math.abs(ox) / w.hw > Math.abs(oz) / w.hd) p.x = w.x + Math.sign(ox) * (w.hw + r); else p.z = w.z + Math.sign(oz) * (w.hd + r); }
      }
    }
  }
  // Where a straight line first hits a wall or crate (for shots), as a distance, or Infinity.
  function rayBlocks(o, d, max) {
    let best = max;
    const boxes = [...hold.walls.map((w) => [w.x - w.hw, 0, w.z - w.hd, w.x + w.hw, w.h, w.z + w.hd])];
    for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      let t0 = 0, t1 = best;
      for (const [o1, d1, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
        if (Math.abs(d1) < 1e-6) { if (o1 < a || o1 > b) { t0 = Infinity; break; } continue; }
        let ta = (a - o1) / d1, tb = (b - o1) / d1; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best) best = t0;
    }
    for (const [n, k] of [["x", ROOM.w / 2], ["z", ROOM.d / 2]]) for (const s of [-1, 1]) if (d[n] * s > 0) best = Math.min(best, (s * k - o[n]) / d[n]);
    if (d.y < 0) best = Math.min(best, -o.y / d.y);
    if (d.y > 0) best = Math.min(best, (ROOM.h - o.y) / d.y);
    return best;
  }
  function raySphere(o, d, c, r) {
    const oc = o.clone().sub(c), b = oc.dot(d), q = oc.lengthSq() - r * r, h = b * b - q;
    if (h < 0) return Infinity;
    const t = -b - Math.sqrt(h);
    return t > 0 ? t : Infinity;
  }

  // ---- You, on foot inside ----
  const ranger = { m: makeRanger(), pos: V(), vel: V(), yaw: 0, pitch: 0, health: stats.health, shield: Math.min(stats.shield, CFG.player.startShield + lv("player", "shield") * U.player.shield.add),
                   fireTimer: 0, walk: 0, onGround: true, triggerUsed: false };
  setRangerSkin(ranger.m, save.skin);
  setRangerGun(ranger.m, gunType);
  inside.add(ranger.m.root);

  // ---- The screen ----
  let bannerTimer = 0, hurtFlash = 0;
  function banner(text, small = "") {
    $("banner").innerHTML = text + (small ? `<small>${small}</small>` : "");
    $("banner").classList.add("show"); bannerTimer = 2.6;
  }
  function addCoins(n, at) { if (!n) return; save.coins += n; g.coins += n; store(); }
  function hurtShip(d) {
    ship.health -= d; hurtFlash = 0.35; $("hurt").className = "shield"; Sound.play("shieldHit");
    if (ship.health <= 0) { ship.health = 0; fx.boom(ship.pos.clone(), 3); ship.model.root.visible = false; gameOver("YOUR SHIP WAS DESTROYED"); }
  }
  function hurtRanger(d) {
    const s = Math.min(ranger.shield, d); ranger.shield -= s; ranger.health -= d - s;
    hurtFlash = 0.35; $("hurt").className = s === d ? "shield" : ""; Sound.play(s === d ? "shieldHit" : "hurt");
    if (ranger.health <= 0) { ranger.health = 0; g.overInside = true; ifx.boom(ranger.pos.clone().setY(1), 0.6); ranger.m.root.visible = false; gameOver("YOU WERE BEATEN INSIDE THE ALIEN SHIP"); }
  }
  function gameOver(why) {
    if (g.state === "over") return;
    g.state = "over";
    Sound.play("over"); Sound.engine(0);
    setTimeout(() => {
      $("overWhy").textContent = why;
      $("overWave").textContent = g.wave; $("overScore").textContent = g.score; $("overCoins").textContent = g.coins; $("overShips").textContent = g.boarded;
      $("over").classList.remove("hidden"); $("hud").classList.add("hidden");
      if (document.pointerLockElement) document.exitPointerLock();
    }, 1500);
  }

  // ---- Boarding and leaving ----
  let boardedShip = null;
  function board(f) {
    boardedShip = f;
    g.boarded++;
    g.state = "inside";
    buildHold();
    ranger.pos.set(hold.exit.x, 0, hold.exit.z - 1); ranger.vel.set(0, 0, 0); ranger.yaw = 0; ranger.pitch = 0;
    ranger.m.root.visible = true;
    g.carry = { crystal: 0, fuel: 0, alloy: 0 };
    Sound.play("hangar"); Sound.engine(0);
    banner("YOU BOARDED THE ALIEN FREIGHTER", "Take its resources, then go back to the green pad");
  }
  function leave() {
    const f = boardedShip;
    let coins = 0, got = [];
    for (const [k, n] of Object.entries(g.carry)) { if (!n) continue; coins += n * SPC.resources[k].coins; g.taken[k] += n; got.push(n + " " + SPC.resources[k].name); }
    addCoins(coins);
    f.looted = true;
    f.field.material.color.set(0xff4a4a); f.field.material.opacity = 0.15;          // its hangar is closed now
    f.windows.forEach((w) => (w.emissiveIntensity = 0.3));
    g.state = "space";
    ship.pos.copy(hangarPoint(f)).add(f.root.localToWorld(V(1, 0, 0)).sub(f.root.position).normalize().multiplyScalar(14));
    const out = f.root.localToWorld(V(1, 0, 0)).sub(f.root.position).normalize();
    ship.quat.setFromUnitVectors(V(0, 0, -1), out);
    ship.speed = stats.speed * 0.5;
    Sound.play("shipEnter");
    banner(coins ? "RESOURCES SOLD: +" + coins + " COINS" : "BACK IN YOUR SHIP", got.join(" · "));
    if (coins) Sound.play("coin");
  }

  // Flying into a planet: your ship hits the air and heats up (flames all around it, shaking, a roar),
  // dives down through the sky, and you land. The main game starts on that planet.
  const plasma = [];
  for (let i = 0; i < 14; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: i % 3 ? 0xff4a10 : 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.visible = false; ship.model.root.add(sp); plasma.push(sp);
  }
  function enterPlanet(p) {
    if (g.state !== "space") return;
    g.state = "entering"; g.entry = { p, t: 0 };
    g.fire = false;
    banner("ENTERING " + p.name.toUpperCase(), "Hold on!");
    Sound.play("reentry");
    save.map = p.id; store();
    const c = new THREE.Color(p.sky);
    $("fade").style.background = "#" + c.getHexString();
  }
  function updateEntry(dt) {
    const e = g.entry, p = e.p;
    e.t += dt;
    const down = p.pos.clone().sub(ship.pos).normalize();
    ship.quat.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), down), Math.min(1, dt * 1.5));
    ship.speed += (stats.boost * 1.2 - ship.speed) * Math.min(1, dt);
    if (ship.pos.distanceTo(p.pos) > p.R * 1.002) ship.pos.addScaledVector(fwd(), ship.speed * dt);
    const heat = Math.min(1, e.t / 1.2);
    plasma.forEach((sp, i) => {                                     // flames around the nose and wings
      const a = i / plasma.length * Math.PI * 2 + g.time * 3;
      sp.visible = true;
      sp.position.set(Math.cos(a) * (1.2 + (i % 3) * 1.1), Math.sin(a) * 0.9, -3.2 + (i % 4) * 2.2 + Math.random() * 0.6);
      sp.scale.setScalar((2.2 + (i % 3) * 1.4 + Math.random()) * heat);
      sp.material.opacity = 0.95 * heat;
    });
    fx.booms.shake = Math.max(fx.booms.shake, 0.55 * heat);
    if (rand() < dt * 18) fx.burst(ship.pos.clone().addScaledVector(fwd(), 3), 6, 0xffa050, 10, 1);
    ship.model.root.position.copy(ship.pos); ship.model.root.quaternion.copy(ship.quat);
    $("fade").style.opacity = Math.max(0, (e.t - 1.6) / 1.4);
    if (e.t > 3.2 && !e.gone) { e.gone = true; goToPage("index.html", save, "land"); }
  }

  // ---- Hyperspace: pick a planet on the map (H), then jump. You drop out 1255 m from it. ----
  const HYPER_STOP = 1255;
  const streaks = (() => {                                          // the stars stretch into lines as you jump
    const n = 900, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), data = [];
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, r = 6 + Math.pow(rand(), 0.6) * 70;
      data.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: -rand() * 900 });
      const c = rand() < 0.3 ? [0.6, 0.75, 1.6] : [1.3, 1.35, 1.5];
      col.set([...c, c[0] * 0.15, c[1] * 0.2, c[2] * 0.4], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    lines.frustumCulled = false; lines.visible = false;
    space.add(lines);
    return { lines, data, pos, geo };
  })();
  function updateStreaks(dt, power, speed) {                        // power 0..1 (how stretched), speed in m/s past you
    const S = streaks;
    S.lines.visible = power > 0.01;
    if (!S.lines.visible) return;
    S.lines.material.opacity = Math.min(1, power * 1.3);
    S.lines.position.copy(camera.position); S.lines.quaternion.copy(ship.quat);
    const len = 2 + power * power * 260;
    S.data.forEach((d, i) => {
      d.z += speed * dt;
      if (d.z > 40) d.z -= 940;
      S.pos.set([d.x, d.y, d.z, d.x, d.y, d.z - len], i * 6);
    });
    S.geo.attributes.position.needsUpdate = true;
  }
  // The map: a list of every planet with how far away it is.
  g.mapOpen = false; g.target = null;
  function openMap() {
    if (g.state !== "space") return;
    g.mapOpen = true; g.fire = false;
    renderMap();
    $("hypermap").classList.remove("hidden");
    if (document.pointerLockElement) document.exitPointerLock();      // (so you can click; the game keeps going)
  }
  function closeMap() {
    g.mapOpen = false;
    $("hypermap").classList.add("hidden");
    lock();
  }
  const km = (m) => m >= 10000 ? Math.round(m / 1000) + " km" : m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
  function renderMap() {
    const list = [{ p: START, d: START.pos.distanceTo(ship.pos) }, ...planets.map((p) => ({ p, d: p.pos.distanceTo(ship.pos) - p.R })).sort((a, b) => a.d - b.d)];
    $("hmList").innerHTML = list.map(({ p, d }) =>
      `<button class="hp${g.target === p ? " sel" : ""}${p.isStart ? " start" : ""}" data-id="${p.id}"><span>${p.isStart ? "★ START (where Space Mode begins)" : p.name}</span><b>${km(Math.max(0, d))}</b></button>`).join("");
    $("hmList").querySelectorAll(".hp").forEach((b) => (b.onclick = () => { g.target = b.dataset.id === "start" ? START : planets.find((q) => q.id === b.dataset.id); renderMap(); }));
    $("hmGo").disabled = !g.target;
    $("hmGo").textContent = g.target ? "GO HYPERSPACE TO " + g.target.name.toUpperCase() : "PICK A PLANET";
  }
  function startHyper() {
    const p = g.target;
    if (!p || g.state !== "space") return;
    const stop = p.isStart ? 0 : p.R + HYPER_STOP;                    // (START: right back to the middle of the Start area)
    const d = p.pos.distanceTo(ship.pos) - (p.isStart ? 0 : p.R);
    closeMap();
    if (d < (p.isStart ? 1500 : HYPER_STOP + 200)) { banner("YOU ARE ALREADY AT " + p.name.toUpperCase()); return; }
    const end = p.pos.clone().add(ship.pos.clone().sub(p.pos).normalize().multiplyScalar(stop));
    g.state = "hyper";
    g.hyper = { p, t: 0, from: ship.pos.clone(), end, T: Math.min(7, 3.5 + d / 150000), turn: ship.quat.clone() };
    g.fire = false;
    banner("HYPERSPACE", "Jumping to " + p.name + " · " + km(d));
    Sound.play("hyper");
  }
  // 1) turn to face the planet and charge up, 2) jump (the stars streak past), 3) drop out next to it.
  function updateHyper(dt) {
    const H = g.hyper, CHARGE = 1.4;
    H.t += dt;
    if (!H.face) H.face = new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), H.end.clone().sub(ship.pos).normalize());
    const face = H.face;
    if (H.t < CHARGE) {
      ship.quat.slerp(face, Math.min(1, dt * 3));
      const k = H.t / CHARGE;
      updateStreaks(dt, k * 0.25, 200 * k);
      fx.booms.shake = Math.max(fx.booms.shake, 0.12 * k);
      ship.pos.addScaledVector(fwd(), ship.speed * dt * (1 - k));
      if (H.t + dt >= CHARGE) { H.from.copy(ship.pos); $("flash").style.opacity = 0.9; }
    } else {
      ship.quat.copy(face);
      const u = Math.min(1, (H.t - CHARGE) / H.T), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;   // speed up, then slow down
      const before = ship.pos.clone();
      ship.pos.lerpVectors(H.from, H.end, e);
      const v = ship.pos.distanceTo(before) / Math.max(dt, 1e-4);
      for (const x of ufos) { x.pos.add(ship.pos.clone().sub(before)); x.m.root.position.copy(x.pos); }   // (the UFOs chasing you jump too)
      const power = Math.min(1, Math.sin(u * Math.PI) * 1.6);
      updateStreaks(dt, power, Math.min(4000, 400 + v * 0.02));
      fx.booms.shake = Math.max(fx.booms.shake, 0.18 * power);
      if (u >= 1) {                                                   // drop out of hyperspace
        g.state = "space"; ship.speed = stats.speed;
        updateStreaks(dt, 0, 0);
        $("flash").style.opacity = 0.7;
        for (const f of [...freighters]) if (f.pos.distanceTo(ship.pos) > 20000) { space.remove(f.root); freighters.splice(freighters.indexOf(f), 1); }   // (left far behind)
        if (!freighters.some((f) => !f.looted)) spawnFreighter();
        if (H.p.isStart) banner("BACK AT START", "Where Space Mode begins");
        else banner("ARRIVED AT " + H.p.name.toUpperCase(), km(ship.pos.distanceTo(H.p.pos) - H.p.R) + " away · fly into it to land");
        Sound.play("hyperOut");
      }
    }
    ship.model.root.position.copy(ship.pos); ship.model.root.quaternion.copy(ship.quat);
    for (const f of ship.model.flames) f.scale.set(1, 1, 1.5 + Math.random() * 0.4);
    Sound.engine(0.9);
  }
  // Planets too far to draw are drawn smaller and closer, in the same direction (so they look exactly the same size).
  function placePlanets() {
    const FAR = 18000;
    for (const p of planets) {
      const d = p.pos.distanceTo(camera.position);
      if (d <= FAR) { p.mesh.position.copy(p.pos); p.mesh.scale.setScalar(1); }
      else { p.mesh.position.copy(camera.position).add(p.pos.clone().sub(camera.position).multiplyScalar(FAR / d)); p.mesh.scale.setScalar(FAR / d); }
    }
  }

  // ---- Waves ----
  function startWave() {
    g.wave++;
    g.toSpawn = Math.min(SPC.waves.most, SPC.waves.first + SPC.waves.more * (g.wave - 1));
    g.spawnTimer = 0;
    if (!freighters.some((f) => !f.looted)) spawnFreighter();
    else banner("WAVE " + g.wave, "Alien UFOs are coming!");
    Sound.play("wave");
  }

  // ---- Controls ----
  const input = { dx: 0, dy: 0 };
  const SHIP_VIEWS = ["BEHIND THE SHIP", "COCKPIT", "FAR BEHIND"], FOOT_VIEWS = ["OVER THE SHOULDER", "FIRST PERSON"];
  g.shipView = 0; g.footView = 0;                                  // (always behind the ship / over the shoulder)
  window.addEventListener("keydown", (e) => {
    if (g.state !== "space" && g.state !== "inside" && g.state !== "hyper") return;
    g.keys[e.code] = true;
    if (e.code === "Space") e.preventDefault();
    if (e.code === "KeyH" && !e.repeat && g.state === "space") { g.mapOpen ? closeMap() : openMap(); }
    if (e.code === "Enter" && g.mapOpen) startHyper();
    if (e.code === "KeyE" && !e.repeat) {
      if (g.state === "space" && g.near) board(g.near);

      else if (g.state === "inside" && ranger.pos.distanceTo(hold.exit) < 2.6) leave();
    }
  });
  window.addEventListener("keyup", (e) => { g.keys[e.code] = false; });
  window.addEventListener("blur", () => { g.keys = {}; g.fire = false; });
  canvas.addEventListener("mousedown", (e) => {
    if (g.mapOpen) { closeMap(); return; }
    if (g.state !== "space" && g.state !== "inside") return;
    if (!document.pointerLockElement) lock();
    if (e.button === 0) g.fire = true;
  });
  window.addEventListener("mouseup", (e) => { if (e.button === 0) { g.fire = false; ranger.triggerUsed = false; } });
  window.addEventListener("mousemove", (e) => { if (document.pointerLockElement === canvas) { input.dx += e.movementX; input.dy += e.movementY; } });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  function lock() { try { canvas.requestPointerLock(); } catch (e) { /* not allowed */ } }
  let hadLock = false, pausedFrom = null;
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) hadLock = true;
    else if (hadLock && !g.mapOpen && (g.state === "space" || g.state === "inside")) {
      pausedFrom = g.state; g.state = "paused"; g.keys = {}; g.fire = false; Sound.engine(0); $("pause").classList.remove("hidden"); }
  });
  function play() {
    Sound.start();
    $("menu").classList.add("hidden"); $("pause").classList.add("hidden"); $("hud").classList.remove("hidden");
    if (g.state === "menu") { g.state = "space"; startWave(); }
    else if (g.state === "paused") g.state = pausedFrom;
    lock();
  }
  $("playBtn").onclick = play;
  $("hmGo").onclick = startHyper;
  // You flew up and out of a planet in the main game: you come out of its air, right next to it, flying away.
  if (location.hash === "#launch") setTimeout(() => {           // (after everything is set up)
    history.replaceState(null, "", location.pathname);
    const p = planets.find((q) => q.id === save.map) || planets[0];
    const out = V(0, 0, 0).sub(p.pos).normalize();                  // (toward where the action is)
    ship.pos.copy(p.pos).addScaledVector(out, p.air + 60);
    ship.quat.setFromUnitVectors(V(0, 0, -1), out);
    ship.speed = stats.boost;
    camera.position.copy(ship.pos).add(V(0, 3.4, 14).applyQuaternion(ship.quat));
    const c = new THREE.Color(p.sky);
    $("fade").style.background = "#" + c.getHexString(); $("fade").style.opacity = 1;
    g.launchFade = 1.6;
    play();
    banner("YOU LEFT " + p.name.toUpperCase(), "Back in space");
  });
  $("resumeBtn").onclick = play;
  $("againBtn").onclick = () => location.reload();
  for (const id of ["backBtn", "quitBtn", "overMenuBtn"]) $(id).onclick = () => goToPage("index.html", save);
  $("shipName").textContent = SHIP.name;
  $("gunName").textContent = GUN.name;

  // ---- Flying ----
  const tmpQ = new THREE.Quaternion();
  function updateShip(dt) {
    const k = g.keys, sens = 0.0022;
    tmpQ.setFromAxisAngle(V(0, 1, 0), -input.dx * sens); ship.quat.multiply(tmpQ);          // the mouse steers
    tmpQ.setFromAxisAngle(V(1, 0, 0), -input.dy * sens); ship.quat.multiply(tmpQ);
    const roll = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0);
    if (roll) { tmpQ.setFromAxisAngle(V(0, 0, 1), roll * 1.8 * dt); ship.quat.multiply(tmpQ); }
    ship.quat.normalize();
    const boost = k.ShiftLeft || k.ShiftRight, want = k.KeyS ? stats.speed * 0.25 : boost ? stats.boost : k.KeyW ? stats.speed * 1.15 : stats.speed * 0.7;
    ship.speed += (want - ship.speed) * Math.min(1, dt * 1.5);
    ship.pos.addScaledVector(fwd(), ship.speed * dt);
    // Bumping into asteroids and freighters.
    ship.bump -= dt;
    const solids = rocks.map((r) => ({ c: r.m.position, r: r.r }));
    for (const f of freighters) solids.push(...freighterSpheres(f));
    if (ship.pos.distanceTo(START.station) < 200) solids.push(...stationSpheres);
    for (const s of solids) {
      const d = ship.pos.distanceTo(s.c), min = s.r + 2.6;
      if (d < min) {
        ship.pos.add(ship.pos.clone().sub(s.c).normalize().multiplyScalar(min - d));
        if (ship.bump <= 0) { ship.bump = 0.6; hurtShip(8 + ship.speed / FAST * 0.4); fx.burst(ship.pos.clone(), 20, 0xffc080, 8); ship.speed *= 0.4; }
      }
    }
    for (const p of planets) if (ship.pos.distanceTo(p.pos) < p.air) enterPlanet(p);   // you hit its air: down you go
    const m = ship.model;
    m.root.position.copy(ship.pos); m.root.quaternion.copy(ship.quat);
    const th = ship.speed / stats.speed;
    for (const f of m.flames) f.scale.set(0.6 + th * 0.4, 0.6 + th * 0.4, 0.2 + th * 1.1 + rand() * 0.15 * th);
    Sound.engine(0.25 + Math.min(1, th) * 0.6);
    // Your lasers.
    ship.fireTimer -= dt;
    if (g.fire && ship.fireTimer <= 0) {
      ship.fireTimer = stats.every;
      m.root.updateMatrixWorld(true);
      ship.side = (ship.side + 1) % m.muzzles.length;
      const from = m.muzzles[ship.side].getWorldPosition(V());
      const dir = camera.getWorldDirection(V()).add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.006)).normalize();
      const o = camera.position.clone();
      let best = 900, hit = null;
      for (const u of ufos) { const t = raySphere(o, dir, u.pos, 4.2); if (t < best) { best = t; hit = u; } }
      for (const f of freighters) for (const t of f.turrets) if (t.alive) { const d = raySphere(o, dir, t.g.getWorldPosition(V()), 3.4); if (d < best) { best = d; hit = t; } }
      let blocked = false;
      for (const r of rocks) { const t = raySphere(o, dir, r.m.position, r.r); if (t < best) { best = t; hit = null; blocked = true; } }
      for (const s2 of stationSpheres) { const t = raySphere(o, dir, s2.c, s2.r); if (t < best) { best = t; hit = null; blocked = true; } }
      for (const f of freighters) if (f.dying == null) for (const s of freighterSpheres(f)) { const t = raySphere(o, dir, s.c, s.r); if (t < best) { best = t; hit = { freighter: f }; blocked = false; } }
      for (const p of planets) { const t = raySphere(o, dir, p.pos, p.R); if (t < best) { best = t; hit = null; blocked = true; } }
      const end = o.addScaledVector(dir, best);
      fx.line(from, end, stats.laser, 0.16, 0.08);
      Sound.play("shipLaser");
      if (hit) hitSpaceThing(hit, stats.damage, end);
      else if (blocked) fx.burst(end, 10, 0xffc080, 5);
    }
  }
  function hitSpaceThing(t, dmg, at) {
    if (t.freighter) return hitFreighter(t.freighter, dmg, at);
    t.health -= dmg;
    fx.burst(at, 12, 0xffd080, 8);
    Sound.play("hit");
    if (t.health > 0) return;
    if (t.m) {                                                      // a UFO
      ufos.splice(ufos.indexOf(t), 1);
      space.remove(t.m.root);
      fx.boom(t.pos.clone(), 2.2);
      g.score += SPC.ufo.score; addCoins(SPC.ufo.coins);
      if (!ufos.length && g.toSpawn === 0) { banner("WAVE " + g.wave + " CLEARED!"); Sound.play("clear"); g.waveTimer = 5; }
    } else {                                                        // a freighter turret
      t.alive = false; t.g.visible = false;
      fx.boom(t.g.getWorldPosition(V()), 2);
      g.score += SPC.freighter.score; addCoins(SPC.freighter.coins);
    }
  }
  // Shooting a freighter's hull: when it runs out of health it blows up, bit by bit, then all at once.
  function hitFreighter(f, dmg, at) {
    if (f.dying != null) return;
    f.health -= dmg;
    fx.burst(at, 10, 0xffc080, 6);
    Sound.play("hit");
    if (f.health > 0) return;
    f.dying = 0; f.nextBoom = 0;
    f.turrets.forEach((t) => (t.alive = false));
    banner("ALIEN FREIGHTER GOING DOWN!");
  }
  function updateDying(f, dt) {
    f.dying += dt;
    if ((f.nextBoom -= dt) <= 0) {
      f.nextBoom = 0.12;
      fx.boom(f.root.localToWorld(V((rand() - 0.5) * 30, (rand() - 0.5) * 18, (rand() - 0.5) * 90)), 3 + rand() * 3, rand() < 0.5);
    }
    f.root.rotation.z += dt * 0.15;
    if (f.dying > 2.6) {                                            // the final blast
      for (let i = 0; i < 6; i++) fx.boom(f.root.localToWorld(V(0, 0, -40 + i * 16)), 10, i > 0);
      Sound.play("bossDown");
      space.remove(f.root);
      freighters.splice(freighters.indexOf(f), 1);
      const F = SPC.freighter;
      g.score += F.hullScore; addCoins(F.hullCoins);
      banner("ALIEN FREIGHTER DESTROYED!", "+" + F.hullCoins + " coins");
    }
  }
  function updateUfos(dt) {
    const U2 = SPC.ufo;
    for (const u of ufos) {
      const to = ship.pos.clone().sub(u.pos), d = to.length();
      // Far away: fly at you. Close: circle around you, firing.
      let target = ship.pos.clone();
      if (d < 160) target.add(u.orbit.clone().applyAxisAngle(V(0, 1, 0), g.time * 0.6 + u.phase).multiplyScalar(70));
      const want = target.sub(u.pos).normalize().multiplyScalar(U2.speed * (d > 300 ? 1.4 : 1));
      u.vel.lerp(want, Math.min(1, dt * 1.2));
      u.pos.addScaledVector(u.vel, dt);
      u.m.root.position.copy(u.pos);
      u.m.root.rotation.y = Math.atan2(-u.vel.x, -u.vel.z);
      animateUfo(u.m, 0, 1, g.time + u.phase);
      if ((u.shootT -= dt) <= 0 && d < U2.range) {
        u.shootT = U2.shootEvery * (0.7 + rand() * 0.6);
        const lead = ship.pos.clone().addScaledVector(fwd(), ship.speed * d / U2.boltSpeed * 0.8);
        shootBolt(spaceBolts, space, u.pos.clone(), lead.add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(6)), U2.boltSpeed, U2.damage, 0x6aff7a, 1.4);
        if (d < 200) Sound.play("alienShot");
      }
    }
    // Freighters drift, their engines glow, and their turrets shoot at you.
    const F = SPC.freighter;
    for (const f of [...freighters]) {
      if (f.dying != null) { updateDying(f, dt); continue; }
      f.root.translateZ(-3 * dt);
      f.flames.forEach((fl, i) => fl.scale.setScalar(14 + Math.sin(g.time * 20 + i) * 2));
      if (!f.looted) f.field.material.opacity = 0.3 + Math.sin(g.time * 3) * 0.1;
      f.root.updateMatrixWorld(true);
      for (const t of f.turrets) {
        if (!t.alive) continue;
        const at = t.g.getWorldPosition(V()), d = at.distanceTo(ship.pos);
        t.g.lookAt(ship.pos);
        if ((t.timer -= dt) <= 0 && d < F.range) {
          t.timer = F.turretEvery * (0.7 + rand() * 0.6);
          const lead = ship.pos.clone().addScaledVector(fwd(), ship.speed * d / F.boltSpeed * 0.7);
          shootBolt(spaceBolts, space, at, lead, F.boltSpeed, F.damage, 0xff4a6a, 1.8);
          if (d < 220) Sound.play("bossShot");
        }
      }
    }
    for (const b of [...spaceBolts]) {
      b.m.position.addScaledVector(b.v, dt);
      b.life -= dt;
      if (b.m.position.distanceTo(ship.pos) < 3.4) { hurtShip(b.damage); fx.burst(b.m.position.clone(), 10, 0x9aff9a, 6); b.life = 0; }
      if (b.life <= 0) { space.remove(b.m); spaceBolts.splice(spaceBolts.indexOf(b), 1); }
    }
  }
  function updateWaves(dt) {
    if (g.toSpawn > 0 && (g.spawnTimer -= dt) <= 0) { g.spawnTimer = 1.2; g.toSpawn--; spawnUfo(); }
    if (!ufos.length && g.toSpawn === 0 && (g.waveTimer -= dt) <= 0) startWave();
    // Close to an open hangar? You can board.
    g.near = null; g.nearPlanet = null;
    for (const f of freighters) if (!f.looted && f.dying == null && hangarPoint(f).distanceTo(ship.pos) < 30) g.near = f;

  }

  // ---- On foot, inside the freighter ----
  function updateRanger(dt) {
    const k = g.keys, r = ranger, sens = 0.0024;
    r.yaw -= input.dx * sens; r.pitch = Math.max(-1.0, Math.min(0.9, r.pitch - input.dy * sens));
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const fw = V(-Math.sin(r.yaw), 0, -Math.cos(r.yaw)), rt = V(Math.cos(r.yaw), 0, -Math.sin(r.yaw));
    const wish = fw.multiplyScalar(f).addScaledVector(rt, s);
    if (wish.lengthSq()) wish.normalize().multiplyScalar((k.ShiftLeft || k.ShiftRight) && f > 0 ? stats.sprint : stats.walk);
    r.vel.x += (wish.x - r.vel.x) * Math.min(1, dt * 12); r.vel.z += (wish.z - r.vel.z) * Math.min(1, dt * 12);
    if (k.Space && r.onGround) { r.vel.y = CFG.player.jump; r.onGround = false; Sound.play("jump"); }
    r.vel.y -= CFG.player.gravity * dt;
    r.pos.addScaledVector(r.vel, dt);
    if (r.pos.y <= 0) { r.pos.y = 0; r.vel.y = 0; r.onGround = true; }
    pushOut(r.pos, CFG.player.radius);
    const m = r.m;
    m.root.position.copy(r.pos); m.root.rotation.y = r.yaw;
    // Smooth, natural movement (same as on planets): eased speed, walking direction and jump pose.
    const sp = Math.hypot(r.vel.x, r.vel.z);
    r.runS = (r.runS || 0) + (Math.min(1, sp / stats.sprint) - (r.runS || 0)) * Math.min(1, dt * 8);
    const run = r.runS;
    if (sp > 0.5) {
      const fwdV = -Math.sin(r.yaw) * r.vel.x - Math.cos(r.yaw) * r.vel.z, sideV = Math.cos(r.yaw) * r.vel.x - Math.sin(r.yaw) * r.vel.z;
      const want = Math.atan2(sideV, fwdV), cur = r.strafeS || 0;
      r.strafeS = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 10);
    }
    r.airS = (r.airS || 0) + ((r.onGround ? 0 : 1) - (r.airS || 0)) * Math.min(1, dt * (r.onGround ? 14 : 7));
    r.walk += dt * (0.4 + run);
    animateRanger(m, r.walk * 1.4, run, !r.onGround, r.pitch, { strafe: r.strafeS || 0, lean: run * 0.06, airT: r.airS });
    // Your gun.
    r.fireTimer -= dt;
    if (g.fire && (GUN.auto || !r.triggerUsed) && r.fireTimer <= 0) {
      r.fireTimer = GUN.every; r.triggerUsed = true;
      m.kick = 1;
      m.root.updateMatrixWorld(true);
      const from = m.muzzle.getWorldPosition(V()), o = camera.position.clone(), base = camera.getWorldDirection(V());
      const hurt = new Map();
      for (let p = 0; p < (GUN.pellets || 1); p++) {
        const dir = base.clone().add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(GUN.spread)).normalize();
        let best = rayBlocks(o, dir, GUN.range), hit = null, head = false;
        for (const gd of hold.guards) {
          const tb = raySphere(o, dir, gd.pos.clone().setY(1.0), 0.55), th = raySphere(o, dir, gd.pos.clone().setY(1.75), 0.3);
          if (tb < best) { best = tb; hit = gd; head = false; }
          if (th < best) { best = th; hit = gd; head = true; }
        }
        const end = o.clone().addScaledVector(dir, best);
        ifx.line(from, end, GUN.color, 0.025, 0.06);
        if (hit) hurt.set(hit, (hurt.get(hit) || 0) + GUN.damage * (head ? GUN.critical : 1));
        else ifx.burst(end, 6, 0xffc080, 3);
        if (GUN.rocket) {                                             // the Nova Launcher blows up where it hits
          ifx.boom(end, 0.8);
          for (const gd of hold.guards) { const d = gd.pos.clone().setY(1).distanceTo(end); if (d < GUN.rocket.radius) hurt.set(gd, (hurt.get(gd) || 0) + GUN.damage * (1 - d / GUN.rocket.radius * 0.6)); }
        }
      }
      for (const [gd, dmg] of hurt) hitGuard(gd, dmg * stats.power);
      Sound.play(gunType === "rail" ? "shipLaser" : "pickupGun");
    }
    // Picking up resources.
    for (const it of [...hold.items]) {
      it.m.rotation.y += dt * 1.5;
      it.m.position.y = 0.15 + Math.sin(g.time * 2.5 + it.phase) * 0.12;
      if (it.m.position.distanceTo(V(r.pos.x, it.m.position.y, r.pos.z)) < 1.4) {
        g.carry[it.kind]++;
        hold.group.remove(it.m); hold.items.splice(hold.items.indexOf(it), 1);
        Sound.play("pickup");
        ifx.burst(it.m.position.clone().setY(0.6), 18, SPC.resources[it.kind].color, 3);
        banner("+1 " + SPC.resources[it.kind].name.toUpperCase().replace(/S$/, ""), "");
      }
    }
  }
  function hitGuard(gd, dmg) {
    gd.health -= dmg;
    Sound.play("hit");
    if (gd.health > 0) return;
    hold.guards.splice(hold.guards.indexOf(gd), 1);
    ifx.burst(gd.pos.clone().setY(1.2), 50, 0x6ae8ff, 6); ifx.burst(gd.pos.clone().setY(1.2), 20, 0xffffff, 3);
    gd.dying = 0; hold.dying = hold.dying || []; hold.dying.push(gd);
    g.score += SPC.guard.score; addCoins(SPC.guard.coins);
    Sound.play("alienWarp");
    if (!hold.guards.length) banner("ALL GUARDS BEATEN!", "Take the resources and go back to the green pad");
  }
  function updateGuards(dt) {
    const G = SPC.guard, r = ranger;
    for (const gd of hold.guards) {
      const to = r.pos.clone().sub(gd.pos); to.y = 0;
      const d = to.length(), dir = to.clone().normalize();
      let move = V();
      if (d > 9) move.copy(dir);
      else move.set(-dir.z * gd.strafe, 0, dir.x * gd.strafe);
      if (rand() < dt * 0.3) gd.strafe *= -1;
      gd.pos.addScaledVector(move, G.speed * dt);
      pushOut(gd.pos, 0.6);
      gd.walk += dt;
      gd.m.root.position.copy(gd.pos);
      gd.m.root.rotation.y = Math.atan2(-dir.x, -dir.z);
      gd.m.anim(gd.m, gd.walk, 1, g.time);
      if ((gd.shootT -= dt) <= 0) {
        gd.shootT = G.shootEvery * (0.7 + rand() * 0.6);
        gd.m.root.updateMatrixWorld(true);
        const from = gd.m.muzzle.getWorldPosition(V()), aim = r.pos.clone().setY(r.pos.y + 1.2).add(V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.4));
        const dir2 = aim.clone().sub(from).normalize();
        if (rayBlocks(from, dir2, from.distanceTo(aim)) >= from.distanceTo(aim) - 0.5) {   // only when it can see you
          shootBolt(hold.bolts, inside, from, aim, G.boltSpeed, G.damage, 0x6aff7a, 0.22);
          Sound.play("alienShot");
        }
      }
    }
    for (const gd of [...(hold.dying || [])]) {
      gd.dying += dt; gd.m.root.scale.setScalar(Math.max(0.01, 1 - gd.dying * 3));
      if (gd.dying > 0.35) { inside.remove(gd.m.root); hold.dying.splice(hold.dying.indexOf(gd), 1); }
    }
    for (const b of [...hold.bolts]) {
      const p = b.m.position; p.addScaledVector(b.v, dt); b.life -= dt;
      if (p.distanceTo(r.pos.clone().setY(r.pos.y + 1.0)) < 0.8) { hurtRanger(b.damage); b.life = 0; }
      if (Math.abs(p.x) > ROOM.w / 2 || Math.abs(p.z) > ROOM.d / 2 || p.y < 0 || blocked(p.x, p.z, 0) && p.y < 3) { ifx.burst(p.clone(), 5, 0x9aff9a, 2); b.life = 0; }
      if (b.life <= 0) { inside.remove(b.m); hold.bolts.splice(hold.bolts.indexOf(b), 1); }
    }
  }

  // ---- Cameras ----
  function spaceCamera(dt) {
    const view = g.state === "entering" ? 0 : g.shipView, cockpit = view === 1;
    const want = ship.pos.clone().add((cockpit ? V(0, 0.55, -1.2) : view === 2 ? V(0, 7, 30) : V(0, 3.4, 14)).applyQuaternion(ship.quat));
    if (cockpit || g.state === "hyper") camera.position.copy(want);  // in the seat (or in hyperspace, far too fast to follow smoothly)
    else camera.position.lerp(want, Math.min(1, dt * 8));
    ship.model.root.visible = !cockpit && ship.health > 0;
    $("cockpit").classList.toggle("hidden", !cockpit || g.state !== "space");
    camera.up.copy(V(0, 1, 0).applyQuaternion(ship.quat));
    camera.lookAt(ship.pos.clone().addScaledVector(fwd(), 80));
    fx.booms.shakeCamera(camera);
    fill.position.copy(camera.position); fill.target.position.copy(ship.pos);
    const hyperFov = g.state === "hyper" ? Math.min(1, Math.sin(Math.min(1, Math.max(0, (g.hyper.t - 1.4) / g.hyper.T)) * Math.PI) * 1.6) * 30 : 0;
    camera.fov = 70 + Math.max(0, Math.min(2, ship.speed / stats.speed - 1)) * 12 + hyperFov; camera.updateProjectionMatrix();
    sunGlow.position.copy(camera.position).addScaledVector(sun.position.clone().normalize(), 9000);
    starField.position.copy(camera.position);
    // Space dust wraps around you.
    for (let i = 0; i < dustN; i++) for (let a = 0; a < 3; a++) {
      const c = ship.pos.getComponent(a), v = dustPos[i * 3 + a];
      if (v < c - 150) dustPos[i * 3 + a] += 300; else if (v > c + 150) dustPos[i * 3 + a] -= 300;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }
  function insideCamera() {
    const r = ranger, cp = Math.cos(r.pitch);
    const dir = V(-Math.sin(r.yaw) * cp, Math.sin(r.pitch), -Math.cos(r.yaw) * cp), right = V(Math.cos(r.yaw), 0, -Math.sin(r.yaw));
    const first = g.footView === 1;
    r.m.root.visible = !first && r.health > 0;
    const pivot = first ? r.pos.clone().add(V(0, 1.62 + r.m.body.position.y * 0.5, 0)) : r.pos.clone().add(V(0, 1.6, 0)).addScaledVector(right, 0.6);
    const back = first ? 0 : Math.min(4.2, rayBlocks(pivot, dir.clone().negate(), 4.2) - 0.3);
    camera.position.copy(pivot).addScaledVector(dir, -back);
    camera.up.set(0, 1, 0);
    camera.lookAt(pivot.clone().addScaledVector(dir, 30));
    ifx.booms.shakeCamera(camera);
    if (camera.fov !== 70) { camera.fov = 70; camera.updateProjectionMatrix(); }
  }
  function menuCamera() {
    const a = g.time * 0.08;
    ship.model.root.position.copy(ship.pos);
    ship.model.root.rotation.set(Math.sin(g.time * 0.7) * 0.08, 0.4, Math.sin(g.time * 0.5) * 0.12);
    camera.position.set(Math.cos(a) * 16, 4 + Math.sin(a * 2) * 2, Math.sin(a) * 16);
    camera.up.set(0, 1, 0);
    camera.lookAt(ship.pos);
    sunGlow.position.copy(camera.position).addScaledVector(sun.position.clone().normalize(), 9000);
    starField.position.copy(camera.position);
  }

  // ---- The screen (HUD) ----
  const markers = [];
  function marker(i, at, cls, text, onScreenOnly) {
    const p = at.clone().project(camera);
    let x = p.x, y = p.y;
    const behind = p.z > 1;
    if (behind) { x = -x; y = -y; }
    const edge = behind || Math.abs(x) > 0.95 || Math.abs(y) > 0.92;
    if (onScreenOnly && edge) return false;
    let el = markers[i];
    if (!el) { el = markers[i] = document.createElement("div"); $("markers").appendChild(el); }
    if (edge) { const m2 = Math.max(Math.abs(x) / 0.95, Math.abs(y) / 0.92, 1e-3); x /= m2; y /= m2; }   // off screen: show it at the edge
    el.className = "mk " + cls + (edge ? " edge" : "");
    el.style.display = "block";
    el.style.left = ((x + 1) / 2 * innerWidth) + "px"; el.style.top = ((1 - y) / 2 * innerHeight) + "px";
    el.textContent = text;
    return true;
  }
  function updateHud(dt) {
    $("wave").textContent = "WAVE " + g.wave;
    $("left").textContent = g.state === "inside" ? "GUARDS: " + hold.guards.length : "UFOS LEFT: " + (ufos.length + g.toSpawn);
    $("score").textContent = "SCORE " + g.score;
    $("coins").textContent = "COINS " + g.coins;
    const carry = g.state === "inside" ? g.carry : null;
    $("res").innerHTML = Object.entries(SPC.resources).map(([k, R]) =>
      `<span style="color:#${R.color.toString(16).padStart(6, "0")}">${R.name} <b>${g.taken[k]}${carry && carry[k] ? " +" + carry[k] : ""}</b></span>`).join("");
    const inS = g.state === "inside";
    $("hud").classList.toggle("onfoot", inS);
    $("shipFill").style.width = Math.max(0, ship.health / stats.shipHealth * 100) + "%"; $("shipNum").textContent = Math.ceil(ship.health);
    $("healthFill").style.width = Math.max(0, ranger.health / stats.health * 100) + "%"; $("healthNum").textContent = Math.ceil(ranger.health);
    $("shieldFill").style.width = Math.max(0, ranger.shield / stats.shield * 100) + "%"; $("shieldNum").textContent = Math.ceil(ranger.shield);
    let prompt = null;
    if (g.state === "space" && g.near) prompt = "<b>E</b> board the alien freighter";
    else if (g.state === "space" && !g.mapOpen && !planets.some((p) => p.pos.distanceTo(ship.pos) - p.R < 5000)) prompt = "<b>H</b> hyperspace map: pick a planet and jump";

    if (inS && ranger.pos.distanceTo(hold.exit) < 2.6) prompt = "<b>E</b> go back to your ship" + (hold.items.length ? " (" + hold.items.length + " resources left)" : "");
    $("prompt").classList.toggle("hidden", !prompt); if (prompt) $("prompt").innerHTML = prompt;
    let n = 0;
    if (g.state === "space") {
      for (const f of freighters) {
        if (f.dying != null) continue;
        const hp = Math.ceil(f.health / f.maxHealth * 100) + "%";
        if (!f.looted) marker(n++, hangarPoint(f), "fr", "HANGAR " + Math.round(hangarPoint(f).distanceTo(ship.pos)) + " m · " + hp);
        else marker(n++, f.root.position, "fr2", "LOOTED FREIGHTER · " + hp);
      }
      {                                                               // the START area
        const d = START.station.distanceTo(ship.pos), proxy = camera.position.clone().add(START.station.clone().sub(camera.position).setLength(Math.min(1000, d)));
        if (g.target === START || d > 3000) marker(n++, proxy, "pl st", "★ START · " + km(d));
        else n += marker(n, proxy, "pl st", "★ START", true) ? 1 : 0;
      }
      for (const p of planets) {                                      // (far ones: shown by the direction they are in)
        const d = p.pos.distanceTo(ship.pos) - p.R, proxy = camera.position.clone().add(p.pos.clone().sub(camera.position).setLength(1000));
        const text = p.name + " · " + km(Math.max(0, d));
        if (p === g.target) marker(n++, proxy, "pl sel", "▶ " + text);
        else n += marker(n, proxy, "pl", text, true) ? 1 : 0;
      }
      for (const u of ufos) marker(n++, u.pos, "ufo", "");
    } else if (inS && !hold.guards.length && hold.items.length === 0) marker(n++, hold.exit.clone().setY(1), "fr", "EXIT");
    for (let i = n; i < markers.length; i++) markers[i].style.display = "none";
    if ((bannerTimer -= dt) <= 0) $("banner").classList.remove("show");
    hurtFlash = Math.max(0, hurtFlash - dt); $("hurt").style.opacity = hurtFlash * 2;
  }

  // ---- The main loop ----
  function step(dt) {
    g.time += dt;
    if (g.state === "space" && g.mapOpen) spaceCamera(dt);           // (everything waits while you look at the map)
    else if (g.state === "space") { updateShip(dt); updateUfos(dt); updateWaves(dt); spaceCamera(dt); }
    else if (g.state === "entering") { updateEntry(dt); spaceCamera(dt); }
    else if (g.state === "hyper") { updateHyper(dt); spaceCamera(dt); }
    else if (g.state === "inside") { updateRanger(dt); updateGuards(dt); insideCamera(); }
    else if (g.state === "menu") menuCamera();
    if (g.state !== "inside") placePlanets();
    $("flash").style.opacity = Math.max(0, (+$("flash").style.opacity || 0) - dt * 2.5);
    input.dx = input.dy = 0;
    for (const r of rocks) { r.m.rotation.x += r.spin.x * dt; r.m.rotation.y += r.spin.y * dt; }
    updateStation(dt);
    for (const p of planets) { p.mesh.rotation.y += dt * 0.01; if (p.mesh.userData.clouds) p.mesh.userData.clouds.rotation.y += dt * 0.006; }
    fx.update(dt); ifx.update(dt);
    if (g.state !== "menu") updateHud(dt);
    sharpenPlanets();
    if (g.launchFade > 0) { g.launchFade -= dt; $("fade").style.opacity = Math.max(0, g.launchFade / 1.6); }   // the sky fades away behind you
    post.render(g.state === "inside" || g.overInside ? inside : space, camera);
  }
  g.step = step;                                                     // (for testing)
  g.ship = ship; g.ufos = ufos; g.freighters = freighters; g.ranger = ranger; g.hold = hold; g.board = board; g.leave = leave; g.planets = planets; g.enterPlanet = enterPlanet; g.camera = camera; g.hitFreighter = hitFreighter; g.input = input;
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    post.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();
  let last = performance.now();
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;   // (never backwards)
    if (g.state !== "paused") step(dt); else post.render(pausedFrom === "inside" ? inside : space, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
