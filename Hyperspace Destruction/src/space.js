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
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 30000);
  const $ = (id) => document.getElementById(id);
  const rand = Math.random, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const SPC = CFG.space;

  // ---- Your save: coins, your ship, skin, guns and upgrades (the same as in the main game) ----
  const save = loadSave();                                          // (save.js)
  const store = () => storeSave(save);
  const U = CFG.upgrades, lv = (side, k) => save.upgrades[side + "." + k] || 0, up = (side, k) => 1 + lv(side, k) * U[side][k].times;
  const SHIP = CFG.ships[save.ship] || CFG.ships.hopper, SH = CFG.ship;
  const stats = {
    shipHealth: SH.health * SHIP.health * up("ship", "armor"),
    speed: SH.speed * SHIP.speed * up("ship", "engine") * 1.3, boost: SH.boost * SHIP.speed * up("ship", "engine") * 1.3,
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
  const sky = (() => {
    const c = document.createElement("canvas"); c.width = 2048; c.height = 1024;
    const x = c.getContext("2d");
    x.fillStyle = "#020309"; x.fillRect(0, 0, 2048, 1024);
    const rnd = mulberry(77);
    for (const [cx, cy, r, col] of [[500, 420, 420, "rgba(110,40,160,0.35)"], [760, 520, 300, "rgba(40,120,170,0.3)"], [1500, 600, 480, "rgba(30,90,120,0.28)"],
                                    [1650, 380, 260, "rgba(170,60,110,0.25)"], [1100, 300, 200, "rgba(60,40,140,0.22)"]]) {
      for (let i = 0; i < 14; i++) {                                  // soft clouds of color
        const ox = cx + (rnd() - 0.5) * r, oy = cy + (rnd() - 0.5) * r * 0.6, rr = r * (0.25 + rnd() * 0.5);
        const gr = x.createRadialGradient(ox, oy, 0, ox, oy, rr);
        gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
        x.fillStyle = gr; x.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
      }
    }
    for (let i = 0; i < 5000; i++) {                                  // stars
      const b = rnd(), s = b > 0.995 ? 2.2 : b > 0.97 ? 1.4 : 0.8;
      x.fillStyle = `rgba(${200 + rnd() * 55 | 0},${210 + rnd() * 45 | 0},255,${0.3 + rnd() * 0.7})`;
      x.fillRect(rnd() * 2048, rnd() * 1024, s, s);
    }
    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  space.background = sky;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(sky).texture;
  space.environment = envMap;
  space.add(new THREE.HemisphereLight(0x8aa8ff, 0x201830, 0.5));
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
  sun.position.set(0.6, 0.35, -0.7);
  space.add(sun);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.2, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe8c0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunGlow.scale.setScalar(2600);
  space.add(sunGlow);
  // ---- The planets: every planet from the main game, out in space. Fly close to one and press E to land on it. ----
  const LAKE_COLORS = { water: [42, 106, 168], deep: [12, 58, 110], lava: [255, 96, 30], acid: [140, 230, 60], ice: [215, 236, 255] };
  const planets = [];
  Object.keys(CFG.maps).forEach((id, i, ids) => {
    const M = CFG.maps[id], rnd = mulberry(400 + i * 13), R = 600 + rnd() * 400;
    const a = i / ids.length * Math.PI * 2 + rnd() * 0.25, d = 9000 + rnd() * 5000;     // far away: a long flight
    const pos = V(Math.cos(a) * d, (rnd() - 0.5) * 2500, Math.sin(a) * d);
    const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const sand = rgb(M.sand), rock = rgb(M.rock), lake = M.lakeType ? LAKE_COLORS[M.lakeType] : null, o = i * 7.3;
    const sea = M.lakeType === "deep" ? 0.56 : M.lakeType === "water" ? 0.42 : 0.38;
    const tex = noiseTexture(256, (u, v) => {                      // land, rock and seas (or lava, acid, ice)
      const n = fbm(u * 8 + o, v * 4 + o, 5, 8), m = fbm(u * 24, v * 12 + o, 3, 24);
      if (lake && n < sea) return lake.map((c) => c * (0.85 + m * 0.3));
      const k = Math.min(1, Math.max(0, (n - 0.42) * 3));
      return sand.map((c, j) => (c * (1 - k) + rock[j] * k) * (0.8 + m * 0.4));
    }, 1);
    tex.encoding = THREE.sRGBEncoding;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0,
      emissive: M.lakeType === "lava" ? 0x5a1a08 : 0x000000 }));
    mesh.position.copy(pos); mesh.rotation.z = (rnd() - 0.5) * 0.6;
    const [hr, hg, hb] = M.sky.horizon;
    const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(hr, hg, hb), transparent: true, opacity: 0.22,
      side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.add(air);
    space.add(mesh);
    planets.push({ id, name: M.name, pos, R, mesh });
  });
  // Asteroids (you crash into them, and they block shots).
  const rocks = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e665e, roughness: 0.95, metalness: 0.05, flatShading: true });
  const rockGeos = [0, 1, 2, 3, 4].map((k) => {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = V(p.getX(i), p.getY(i), p.getZ(i)), n = 0.75 + fbm(v.x * 1.6 + k * 9, v.y * 1.6 + v.z * 1.3, 3) * 0.6;
      v.multiplyScalar(n); p.setXYZ(i, v.x * 1.15, v.y * 0.85, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  });
  function addRocks() {
    const rnd = mulberry(1234);
    for (let i = 0; i < 160; i++) {
      const r = 3 + Math.pow(rnd(), 3) * 30, a = rnd() * Math.PI * 2, d = 180 + rnd() * 1400;
      const m = new THREE.Mesh(rockGeos[i % 5], rockMat);
      m.position.set(Math.cos(a) * d, (rnd() - 0.5) * 500, Math.sin(a) * d);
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
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.35, transparent: true, opacity: 0.6, depthWrite: false }));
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
    const blasts = [], lines = [], boomLight = new THREE.PointLight(0xffa040, 0, 120);
    scene.add(boomLight);
    const lineGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true); lineGeo.rotateX(Math.PI / 2); lineGeo.translate(0, 0, 0.5);
    return {
      burst(at, count, color, speed = 6, size = 1) {
        const c = new THREE.Color(color);
        for (let i = 0; i < count && list.length < N; i++) list.push({ p: at.clone(), v: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(speed * (0.3 + rand())), life: 0.4 + rand() * 0.6 * size, c });
      },
      boom(at, size = 1) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.position.copy(at); scene.add(m);
        blasts.push({ m, t: 0, size });
        boomLight.position.copy(at); boomLight.intensity = 8 * size; boomLight.distance = 60 * size;
        this.burst(at, 40 * Math.min(3, size), 0xffc070, 12 * size, size);
        this.burst(at, 20 * Math.min(3, size), 0xff5a2a, 6 * size, size);
      },
      line(from, to, color, width = 0.06, life = 0.07) {
        const m = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.position.copy(from); m.lookAt(to); m.scale.set(width, width, from.distanceTo(to));
        scene.add(m); lines.push({ m, life, max: life });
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
        for (const b of [...blasts]) {
          b.t += dt; b.m.scale.setScalar((1 + b.t * 14) * b.size); b.m.material.opacity = Math.max(0, 0.9 - b.t * 2);
          if (b.t > 0.5) { scene.remove(b.m); b.m.material.dispose(); blasts.splice(blasts.indexOf(b), 1); }
        }
        for (const l of [...lines]) {
          l.life -= dt; l.m.material.opacity = Math.max(0, l.life / l.max);
          if (l.life <= 0) { scene.remove(l.m); l.m.material.dispose(); lines.splice(lines.indexOf(l), 1); }
        }
        boomLight.intensity = Math.max(0, boomLight.intensity - dt * 30);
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
    if (ship.health <= 0) { ship.health = 0; fx.boom(ship.pos.clone(), 3); ship.model.root.visible = false; Sound.play("explode"); gameOver("YOUR SHIP WAS DESTROYED"); }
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

  // Landing on a planet: the main game starts on that planet.
  function land(p) {
    g.state = "landing";
    Sound.play("shipExit"); Sound.engine(0);
    banner("LANDING ON " + p.name.toUpperCase() + "...");
    save.map = p.id; store();
    setTimeout(() => goToPage("index.html", save, "land"), 1200);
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
  window.addEventListener("keydown", (e) => {
    if (g.state !== "space" && g.state !== "inside") return;
    g.keys[e.code] = true;
    if (e.code === "Space") e.preventDefault();
    if (e.code === "KeyE" && !e.repeat) {
      if (g.state === "space" && g.near) board(g.near);
      else if (g.state === "space" && g.nearPlanet) land(g.nearPlanet);
      else if (g.state === "inside" && ranger.pos.distanceTo(hold.exit) < 2.6) leave();
    }
  });
  window.addEventListener("keyup", (e) => { g.keys[e.code] = false; });
  window.addEventListener("blur", () => { g.keys = {}; g.fire = false; });
  canvas.addEventListener("mousedown", (e) => {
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
    else if (hadLock && (g.state === "space" || g.state === "inside")) { pausedFrom = g.state; g.state = "paused"; g.keys = {}; g.fire = false; Sound.engine(0); $("pause").classList.remove("hidden"); }
  });
  function play() {
    Sound.start();
    $("menu").classList.add("hidden"); $("pause").classList.add("hidden"); $("hud").classList.remove("hidden");
    if (g.state === "menu") { g.state = "space"; startWave(); }
    else if (g.state === "paused") g.state = pausedFrom;
    lock();
  }
  $("playBtn").onclick = play;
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
    for (const s of solids) {
      const d = ship.pos.distanceTo(s.c), min = s.r + 2.6;
      if (d < min) {
        ship.pos.add(ship.pos.clone().sub(s.c).normalize().multiplyScalar(min - d));
        if (ship.bump <= 0) { ship.bump = 0.6; hurtShip(8 + ship.speed * 0.4); fx.burst(ship.pos.clone(), 20, 0xffc080, 8); ship.speed *= 0.4; }
      }
    }
    for (const p of planets) {                                       // planets: you can't fly through them
      const d = ship.pos.distanceTo(p.pos), min = p.R + 6;
      if (d < min) ship.pos.add(ship.pos.clone().sub(p.pos).normalize().multiplyScalar(min - d));
    }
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
      fx.boom(t.pos.clone(), 1.4);
      g.score += SPC.ufo.score; addCoins(SPC.ufo.coins);
      Sound.play("explode");
      if (!ufos.length && g.toSpawn === 0) { banner("WAVE " + g.wave + " CLEARED!"); Sound.play("clear"); g.waveTimer = 5; }
    } else {                                                        // a freighter turret
      t.alive = false; t.g.visible = false;
      fx.boom(t.g.getWorldPosition(V()), 1.2);
      g.score += SPC.freighter.score; addCoins(SPC.freighter.coins);
      Sound.play("explode");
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
    Sound.play("bossDown");
  }
  function updateDying(f, dt) {
    f.dying += dt;
    if ((f.nextBoom -= dt) <= 0) {
      f.nextBoom = 0.12;
      fx.boom(f.root.localToWorld(V((rand() - 0.5) * 30, (rand() - 0.5) * 18, (rand() - 0.5) * 90)), 2 + rand() * 2);
      if (rand() < 0.4) Sound.play("explode");
    }
    f.root.rotation.z += dt * 0.15;
    if (f.dying > 2.6) {                                            // the final blast
      for (let i = 0; i < 6; i++) fx.boom(f.root.localToWorld(V(0, 0, -40 + i * 16)), 6);
      Sound.play("bossDown"); Sound.play("explode");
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
    for (const p of planets) if (p.pos.distanceTo(ship.pos) < p.R + 160) g.nearPlanet = p;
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
    const run = Math.min(1, Math.hypot(r.vel.x, r.vel.z) / stats.sprint);
    r.walk += dt * (0.4 + run);
    animateRanger(m, r.walk * 1.4, run, !r.onGround, r.pitch);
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
    const want = ship.pos.clone().add(V(0, 3.4, 14).applyQuaternion(ship.quat));
    camera.position.lerp(want, Math.min(1, dt * 8));
    camera.up.copy(V(0, 1, 0).applyQuaternion(ship.quat));
    camera.lookAt(ship.pos.clone().addScaledVector(fwd(), 80));
    camera.fov = 70 + Math.max(0, ship.speed / stats.speed - 1) * 12; camera.updateProjectionMatrix();
    sunGlow.position.copy(camera.position).addScaledVector(sun.position.clone().normalize(), 9000);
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
    const pivot = r.pos.clone().add(V(0, 1.6, 0)).addScaledVector(right, 0.6);
    const back = Math.min(4.2, rayBlocks(pivot, dir.clone().negate(), 4.2) - 0.3);
    camera.position.copy(pivot).addScaledVector(dir, -back);
    camera.up.set(0, 1, 0);
    camera.lookAt(pivot.clone().addScaledVector(dir, 30));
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
    else if (g.state === "space" && g.nearPlanet) prompt = "<b>E</b> land on " + g.nearPlanet.name;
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
      for (const p of planets) {
        const d = p.pos.distanceTo(ship.pos) - p.R;
        if (d < 16000) n += marker(n, p.pos, "pl", p.name + " · " + Math.max(0, Math.round(d)) + " m", true) ? 1 : 0;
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
    if (g.state === "space") { updateShip(dt); updateUfos(dt); updateWaves(dt); spaceCamera(dt); }
    else if (g.state === "inside") { updateRanger(dt); updateGuards(dt); insideCamera(); }
    else if (g.state === "menu") menuCamera();
    input.dx = input.dy = 0;
    for (const r of rocks) { r.m.rotation.x += r.spin.x * dt; r.m.rotation.y += r.spin.y * dt; }
    for (const p of planets) p.mesh.rotation.y += dt * 0.01;
    fx.update(dt); ifx.update(dt);
    if (g.state !== "menu") updateHud(dt);
    renderer.render(g.state === "inside" || g.overInside ? inside : space, camera);
  }
  g.step = step;                                                     // (for testing)
  g.ship = ship; g.ufos = ufos; g.freighters = freighters; g.ranger = ranger; g.hold = hold; g.board = board; g.leave = leave; g.planets = planets; g.hitFreighter = hitFreighter; g.input = input;
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (g.state !== "paused") step(dt); else renderer.render(pausedFrom === "inside" ? inside : space, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
