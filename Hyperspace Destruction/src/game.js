// The game itself: the player, the robots, shooting, waves, pickups and effects.
// `hooks` tell the screen and the sound what happened (see main.js).

function createGame(scene, camera, world, hooks) {
  const P = CFG.player, C = CFG.camera, GUNS = CFG.guns;
  const g = {
    state: "menu", time: 0, wave: 0, score: 0, waveTimer: 3, kills: 0,
    robots: [], bolts: [], pieces: [], warps: [], collapses: [], beams: [], drops: [], guns: [], rockets: [], tracers: [], blasts: [],
    input: { keys: {}, fire: false, aim: false }
  };
  const rand = Math.random;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ---- The player ----
  const ranger = makeRanger();
  scene.add(ranger.root);
  const player = g.player = {
    pos: new THREE.Vector3(0, standAt(0, 0), 0), vel: new THREE.Vector3(), yaw: 0, pitch: -0.08,
    health: P.health, shield: P.startShield, onGround: true, reloading: 0, fireTimer: 0, triggerUsed: false,
    slots: [{ type: "pulse", ammo: GUNS.pulse.magazine }, null, null], current: 0,
    model: ranger, aimT: 0, walk: 0
  };

  // ---- Effects: sparks, tracers, muzzle flash, explosions ----
  const MAX_SPARKS = 900, sparkPos = new Float32Array(MAX_SPARKS * 3), sparkCol = new Float32Array(MAX_SPARKS * 3), sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
  function roundDot() {                                  // sparks are soft round dots (not squares)
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.18, map: roundDot(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPoints.frustumCulled = false;
  sparkPoints.material.defines = { FLAT_WORLD: "" };                 // (never bent by the round-planet curve)
  scene.add(sparkPoints);
  function burst(at, count, color, speed = 6, up = 2) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
      const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(speed * (0.3 + rand()));
      v.y += up * rand();
      sparks.push({ p: at.clone(), v, life: 0.3 + rand() * 0.5, max: 0.8, c });
    }
  }
  const tracerGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  // A jagged lightning bolt from one point to another.
  function lightning(from, to, color) {
    const side = new THREE.Vector3(), steps = 5;
    let a = from.clone();
    for (let i = 1; i <= steps; i++) {
      const b = from.clone().lerp(to, i / steps);
      if (i < steps) b.add(side.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(from.distanceTo(to) * 0.08));
      tracer(a, b, color, 0.035, false);
      a = b;
    }
    burst(to.clone(), 8, color, 4, 1);
  }
  // A shot: a glowing bolt (a bright core in a soft glow) that flies smoothly from the gun to what it hits.
  // (moving = false: the whole line flashes at once, like lightning.)
  function tracer(from, to, color, width = 0.025, moving = true) {
    const mk = (w, op) => {
      const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.copy(to).sub(from).normalize());
      m.userData.w = w; m.userData.op = op;
      scene.add(m); return m;
    };
    const core = mk(width, 1), glow = mk(width * 3.5, 0.28);
    core.material.color.lerp(new THREE.Color(0xffffff), 0.45);           // (the middle of a laser is almost white)
    const len = from.distanceTo(to);
    const t = { parts: [core, glow], from: from.clone(), dir: to.clone().sub(from).normalize(), len, moving,
      s: moving ? Math.min(len, 6) : len, speed: 380, streak: Math.min(7, Math.max(1.5, len * 0.35)), life: moving ? 9 : 0.07, max: 0.07 };
    placeTracer(t);
    g.tracers.push(t);
  }
  function placeTracer(t) {
    const head = Math.min(t.s, t.len), tail = t.moving ? Math.max(0, head - t.streak) : 0, l = Math.max(0.01, head - tail);
    for (const m of t.parts) {
      m.position.copy(t.from).addScaledVector(t.dir, (head + tail) / 2);
      m.scale.set(m.userData.w, l, m.userData.w);
    }
  }
  const flashLight = new THREE.PointLight(0x7ff6ff, 0, 9, 2);
  scene.add(flashLight);
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbffcff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  muzzleFlash.visible = false;
  scene.add(muzzleFlash);
  // Explosions (boom.js): fireball, smoke, debris, shockwave, light, camera shake, and a real boom sound.
  const booms = createBooms(scene, { camera, groundAt: (x, z) => standAt(x, z) });
  function explosion(at, size = 1) {
    booms.spawn(at, size);
    burst(at, 30 + 20 * Math.min(3, size), 0xffc060, 12 * size, 4);          // sparks
    hooks.boom(at, size);
  }

  // ---- Damage numbers and the screen ----
  const worldPoint = (obj) => obj.getWorldPosition(new THREE.Vector3());

  // ---- Robots ----
  function spawnRobot(kind) {
    kind = (PLANET.enemies && PLANET.enemies[kind]) || kind;       // aliens instead of robots on Glacius-7
    const def = CFG.robots[kind], W = CFG.waves;
    let x, z, tries = 0;
    do {
      const a = rand() * Math.PI * 2, d = W.near + rand() * (W.far - W.near);
      x = player.pos.x + Math.cos(a) * d; z = player.pos.z + Math.sin(a) * d;
      tries++;
    } while ((Math.hypot(x, z) > CFG.world.edge - 15 || (PLANET.metal && inWater(x, z)) || world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2)) && tries < 40);
    const makers = { walker: makeWalker, drone: makeDrone, alien: makeAlien, ufo: makeUfo, boss: makeBoss, tree: makeTree, behemoth: makeBehemoth, station: makeStation,
                     titan: makeTitan, hive: makeHive, wraith: makeWraith, hydra: makeHydra, warden: makeWarden };
    const model = LOOKS[kind] ? makeLook(kind) : (makers[kind] || BOSS_MAKERS[kind])();      // the newer planets' enemies are built in planet-enemies.js
    const r = {
      kind, def, model, pos: new THREE.Vector3(x, standAt(x, z) + (def.hover || 0), z), yaw: 0,
      health: def.health, shootTimer: 1 + rand() * def.shootEvery, seed: rand() * 100, alert: false, flash: 0,
      wander: new THREE.Vector3(x + (rand() - 0.5) * 40, 0, z + (rand() - 0.5) * 40), step: 0,
      pending: []
    };
    if (def.boss) {
      r.isBoss = true;
      g.bosses = (g.bosses || 0) + 1;
      r.health = r.maxHealth = def.health + def.more * (g.bosses - 1);    // each boss is tougher
      r.orbit = rand() * Math.PI * 2; r.alert = true; r.pending = []; r.attack = 0; r.shootTimer = 3;
      hooks.banner("WARNING: " + def.name + "!");
      hooks.sound("bossAlarm");
    }
    model.root.userData.robot = r;
    model.root.position.copy(r.pos);
    scene.add(model.root);
    g.robots.push(r);
    burst(r.pos.clone().setY(r.pos.y + 1), 25, def.alien ? 0x5ad8ff : 0xff4030, 5, 3);       // they teleport in
  }
  // ---- The boss ship ----
  // It circles around you high up, turns to face you, and fires many lasers at once.
  // Its glowing red core underneath is its weak spot.
  function updateBoss(r, dt) {
    const def = r.def, angry = r.health < r.maxHealth / 2;
    r.orbit += dt * (angry ? 0.32 : 0.22);
    const goal = new THREE.Vector3(player.pos.x + Math.cos(r.orbit) * def.orbit, 0, player.pos.z + Math.sin(r.orbit) * def.orbit);
    goal.y = Math.max(standAt(goal.x, goal.z), standAt(r.pos.x, r.pos.z)) + def.hover + Math.sin(g.time * 0.7) * 3;
    if (player.inShip) goal.y = Math.max(goal.y, player.pos.y + 6);
    const step = goal.sub(r.pos), len = step.length();
    if (len > 0.01) r.pos.addScaledVector(step, Math.min(1, def.speed * dt / len));
    const d = Math.hypot(r.pos.x, r.pos.z), edge = CFG.world.edge;
    if (d > edge) { r.pos.x *= edge / d; r.pos.z *= edge / d; }
    const dx = player.pos.x - r.pos.x, dz = player.pos.z - r.pos.z;
    let turn = Math.atan2(-dx, -dz) - r.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    r.yaw += turn * Math.min(1, dt * 1.5);
    r.model.root.position.copy(r.pos);
    r.model.root.rotation.set(0, r.yaw, r.kind === "station" ? 0 : -turn * 0.3);
    const B = BOSSES[r.kind] || MOVE_BOSS;
    B.anim(r.model, g.time, Math.max(0, 1 - r.shootTimer / 0.8));
    // Attacks.
    for (const p of [...r.pending]) if (g.time >= p.at) { r.pending.splice(r.pending.indexOf(p), 1); p.fn(); }
    if (player.health > 0 && (r.shootTimer -= dt) <= 0) {
      r.shootTimer = angry ? def.angryEvery : def.shootEvery;
      B.attack(r, angry);
    }
    if (r.flash > 0) r.flash -= dt;
    const glow = Math.max(0, r.flash) * 4;
    for (const m of r.model.mats) m.emissive.setRGB(glow, glow * 0.9, glow * 0.8);
  }
  const target = () => player.pos.clone().setY(player.pos.y + (player.inShip ? 0 : 1.1));
  function bossShot(from, at, r, size = 1.6, blue = false) {
    fireBolt(from, at.clone().sub(from).normalize().multiplyScalar(r.def.boltSpeed), r.def.boltDamage, size, { blue });
  }
  // How each boss moves its parts and attacks.
  const BOSSES = {
    boss: { anim: animateBoss, attack: (r, a) => bossAttack(r, a) },
    tree: { anim: animateTree, attack: (r, a) => treeAttack(r, a) },
    behemoth: { anim: animateBehemoth, attack: (r, a) => behemothAttack(r, a) },
    station: { anim: animateStation, attack: (r, a) => stationAttack(r, a) },
    titan: { anim: animateTitan, attack: (r, a) => titanAttack(r, a) },
    hive: { anim: animateHive, attack: (r, a) => hiveAttack(r, a) },
    wraith: { anim: animateWraith, attack: (r, a) => wraithAttack(r, a) },
    hydra: { anim: animateHydra, attack: (r, a) => hydraAttack(r, a) },
    warden: { anim: animateWarden, attack: (r, a) => wardenAttack(r, a) }
  };

  // ---- The newer planets' bosses ----
  // Glowing balls of fire, acid, poison or energy. They can fall (gravity), splash when they land (splash = how far),
  // or follow you (homing = how fast they turn).
  const orbGeo = new THREE.SphereGeometry(0.3, 14, 10);
  function orbShot(from, v, damage, color, opts = {}) {
    const [core, halo] = shotLook(color), m = new THREE.Mesh(orbGeo, core), h = new THREE.Mesh(orbGeo, halo);
    h.scale.setScalar(1.9); m.add(h);
    fireBolt(from, v, damage, opts.size || 1, Object.assign({ mesh: m, radius: 0.35 + (opts.size || 1) * 0.35, color }, opts));
  }
  const aimFrom = (from, to, speed) => to.clone().sub(from).normalize().multiplyScalar(speed);
  function lobTo(from, land, T, G) { const v = land.clone().sub(from).divideScalar(T); v.y = (land.y - from.y + 0.5 * G * T * T) / T; return v; }
  function around(d) {                       // a random spot on the ground near you
    const a = rand() * Math.PI * 2, r = rand() * d, p = target().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    p.y = standAt(p.x, p.z) + 0.3;
    return p;
  }
  // Enemies that fly out of a boss (UFOs from the station, beetle drones from the Hive Queen).
  function launchMinions(r, from, n) {
    for (let i = 0; i < n; i++) r.pending.push({ at: g.time + i * 0.6, fn: () => {
      if (!g.robots.includes(r)) return;
      r.model.root.updateMatrixWorld(true);
      spawnRobot("drone");
      const u = g.robots[g.robots.length - 1], at = worldPoint(from);
      u.pos.copy(at); u.model.root.position.copy(at); u.alert = true; u.fromStation = true;
      burst(at.clone(), 20, u.def.shot || 0x5ad8ff, 5, 1);
      hooks.sound("hangar", r.pos);
    } });
  }
  // THE INFERNO TITAN: lava rain that splashes, big fireballs from its fists, or fire breath.
  function titanAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, c = def.shot, kind = r.attack++ % 3, M = r.model.muzzles;
    hooks.sound("fireball", r.pos);
    if (kind === 0) {
      const G = 18, T = 1.9;
      for (let i = 0; i < (angry ? 14 : 10); i++) r.pending.push({ at: g.time + i * 0.08, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(M[i % 3]);
        orbShot(from, lobTo(from, around(10), T, G), def.boltDamage, c, { size: 1.6, gravity: G, splash: 3 });
      } });
    } else if (kind === 1) {
      for (let k = 0; k < (angry ? 4 : 3); k++) r.pending.push({ at: g.time + k * 0.35, fn: () => {
        r.model.root.updateMatrixWorld(true);
        for (const f of [M[1], M[2]]) { const from = worldPoint(f); orbShot(from, aimFrom(from, around(3), def.boltSpeed), def.boltDamage * 1.3, c, { size: 2.2, splash: 3.5 }); }
        hooks.sound("fireball", r.pos);
      } });
    } else {
      for (let i = 0; i < (angry ? 24 : 18); i++) r.pending.push({ at: g.time + i * 0.09, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(M[0]), to = target().add(new THREE.Vector3((rand() - 0.5) * 3, rand() - 0.5, (rand() - 0.5) * 3));
        orbShot(from, aimFrom(from, to, def.boltSpeed * 1.2), def.boltDamage * 0.6, i % 2 ? 0xffb02a : c, { size: 1.1 });
      } });
    }
  }
  // THE HIVE QUEEN: a swarm of homing stingers, fast stinger shots, or it sends out beetle drones.
  function hiveAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, c = def.shot, kind = r.attack++ % 3, sting = r.model.muzzles[0];
    if (kind === 0) {
      hooks.sound("buzz", r.pos);
      for (let i = 0; i < (angry ? 12 : 8); i++) r.pending.push({ at: g.time + i * 0.1, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(sting), out = new THREE.Vector3(rand() - 0.5, rand() * 0.6, rand() - 0.5).normalize().multiplyScalar(def.boltSpeed * 0.55);
        orbShot(from, out, def.boltDamage * 0.7, c, { size: 0.7, homing: 1.8, life: 5 });
      } });
    } else if (kind === 1) {
      for (let i = 0; i < (angry ? 8 : 6); i++) r.pending.push({ at: g.time + i * 0.16, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(sting);
        fireBolt(from, aimFrom(from, target().add(new THREE.Vector3((rand() - 0.5) * 2, 0, (rand() - 0.5) * 2)), def.boltSpeed), def.boltDamage, 1.5, { color: c });
        hooks.sound("bossShot", r.pos);
      } });
    } else {
      const n = Math.min(angry ? 3 : 2, def.maxBugs - g.robots.filter((o) => o.fromStation).length);
      if (n <= 0) return hiveAttack(r, angry);            // enough bugs already: shoot instead
      launchMinions(r, r.model.nest, n);
      hooks.banner("BUGS INCOMING!");
    }
  }
  // THE VOID WRAITH: a spiral of purple orbs, a teleport then a fan of orbs, or a laser from its eye.
  function wraithAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, c = def.shot, kind = r.attack++ % 3;
    if (kind === 0) {
      hooks.sound("alienShot", r.pos);
      const arms = angry ? 6 : 4, turn = rand() < 0.5 ? 1 : -1;
      for (let k = 0; k < 16; k++) r.pending.push({ at: g.time + k * 0.12, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.core), toYou = Math.atan2(player.pos.z - from.z, player.pos.x - from.x);
        const slope = (player.pos.y + 1 - from.y) / Math.max(1, Math.hypot(player.pos.x - from.x, player.pos.z - from.z));   // aimed down to your height
        for (let i = 0; i < arms; i++) {
          const a = toYou + turn * k * 0.22 + i / arms * Math.PI * 2;
          orbShot(from, new THREE.Vector3(Math.cos(a), slope, Math.sin(a)).normalize().multiplyScalar(def.boltSpeed * 0.55), def.boltDamage * 0.8, c, { size: 1.3, life: 5 });
        }
      } });
    } else if (kind === 1) {
      burst(r.pos.clone(), 60, c, 10, 4);
      r.orbit += Math.PI * (0.6 + rand() * 0.8);
      r.pos.set(player.pos.x + Math.cos(r.orbit) * def.orbit, 0, player.pos.z + Math.sin(r.orbit) * def.orbit);
      r.pos.y = standAt(r.pos.x, r.pos.z) + def.hover;
      r.model.root.position.copy(r.pos);
      burst(r.pos.clone(), 60, c, 10, 4);
      hooks.sound("alienWarp", r.pos);
      r.pending.push({ at: g.time + 0.6, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.muzzles[0]), aim = target(), side = new THREE.Vector3(-(aim.z - from.z), 0, aim.x - from.x).normalize(), n = angry ? 9 : 7;
        for (let i = 0; i < n; i++) orbShot(from, aimFrom(from, aim.clone().addScaledVector(side, (i - (n - 1) / 2) * 2.2), def.boltSpeed), def.boltDamage, c, { size: 1.2 });
        hooks.sound("alienShot", r.pos);
      } });
    } else {
      startBeam(r, r.model.muzzles[0]);
      hooks.sound("beamCharge", r.pos);
    }
  }
  // THE PLAGUE HYDRA: acid globs from all three heads that splash, acid streams, or a cloud of homing spores.
  function hydraAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, c = def.shot, kind = r.attack++ % 3, M = r.model.muzzles;
    hooks.sound("spit", r.pos);
    if (kind === 0) {
      const G = 16, T = 2.0;
      for (let i = 0; i < (angry ? 12 : 9); i++) r.pending.push({ at: g.time + i * 0.1, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(M[i % 3]);
        orbShot(from, lobTo(from, around(9), T, G), def.boltDamage, c, { size: 1.4, gravity: G, splash: 3 });
      } });
    } else if (kind === 1) {
      for (let k = 0; k < (angry ? 8 : 6); k++) r.pending.push({ at: g.time + k * 0.13, fn: () => {
        r.model.root.updateMatrixWorld(true);
        for (const mz of M) { const from = worldPoint(mz); orbShot(from, aimFrom(from, target().add(new THREE.Vector3((rand() - 0.5) * 2.5, 0, (rand() - 0.5) * 2.5)), def.boltSpeed * 1.2), def.boltDamage * 0.5, c, { size: 0.9 }); }
        if (k % 2 === 0) hooks.sound("spit", r.pos);
      } });
    } else {
      for (let i = 0; i < (angry ? 14 : 10); i++) r.pending.push({ at: g.time + i * 0.08, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.core), out = new THREE.Vector3(rand() - 0.5, rand() * 0.3, rand() - 0.5).normalize().multiplyScalar(12);
        orbShot(from, out, def.boltDamage * 0.7, 0xcaff5a, { size: 1.1, homing: 0.9, life: 6 });
      } });
    }
  }
  // ---- Bosses made of moves (the final bosses and the newest planets' bosses) ----
  // Each attack is the next move in the boss's `moves` list (in config.js). Colors come from `shot` (and `shot2`).
  const MOVES = {
    rain(r, angry) {              // balls tossed high that rain down all around you and splash
      const def = r.def, M = r.model.muzzles, G = 18, T = 2.0;
      for (let i = 0; i < (angry ? 16 : 11); i++) r.pending.push({ at: g.time + i * 0.08, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(M[i % M.length]);
        orbShot(from, lobTo(from, around(11), T, G), def.boltDamage, i % 2 && def.shot2 ? def.shot2 : def.shot, { size: 1.6, gravity: G, splash: 3.2 });
      } });
      hooks.sound(def.voice || "fireball", r.pos);
    },
    fan(r, angry) {               // a wide fan of shots, so you have to run sideways
      const def = r.def, M = r.model.muzzles, aim = target(), n = angry ? 11 : 8;
      const side = new THREE.Vector3(-(aim.z - r.pos.z), 0, aim.x - r.pos.x).normalize();
      for (let i = 0; i < n; i++) {
        const from = worldPoint(M[i % M.length]);
        orbShot(from, aimFrom(from, aim.clone().addScaledVector(side, (i - (n - 1) / 2) * 2.2), def.boltSpeed), def.boltDamage, def.shot, { size: 1.3 });
      }
      hooks.sound("bossShot", r.pos);
    },
    stream(r, angry) {            // a long stream of shots from its mouth
      const def = r.def;
      for (let i = 0; i < (angry ? 26 : 20); i++) r.pending.push({ at: g.time + i * 0.08, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.muzzles[0]), to = target().add(new THREE.Vector3((rand() - 0.5) * 3, rand() - 0.5, (rand() - 0.5) * 3));
        orbShot(from, aimFrom(from, to, def.boltSpeed * 1.15), def.boltDamage * 0.55, i % 2 && def.shot2 ? def.shot2 : def.shot, { size: 1.0 });
        if (i % 5 === 0) hooks.sound(def.voice || "spit", r.pos);
      } });
    },
    swarm(r, angry) {             // slow shots that fly out and then curve toward you
      const def = r.def, M = r.model.muzzles;
      for (let i = 0; i < (angry ? 13 : 9); i++) r.pending.push({ at: g.time + i * 0.1, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(M[i % M.length]), out = new THREE.Vector3(rand() - 0.5, 0.2 + rand() * 0.6, rand() - 0.5).normalize().multiplyScalar(def.boltSpeed * 0.55);
        orbShot(from, out, def.boltDamage * 0.7, def.shot2 || def.shot, { size: 0.85, homing: 1.6, life: 6 });
      } });
      hooks.sound(def.swarmSound || "buzz", r.pos);
    },
    beam(r, angry) {              // giant laser beams that slide toward you
      const cannons = r.model.cannons || [r.model.muzzles[0]];
      cannons.forEach((c) => startBeam(r, c));
      if (angry) startBeam(r, r.model.muzzles[1 + Math.floor(rand() * (r.model.muzzles.length - 1))] || cannons[0]);
      hooks.sound("beamCharge", r.pos);
    },
    minions(r, angry) {           // sends out flying enemies (if there aren't too many already)
      const n = Math.min(angry ? 3 : 2, (r.def.maxMinions || 5) - g.robots.filter((o) => o.fromStation).length);
      if (n <= 0) return MOVES.fan(r, angry);
      launchMinions(r, r.model.nest || r.model.muzzles[0], n);
      hooks.banner(r.def.minionBanner || "REINFORCEMENTS!");
    },
    spiral(r, angry) {            // spinning arms of slow shots that sweep across the ground
      const def = r.def, arms = angry ? 6 : 4, turn = rand() < 0.5 ? 1 : -1;
      for (let k = 0; k < 16; k++) r.pending.push({ at: g.time + k * 0.12, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.core), toYou = Math.atan2(player.pos.z - from.z, player.pos.x - from.x);
        const slope = (player.pos.y + 1 - from.y) / Math.max(1, Math.hypot(player.pos.x - from.x, player.pos.z - from.z));
        for (let i = 0; i < arms; i++) {
          const a = toYou + turn * k * 0.22 + i / arms * Math.PI * 2;
          orbShot(from, new THREE.Vector3(Math.cos(a), slope, Math.sin(a)).normalize().multiplyScalar(def.boltSpeed * 0.55), def.boltDamage * 0.8, k % 2 && def.shot2 ? def.shot2 : def.shot, { size: 1.3, life: 6 });
        }
      } });
      hooks.sound("alienShot", r.pos);
    },
    teleport(r, angry) {          // vanishes, appears somewhere else, then fires a fan
      const def = r.def;
      burst(r.pos.clone(), 60, def.shot, 12, 5);
      r.orbit += Math.PI * (0.6 + rand() * 0.8);
      r.pos.set(player.pos.x + Math.cos(r.orbit) * def.orbit, 0, player.pos.z + Math.sin(r.orbit) * def.orbit);
      r.pos.y = standAt(r.pos.x, r.pos.z) + def.hover;
      r.model.root.position.copy(r.pos);
      burst(r.pos.clone(), 60, def.shot, 12, 5);
      hooks.sound("alienWarp", r.pos);
      r.pending.push({ at: g.time + 0.6, fn: () => { r.model.root.updateMatrixWorld(true); MOVES.fan(r, angry); } });
    },
    ring(r, angry) {              // a ring of shots sprayed down all around it, and a big one at you
      const def = r.def, core = worldPoint(r.model.core), n = angry ? 30 : 22;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rand() * 0.1, dir = new THREE.Vector3(Math.cos(a), -0.5, Math.sin(a)).normalize();
        orbShot(core, dir.multiplyScalar(def.boltSpeed * 0.75), def.boltDamage, i % 2 && def.shot2 ? def.shot2 : def.shot, { size: 1.4 });
      }
      orbShot(core, aimFrom(core, target(), def.boltSpeed), def.boltDamage * 1.5, def.shot, { size: 2.4, splash: 3.5 });
      hooks.sound("bossShot", r.pos);
    }
  };
  const MOVE_BOSS = {
    anim: (m, t, charge) => m.anim(m, t, charge),
    attack(r, angry) { r.model.root.updateMatrixWorld(true); MOVES[r.def.moves[r.attack++ % r.def.moves.length]](r, angry); }
  };
  // THE LUNAR WARDEN: homing missiles from its shoulders, its arm cannons, or a laser from its chest.
  function wardenAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, c = def.shot, kind = r.attack++ % 3, M = r.model.muzzles, arms = [M[0], M[2]], pods = [M[1], M[3]];
    if (kind === 0) {
      for (let i = 0; i < (angry ? 8 : 6); i++) r.pending.push({ at: g.time + i * 0.15, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(pods[i % 2]), up = new THREE.Vector3((rand() - 0.5) * 0.6, 1, (rand() - 0.5) * 0.6).normalize().multiplyScalar(22);
        orbShot(from, up, def.boltDamage, 0xffa04a, { size: 0.9, homing: 2.2, life: 6, splash: 3 });
        hooks.sound("missile", r.pos);
      } });
    } else if (kind === 1) {
      for (let i = 0; i < (angry ? 10 : 8); i++) r.pending.push({ at: g.time + i * 0.14, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(arms[i % 2]);
        fireBolt(from, aimFrom(from, target().add(new THREE.Vector3((rand() - 0.5) * 2, (rand() - 0.5), (rand() - 0.5) * 2)), def.boltSpeed), def.boltDamage, 1.4, { color: c });
        hooks.sound("bossShot", r.pos);
      } });
    } else {
      startBeam(r, r.model.cannons[0]);
      if (angry) for (const a of arms) startBeam(r, a);
      hooks.sound("beamCharge", r.pos);
    }
  }

  // The Frost Behemoth shoots ice shards: a wide fan, a rain of shards falling all around you, or an icy breath.
  function shootIce(from, v, damage, gravity = 0) {
    fireBolt(from, v, damage, 1.3, { mesh: makeIceShard(), radius: 0.75, gravity, ice: true });
  }
  function behemothAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, mouth = worldPoint(r.model.muzzles[0]), kind = r.attack++ % 3;
    hooks.sound("iceShot", r.pos);
    if (kind === 0) {
      const aim = target(), side = new THREE.Vector3(-(aim.z - r.pos.z), 0, aim.x - r.pos.x).normalize(), n = angry ? 11 : 9;
      for (let i = 0; i < n; i++) {
        const to = aim.clone().addScaledVector(side, (i - (n - 1) / 2) * 2.2);
        shootIce(mouth, to.sub(mouth).normalize().multiplyScalar(def.boltSpeed), def.boltDamage);
      }
    } else if (kind === 1) {
      const G = 16, T = 2.0;
      for (let i = 0; i < (angry ? 18 : 13); i++) {
        const from = worldPoint(r.model.muzzles[i % 3]), a = rand() * Math.PI * 2, d = rand() * 10;
        const land = target().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d));
        land.y = standAt(land.x, land.z) + 0.3;
        const v = land.clone().sub(from).divideScalar(T);
        v.y = (land.y - from.y + 0.5 * G * T * T) / T;
        r.pending.push({ at: g.time + i * 0.07, fn: () => shootIce(from, v, def.boltDamage, G) });
      }
    } else {
      for (let i = 0; i < (angry ? 22 : 16); i++) r.pending.push({ at: g.time + i * 0.1, fn: () => {
        r.model.root.updateMatrixWorld(true);
        const from = worldPoint(r.model.muzzles[0]), to = target().add(new THREE.Vector3((rand() - 0.5) * 2.5, (rand() - 0.5) * 1, (rand() - 0.5) * 2.5));
        shootIce(from, to.sub(from).normalize().multiplyScalar(def.boltSpeed * 1.1), def.boltDamage * 0.6);
      } });
    }
  }

  // The Mega Station: two giant laser beams that slowly sweep toward you, aliens in UFOs from its hangar,
  // or all four turrets firing.
  function stationAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const def = r.def, kind = r.attack++ % 3;
    if (kind === 0) {
      for (const c of r.model.cannons) startBeam(r, c);
      if (angry) startBeam(r, r.model.muzzles[r.attack % r.model.muzzles.length]);
      hooks.sound("beamCharge", r.pos);
    } else if (kind === 1) {
      const alive = g.robots.filter((o) => o.fromStation).length, n = Math.min(def.ufos + (angry ? 1 : 0), def.maxUfos - alive);
      for (let i = 0; i < n; i++) r.pending.push({ at: g.time + i * 0.6, fn: () => {
        if (!g.robots.includes(r)) return;
        r.model.root.updateMatrixWorld(true);
        spawnRobot("drone");                                // an alien in a UFO on Glacius-7
        const u = g.robots[g.robots.length - 1], at = worldPoint(r.model.hangar);
        u.pos.copy(at); u.model.root.position.copy(at); u.alert = true; u.fromStation = true;
        burst(at.clone(), 20, 0x5ad8ff, 5, 1);
        hooks.sound("hangar", r.pos);
      } });
      if (n > 0) hooks.banner("UFOS LAUNCHED!");
    } else {
      for (let k = 0; k < 3; k++) r.pending.push({ at: g.time + k * 0.35, fn: () => {
        r.model.root.updateMatrixWorld(true);
        r.model.muzzles.forEach((m) => bossShot(worldPoint(m), target().add(new THREE.Vector3((rand() - 0.5) * 3, (rand() - 0.5) * 1.5, (rand() - 0.5) * 3)), r, 1.4, true));
        hooks.sound("bossShot", r.pos);
      } });
    }
  }
  // Giant laser beams. First a thin aiming line (so you can see it coming), then the big beam,
  // which slowly slides toward you. Standing in it hurts a lot.
  const beamOuterMat = new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe8d0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  function startBeam(r, cannon) {
    const outer = new THREE.Mesh(tracerGeo, beamOuterMat.clone()), core = new THREE.Mesh(tracerGeo, beamCoreMat);
    if (r.def.beam.color) outer.material.color.set(r.def.beam.color);
    scene.add(outer, core);
    g.beams.push({ r, cannon, t: 0, aim: target().add(new THREE.Vector3((rand() - 0.5) * 14, 0, (rand() - 0.5) * 14)), outer, core, tick: 0, fired: false });
  }
  const seg = new THREE.Line3(), near = new THREE.Vector3();
  function updateBeams(dt) {
    for (const b of [...g.beams]) {
      const B = b.r.def.beam;
      b.t += dt;
      if (!g.robots.includes(b.r) || b.t > B.charge + B.lasts) {
        scene.remove(b.outer, b.core); b.outer.material.dispose(); g.beams.splice(g.beams.indexOf(b), 1); continue;
      }
      b.r.model.root.updateMatrixWorld(true);
      const from = worldPoint(b.cannon), firing = b.t > B.charge;
      const step = target().sub(b.aim), len = step.length(), most = B.sweep * dt * (firing ? 1 : 0.5);
      if (len > most) step.multiplyScalar(most / len);
      b.aim.add(step);
      const dir = b.aim.clone().sub(from).normalize();
      let end = from.clone().addScaledVector(dir, 320);
      for (let d = 3; d < 320; d += 1.5) { tmp.copy(from).addScaledVector(dir, d); if (tmp.y < standAt(tmp.x, tmp.z)) { end = tmp.clone(); break; } }
      const place = (m, w) => {
        m.position.copy(from).add(end).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp2.copy(end).sub(from).normalize());
        m.scale.set(w, from.distanceTo(end), w);
      };
      if (!firing) { place(b.outer, 0.06 + b.t * 0.05); b.outer.material.opacity = 0.4 + Math.sin(b.t * 30) * 0.3; b.core.visible = false; continue; }
      if (!b.fired) { b.fired = true; hooks.sound("bigLaser", from); }
      const w = B.width * (0.9 + Math.random() * 0.2);
      place(b.outer, w); place(b.core, w * 0.35);
      b.core.visible = true; b.outer.material.opacity = 0.6;
      burst(end, 5, B.color || 0xff9a6a, 7, 4);
      seg.set(from, end);
      const who = player.inShip ? ship.pos : tmp2.copy(player.pos).setY(player.pos.y + 1);
      seg.closestPointToPoint(who, true, near);
      if ((b.tick -= dt) <= 0 && near.distanceTo(who) < (player.inShip ? SH.radius : B.width + 0.4)) {
        b.tick = 0.2;
        if (player.inShip) hurtShip(B.damage * 0.2); else hurtPlayer(B.damage * 0.2);
      }
    }
  }
  // The Elder Tree throws mini trees: a fan, a rain of them falling all around you, or one giant one.
  function throwTree(from, v, size, damage, gravity = 0) {
    fireBolt(from, v, damage, size, { mesh: makeMiniTree(), radius: 0.5 + size * 0.35, gravity, spin: 4 + rand() * 4, leaves: true });
  }
  function treeAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const guns = r.model.muzzles.map(worldPoint), kind = r.attack++ % 4, def = r.def;
    hooks.sound("treeThrow", r.pos);
    if (kind === 0 || kind === 3) {
      // A fan of mini trees.
      const aim = target(), side = new THREE.Vector3(-(aim.z - r.pos.z), 0, aim.x - r.pos.x).normalize();
      const n = angry ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const from = guns[i % guns.length], to = aim.clone().addScaledVector(side, (i - (n - 1) / 2) * 3);
        throwTree(from, to.sub(from).normalize().multiplyScalar(def.boltSpeed), 1.4, def.boltDamage);
      }
    } else if (kind === 1) {
      // Mini trees tossed high, raining down all around you.
      const G = 14, T = 2.2;
      for (let i = 0; i < (angry ? 16 : 11); i++) {
        const from = guns[i % guns.length], a = rand() * Math.PI * 2, d = rand() * 10;
        const land = target().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d));
        land.y = standAt(land.x, land.z) + 0.5;
        const v = land.clone().sub(from).divideScalar(T);
        v.y = (land.y - from.y + 0.5 * G * T * T) / T;
        r.pending.push({ at: g.time + i * 0.08, fn: () => throwTree(from, v, 1.2, def.boltDamage, G) });
      }
    } else {
      // One giant tree, slow but heavy.
      const core = worldPoint(r.model.core), aim = target();
      throwTree(core, aim.sub(core).normalize().multiplyScalar(def.boltSpeed * 0.7), 3.2, def.boltDamage * 2.5);
    }
  }
  function bossAttack(r, angry) {
    r.model.root.updateMatrixWorld(true);
    const guns = r.model.muzzles.map(worldPoint), kind = r.attack++ % 4;
    hooks.sound("bossShot", r.pos);
    if (kind === 0 || kind === 2) {
      // A fan: every cannon fires at once, spread out sideways so you have to move.
      const aim = target(), side = new THREE.Vector3(-(aim.z - r.pos.z), 0, aim.x - r.pos.x).normalize();
      guns.forEach((from, i) => bossShot(from, aim.clone().addScaledVector(side, (i - (guns.length - 1) / 2) * 2.4), r));
    } else if (kind === 1) {
      // A barrage: 3 quick rounds from all cannons, straight at you.
      for (let k = 0; k < (angry ? 4 : 3); k++) r.pending.push({ at: g.time + k * 0.3, fn: () => {
        r.model.root.updateMatrixWorld(true);
        r.model.muzzles.forEach((m) => bossShot(worldPoint(m), target().add(new THREE.Vector3((rand() - 0.5) * 3, (rand() - 0.5) * 1.5, (rand() - 0.5) * 3)), r, 1.3));
        hooks.sound("bossShot", r.pos);
      } });
    } else {
      // A ring: lasers spray out all around from the core, aimed down at the ground.
      const core = worldPoint(r.model.core), n = angry ? 28 : 20;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rand() * 0.1, dir = new THREE.Vector3(Math.cos(a), -0.55, Math.sin(a)).normalize();
        fireBolt(core, dir.multiplyScalar(r.def.boltSpeed * 0.8), r.def.boltDamage, 2);
      }
      // ...and one aimed right at you.
      bossShot(core, target(), r, 2.2);
    }
  }

  function hitsObstacle(p) {                             // is this point inside a boulder, crystal or building?
    return world.obstacles.some((o) => p.y < o.top && (o.bottom == null || p.y >= o.bottom) && (o.hx ? Math.abs(p.x - o.x) < o.hx && Math.abs(p.z - o.z) < o.hz : Math.hypot(o.x - p.x, o.z - p.z) < o.r * 0.9));
  }
  function pushOut(pos, radius) {
    for (const o of world.obstacles) {
      if (o.bottom != null && pos.y < o.bottom) continue;  // (under it: like a boat under the bridge)
      if (o.hx) {                                       // a box (the buildings in BASE)
        const bx = pos.x - o.x, bz = pos.z - o.z, px = o.hx + radius - Math.abs(bx), pz = o.hz + radius - Math.abs(bz);
        if (px > 0 && pz > 0 && pos.y < o.top - 0.4) { if (px < pz) pos.x += Math.sign(bx) * px; else pos.z += Math.sign(bz) * pz; }
        continue;
      }
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min && d > 0.0001 && pos.y < o.top) { pos.x = o.x + dx / d * min; pos.z = o.z + dz / d * min; }
    }
    const d = Math.hypot(pos.x, pos.z), edge = CFG.world.edge;
    if (d > edge) { pos.x *= edge / d; pos.z *= edge / d; }
  }
  function updateRobot(r, dt) {
    if (r.isBoss) return updateBoss(r, dt);
    if (r.runner) return runJail(r, dt);
    const def = r.def, dx = player.pos.x - r.pos.x, dz = player.pos.z - r.pos.z, dist = Math.hypot(dx, dz);
    if (dist < def.sight || r.health < def.health) r.alert = true;
    if (r.fleeT > 0) { r.fleeT -= dt; r.alert = false; }      // (an escaped robot runs off first, then turns to fight)
    const move = new THREE.Vector3();
    if (r.alert && player.health > 0) {
      const toward = new THREE.Vector3(dx / dist, 0, dz / dist), side = new THREE.Vector3(-toward.z, 0, toward.x);
      if (dist > def.range) move.add(toward);
      else if (dist < def.range * 0.45) move.sub(toward);
      move.addScaledVector(side, Math.sin(g.time * 0.8 + r.seed) * (dist < def.range ? 1 : 0.4));   // dodges side to side
    } else {
      tmp.copy(r.wander).sub(r.pos).setY(0);
      if (tmp.length() < 3) r.wander.set(r.pos.x + (rand() - 0.5) * 50, 0, r.pos.z + (rand() - 0.5) * 50);
      move.copy(tmp).normalize().multiplyScalar(r.fleeT > 0 ? 1 : 0.5);
    }
    for (const o of g.robots) if (o !== r) {                  // don't bunch up
      const ox = r.pos.x - o.pos.x, oz = r.pos.z - o.pos.z, od = Math.hypot(ox, oz);
      if (od < 3 && od > 0.01) move.add(tmp2.set(ox / od, 0, oz / od).multiplyScalar((3 - od) * 0.6));
    }
    const speed = Math.min(1, move.length());
    if (speed > 0.01) move.normalize().multiplyScalar(def.speed * speed * dt);
    r.pos.add(move);
    pushOut(r.pos, def.radius);
    const ground = standAt(r.pos.x, r.pos.z);
    r.pos.y = def.hover ? THREE.MathUtils.lerp(r.pos.y, Math.max(ground, standAt(r.pos.x + move.x * 20, r.pos.z + move.z * 20)) + def.hover, Math.min(1, dt * 3)) : ground;
    // Turn to face the player (or where it's walking).
    const want = r.alert ? Math.atan2(-dx, -dz) : speed > 0.01 ? Math.atan2(-move.x, -move.z) : r.yaw;
    let turn = want - r.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    r.yaw += turn * Math.min(1, dt * 5);
    r.model.root.position.copy(r.pos);
    r.model.root.rotation.y = r.yaw;
    // The walk speed eases in and out, so robots start and stop smoothly instead of snapping.
    const moveNow = dt > 0 ? Math.min(1, move.length() / dt / def.speed) : 0;
    r.moveS = (r.moveS || 0) + (moveNow - (r.moveS || 0)) * Math.min(1, dt * 6);
    r.step += dt * (0.6 + 0.4 * r.moveS);
    if (r.model.anim) r.model.anim(r.model, r.step, r.moveS, g.time + r.seed);
    else if (r.kind === "drone") animateDrone(r.model, g.time + r.seed);
    else animateWalker(r.model, r.step, r.moveS);
    // Shoots glowing bolts at the player.
    if (r.alert && dist < def.range * 1.5 && player.health > 0 && (r.shootTimer -= dt) <= 0) {
      r.shootTimer = def.shootEvery * (0.7 + rand() * 0.6);
      const from = worldPoint(r.model.muzzle);
      const aim = tmp.copy(player.pos).setY(player.pos.y + 1.1).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(dist * 0.06));
      const v = aim.sub(from).normalize().multiplyScalar(def.boltSpeed);
      fireBolt(from, v, def.boltDamage, 1, { blue: def.alien, color: def.shot });
      hooks.sound(def.alien ? "alienShot" : "enemyShot", from);
    }
    // Flashes when hit.
    if (r.flash > 0) r.flash -= dt;
    const glow = Math.max(0, r.flash) * 6;
    for (const m of r.model.mats) { m.emissive.setRGB(glow, glow * 0.9, glow * 0.8); }
  }
  const boltGeo = new THREE.CapsuleGeometry(0.06, 0.5, 4, 8);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xff5040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloGeo = new THREE.CapsuleGeometry(0.16, 0.6, 4, 8);
  haloGeo.rotateX(Math.PI / 2);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  // `opts` can give it a different look (mesh), a bigger hit size (radius), make it fall (gravity) or tumble (spin).
  const blueBoltMat = new THREE.MeshBasicMaterial({ color: 0x6ae8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const blueHaloMat = new THREE.MeshBasicMaterial({ color: 0x2a8cff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const shotMats = {};
  function shotLook(color) {                 // a glowing core and halo in any color (cached)
    return shotMats[color] || (shotMats[color] = [
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })]);
  }
  function fireBolt(from, v, damage, size = 1, opts = {}) {
    if (g.sheltered) return;                             // (inside a building or under the ground the robots can't hit you)
    let m = opts.mesh;
    if (!m) {
      const [core, halo] = opts.color ? shotLook(opts.color) : opts.blue ? [blueBoltMat, blueHaloMat] : [boltMat, haloMat];
      m = new THREE.Mesh(boltGeo, core); m.add(new THREE.Mesh(haloGeo, halo));
    }
    m.scale.setScalar(size);
    m.position.copy(from);
    m.lookAt(tmp.copy(from).add(v));
    scene.add(m);
    g.bolts.push({ m, v, damage, life: opts.life || (opts.gravity ? 5 : 3), radius: opts.radius || 0.55, gravity: opts.gravity || 0, spin: opts.spin || 0, leaves: opts.leaves, ice: opts.ice,
                   color: opts.color, splash: opts.splash || 0, homing: opts.homing || 0 });
  }
  function hurtRobot(r, damage, crit, at) {
    r.health -= damage;
    r.flash = 0.08;
    r.alert = true;
    hooks.number(at, Math.round(damage), crit ? "crit" : "hit");
    hooks.hitMarker(crit);
    hooks.sound(crit ? "crit" : "hit");
    if (r.health <= 0) destroyRobot(r);
  }
  function destroyRobot(r) {
    g.robots.splice(g.robots.indexOf(r), 1);
    g.score += r.def.score;
    g.kills++;
    const center = r.pos.clone().setY(r.pos.y + (r.def.centerY ?? 1.5));
    if (r.def.alien) { burst(center, 50, 0x6ae8ff, 6, 3); burst(center, 20, 0xffffff, 3, 2); }
    else explosion(center, r.isBoss ? 3 : r.def.hover ? 0.7 : 1);
    hooks.coins(r.isBoss ? CFG.coins.boss * (r.def.coinBonus || 1) : CFG.coins[r.kind]);
    if (r.def.alien) hooks.sound("alienWarp");                       // (robots blow up: explosion() makes the sound)
    if (r.isBoss) {                                // a huge blast, and lots of prizes
      for (let i = 0; i < 4; i++) explosion(center.clone().add(new THREE.Vector3((rand() - 0.5) * 9, (rand() - 0.5) * 3, (rand() - 0.5) * 9)), 1.6);
      hooks.banner(r.def.name + " DESTROYED!");
      hooks.sound("bossDown");
      for (const [type, dx] of [["rail", -3], ["nova", 3]]) dropGun(r.pos.clone().add(new THREE.Vector3(dx, 0, 0)), type);
      dropPickup(r.pos.clone().add(new THREE.Vector3(0, 0, 2.5)), "health");
      dropPickup(r.pos.clone().add(new THREE.Vector3(0, 0, -2.5)), "shield");
    }
    // Aliens shrink away in a flash (they warp home). Robots break into their parts, which fly apart and bounce.
    if (r.def.alien) { g.warps.push({ m: r.model.root, t: 0 }); }
    else if (r.def.huge) { g.collapses.push({ r, t: 0, next: 0 }); }        // too big to break apart: it blows up bit by bit
    else if (r.runner) { scene.remove(r.model.root); }                         // (in the jail: just gone in the blast)
    else {
    r.model.root.updateMatrixWorld(true);
    const parts = [];
    r.model.root.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const m of parts) {
      scene.attach(m);
      const away = tmp.copy(m.position).sub(center).normalize();
      g.pieces.push({ m, v: away.multiplyScalar(4 + rand() * 6).add(new THREE.Vector3(0, 4 + rand() * 5, 0)), spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(12), life: 2.5 + rand() * 1.5 });
    }
    scene.remove(r.model.root);
    }
    if (r.isBoss || r.runner) { /* prizes already dropped (or none, under the ground) */ }
    else if (rand() < CFG.drops.gunChance) {
      const kinds = ["storm", "scatter", "rail", "nova", "pulse"], weights = [3, 3, 2, 1.5, 1];
      let pick = rand() * weights.reduce((a, b) => a + b), k = 0;
      while ((pick -= weights[k]) > 0) k++;
      dropGun(r.pos, kinds[k]);
      if (rand() < CFG.drops.chance) dropPickup(r.pos.clone().add(new THREE.Vector3(1.5, 0, 0)), rand() < 0.5 ? "health" : "shield");
    } else if (rand() < CFG.drops.chance) dropPickup(r.pos.clone(), rand() < 0.5 ? "health" : "shield");
    if (!g.robots.length && g.toSpawn === 0 && !PLANET.peaceful) {       // (BASE has invasions instead of waves)
      if (g.wave >= CFG.waves.levelEnd) { winLevel(); return; }      // wave 10 beaten: the level is finished!
      g.waveTimer = CFG.waves.gap; hooks.banner("WAVE " + g.wave + " CLEARED!"); hooks.sound("clear");
    }
  }

  // ---- Pickups: green health and blue shield ----
  const dropGeo = new THREE.OctahedronGeometry(0.35, 0);
  function dropPickup(at, kind) {
    const color = kind === "health" ? 0x4dff7a : 0x4db8ff;
    const m = new THREE.Mesh(dropGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 }));
    m.position.set(at.x, standAt(at.x, at.z) + 0.8, at.z);
    scene.add(m);
    g.drops.push({ m, kind, life: CFG.drops.lasts, base: m.position.y });
  }

  // ---- Guns lying on the ground (dropped by robots). Press P near one to pick it up. ----
  const beamGeo = new THREE.CylinderGeometry(0.02, 0.07, 3, 10, 1, true);
  const ringGeo = new THREE.RingGeometry(0.55, 0.7, 32);
  function dropGun(at, type, ammo) {
    const def = GUNS[type], group = new THREE.Group();
    const model = makeGun(type).group;
    model.scale.setScalar(1.4);
    model.position.y = 0.6;
    group.add(model);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 2.6;           // a thin light above the gun, so it's easy to spot
    group.add(beam);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
    group.position.set(at.x, standAt(at.x, at.z), at.z);
    scene.add(group);
    g.guns.push({ group, model, type, ammo: ammo == null ? def.magazine : ammo, life: CFG.drops.gunLasts });
  }
  g.dropGun = dropGun;                // (for testing)
  function nearestGun() {
    let best = null, bestD = CFG.drops.pickupRange;
    for (const d of g.guns) {
      const dist = Math.hypot(d.group.position.x - player.pos.x, d.group.position.z - player.pos.z);
      if (dist < bestD) { best = d; bestD = dist; }
    }
    return best;
  }
  function removeGun(d) { scene.remove(d.group); g.guns.splice(g.guns.indexOf(d), 1); }
  g.pickUp = () => {
    const d = nearestGun();
    if (!d || g.state !== "playing") return;
    const same = player.slots.findIndex((s) => s && s.type === d.type);
    const empty = player.slots.indexOf(null);
    if (same >= 0) {                                   // the same gun: take its ammo
      player.slots[same].ammo = GUNS[d.type].magazine;
      switchTo(same);
    } else if (empty >= 0) {                           // a free slot
      player.slots[empty] = { type: d.type, ammo: d.ammo };
      switchTo(empty);
    } else {                                           // swap with the gun in your hands
      const old = player.slots[player.current];
      dropGun(player.pos, old.type, old.ammo);
      player.slots[player.current] = { type: d.type, ammo: d.ammo };
      switchTo(player.current, true);
    }
    removeGun(d);
    hooks.banner(GUNS[d.type].name.toUpperCase(), d.type);
    hooks.sound("pickupGun");
  };
  function switchTo(i, force) {
    if (!player.slots[i] || (i === player.current && !force && player.model.type === player.slots[i].type)) return;
    player.current = i;
    player.reloading = 0;
    player.fireTimer = Math.max(player.fireTimer, 0.25);
    setRangerGun(player.model, player.slots[i].type);
    hooks.sound("swap");
  }
  g.switchTo = (i) => { if (g.state === "playing") switchTo(i); };
  g.switchNext = (dir) => {
    if (g.state !== "playing") return;
    for (let k = 1; k < player.slots.length; k++) {
      const i = (player.current + dir * k + player.slots.length * 2) % player.slots.length;
      if (player.slots[i]) { switchTo(i); return; }
    }
  };
  g.gun = () => player.slots[player.current];

  // ---- Shooting ----
  const ray = new THREE.Raycaster();
  // Follows one shot from `origin` along `dir` and finds what it hits first: a robot, a rock or the ground.
  function castShot(origin, dir, range) {
    ray.set(origin, dir);
    ray.near = camera.position.distanceTo(player.pos) * 0.7;        // not the rocks behind the player
    ray.far = range;
    for (const r of g.robots) r.model.root.updateMatrixWorld(true);   // where they are right now
    const hits = ray.intersectObjects([...g.robots.map((r) => r.model.root), ...world.solids], true);
    let point = null, robot = null, crit = false;
    if (hits.length) {
      point = hits[0].point;
      let o = hits[0].object;
      crit = o.name === "head";
      while (o && !o.userData.robot) o = o.parent;
      robot = o ? o.userData.robot : null;
    }
    // The ground: step along the shot until it goes under the ground.
    const far = point ? origin.distanceTo(point) : range;
    for (let t = ray.near; t < far; t += 0.8) {
      tmp.copy(origin).addScaledVector(dir, t);
      if (tmp.y < standAt(tmp.x, tmp.z)) {
        const room = base && base.roomAt(tmp);                       // (under the ground in the jail or the subway: its floor is the ground)
        if (room && room.under && tmp.y > room.view[2] - 0.6) continue;
        point = tmp.clone(); robot = null; crit = false; break;
      }
    }
    return { end: point || origin.clone().addScaledVector(dir, range), hit: !!point, robot, crit };
  }
  function fire() {
    const slot = g.gun(), gun = GUNS[slot.type];
    player.fireTimer = gun.every;
    player.triggerUsed = true;
    slot.ammo--;
    player.model.kick = gun.pellets || gun.rocket ? 1.6 : gun.damage > 50 ? 2 : 0.7;
    if (player.model.gunModel.spin) player.model.spinV = 1;
    const spread = THREE.MathUtils.lerp(gun.spread, gun.aimSpread, player.aimT) * (player.onGround ? 1 : 2);
    const aimDir = camera.getWorldDirection(new THREE.Vector3()), origin = camera.position.clone();
    const from = worldPoint(player.model.muzzle);
    muzzleFlash.position.copy(from);
    muzzleFlash.visible = true;
    muzzleFlash.material.color.set(gun.color).lerp(new THREE.Color(0xffffff), 0.6);
    muzzleFlash.scale.setScalar((0.8 + rand() * 0.8) * (gun.pellets || gun.rocket ? 1.8 : 1));
    flashLight.position.copy(from);
    flashLight.color.set(gun.color);
    flashLight.intensity = gun.pellets || gun.rocket ? 6 : 3;
    hooks.sound("shoot_" + slot.type);
    if (gun.rocket) {                                    // the Nova Launcher fires a rocket toward the crosshair
      const aimAt = castShot(origin, aimDir, gun.range).end;
      launchRocket(from, aimAt.sub(from).normalize().multiplyScalar(gun.rocket.speed), gun);
    } else {
      const hurt = new Map();                            // add up every pellet that hits the same robot
      for (let i = 0; i < (gun.pellets || 1); i++) {
        const dir = aimDir.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(spread * 2)).normalize();
        const shot = castShot(origin, dir, gun.range);
        if (gun.chain) lightning(from, shot.end, gun.color);
        else tracer(from, shot.end, gun.color, gun.damage > 50 ? 0.06 : gun.pellets ? 0.018 : 0.025);
        if (gun.chain && shot.robot) {
          // The Arc Chainer's lightning jumps on to nearby robots, a bit weaker each time.
          const done = new Set([shot.robot]);
          let at = shot.end, dmg = gun.damage, cur = shot.robot;
          for (let j = 0; j < gun.chain.jumps; j++) {
            let next = null, best = gun.chain.reach;
            for (const o of g.robots) {
              if (done.has(o)) continue;
              const d = o.pos.distanceTo(cur.pos);
              if (d < best) { best = d; next = o; }
            }
            if (!next) break;
            dmg *= gun.chain.keep;
            const c = next.pos.clone().setY(next.pos.y + (next.def.centerY ?? 1.4));
            lightning(at, c, gun.color);
            const h = hurt.get(next) || { damage: 0, crit: false, at: c };
            h.damage += dmg;
            hurt.set(next, h);
            done.add(next); at = c; cur = next;
          }
        }
        if (shot.robot) {
          const h = hurt.get(shot.robot) || { damage: 0, crit: false, at: shot.end };
          h.damage += gun.damage * (shot.crit ? gun.critical : 1);
          h.crit = h.crit || shot.crit;
          hurt.set(shot.robot, h);
          burst(shot.end, gun.pellets ? 4 : 12, new THREE.Color(gun.color).lerp(new THREE.Color(0xffffff), 0.5), 5, 1);
        } else if (shot.hit) burst(shot.end, gun.pellets ? 3 : 10, 0xffc080, 3, 2);
      }
      for (const [r, h] of hurt) if (g.robots.includes(r)) hurtRobot(r, h.damage * (P.power || 1), h.crit, h.at);   // (Power Cells upgrade)
    }
    if (slot.ammo <= 0) reload();
  }
  // Rockets fly in a straight line and blow up when they touch anything, hurting every robot nearby.
  const rocketGeo = new THREE.CapsuleGeometry(0.07, 0.35, 4, 10);
  rocketGeo.rotateX(Math.PI / 2);
  function launchRocket(from, v, gun) {
    const m = new THREE.Mesh(rocketGeo, new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.8, roughness: 0.4, emissive: gun.color, emissiveIntensity: 0.4 }));
    m.position.copy(from);
    m.lookAt(tmp.copy(from).add(v));
    scene.add(m);
    g.rockets.push({ m, v, gun, life: 6 });
  }
  function blowUp(rk) {
    const at = rk.m.position.clone(), R = rk.gun.rocket.radius;
    explosion(at, 1.3);
    for (const r of [...g.robots]) {
      const c = r.pos.clone().setY(r.pos.y + (r.def.centerY ?? 1.4)), d = c.distanceTo(at);
      if (d < R + r.def.radius) hurtRobot(r, rk.gun.damage * (P.power || 1) * (1 - Math.min(1, d / (R + r.def.radius)) * 0.6), false, c);
    }
    scene.remove(rk.m);
    g.rockets.splice(g.rockets.indexOf(rk), 1);
  }
  function updateRockets(dt) {
    for (const rk of [...g.rockets]) {
      rk.life -= dt;
      const p = rk.m.position;
      p.addScaledVector(rk.v, dt);
      burst(p.clone(), 2, 0xffb070, 1.2, 0.5);                       // smoke trail
      const touch = rk.life <= 0 || p.y < standAt(p.x, p.z) ||
        hitsObstacle(p) ||
        g.robots.some((r) => tmp.copy(r.pos).setY(r.pos.y + (r.def.centerY ?? 1.4)).distanceTo(p) < r.def.radius + 0.5);
      if (touch) blowUp(rk);
    }
  }
  function reload() {
    const slot = g.gun();
    if (player.reloading > 0 || slot.ammo === GUNS[slot.type].magazine) return;
    player.reloading = GUNS[slot.type].reload;
    hooks.sound("reload");
  }
  g.reload = reload;

  function hurtPlayer(damage) {
    if (player.health <= 0) return;
    const fromShield = Math.min(player.shield, damage);
    player.shield -= fromShield;
    player.health -= damage - fromShield;
    hooks.hurt(fromShield > 0 && fromShield === damage ? "shield" : "health");
    hooks.sound(fromShield === damage ? "shieldHit" : "hurt");
    if (player.health <= 0) {
      player.health = 0;
      g.state = "over";
      explosion(player.pos.clone().setY(player.pos.y + 1), 0.6);
      player.model.root.visible = false;
      hooks.gameOver();
    }
  }

  // ---- The spaceship ----
  const SH = CFG.ship;
  const pad = (() => {                                // a clear landing spot near the start
    for (let i = 0; i < 200; i++) {
      const a = 0.9 + i * 0.7, d = 16 + i * 0.3, x = Math.cos(a) * d, z = -Math.abs(Math.sin(a) * d);
      if (world.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 6)) return new THREE.Vector3(x, standAt(x, z) + SH.landHeight, z);
    }
    return new THREE.Vector3(16, standAt(16, -10) + SH.landHeight, -10);
  })();
  const ship = g.ship = {
    model: makeShip(), pos: pad.clone(), vel: new THREE.Vector3(), yaw: 0.5, pitch: 0, roll: 0,
    health: SH.health, broken: 0, landed: true, gear: 1, throttle: 0, side: 0, fireTimer: 0
  };
  scene.add(ship.model.root);
  // The up barrier: a glowing force field at the top of the sky. Fly your ship into it to leave the planet.
  const barrier = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d");
    x.strokeStyle = "rgba(160,230,255,0.9)"; x.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 256); x.stroke(); x.beginPath(); x.moveTo(0, i * 32); x.lineTo(256, i * 32); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: t, color: 0x7fd8ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = SH.maxHeight; m.visible = false;
    scene.add(m);
    return m;
  })();
  g.updateBarrier = (dt) => {
    const near = player.inShip ? Math.max(0, 1 - (SH.maxHeight - ship.pos.y) / 45) : 0;
    barrier.visible = near > 0.01;
    barrier.material.opacity = near * (0.35 + Math.sin(g.time * 4) * 0.08);
    barrier.material.map.offset.set(g.time * 0.02, g.time * 0.013);
  };
  function placeShip() {
    const m = ship.model;
    m.root.position.copy(ship.pos);
    m.root.rotation.set(ship.pitch, ship.yaw, ship.roll);
    for (const l of m.legs) { l.scale.y = Math.max(0.01, ship.gear); l.visible = ship.gear > 0.03; }
    for (const f of m.flames) { f.scale.set(0.6 + ship.throttle * 0.5, 0.6 + ship.throttle * 0.5, 0.15 + ship.throttle * 1.1 + Math.random() * 0.12 * ship.throttle); f.visible = player.inShip; }
    m.pilot.visible = player.inShip;
  }
  placeShip();
  const nearShip = () => !ship.broken && !player.inShip && Math.hypot(ship.pos.x - player.pos.x, ship.pos.z - player.pos.z) < SH.enterRange && Math.abs(ship.pos.y - player.pos.y) < 5;
  g.useShip = () => {
    if (g.state !== "playing" || player.health <= 0 || g.flight) return;
    if (g.flightMenu) { closeFlights(); return; }
    if (nearCheckin()) { openFlights(); return; }
    if (player.inCar || (!player.inShip && nearCar() && !nearShip())) { useCar(); return; }
    const act = base && !player.inShip && !g.lift && base.actionAt(player.pos);
    if (act) { startLift(act); return; }
    if (player.inShip) {                                // get out: you hop out beside the ship, and it lands by itself
      player.inShip = false;
      const right = new THREE.Vector3(Math.cos(ship.yaw), 0, -Math.sin(ship.yaw));
      player.pos.copy(ship.pos).addScaledVector(right, 3.2);
      player.pos.y = Math.max(player.pos.y, standAt(player.pos.x, player.pos.z));
      pushOut(player.pos, P.radius);
      player.vel.set(0, 0, 0);
      player.model.root.visible = true;
      ship.landed = false;
      hooks.sound("shipExit");
    } else if (nearShip()) {                            // get in
      player.inShip = true;
      player.model.root.visible = false;
      player.reloading = 0;
      ship.landed = false;
      ship.vel.set(0, 6, 0);
      player.yaw = ship.yaw; player.pitch = -0.05;
      hooks.banner("SPACESHIP");
      hooks.sound("shipEnter");
    }
  };
  // ---- Space cars, flying cars and boats (in BASE): E to get in or out, W/S go and back, A/D steer, Shift boost.
  // Flying cars: Space up, C down. Boats only go on water. ----
  const base = world.base, cars = base ? base.cars : [];
  const NAMES = { car: "SPACE CAR", flyer: "FLYING CAR", boat: "BOAT", taxi: "TAXI: WHERE TO?" };
  const trainSeat = { kind: "train", pos: new THREE.Vector3(), yaw: 0, speed: 0 };      // (riding the train works like being in a car)
  const nearCar = () => {
    if (player.inCar || player.inShip) return null;
    const st = base && base.atStation(player.pos);
    if (st) {                                                                  // on a subway platform while a train is there: board it
      const t = base.trains.find((t) => t.state === "stop" && base.stations[t.at] === st);
      if (t) { trainSeat.train = t; return trainSeat; }
    }
    let best = null, bestD = Infinity;
    for (const c of cars) {
      const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
      if (d < (c.kind === "boat" ? 4.8 : 3.6) && Math.abs(c.pos.y - player.pos.y) < 4 && d < bestD) { best = c; bestD = d; }
    }
    return best;
  };
  g.nearCar = nearCar;
  function useCar() {
    const c = player.inCar;
    if (c && c.kind === "taxi" && c.ride && c.ride.phase !== "down") {   // in a taxi on the way: E stops here (it lands right below)
      let x = c.pos.x, z = c.pos.z;
      if (base.boxesAt(x, z).some((o) => Math.abs(x - o.x) < o.hx + 3 && Math.abs(z - o.z) < o.hz + 3)) {   // (over a building: it lands on the nearest road instead)
        const rx = Math.round(x / 80) * 80, rz = Math.round(z / 80) * 80;
        if (Math.abs(x - rx) < Math.abs(z - rz)) x = rx + (x < rx ? -5.5 : 5.5); else z = rz + (z < rz ? -5.5 : 5.5);
      }
      Object.assign(c.ride, { x, z, name: "here", phase: c.ride.phase === "up" ? "up" : "fly" });
      hooks.banner("STOPPING HERE");
      return;
    }
    if (c && c.ride) return;                            // (wait until it has landed)
    if (c && c.kind === "train") {                      // off the train: only at a station, down to the street
      const t = trainSeat.train;
      if (t.state !== "stop") { hooks.banner("WAIT FOR THE NEXT STATION"); return; }
      player.inCar = null;
      player.pos.copy(base.stations[t.at].platform);
      player.vel.set(0, 0, 0); player.onGround = true;
      player.model.root.visible = true;
      hooks.banner(base.stations[t.at].name.toUpperCase());
      return;
    }
    if (c) {
      if (c.kind === "taxi") { g.taxiMenu = false; hooks.taxiMenu(null); }
      player.inCar = null;
      const left = new THREE.Vector3(-Math.cos(c.yaw), 0, Math.sin(c.yaw));
      player.pos.copy(c.pos).addScaledVector(left, 2.4);
      if (c.kind === "boat") {                          // out of a boat: onto the nearest land if there is some close, or into the water
        let best = null;
        for (let d = 2.5; d <= 6 && !best; d += 0.5) for (let a = 0; a < 16; a++) {
          const x = c.pos.x + Math.cos(a / 16 * Math.PI * 2) * d, z = c.pos.z + Math.sin(a / 16 * Math.PI * 2) * d;
          if (heightAt(x, z) > waterTop() + 1) { best = [x, z]; break; }
        }
        if (best) { player.pos.x = best[0]; player.pos.z = best[1]; }
      }
      player.pos.y = Math.max(standAt(player.pos.x, player.pos.z), c.kind === "flyer" ? c.pos.y : -Infinity);   // (out of a flying car up high, you drop)
      pushOut(player.pos, P.radius);
      player.vel.set(0, 0, 0);
      player.onGround = false;
      player.model.root.visible = true;
      c.speed = 0; c.vx = c.vz = 0; c.roll = c.pitch = 0; c.climb = 0;
      hooks.sound("shipExit");
    } else {
      const car = nearCar();
      if (!car) return;
      player.inCar = car;
      player.model.root.visible = false;
      player.reloading = 0;
      player.yaw = car.yaw; player.pitch = -0.18;
      hooks.banner(car.kind === "train" ? "ALL ABOARD!" : NAMES[car.kind]);
      hooks.sound("shipEnter");
      if (car.kind === "taxi") {                        // pick where to go (press its number)
        g.taxiMenu = true;
        hooks.taxiMenu([...base.places.map((p) => ({ name: p.name, here: Math.hypot(p.x - car.pos.x, p.z - car.pos.z) < 30 })), { name: "Subway (any station)", subway: true }]);
      }
    }
  }
  g.useCar = useCar;
  // ---- Flights: at the airport's check-in desk you pick a country (or home to BASE), board an airplane and fly there.
  // It takes off down the runway, climbs, and cruises in a big circle high above the land until the flight is nearly over;
  // then the page changes to the country, where you come in to land, slow down on the runway, and get off. ----
  const AIR = base ? base.airport : world.country ? world.country.airport : null;
  const hereId = Object.keys(CFG.maps).find((k) => CFG.maps[k] === PLANET);
  const mapSpot = (id) => id === "base" ? [0, 0] : (CFG.maps[id].country || {}).map || [0, 0];
  const flightTime = (a, b) => { const p = mapSpot(a), q = mapSpot(b); return Math.round(THREE.MathUtils.clamp(45 + Math.hypot(p[0] - q[0], p[1] - q[1]) * 16, 60, 180)); };
  const LAND_TIME = 32;                                   // (the last half minute of a flight is the landing, in the country you fly to)
  const mmss = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const nearCheckin = () => AIR && !player.inCar && !player.inShip && !g.flight && Math.hypot(player.pos.x - AIR.checkin.x, player.pos.z - AIR.checkin.z) < 2.6 && Math.abs(player.pos.y - AIR.checkin.y) < 2;
  function openFlights() {
    g.flightMenu = ["base", ...Object.keys(CFG.maps).filter((k) => CFG.maps[k].country)].filter((k) => k !== hereId).map((id) => ({ id, name: CFG.maps[id].name, time: flightTime(hereId, id) }));
    hooks.taxiMenu(g.flightMenu.map((f) => ({ name: f.name + " <i>(" + mmss(f.time) + ")</i>" })), "✈ FLIGHTS — WHERE TO?");
  }
  function closeFlights() { g.flightMenu = null; hooks.taxiMenu(null); }
  function startFlight(f) {
    closeFlights();
    const plane = makePlane(scene, [0x1a5ad8, 0xd8343a, 0x2ab87a, 0xf0b020, 0x9a4ad8][Math.floor(rand() * 5)]);
    g.flight = { dest: f, left: f.time, phase: "board", t: 0, plane, pos: new THREE.Vector3(AIR.re - 30, AIR.y, AIR.rz), yaw: Math.PI / 2, speed: 0, pitch: 0, bank: 0, vy: 0 };
    player.model.root.visible = false; player.vel.set(0, 0, 0);
    player.yaw = Math.PI / 2 + 0.5; player.pitch = -0.15;
    hooks.fade("BOARDING: FLIGHT TO " + f.name.toUpperCase());
    hooks.sound("pickup");
  }
  g.arrive = () => {                                      // (main.js: you just flew in from another country)
    if (!AIR) return;
    const plane = makePlane(scene, [0x1a5ad8, 0xd8343a, 0x2ab87a, 0xf0b020, 0x9a4ad8][Math.floor(rand() * 5)]);
    g.flight = { dest: { name: PLANET.name, id: hereId }, left: LAND_TIME, phase: "approach", t: 0, plane, pos: new THREE.Vector3(AIR.re + 1100, AIR.y + 100, AIR.rz), yaw: Math.PI / 2, speed: 76, pitch: 0, bank: 0, vy: 0 };
    player.model.root.visible = false;
    player.yaw = Math.PI / 2 + 0.6; player.pitch = -0.12;
    hooks.banner("NOW LANDING IN " + PLANET.name.toUpperCase());
  };
  function updateFlight(dt) {
    const F = g.flight, A = AIR, p = F.pos;
    F.t += dt; F.left = Math.max(0, F.left - dt);
    let turn = 0;
    if (F.phase === "board") {                            // (the screen is dark for a moment while you get on)
      if (F.t > 2.2) { hooks.fade(null); F.phase = "roll"; F.t = 0; hooks.banner("TAKING OFF!"); hooks.sound("shipEnter"); }
    } else if (F.phase === "roll") {                      // faster and faster down the runway
      F.speed = Math.min(80, F.speed + dt * 4.2);
      if (F.speed > 72) { F.phase = "climb"; F.t = 0; }
    } else if (F.phase === "climb" || F.phase === "cruise") {
      const alt = p.y - A.y;
      F.speed += ((F.phase === "climb" ? 100 : 140) - F.speed) * Math.min(1, dt * 0.25);
      const wantY = F.phase === "climb" ? Math.min(A.alt, alt + 60) : A.alt;
      F.vy += (THREE.MathUtils.clamp((A.y + wantY - p.y) * 0.25, -6, 16) - F.vy) * Math.min(1, dt * 0.8);
      if (F.phase === "climb" && F.t > 12) F.phase = "cruise";
      if (F.phase === "cruise") {                         // round and round a big circle (steering to a point a bit ahead on it)
        const a = Math.atan2(p.z - A.cz, p.x - A.cx) + 0.25;
        const tx = A.cx + Math.cos(a) * A.R, tz = A.cz + Math.sin(a) * A.R;
        let d = Math.atan2(-(tx - p.x), -(tz - p.z)) - F.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        turn = THREE.MathUtils.clamp(d, -1, 1) * 0.12;
        F.yaw += turn * dt;
      }
      if (F.left <= LAND_TIME && F.phase === "cruise") {  // nearly there: off to the country (the page changes)
        F.phase = "away"; F.t = 0; hooks.fade("FLYING TO " + F.dest.name.toUpperCase() + "...");
      }
    } else if (F.phase === "away") {
      if (F.t > 2 && !F.gone) { F.gone = true; hooks.flyTo(F.dest.id); }
    } else if (F.phase === "approach") {                  // gliding down to the runway
      const touch = A.re - 150, k = THREE.MathUtils.clamp((p.x - touch) / 1100, 0, 1);
      F.speed += (72 - F.speed) * Math.min(1, dt * 0.5);
      p.y = A.y + 100 * k;
      if (p.x <= touch) { F.phase = "rollout"; F.t = 0; hooks.sound("land"); }
    } else if (F.phase === "rollout") {                   // brakes on
      F.speed = Math.max(0, F.speed - dt * 4.6);
      p.y = A.y;
      if (F.speed < 0.5 && !F.out) { F.out = true; F.t = 0; hooks.fade("WELCOME TO " + PLANET.name.toUpperCase()); }
      if (F.out && F.t > 1.6) {                           // off the plane, out by the check-in desk
        scene.remove(F.plane.root); g.flight = null; hooks.fade(null);
        player.pos.copy(A.checkin); player.pos.z += 3; player.vel.set(0, 0, 0); player.onGround = true;
        player.yaw = Math.PI; player.pitch = -0.08; player.model.root.visible = true; g.camPivot = null;   // (facing away from the terminal)
        hooks.banner("WELCOME TO " + PLANET.name.toUpperCase());
        return;
      }
    }
    if (F.phase === "roll" || F.phase === "climb" || F.phase === "cruise" || F.phase === "away" || F.phase === "approach" || F.phase === "rollout") {
      p.x -= Math.sin(F.yaw) * F.speed * dt; p.z -= Math.cos(F.yaw) * F.speed * dt;
      if (F.phase === "climb" || F.phase === "cruise" || F.phase === "away") p.y = Math.max(A.y, p.y + F.vy * dt);
    }
    const climbAngle = F.phase === "approach" ? -0.06 : F.phase === "roll" ? Math.max(0, (F.speed - 64) / 8) * 0.12 : Math.atan2(F.vy, Math.max(20, F.speed));
    F.pitch += (climbAngle - F.pitch) * Math.min(1, dt * 2);
    F.bank += (Math.atan(F.speed * turn / 9.8) - F.bank) * Math.min(1, dt * 1.2);
    const m = F.plane;
    m.root.position.copy(p); m.root.rotation.set(0, F.yaw, 0);
    m.body.rotation.set(F.pitch, 0, F.bank, "YXZ");
    m.gear.visible = p.y - A.y < 50;
    m.strobe.visible = Math.sin(g.time * 7) > 0.85;
    player.pos.copy(p);                                   // (so the sky, the clouds and the grass follow the plane)
    world.follow(p);
    hooks.prompt("flight|" + F.dest.name + "|" + Math.ceil(F.left));
  }
  // ---- Taxis: they fly you to the place you pick, high enough to clear every building on the way ----
  g.taxiMenuOpen = () => !!(g.taxiMenu || g.flightMenu);
  g.taxiGo = (i) => {
    if (g.flightMenu) { if (g.flightMenu[i]) startFlight(g.flightMenu[i]); return; }
    const c = player.inCar;
    let p = base && base.places[i];
    if (base && i === base.places.length) {             // "Subway": to one of the subway stations, picked at random (not the one you're at)
      const far = base.stations.filter((st) => Math.hypot(st.taxi.x - c.pos.x, st.taxi.z - c.pos.z) > 30);
      const st = far[Math.floor(Math.random() * far.length)];
      p = { name: "Subway: " + st.name, x: st.taxi.x, z: st.taxi.z };
    }
    if (!g.taxiMenu || !c || c.kind !== "taxi" || !p) return;
    if (Math.hypot(p.x - c.pos.x, p.z - c.pos.z) < 30) { hooks.banner("YOU ARE HERE ALREADY"); return; }
    let high = 0;
    const n = Math.ceil(Math.hypot(p.x - c.pos.x, p.z - c.pos.z) / 20);
    for (let k = 0; k <= n; k++) for (const o of base.boxesAt(c.pos.x + (p.x - c.pos.x) * k / n, c.pos.z + (p.z - c.pos.z) * k / n)) high = Math.max(high, o.top);
    let lx = p.x, lz = p.z;                             // land next to any taxi already waiting there
    for (let k = 0; k < 8 && cars.some((o) => o !== c && Math.hypot(o.pos.x - lx, o.pos.z - lz) < 4.5); k++) { lx = p.x + (k % 2 ? 1 : -1) * Math.ceil((k + 1) / 2) * 5; lz = p.z; }
    c.ride = { x: lx, z: lz, name: p.name, phase: "up", alt: Math.min(400, Math.max(60, high + 25)) };
    g.taxiMenu = false; hooks.taxiMenu(null);
    hooks.banner("TAXI TO " + p.name.toUpperCase());
    hooks.sound("shipEnter");
  };
  function updateTaxi(dt) {
    const c = player.inCar, r = c.ride, floor = Math.max(heightAt(c.pos.x, c.pos.z), waterTop()) + 0.6;
    const turnTo = (x, z) => { let d = Math.atan2(-(x - c.pos.x), -(z - c.pos.z)) - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.yaw += d * Math.min(1, dt * 2); return d; };
    let turn = 0;
    if (!r) { c.pos.y += (floor - c.pos.y) * Math.min(1, dt * 4); c.speed = 0; }       // waiting for you to pick
    else if (r.phase === "up") {                          // straight up
      c.pos.y = Math.min(r.alt, c.pos.y + dt * 35); c.speed = 8;
      turn = turnTo(r.x, r.z);
      if (c.pos.y >= r.alt - 0.1) r.phase = "fly";
    } else if (r.phase === "fly") {                       // across the city (fast, slowing down near the end)
      const dx = r.x - c.pos.x, dz = r.z - c.pos.z, d = Math.hypot(dx, dz);
      turn = turnTo(r.x, r.z);
      c.speed += (Math.min(130, d * 0.7 + 6) - c.speed) * Math.min(1, dt * 1.2);
      const step = Math.min(d, c.speed * dt);
      if (d > 0.01) { c.pos.x += dx / d * step; c.pos.z += dz / d * step; }
      c.pos.y = Math.max(c.pos.y, floor);
      if (d < 0.5) r.phase = "down";
    } else {                                              // down to land
      c.speed = 4;
      c.pos.y = Math.max(floor, c.pos.y - dt * Math.max(8, (c.pos.y - floor) * 0.8));
      if (c.pos.y <= floor + 0.01) {
        const name = r.name;
        c.ride = null; c.speed = 0;
        hooks.banner(name === "here" ? "TAXI STOPPED" : "ARRIVED: " + name.toUpperCase());
        useCar();                                         // you get out
        return;
      }
    }
    c.roll += (-turn * 0.6 - c.roll) * Math.min(1, dt * 3);
    c.pitch += ((r && r.phase === "fly" ? -Math.min(0.12, c.speed / 1000) : 0) - c.pitch) * Math.min(1, dt * 3);
    if (g.time - (g.lastLook || -9) > 1) {
      let d = c.yaw - player.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      player.yaw += d * Math.min(1, dt * 3);
      player.pitch += ((r && r.phase !== "down" ? -0.3 : -0.18) - player.pitch) * Math.min(1, dt * 2);
    }
    player.pos.copy(c.pos);
    world.follow(c.pos);
    base.place(c, g.time);
  }
  function updateTrainRide(dt) {                         // sitting in the train: the camera follows it round the city
    const t = trainSeat.train;
    trainSeat.pos.copy(t.front); trainSeat.yaw = t.yaw; trainSeat.speed = t.speed;
    if (g.time - (g.lastLook || -9) > 1) {
      let d = t.yaw - player.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      player.yaw += d * Math.min(1, dt * 2);
      player.pitch += (-0.04 - player.pitch) * Math.min(1, dt * 2);
    }
    player.pos.copy(trainSeat.pos);
    world.follow(trainSeat.pos);
    if (t.state === "stop" && t.at !== g.lastStation) { g.lastStation = t.at; hooks.banner(base.stations[t.at].name.toUpperCase()); }
    if (t.state !== "stop") g.lastStation = -1;
  }
  function updateCar(dt) {
    if (player.inCar.kind === "train") return updateTrainRide(dt);
    if (player.inCar.kind === "taxi") return updateTaxi(dt);
    const c = player.inCar, k = g.input.keys, boat = c.kind === "boat", flyer = c.kind === "flyer";
    const go = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), steer = (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0), boost = k.ShiftLeft || k.ShiftRight;
    const top = boat ? (boost ? 34 : 22) : flyer ? (boost ? 60 : 36) : (boost ? 48 : 30);
    const want = go > 0 ? top : go < 0 ? -10 : 0, before = c.speed;
    c.speed += (want - c.speed) * Math.min(1, dt * (go ? (Math.sign(want) !== Math.sign(c.speed) && c.speed ? 2.5 : boat ? 0.8 : 1.1) : boat ? 0.5 : 0.7));
    c.yaw += steer * dt * (boat ? 1.4 : 1.9) * Math.max(-1, Math.min(1, c.speed / 8));
    const old = c.pos.clone(), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    if (boat) {                                          // a boat slides a little in the turns
      c.vx += (fx * c.speed - c.vx) * Math.min(1, dt * 2.2);
      c.vz += (fz * c.speed - c.vz) * Math.min(1, dt * 2.2);
      c.pos.x += c.vx * dt; c.pos.z += c.vz * dt;
    } else { c.pos.x += fx * c.speed * dt; c.pos.z += fz * c.speed * dt; }
    pushOut(c.pos, boat ? 1.3 : 1.5);
    for (const o of [...base.traffic, ...cars]) {              // bump into other cars (and boats)
      if (o === c || Math.abs(o.pos.y - c.pos.y) > 2.5) continue;
      const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < 3.4 && d > 0.01) { c.pos.x = o.pos.x + dx / d * 3.4; c.pos.z = o.pos.z + dz / d * 3.4; }
    }
    if (boat) {                                          // a boat can't go onto land: it bumps against the shore
      const dir = Math.sign(c.speed) || 1;
      if (!boatWater(c.pos.x, c.pos.z) || !boatWater(c.pos.x + fx * 2.4 * dir, c.pos.z + fz * 2.4 * dir)) {
        c.pos.x = old.x; c.pos.z = old.z;
        if (Math.abs(c.speed) > 8) { hooks.sound("splash"); burst(c.pos.clone().addScaledVector(new THREE.Vector3(fx, 0, fz), 2.5 * dir), 14, 0xdff4ff, 4, 2); }
        c.speed *= -0.25; c.vx *= -0.25; c.vz *= -0.25;
      }
    }
    const moved = Math.hypot(c.pos.x - old.x, c.pos.z - old.z), meant = Math.abs(c.speed * dt);
    if (!boat && meant > 0.05 && moved < meant * 0.6) {        // crashed into something: slow right down
      if (Math.abs(c.speed) > 15) { hooks.sound("land"); burst(c.pos.clone().setY(c.pos.y + 0.5), 12, 0xdfe8ff, 4, 1.5); }
      c.speed *= 0.3;
    }
    const floor = Math.max(heightAt(c.pos.x, c.pos.z), waterTop(), flyer ? base.roofAt(c.pos.x, c.pos.z, c.pos.y) : -Infinity) + 0.6;   // it hovers over the road and over water (flying cars land on roofs too)
    if (boat) {
      c.pos.y = waterTop();
      c.pitch += (Math.max(-0.05, Math.min(0.12, c.speed / 34 * 0.12)) - c.pitch) * Math.min(1, dt * 3);   // the front lifts when going fast
      c.roll += (-steer * Math.min(1, Math.abs(c.speed) / 20) * 0.18 - c.roll) * Math.min(1, dt * 3);
      if (Math.abs(c.speed) > 6 && Math.random() < dt * 30) {        // spray behind and beside the boat
        const back = c.pos.clone().addScaledVector(new THREE.Vector3(fx, 0, fz), -2.6).setY(waterTop() + 0.2);
        burst(back, 2, 0xf2fbff, 2 + Math.abs(c.speed) * 0.08, 2.5);
      }
    } else if (flyer) {                                  // flying: Space goes up, C goes down; it stays up when you let go
      const u = (k.Space ? 1 : 0) - (k.KeyC || k.ControlLeft ? 1 : 0);
      c.climb = (c.climb || 0) + (u * 16 - (c.climb || 0)) * Math.min(1, dt * 3);
      c.pos.y = Math.min(140, Math.max(floor, c.pos.y + c.climb * dt));
      if (c.pos.y === floor && c.climb < 0) c.climb = 0;
      c.roll += (-steer * Math.min(1, Math.abs(c.speed) / 30) * 0.45 - c.roll) * Math.min(1, dt * 4);
      c.pitch += (c.climb * 0.012 + Math.max(-0.08, Math.min(0.08, (c.speed - before) / dt * 0.004)) - c.pitch) * Math.min(1, dt * 4);
    } else {
      c.pos.y += (floor - c.pos.y) * Math.min(1, dt * 6);
      const slope = (heightAt(c.pos.x + fx * 2, c.pos.z + fz * 2) - heightAt(c.pos.x - fx * 2, c.pos.z - fz * 2)) / 4;   // (up and down the bridge)
      c.roll += (-steer * Math.min(1, Math.abs(c.speed) / 30) * 0.22 - c.roll) * Math.min(1, dt * 5);
      c.pitch += (Math.atan(slope) + Math.max(-0.08, Math.min(0.08, (c.speed - before) / dt * 0.004)) - c.pitch) * Math.min(1, dt * 4);
    }
    // The camera swings back behind the car (unless you looked around in the last second).
    if (g.time - (g.lastLook || -9) > 1) {
      let d = c.yaw - player.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      player.yaw += d * Math.min(1, dt * 3);
      player.pitch += (-0.18 - player.pitch) * Math.min(1, dt * 2);
    }
    player.pos.copy(c.pos);
    world.follow(c.pos);
    base.place(c, g.time);
  }
  function updateShip(dt) {                            // flying, with you inside
    const k = g.input.keys;
    const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), u = (k.Space ? 1 : 0) - (k.KeyC || k.ControlLeft ? 1 : 0);
    const cp = Math.cos(player.pitch);
    const look = new THREE.Vector3(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const boost = (k.ShiftLeft || k.ShiftRight) && f > 0;
    const want = look.multiplyScalar(f * (f > 0 ? (boost ? SH.boost : SH.speed) : SH.speed * 0.5))
      .addScaledVector(right, s * SH.speed * 0.6).add(new THREE.Vector3(0, u * SH.climb, 0));
    ship.vel.lerp(want, Math.min(1, dt * 2.2));
    ship.pos.addScaledVector(ship.vel, dt);
    const floor = inWater(ship.pos.x, ship.pos.z) ? heightAt(ship.pos.x, ship.pos.z) + 0.5 : standAt(ship.pos.x, ship.pos.z) + SH.minHeight;   // (over water you can fly right down into it)
    if (ship.pos.y < floor) { ship.pos.y = floor; if (ship.vel.y < 0) ship.vel.y = 0; }
    if (shipInWater()) return;
    // Fly high enough and keep going up: you leave the planet and come out in space (Space Mode).
    if (ship.pos.y > SH.maxHeight * 0.75 && ship.vel.y > 0 && !g.leaveHint) { g.leaveHint = true; hooks.banner("FLY UP TO THE BARRIER TO LEAVE " + PLANET.name.toUpperCase()); }
    if (ship.pos.y < SH.maxHeight * 0.6) g.leaveHint = false;
    if (g.leaving) { ship.vel.y = Math.max(ship.vel.y, SH.climb * 2); }
    else if (ship.pos.y >= SH.maxHeight) {                          // you hit the up barrier: out to space
      g.leaving = true; hooks.sound("shipEnter"); if (hooks.leavePlanet) hooks.leavePlanet();
    }
    pushOut(ship.pos, SH.radius * 0.8);
    // The ship turns to where you look, and leans into turns.
    let turn = player.yaw - ship.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    ship.yaw += turn * Math.min(1, dt * 4);
    ship.pitch += (player.pitch * 0.8 - ship.pitch) * Math.min(1, dt * 4);
    ship.roll += ((-turn * 1.2 - s * 0.35) - ship.roll) * Math.min(1, dt * 5);
    ship.roll = Math.max(-0.9, Math.min(0.9, ship.roll));
    ship.gear = Math.max(0, ship.gear - dt * 2);
    ship.throttle = Math.min(1.4, ship.vel.length() / SH.speed);
    player.pos.copy(ship.pos);                         // robots aim at you in the ship
    world.follow(ship.pos);
    // Its two lasers fire one after the other.
    ship.fireTimer -= dt;
    if (g.input.fire && ship.fireTimer <= 0) {
      ship.fireTimer = SH.every;
      ship.model.root.updateMatrixWorld(true);
      ship.side = (ship.side + 1) % ship.model.muzzles.length;
      const from = worldPoint(ship.model.muzzles[ship.side]);
      const dir = camera.getWorldDirection(new THREE.Vector3()).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(SH.spread * 2)).normalize();
      const shot = castShot(camera.position.clone(), dir, SH.range);
      tracer(from, shot.end, SH.color, 0.06);
      flashLight.position.copy(from); flashLight.color.set(SH.color); flashLight.intensity = 4;
      hooks.sound("shipLaser");
      if (shot.robot) { hurtRobot(shot.robot, SH.damage * (shot.crit ? SH.critical : 1), shot.crit, shot.end); burst(shot.end, 14, 0xffd080, 6, 1); }
      else if (shot.hit) burst(shot.end, 12, 0xffc080, 4, 2);
    }
    placeShip();
  }
  function updateEmptyShip(dt) {                       // without you: it lands, or waits to be rebuilt
    if (ship.broken > 0) {
      if ((ship.broken -= dt) <= 0) {
        ship.broken = 0; ship.health = SH.health; ship.pos.copy(pad); ship.vel.set(0, 0, 0);
        ship.pitch = ship.roll = 0; ship.gear = 1; ship.landed = true;
        ship.model.root.visible = true;
        hooks.banner("NEW SHIP READY AT THE PAD");
        placeShip();
      }
      return;
    }
    if (ship.landed) return;
    const ground = heightAt(ship.pos.x, ship.pos.z) + SH.landHeight;   // left over water, it sinks into it
    if (shipInWater()) return;
    ship.vel.multiplyScalar(Math.max(0, 1 - dt * 2.5));
    ship.pos.addScaledVector(ship.vel, dt);
    ship.pos.y += (ground - ship.pos.y) * Math.min(1, dt * 1.6);
    ship.pitch *= Math.max(0, 1 - dt * 3); ship.roll *= Math.max(0, 1 - dt * 3);
    ship.gear = Math.min(1, ship.gear + dt * 1.5);
    ship.throttle = 0;
    if (Math.abs(ship.pos.y - ground) < 0.03 && ship.vel.length() < 0.3) { ship.pos.y = ground; ship.landed = true; }
    placeShip();
  }
  function hurtShip(damage) {
    ship.health -= damage;
    hooks.hurt("shield");
    hooks.sound("shieldHit");
    if (ship.health > 0) return;
    // The ship breaks! You fall out.
    explosion(ship.pos.clone(), 2.5);
    explosion(ship.pos.clone().add(new THREE.Vector3(1.5, 0.5, 1)), 1.5);
    ship.model.root.visible = false;
    ship.broken = SH.respawn;
    player.inShip = false;
    player.model.root.visible = true;
    player.vel.set(0, 5, 0);
    player.onGround = false;
    hooks.banner("SHIP DESTROYED!");
  }
  g.hurtShip = hurtShip;              // (for testing)
  // A spaceship that goes into water blows up, and is gone for good (until you start again).
  function shipInWater() {
    const top = waterTop();
    if (top == null || ship.broken || !inWater(ship.pos.x, ship.pos.z) || ship.pos.y - 0.9 > top) return false;
    const at = ship.pos.clone().setY(top + 0.5);
    explosion(at, 3);
    explosion(at.clone().add(new THREE.Vector3(1.8, 0.6, -1.2)), 2);
    explosion(at.clone().add(new THREE.Vector3(-1.5, 0.3, 1.4)), 1.6);
    burst(at, 40, 0xdff4ff, 9, 1);                                     // a big splash
    hooks.sound("splash");
    ship.model.root.visible = false;
    ship.broken = Infinity;                                            // never rebuilt
    ship.health = 0;
    if (player.inShip) {                                               // you are thrown into the water
      player.inShip = false;
      player.model.root.visible = true;
      player.pos.copy(ship.pos).setY(standAt(ship.pos.x, ship.pos.z));
      player.vel.set(0, 0, 0);
      hurtPlayer(25);
    }
    hooks.banner("SHIP LOST IN THE WATER!");
    return true;
  }

  // ---- Looking around and the camera ----
  g.look = (dx, dy) => {
    const s = C.sensitivity * (1 - player.aimT * 0.45);
    if (dx || dy) g.lastLook = g.time;
    player.yaw -= dx * s;
    player.pitch = Math.max(-1.1, Math.min(0.95, player.pitch - dy * s));
  };
  // Views (V switches): on foot over the shoulder or first person; in the ship behind it, in the cockpit, or far behind.
  const FOOT_VIEWS = ["OVER THE SHOULDER", "FIRST PERSON"], SHIP_VIEWS = ["BEHIND THE SHIP", "COCKPIT", "FAR BEHIND"];
  g.views = { foot: 0, ship: 0 };
  g.switchView = () => {
    if (g.state !== "playing") return;
    if (player.inShip) { g.views.ship = (g.views.ship + 1) % SHIP_VIEWS.length; hooks.banner("VIEW: " + SHIP_VIEWS[g.views.ship]); }
    else { g.views.foot = (g.views.foot + 1) % FOOT_VIEWS.length; hooks.banner("VIEW: " + FOOT_VIEWS[g.views.foot]); }
    if (hooks.views) hooks.views(g.views);
  };
  function updateCamera(dt) {
    if (g.shopView === "ship") {                                 // the shop's ships: a slow turn around your spaceship
      const a = 0.5 + g.time * 0.35, p = ship.pos, right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      ship.model.root.visible = true;
      camera.fov = 40; camera.updateProjectionMatrix();
      camera.position.set(p.x + Math.sin(a) * 15, p.y + 4.5, p.z + Math.cos(a) * 15);
      camera.lookAt(p.clone().addScaledVector(right, 3.2));          // (so the ship is on the left, next to the shop)
      return;
    }
    if (g.shopView) {                                            // the shop: a close look at your ranger
      const p = player.pos, m = player.model;
      m.root.visible = true; m.root.rotation.x = 0;
      m.root.position.copy(p);
      m.root.rotation.y = Math.PI + Math.sin(g.time * 0.5) * 0.6;
      animateRanger(m, g.time, 0, false, 0);
      camera.fov = 40; camera.updateProjectionMatrix();
      camera.position.set(p.x + 0.4, p.y + 1.45, p.z + 3.6);
      camera.lookAt(p.x + 0.75, p.y + 1.0, p.z);          // (so you stand on the left, next to the shop)
      return;
    }
    if (g.state === "menu") {                                     // a slow flight around the planet behind the menu
      const a = g.time * 0.05;
      if (camera.fov !== C.fov) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
      camera.position.set(Math.cos(a) * 40, standAt(Math.cos(a) * 40, Math.sin(a) * 40) + 9, Math.sin(a) * 40);
      camera.lookAt(0, 3, 0);
      return;
    }
    if (g.flight) {                                               // on a flight: the camera follows the airplane (move the mouse to look around it)
      const p = g.flight.pos, d = 46, cp = Math.cos(player.pitch);
      if (camera.fov !== C.fov) { camera.fov = C.fov; camera.updateProjectionMatrix(); }
      camera.position.set(p.x + Math.sin(player.yaw) * cp * d, p.y + 6 - Math.sin(player.pitch) * d, p.z + Math.cos(player.yaw) * cp * d);
      camera.position.y = Math.max(camera.position.y, standAt(camera.position.x, camera.position.z) + 2);
      camera.lookAt(p.x, p.y + 3.5, p.z);
      return;
    }
    player.aimT += ((g.input.aim && g.state === "playing" ? 1 : 0) - player.aimT) * Math.min(1, dt * 12);
    const fly = player.inShip, drive = player.inCar, trainCam = drive && drive.kind === "train";
    const room = base && !fly && !drive ? base.roomAt(player.pos) : null;
    const dist = drive ? (drive.kind === "train" ? 26 : 8) : fly ? THREE.MathUtils.lerp(SH.camDistance, SH.aimDistance, player.aimT) : THREE.MathUtils.lerp(C.distance, C.aimDistance, player.aimT);
    camera.fov = THREE.MathUtils.lerp(C.fov, fly ? SH.aimFov : GUNS[g.gun().type].aimFov || C.aimFov, player.aimT) + (fly ? ship.throttle * 6 : 0);
    camera.updateProjectionMatrix();
    const cp = Math.cos(player.pitch), dir = tmp.set(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
    const right = tmp2.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const target = drive ? drive.pos.clone().add(new THREE.Vector3(0, 2.0, 0)) : fly ? ship.pos.clone().add(new THREE.Vector3(0, 2.6, 0))
      : player.pos.clone().add(new THREE.Vector3(0, C.height - (player.dipS || 0) * 0.12, 0)).addScaledVector(right, C.side * (1 - player.aimT * 0.3));
    // The camera follows smoothly: sideways it stays locked on, up and down it eases (no jolts on steps and landings).
    if (!g.camPivot || g.camPivot.distanceTo(target) > 6) g.camPivot = target.clone();
    const cpv = g.camPivot;
    cpv.x = target.x; cpv.z = target.z;
    cpv.y += (target.y - cpv.y) * Math.min(1, dt * (fly ? 20 : 12));
    const pivot = cpv.clone();
    const firstP = !fly && g.views.foot === 1 && g.state !== "over", cockpit = fly && g.views.ship === 1;
    if (player.health > 0 && !fly) player.model.root.visible = !firstP && !drive;
    if (!ship.broken) ship.model.root.visible = !cockpit;
    if (hooks.cockpit) hooks.cockpit(cockpit && g.state === "playing");
    if (firstP) {                                                    // from your own eyes
      const eye = player.pos.clone().add(new THREE.Vector3(0, 1.62 + player.model.body.position.y * 0.6, 0));
      if (player.swimming) eye.y = Math.max(eye.y - 1.1, waterTop() + 0.25);
      pivot.copy(eye);
      camera.position.copy(eye);
    } else if (cockpit) {                                            // in the pilot's seat
      const seat = new THREE.Vector3(0, 0.75, -0.6).applyEuler(new THREE.Euler(ship.pitch, ship.yaw, ship.roll)).add(ship.pos);
      pivot.copy(seat);
      camera.position.copy(seat);
    } else if (trainCam) {                                           // in the subway: from the driver's seat at the front
      pivot.copy(drive.pos);
      camera.position.copy(drive.pos);
    } else camera.position.copy(pivot).addScaledVector(dir, fly && g.views.ship === 2 ? -dist * 2.2 : -dist);
    if (room) {                                                      // inside (a lobby or a subway station): the camera stays in the room
      const v = room.view;
      camera.position.x = Math.min(v[1], Math.max(v[0], camera.position.x));
      camera.position.y = Math.min(v[3], Math.max(v[2], camera.position.y));
      camera.position.z = Math.min(v[5], Math.max(v[4], camera.position.z));
    }
    if (base && !firstP && !cockpit && !room && !trainCam) {                               // in BASE: never inside a building (the camera comes closer instead)
      const from = pivot.clone(), step = camera.position.clone().sub(from).divideScalar(16);
      for (let i = 1; i <= 16; i++) {
        tmp2.copy(from).addScaledVector(step, i);
        if (base.boxesAt(tmp2.x, tmp2.z).some((o) => tmp2.y < o.top + 0.5 && Math.abs(tmp2.x - o.x) < o.hx + 0.4 && Math.abs(tmp2.z - o.z) < o.hz + 0.4)) {
          camera.position.copy(from).addScaledVector(step, i - 1); break;
        }
      }
    }
    let floor = room || trainCam ? -Infinity : standAt(camera.position.x, camera.position.z) + 0.35;
    if (!room && !trainCam && inWater(camera.position.x, camera.position.z)) floor = Math.max(floor, waterTop() + 0.4);   // never under the water
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(pivot.addScaledVector(dir, 30));
    booms.shakeCamera(camera);                                       // explosions shake the camera
    g.updateBarrier(dt);
  }

  // ---- One step of time ----
  // The elevator (and the stairs to the subway): the screen goes dark, the floors count up or down, and you come out at the other end.
  function startLift(act) {
    const lift = act.kind === "liftUp" || act.kind === "liftDown";
    g.lift = { act, t: 0, dur: lift ? 2.6 : 1.2, moved: false };
    player.vel.set(0, 0, 0);
    hooks.sound(lift ? "pickup" : "jump");
  }
  function updateLift(dt) {
    const L = g.lift, a = L.act, k = Math.min(1, L.t / L.dur);
    L.t += dt;
    const f = a.kind === "liftUp" ? 1 + Math.floor(k * (a.floors - 1)) : a.kind === "liftDown" ? a.floors - Math.floor(k * (a.floors - 1)) : 0;
    hooks.fade(a.kind === "liftUp" ? (k >= 1 ? "ROOF" : "\u25B2 " + f) : a.kind === "liftDown" ? (k >= 1 ? "LOBBY" : "\u25BC " + f) : a.kind === "subDown" ? "\u25BC SUBWAY" : a.kind === "jailDown" ? "\u25BC JAIL" : "\u25B2 STREET");
    if (L.t >= L.dur && !L.moved) {
      L.moved = true;
      player.pos.copy(a.to); player.vel.set(0, 0, 0); player.onGround = true;
      player.yaw = a.yaw; player.pitch = -0.08;
      g.camPivot = null;
      if (a.kind === "subDown") hooks.banner(a.name.toUpperCase());
      if (a.kind === "jailDown") hooks.banner("BASE POLICE JAIL: " + g.jailed.length + (g.jailed.length === 1 ? " ROBOT" : " ROBOTS") + " LOCKED UP");
      if (a.kind === "liftUp") hooks.banner("ROOFTOP: FLYING CARS");
    }
    if (L.t >= L.dur + 0.35) { g.lift = null; hooks.fade(null); }
    player.model.root.position.copy(player.pos);
    world.follow(player.pos);
  }
  function updatePlayer(dt) {
    if (g.flight) { g.sheltered = true; updateFlight(dt); return; }
    if (g.flightMenu && !nearCheckin()) closeFlights();
    g.sheltered = !!(base && (g.lift || base.roomAt(player.pos) || (player.inCar && player.inCar.kind === "train")));
    if (g.lift) { updateLift(dt); hooks.prompt(null); return; }
    if (player.inShip) { updateShip(dt); hooks.prompt("flying"); return; }
    if (player.inCar) {
      updateCar(dt);
      const c = player.inCar;                          // (a taxi lets you out when it arrives)
      if (c) { hooks.prompt(c.kind === "taxi" ? (c.ride ? "taxiride" : "taxiwait") : { car: "driving", flyer: "flyingcar", boat: "boating", train: "trainride" }[c.kind]); return; }
    }
    const k = g.input.keys, f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const wish = fwd.multiplyScalar(f).addScaledVector(right, s);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar((k.ShiftLeft || k.ShiftRight) && f > 0 && !g.input.aim ? P.sprint : P.walk * (g.input.aim ? 0.6 : 1));
    const top = waterTop(), swim = inWater(player.pos.x, player.pos.z) && player.pos.y < top + 0.3;   // in water, you swim
    if (swim) wish.multiplyScalar(0.65);                                // swimming is slower
    if (swim !== !!player.swimming) {                                   // jumping in or climbing out
      player.swimming = swim;
      if (swim) { hooks.sound("splash"); burst(player.pos.clone().setY(top), 16, 0xdff4ff, 4, 1); }
    }
    const grip = Math.min(1, dt * (player.onGround ? 12 : 2.5));
    player.vel.x += (wish.x - player.vel.x) * grip;
    player.vel.z += (wish.z - player.vel.z) * grip;
    if (k.Space && player.onGround && !swim) { player.vel.y = P.jump; player.onGround = false; hooks.sound("jump"); }
    player.vel.y -= P.gravity * (PLANET.gravity || 1) * dt;          // low gravity on some planets: you jump higher
    player.pos.addScaledVector(player.vel, dt);
    pushOut(player.pos, P.radius);
    if (base) for (const c of [...cars, ...base.traffic]) {        // you can't walk through the space cars
      const dx = player.pos.x - c.pos.x, dz = player.pos.z - c.pos.z, d = Math.hypot(dx, dz), min = 1.5 + P.radius;
      if (d < min && d > 0.001 && player.pos.y < c.pos.y + 1) { player.pos.x = c.pos.x + dx / d * min; player.pos.z = c.pos.z + dz / d * min; }
    }
    const room = base && base.roomAt(player.pos);
    if (room && room.walk) {                                        // on a subway platform: you can't walk onto the track
      const w = room.walk;
      player.pos.x = Math.min(w[1], Math.max(w[0], player.pos.x)); player.pos.z = Math.min(w[3], Math.max(w[2], player.pos.z));
    }
    const ground = room && room.under ? room.y0 : base ? Math.max(standAt(player.pos.x, player.pos.z), base.roofAt(player.pos.x, player.pos.z, player.pos.y)) : standAt(player.pos.x, player.pos.z);
    if (player.pos.y <= ground || (player.onGround && player.vel.y <= 0 && player.pos.y - ground < 0.45)) {
      if (!player.onGround && player.vel.y < -12) hooks.sound("land");
      player.pos.y = ground; player.vel.y = 0; player.onGround = true;
    } else player.onGround = false;
    // Lava burns: standing in it hurts a little every half second.
    if (PLANET.lakeType === "lava" && player.onGround && ground <= PLANET.lake + 0.05 && (g.burn = (g.burn || 0) - dt) <= 0) {
      g.burn = 0.5;
      hurtPlayer(6);
      burst(player.pos.clone().setY(player.pos.y + 0.3), 10, 0xff7a2a, 3, 2);
    }
    const m = player.model;
    m.root.position.copy(player.pos);
    m.root.rotation.y = player.yaw;
    // Smooth, natural movement: speed, direction, lean, turning and landing all ease in and out.
    const sp = Math.hypot(player.vel.x, player.vel.z), runNow = Math.min(1, sp / P.sprint);
    const ease = (a, b, rate) => a + (b - a) * Math.min(1, dt * rate);
    const fwdV = -Math.sin(player.yaw) * player.vel.x - Math.cos(player.yaw) * player.vel.z;
    const sideV = Math.cos(player.yaw) * player.vel.x - Math.sin(player.yaw) * player.vel.z;
    player.runS = ease(player.runS || 0, runNow, 8);
    const run = player.runS;
    if (sp > 0.5) {                                                   // which way the legs walk, eased (no snapping)
      const want = Math.atan2(sideV, fwdV), cur = player.strafeS || 0;
      player.strafeS = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * Math.min(1, dt * 10);
    }
    const accel = dt > 0 ? (fwdV - (player.lastFwd ?? fwdV)) / dt : 0;
    player.lastFwd = fwdV;
    player.leanS = ease(player.leanS || 0, THREE.MathUtils.clamp(accel * 0.012, -0.12, 0.12) + runNow * 0.06, 6);
    const yawRate = dt > 0 ? Math.atan2(Math.sin(player.yaw - (player.lastYaw ?? player.yaw)), Math.cos(player.yaw - (player.lastYaw ?? player.yaw))) / dt : 0;
    player.lastYaw = player.yaw;
    player.bankS = ease(player.bankS || 0, THREE.MathUtils.clamp(-yawRate * 0.02 * run, -0.15, 0.15), 6);
    const airNow = !player.onGround && !swim;
    if (player.wasAir && !airNow && !swim) player.dipS = Math.min(1, Math.max(player.dipS || 0, player.fallV / 22));   // landing: knees bend
    if (airNow) player.fallV = Math.max(0, -player.vel.y);
    player.wasAir = airNow;
    player.dipS = Math.max(0, (player.dipS || 0) - dt * 3.2);
    player.airS = ease(player.airS || 0, airNow ? 1 : 0, airNow ? 7 : 14);
    player.walk += dt * (0.4 + run);
    const dipCurve = Math.sin(Math.min(1, player.dipS) * Math.PI * 0.5);
    animateRanger(m, player.walk * 1.4, run, airNow, player.pitch,
      { strafe: player.strafeS || 0, lean: player.leanS, bank: player.bankS, dip: dipCurve, airT: player.airS });
    m.root.rotation.order = "YXZ";
    if (swim) {                                       // lying in the water, kicking your legs, gun held up in front
      const kick = g.time * (5 + run * 7);
      m.root.rotation.x = -1.3;
      m.root.position.y = top - 0.3 + Math.sin(g.time * 2.2) * 0.05;
      m.root.position.addScaledVector(new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), -0.75);
      m.body.position.y = 0;
      m.legs[0].rotation.x = Math.sin(kick) * 0.45; m.legs[1].rotation.x = -Math.sin(kick) * 0.45;
      m.knees[0].rotation.x = -0.2 - Math.max(0, Math.sin(kick + 1)) * 0.5;
      m.knees[1].rotation.x = -0.2 - Math.max(0, -Math.sin(kick + 1)) * 0.5;
      m.chest.rotation.x = 0.6 + player.pitch * 0.5;
      m.head.rotation.x = 0.2;
      if ((player.ripple = (player.ripple || 0) - dt) <= 0) {              // little ripples around you
        player.ripple = 0.35 - run * 0.2;
        burst(player.pos.clone().setY(top + 0.05), 3 + Math.round(run * 4), 0xe8f8ff, 1.5, 1);
      }
    } else m.root.rotation.x = 0;
    world.follow(player.pos);
    // The gun in your hands.
    const slot = g.gun(), gun = GUNS[slot.type];
    player.fireTimer -= dt;
    if (player.reloading > 0 && (player.reloading -= dt) <= 0) slot.ammo = gun.magazine;
    if (!g.input.fire) player.triggerUsed = false;
    if (g.input.fire && (gun.auto || !player.triggerUsed) && player.fireTimer <= 0 && slot.ammo > 0 && player.reloading <= 0) fire();
    // Guns on the ground nearby.
    const near = nearestGun();
    const act = base && !nearCar() && base.actionAt(player.pos);
    hooks.prompt(g.flightMenu ? "flightmenu" : nearCheckin() ? "checkin" : near ? near.type : nearShip() ? "ship" : nearCar() ? nearCar().kind : act ? act.kind : base && base.atStation(player.pos) ? "trainwait" : null);
    // Pickups.
    for (const d of [...g.drops]) {
      if (d.m.position.distanceTo(tmp.copy(player.pos).setY(player.pos.y + 0.8)) < 1.7) {
        const amount = CFG.drops.amount;
        if (d.kind === "health") player.health = Math.min(P.health, player.health + amount);
        else player.shield = Math.min(P.shield, player.shield + amount);
        hooks.number(d.m.position, "+" + amount, d.kind);
        hooks.sound("pickup");
        scene.remove(d.m);
        g.drops.splice(g.drops.indexOf(d), 1);
      }
    }
  }
  function winLevel() {
    if (g.state !== "playing" || player.health <= 0) return;
    g.state = "won";
    hooks.banner("LEVEL COMPLETE!");
    hooks.levelComplete();
  }
  // ---- Robot invasions (BASE): now and then a group of robots attacks. Citizens come out of the buildings to help you. ----
  const INV = g.invasion = PLANET.invasions ? { timer: 90, n: 0, active: false } : null;
  g.helpers = [];
  const SKINS = Object.keys(CFG.skins), HELPER_GUNS = ["pulse", "storm", "scatter"];
  function startInvasion() {
    INV.n++; INV.active = true;
    g.toSpawn = Math.min(16, 5 + INV.n * 2); g.spawned = 0; g.spawnTimer = 2.5;
    INV.boss = INV.n % 3 === 0;
    hooks.banner("ROBOT INVASION!");
    hooks.sound("siren");
    setTimeout(() => g.state === "playing" && hooks.banner("CITIZENS ARE COMING TO HELP!"), 2600);
    spawnHelpers(2 + Math.min(3, INV.n));
    INV.policeIn = 1.5;                                  // the police come too
  }
  g.startInvasion = () => { if (INV && !INV.active) startInvasion(); };   // (for testing)
  function updateInvasion(dt) {
    if (!INV) return;
    if (!INV.active) {
      if (g.jailed.length >= 3 && !g.flight && (INV.breakIn = (INV.breakIn ?? 120 + rand() * 90) - dt) <= 0 && !player.inCar) { startBreak(); return; }   // a prison break!
      if ((INV.timer -= dt) <= 0 && !player.inCar && !g.flight) startInvasion();
      return;
    }
    if (INV.escape && INV.escape.length && (INV.escapeT -= dt) <= 0) { INV.escapeT = 0.7; escapeCell(INV.escape.shift()); }
    if (INV.policeIn > 0 && (INV.policeIn -= dt) <= 0) spawnPolice(3 + Math.min(2, INV.n - 1));
    if (g.toSpawn > 0 && (g.spawnTimer -= dt) <= 0) {
      g.spawnTimer = INV.isBreak ? 3 : 0.7; g.toSpawn--;
      const n = g.spawned++;
      spawnRobot(INV.boss && n === 0 ? PLANET.bosses.normal : INV.n >= 2 && n % 3 === 2 ? "drone" : "walker");
    }
    for (const r of g.robots) {                            // a robot that got lost far away comes back closer
      if (r.isBoss || r.runner || r.fleeT > 0 || Math.hypot(r.pos.x - player.pos.x, r.pos.z - player.pos.z) < 130) continue;
      for (let k = 0; k < 20; k++) {
        const a = rand() * Math.PI * 2, x = player.pos.x + Math.cos(a) * 50, z = player.pos.z + Math.sin(a) * 50;
        if (!inWater(x, z) && !hitsObstacle(new THREE.Vector3(x, standAt(x, z) + 1, z))) { r.pos.set(x, standAt(x, z) + (r.def.hover || 0), z); break; }
      }
    }
    if (!g.robots.length && g.toSpawn === 0 && !(INV.escape && INV.escape.length)) {
      INV.active = false; INV.timer = Math.max(INV.timer, 150 + rand() * 60);
      hooks.banner(INV.isBreak ? "PRISON BREAK STOPPED!" : "INVASION DEFEATED!"); hooks.sound("clear");
      INV.isBreak = false;
      g.invWon = INV.n;                                    // (the citizens cheer)
      hooks.coins(Math.round(CFG.coins.level / 2));
    }
  }
  // ---- Citizens: rangers in different colors who live in BASE. They walk around the city, say hello now and then,
  // and fight with you in an invasion (more come out of the buildings). They can't shoot through walls. ----
  const tmpL = new THREE.Vector3();
  function clearLine(a, b) {                              // nothing solid between these two points? (buildings, towers, the bridge)
    if (!base) return true;
    const n = Math.ceil(a.distanceTo(b) / 1.5);
    for (let i = 1; i < n; i++) {
      tmpL.lerpVectors(a, b, i / n);
      for (const o of base.boxesAt(tmpL.x, tmpL.z)) if (tmpL.y < o.top && Math.abs(tmpL.x - o.x) < o.hx && Math.abs(tmpL.z - o.z) < o.hz) return false;
    }
    return true;
  }
  // The way to go when a building is in the way: along the streets (every 80 m), like a person would.
  function streetStep(h, goal) {
    const R = 80, X = Math.round(h.pos.x / R) * R, Z = Math.round(h.pos.z / R) * R, gX = Math.round(goal.x / R) * R, gZ = Math.round(goal.z / R) * R;
    const onX = Math.abs(h.pos.x - X) < 4, onZ = Math.abs(h.pos.z - Z) < 4;
    if (!onX && !onZ) return Math.abs(h.pos.x - X) < Math.abs(h.pos.z - Z) ? tmpL.set(X, 0, h.pos.z) : tmpL.set(h.pos.x, 0, Z);   // to the nearest street
    if (onX && onZ) {                                     // at a crossing: down the street that goes the most toward the goal
      if (X === gX && Z === gZ) return goal;
      return Math.abs(gX - X) > Math.abs(gZ - Z) ? tmpL.set(X + Math.sign(gX - X) * R, 0, Z) : tmpL.set(X, 0, Z + Math.sign(gZ - Z) * R);
    }
    // Along a street: straight on if it's the goal's street, or else to the next crossing on the way.
    if (onX) { const sg = Math.sign(goal.z - h.pos.z) || 1; let nz = Z; if ((nz - h.pos.z) * sg < 0.5) nz += sg * R; return X === gX ? tmpL.set(X, 0, goal.z) : tmpL.set(X, 0, nz); }
    const sg = Math.sign(goal.x - h.pos.x) || 1; let nx = X; if ((nx - h.pos.x) * sg < 0.5) nx += sg * R;
    return Z === gZ ? tmpL.set(goal.x, 0, Z) : tmpL.set(nx, 0, Z);
  }
  // Speech bubbles over their heads.
  const bubbleTex = {};
  function bubble(h, text) {
    if (!bubbleTex[text]) {
      const c = document.createElement("canvas"), x = c.getContext("2d");
      x.font = "bold 30px sans-serif";
      const w = Math.ceil(x.measureText(text).width) + 44; c.width = w; c.height = 84;
      x.font = "bold 30px sans-serif";
      x.fillStyle = "#ffffff"; x.strokeStyle = "#1a2030"; x.lineWidth = 4;
      x.beginPath(); x.roundRect(3, 3, w - 6, 58, 18); x.moveTo(w / 2 - 12, 60); x.lineTo(w / 2, 80); x.lineTo(w / 2 + 12, 60); x.fill(); x.stroke();
      x.fillStyle = "#ffffff"; x.fillRect(w / 2 - 10, 56, 20, 5);
      x.fillStyle = "#1a2030"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, 33);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      bubbleTex[text] = { t, w };
    }
    if (!h.bubble) { h.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ toneMapped: false, depthTest: true })); h.bubble.center.set(0.5, 0); scene.add(h.bubble); }
    const B = bubbleTex[text];
    h.bubble.material.map = B.t; h.bubble.material.needsUpdate = true;
    h.bubble.scale.set(B.w / 84 * 0.75, 0.75, 1);
    h.bubble.visible = true; h.talk = 3.5; h.saidAt = g.time;
  }
  const SAY = {
    hello: ["Hi there!", "Hey, ranger!", "Nice day in BASE!", "Have you tried the subway?", "The view from the rooftops is amazing!", "Taxis go all over the city.",
            "Watch out for robot invasions!", "Love your suit!", "The boats are in the canal by the start.", "Have you been over the big bridge?",
            "There are flying cars on the roofs!", "Take the elevator to the top!", "Stay safe out there."],
    night: ["Beautiful night, isn't it?", "Look at all the city lights!", "Can't sleep either?", "The lighthouse looks great at night."],
    fight: ["I've got your back!", "Robots incoming!", "Let's do this!", "Over here!", "Cover me!", "For BASE!"],
    hit: ["Got one!", "Take that!", "Boom!", "Nice!", "Another one down!", "Ha!", "You're dead!", "Gotcha!", "Too easy!"],
    taunt: ["Ha!", "You're dead!", "Eat this!", "Too slow!", "Is that all you've got?", "Ha ha!", "Come get some!", "Bye bye, robot!"],
    police: ["GET OVER HERE, YOU PUNK!!!", "POLICE! FREEZE!", "Stop right there, robot!", "You're under arrest!", "Ha! Gotcha!", "You're dead, tin can!", "Backup has arrived!"],
    arrest: ["GET OVER HERE, YOU PUNK!!!", "GET OVER HERE, YOU PUNK!!!", "You're going to jail!", "You're under arrest!", "In the car, tin can!"],
    won: ["We did it!", "Great teamwork!", "That'll teach them!", "BASE is safe again!"]
  };
  const pick = (list) => list[Math.floor(rand() * list.length)];
  function talk(h, kind) { if (g.time - (h.saidAt || -99) > 5) bubble(h, pick(SAY[kind])); }
  function addCitizen(door, i, resident) {
    const model = makeRanger(), gun = HELPER_GUNS[i % HELPER_GUNS.length];
    setRangerSkin(model, SKINS[(i + 1) % SKINS.length]);
    setRangerGun(model, gun);
    scene.add(model.root);
    const h = { model, gun, pos: door.clone(), door: door.clone(), yaw: rand() * 6.28, fire: 0.5 + rand(), walk: 0, run: 0, home: 0, resident, wander: null, rest: rand() * 3, see: 0, clear: false, side: rand() < 0.5 ? 1 : -1 };
    g.helpers.push(h);
    return h;
  }
  // Doors of the buildings near you (where citizens come out).
  function doorsNear(min, max) {
    const seen = new Set(), doors = [];
    for (let dx = -max; dx <= max; dx += 25) for (let dz = -max; dz <= max; dz += 25) for (const o of base.boxesAt(player.pos.x + dx, player.pos.z + dz)) {
      if (seen.has(o) || o.top - CITY.top < 10 || o.hx < 4 || o.hz < 4) continue;      // (buildings only)
      seen.add(o);
      const px = player.pos.x - o.x, pz = player.pos.z - o.z;
      const door = Math.abs(px) / o.hx > Math.abs(pz) / o.hz ? new THREE.Vector3(o.x + Math.sign(px) * (o.hx + 1.2), 0, o.z) : new THREE.Vector3(o.x, 0, o.z + Math.sign(pz) * (o.hz + 1.2));
      const d = Math.hypot(door.x - player.pos.x, door.z - player.pos.z);
      if (d > min && d < max && !inWater(door.x, door.z) && !hitsObstacle(door.clone().setY(CITY.top + 1))) { door.y = standAt(door.x, door.z); doors.push([d, door]); }
    }
    return doors.sort((a, b) => a[0] - b[0]).map((d) => d[1]);
  }
  function spawnHelpers(n) {                             // more citizens come out of the doors to help
    if (!base) return;
    const doors = doorsNear(8, 110);
    for (let i = 0; i < n && i < doors.length; i++) {
      const h = addCitizen(doors[i], i, false);
      burst(doors[i].clone().setY(doors[i].y + 1.2), 14, 0xbfefff, 3, 1.5);          // the door opens: a flash of light
      if (i < 2) setTimeout(() => talk(h, "fight"), 600 + i * 900);
    }
    for (const h of g.helpers) if (h.resident && rand() < 0.4) talk(h, "fight");
  }
  // Citizens living around you: always about 10 of them nearby. Ones left far behind come out of a door near you instead.
  const CITIZENS = 10;
  function keepCitizens() {
    if (!base || player.pos.y < CITY.top - 4) return;
    const res = g.helpers.filter((h) => h.resident);
    const far = res.find((h) => Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z) > 220);
    if (res.length >= CITIZENS && !far) return;
    const doors = doorsNear(30, 150);
    if (!doors.length) return;
    const door = doors[Math.floor(rand() * doors.length)];
    if (far) { far.pos.copy(door); far.door.copy(door); far.wander = null; far.home = 0; }
    else addCitizen(door, res.length + 3, true);
  }
  function randomSpot(h) {                               // somewhere nearby to walk to (on the street, nothing in the way)
    for (let k = 0; k < 10; k++) {
      const a = rand() * Math.PI * 2, d = 10 + rand() * 30, x = h.pos.x + Math.cos(a) * d, z = h.pos.z + Math.sin(a) * d;
      const p = new THREE.Vector3(x, standAt(x, z), z);
      if (Math.abs(x) > CITY.half - 6 || Math.abs(z) > CITY.half - 6 || inWater(x, z) || heightAt(x, z) < CITY.top - 0.1 || hitsObstacle(tmp2.set(x, CITY.top + 1, z))) continue;
      if (clearLine(tmp2.copy(h.pos).setY(h.pos.y + 1.2), p.clone().setY(p.y + 1.2))) return p;
    }
    return null;
  }
  function updateHelpers(dt) {
    if (base && (g.citizenTimer = (g.citizenTimer || 0) - dt) <= 0) { g.citizenTimer = 1; keepCitizens(); }
    for (const h of [...g.helpers]) {
      let target = null, best = Infinity;
      for (const r of g.robots) { if (r.runner) continue; const d = r.pos.distanceTo(h.pos); if (d < best) { best = d; target = r; } }
      let goal = null, run = 0, aim = 0;
      const eye = tmp2.copy(h.pos).setY(h.pos.y + 1.4);
      if (target) {
        h.home = 0;
        if ((h.see -= dt) <= 0) {                         // can it see the robot? (checked a few times a second)
          h.see = 0.25 + rand() * 0.1;
          h.clear = best < 60 && clearLine(eye, target.pos.clone().setY(target.pos.y + (target.def.centerY ?? 1.4)));
        }
        if (h.clear && best < 40) {                       // in sight and close enough: shoot, stepping side to side like a player
          h.yaw = Math.atan2(-(target.pos.x - h.pos.x), -(target.pos.z - h.pos.z));
          aim = Math.atan2(target.pos.y + 1 - eye.y, best);
          if (rand() < dt * 0.4) h.side = -h.side;
          const sx = Math.cos(h.yaw) * h.side, sz = -Math.sin(h.yaw) * h.side, bx = h.pos.x, bz = h.pos.z;
          h.pos.x += sx * P.walk * 0.5 * dt; h.pos.z += sz * P.walk * 0.5 * dt;
          pushOut(h.pos, P.radius);
          if (Math.hypot(h.pos.x - bx, h.pos.z - bz) < P.walk * 0.1 * dt) h.side = -h.side;
          h.strafe = h.side;
          if (rand() < dt * 0.06) talk(h, "taunt");           // (just for fun)
          if ((h.fire -= dt) <= 0) {
            const G = GUNS[h.gun];
            h.fire = h.gun === "storm" ? 0.18 : h.gun === "scatter" ? 0.8 : 0.4;
            const from = h.pos.clone().add(new THREE.Vector3(-Math.sin(h.yaw) * 0.7, 1.35, -Math.cos(h.yaw) * 0.7));
            const to = target.pos.clone().setY(target.pos.y + (target.def.centerY ?? 1.4)).add(new THREE.Vector3((rand() - 0.5) * 0.8, (rand() - 0.5) * 0.6, (rand() - 0.5) * 0.8));
            tracer(from, to, G.color);
            target.health -= h.gun === "scatter" ? 8 : h.gun === "storm" ? 2.2 : 4;
            target.flash = 0.08; target.alert = true;
            burst(to, 4, G.color, 3, 1);
            if (target.health <= 0) { destroyRobot(target); if (rand() < 0.5) talk(h, "hit"); }
          }
        } else {                                          // can't see it (or too far): go there, around the buildings by the streets
          goal = h.clear || best < 12 ? target.pos : streetStep(h, target.pos).clone(); run = 1; h.strafe = 0;
        }
      } else if (INV && INV.active) {                     // the robots haven't come yet: gather near you
        if (h.pos.distanceTo(player.pos) > 7) { goal = clearLine(eye, tmp.copy(player.pos).setY(player.pos.y + 1.4)) ? player.pos : streetStep(h, player.pos).clone(); run = 1; }
      } else if (!h.resident) {                            // the robots are gone: back home through the door
        goal = h.door; run = 0.3;
        if ((h.home += dt) < dt * 1.5 && rand() < 0.5) talk(h, "won");
        if (h.pos.distanceTo(h.door) < 1.2 || h.home > 25) {
          burst(h.pos.clone().setY(h.pos.y + 1.2), 12, 0xbfefff, 3, 1.5);
          if (h.bubble) scene.remove(h.bubble);
          scene.remove(h.model.root); g.helpers.splice(g.helpers.indexOf(h), 1); continue;
        }
      } else {                                            // a peaceful day: stroll around, stop now and then, say hello when you come by
        if (g.invWon !== undefined && h.wonSaid !== g.invWon) { h.wonSaid = g.invWon; if (rand() < 0.5) talk(h, "won"); }
        if (h.wander) {
          goal = h.wander; run = 0.3;
          if (Math.hypot(h.wander.x - h.pos.x, h.wander.z - h.pos.z) < 1 || (h.stuck || 0) > 1.5) { h.wander = null; h.rest = 1 + rand() * 5; h.stuck = 0; }
        } else if ((h.rest -= dt) <= 0) { h.wander = randomSpot(h); h.rest = 2; }
        const pd = Math.hypot(player.pos.x - h.pos.x, player.pos.z - h.pos.z);
        if (pd < 6 && Math.abs(player.pos.y - h.pos.y) < 2 && !player.inCar && !player.inShip) {
          if (!h.wander) h.yaw += Math.atan2(Math.sin(Math.atan2(-(player.pos.x - h.pos.x), -(player.pos.z - h.pos.z)) - h.yaw), Math.cos(Math.atan2(-(player.pos.x - h.pos.x), -(player.pos.z - h.pos.z)) - h.yaw)) * Math.min(1, dt * 4);   // turns to look at you
          if (g.time - (h.saidAt || -99) > 25 && g.time - (g.lastTalk || -99) > 4) { g.lastTalk = g.time; talk(h, (world.night || 0) > 0.5 && rand() < 0.5 ? "night" : "hello"); }
        }
      }
      if (goal) {
        const dx = goal.x - h.pos.x, dz = goal.z - h.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.5) {
          let want = Math.atan2(-dx, -dz), turn = Math.atan2(Math.sin(want - h.yaw), Math.cos(want - h.yaw));
          h.yaw += turn * Math.min(1, dt * 8);                       // (turns smoothly, like a person)
          const sp = run > 0.5 ? P.sprint * 0.85 : P.walk * 0.55, bx = h.pos.x, bz = h.pos.z;
          h.pos.x += dx / d * sp * dt; h.pos.z += dz / d * sp * dt;
          pushOut(h.pos, P.radius);
          for (const o of g.helpers) if (o !== h) {               // (don't walk into each other)
            const ox = h.pos.x - o.pos.x, oz = h.pos.z - o.pos.z, od = Math.hypot(ox, oz);
            if (od < 1.1 && od > 0.01) { h.pos.x += ox / od * (1.1 - od) * 0.5; h.pos.z += oz / od * (1.1 - od) * 0.5; }
          }
          h.stuck = Math.hypot(h.pos.x - bx, h.pos.z - bz) < sp * dt * 0.3 ? (h.stuck || 0) + dt : Math.max(0, (h.stuck || 0) - dt);
        } else run = 0;
      }
      h.pos.y = standAt(h.pos.x, h.pos.z);
      h.run += (run - h.run) * Math.min(1, dt * 6);
      h.walk += dt * (0.4 + h.run + (h.strafe ? 0.4 : 0));
      h.aimS = (h.aimS || 0) + (aim - (h.aimS || 0)) * Math.min(1, dt * 6);
      const m = h.model;
      m.root.position.copy(h.pos); m.root.rotation.y = h.yaw;
      const near = Math.abs(h.pos.x - player.pos.x) < 400 && Math.abs(h.pos.z - player.pos.z) < 400;
      m.root.visible = near;
      if (near) animateRanger(m, h.walk * 1.4, Math.max(h.run, h.strafe ? 0.35 : 0), false, h.aimS, { strafe: h.strafe ? h.strafe * 1.4 : 0, lean: h.run * 0.06, bank: 0, dip: 0, airT: 0 });
      if (h.bubble) {                                    // the speech bubble floats over the head, then goes away
        h.bubble.position.set(h.pos.x, h.pos.y + 2.35, h.pos.z);
        h.talk -= dt;
        h.bubble.visible = h.talk > 0 && h.pos.distanceTo(player.pos) < 40;
      }
    }
  }
  // ---- Police cars: in an invasion they race in along the streets, chase the robots and shoot at them (lights flashing).
  // When it's over they drive off. ----
  g.police = [];
  const copRed = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 3 });
  const copBlue = new THREE.MeshStandardMaterial({ color: 0x2050ff, emissive: 0x1030ff, emissiveIntensity: 3 });
  const copSign = (() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 48;
    const x = c.getContext("2d");
    x.fillStyle = "#14203a"; x.fillRect(0, 0, 256, 48);
    x.fillStyle = "#fff"; x.font = "bold 36px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("POLICE", 128, 26);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.6 });
  })();
  function spawnPolice(n) {
    if (!base) return;
    const spots = [];                                     // street crossings 90 - 170 m away
    for (const X of CITY.roads) for (const Z of CITY.roads) {
      const d = Math.hypot(X - player.pos.x, Z - player.pos.z);
      if (d > 90 && d < 170 && heightAt(X, Z) >= CITY.top - 0.01) spots.push([X, Z]);
    }
    for (let i = 0; i < n && spots.length; i++) {
      const [x, z] = spots.splice(Math.floor(rand() * spots.length), 1)[0];
      const model = makeHoverCar(0xf2f4f6, "car");
      const bar = new THREE.Group(), red = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.32), copRed), blue = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.32), copBlue);
      red.position.x = -0.3; blue.position.x = 0.3; bar.add(red, blue); bar.position.set(0, 1.18, 0.15);
      for (const sx of [-1, 1]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28), copSign); sg.position.set(sx * 1.07, 0.5, 0.2); sg.rotation.y = sx * Math.PI / 2; model.body.add(sg); }
      model.body.add(bar);
      scene.add(model.root);
      g.police.push({ model, red, blue, pos: new THREE.Vector3(x, standAt(x, z) + 0.6, z), yaw: Math.atan2(-(player.pos.x - x), -(player.pos.z - z)), speed: 0, fire: 1, see: 0, clear: false, leave: 0, flash: rand() * 6 });
    }
    hooks.sound("police");
  }
  // Arrests: a police car pulls a beaten robot up into the car with a blue beam, drives it to the jail under the start square
  // and locks it in a cell (where it paces up and down). Big robots and bosses are too big to arrest.
  g.jailed = [];
  const copBeamGeo = new THREE.CylinderGeometry(0.6, 0.15, 1, 12, 1, true);
  copBeamGeo.translate(0, 0.5, 0); copBeamGeo.rotateX(Math.PI / 2);
  const copBeamMat = new THREE.MeshBasicMaterial({ color: 0x4a8aff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const canArrest = (r) => base && base.jail && !r.isBoss && !r.def.huge && !r.def.boss && !r.def.alien;
  function arrest(c, r) {
    g.robots.splice(g.robots.indexOf(r), 1);
    g.score += r.def.score; g.kills++;
    hooks.coins(CFG.coins[r.kind] || 0);
    for (const m of r.model.mats || []) m.emissive.setRGB(0, 0, 0);
    c.prisoner = r; c.beamT = 0; c.beamFrom = r.model.root.position.clone();
    if (!c.beam) { c.beam = new THREE.Mesh(copBeamGeo, copBeamMat); scene.add(c.beam); }
    c.beam.visible = true;
    if (rand() < 0.6 || g.time - (c.saidAt || -99) > 5) bubble(c, pick(SAY.arrest));
    hooks.sound("pickup");
  }
  function lockUp(r) {                                    // into the emptiest cell
    const J = base.jail, count = J.cells.map((cell) => g.jailed.filter((j) => j.cell === cell).length);
    const cell = J.cells[count.indexOf(Math.min(...count))];
    const root = r.model.root;
    root.visible = false; root.scale.setScalar(1);
    const j = { r, cell, x: cell.x + (rand() - 0.5) * cell.hw * 2, z: cell.z + (rand() - 0.5) * cell.hd * 2, tx: cell.x, tz: cell.z, yaw: Math.PI, step: 0, wait: rand() * 2 };
    g.jailed.push(j);
    if (g.jailed.length > 12) { const old = g.jailed.shift(); scene.remove(old.r.model.root); }   // (the oldest ones are taken away)
  }
  // Prison break: now and then (when there are 3 or more robots in the jail) they break out! The alarm goes off, they burst
  // out of the kiosk one by one shouting "FREEDOM!!!", and the police and the citizens come to catch them again.
  g.talkers = [];
  function startBreak() {
    INV.active = true; INV.isBreak = true; INV.breakIn = 200 + rand() * 150;
    INV.timer = Math.max(INV.timer, 60); INV.boss = false;
    INV.escape = g.jailed.splice(0); INV.escapeT = 1.2;
    g.toSpawn = 6 + Math.min(8, Math.ceil(INV.escape.length / 2)); g.spawned = 0; g.spawnTimer = 8;   // (a robot gang comes to help them get away)
    hooks.banner("PRISON BREAK!"); hooks.sound("siren");
    setTimeout(() => g.state === "playing" && INV.isBreak && hooks.banner("A ROBOT GANG IS COMING TO HELP THEM!"), 7000);
    spawnHelpers(2 + Math.min(3, INV.n));
    INV.policeIn = 2.5;
  }
  g.prisonBreak = () => { if (INV && !INV.active && g.jailed.length) startBreak(); };   // (for testing)
  // If you're in the jail, you see it: each robot blasts out through the bars of its cell and runs past you to the stairs,
  // shouting "FREEDOM!!!" (shoot them before they get away!). Otherwise they just come bursting out of the kiosk.
  function escapeCell(j) {
    const r = j.r, J = base.jail;
    if (base.roomAt(player.pos) !== J.room) { breakOut(r); return; }
    r.pos.set(j.x, J.floor + (r.def.hover || 0), j.z); r.yaw = j.yaw;
    r.health = r.def.health * 3.5; r.alert = true; r.flash = 0; r.pending = []; r.shootTimer = 9;
    const bx = Math.max(J.cells[0].x - 2, Math.min(J.cells[J.cells.length - 1].x + 2, j.x));
    r.runner = [{ x: bx, z: J.bars - 1.6 }, { x: J.exit.x + (rand() - 0.5) * 2, z: J.exit.z }];
    const root = r.model.root;
    root.visible = true; root.scale.setScalar(1); root.position.copy(r.pos);
    g.robots.push(r);
    explosion(new THREE.Vector3(bx, J.floor + 1.4, J.bars), 0.5);              // the bars burst open
    burst(new THREE.Vector3(bx, J.floor + 1.2, J.bars), 30, 0xffd080, 6, 2);
    bubble(r, "FREEDOM!!!"); r.talk = 4;
    if (!g.talkers.includes(r)) g.talkers.push(r);
  }
  function runJail(r, dt) {
    const wp = r.runner[0], dx = wp.x - r.pos.x, dz = wp.z - r.pos.z, d = Math.hypot(dx, dz), sp = r.def.speed * 1.3 * dt;
    if (d <= sp) {
      r.pos.x = wp.x; r.pos.z = wp.z; r.runner.shift();
      if (!r.runner.length) { r.runner = null; breakOut(r); return; }      // up the stairs and away!
    } else { r.pos.x += dx / d * sp; r.pos.z += dz / d * sp; }
    let t = Math.atan2(-dx, -dz) - r.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); r.yaw += t * Math.min(1, dt * 8);
    r.pos.y = base.jail.floor + (r.def.hover || 0);
    const root = r.model.root;
    root.position.copy(r.pos); root.rotation.set(0, r.yaw, 0);
    r.step += dt * 1.3;
    if (r.model.anim) r.model.anim(r.model, r.step, 1, g.time + r.seed);
    else if (r.kind === "drone") animateDrone(r.model, g.time + r.seed);
    else animateWalker(r.model, r.step, 1);
    if (r.flash > 0) r.flash -= dt;                       // (flashes when you hit it)
    const glow = Math.max(0, r.flash) * 6;
    for (const m of r.model.mats || []) m.emissive.setRGB(glow, glow * 0.9, glow * 0.8);
  }
  function breakOut(r) {                                  // up the stairs and out of the kiosk, free!
    const J = base.jail, x = J.ground.x + (rand() - 0.5) * 6, z = J.ground.z - 1 - rand() * 4;
    r.pos.set(x, standAt(x, z) + (r.def.hover || 0), z); r.yaw = 0;
    r.health = r.def.health * 3.5; r.alert = false; r.flash = 0; r.pending = []; r.shootTimer = 1.5 + rand() * r.def.shootEvery;
    const a = rand() * Math.PI * 2;                       // they scatter in all directions before they turn to fight (and they're tougher now)
    r.wander.set(x + Math.cos(a) * 160, 0, z + Math.sin(a) * 160); r.fleeT = 12 + rand() * 6;
    const root = r.model.root;
    root.visible = true; root.scale.setScalar(1); root.position.copy(r.pos);
    if (!g.robots.includes(r)) g.robots.push(r);
    burst(r.pos.clone().setY(r.pos.y + 1), 22, 0xffa040, 5, 2);
    hooks.sound("jump");
    bubble(r, "FREEDOM!!!"); r.talk = 4;
    if (!g.talkers.includes(r)) g.talkers.push(r);
  }
  function updateTalkers(dt) {                            // the escaped robots' speech bubbles
    for (const r of [...g.talkers]) {
      if (!g.robots.includes(r)) { if (r.bubble) { scene.remove(r.bubble); r.bubble = null; } g.talkers.splice(g.talkers.indexOf(r), 1); continue; }
      if (rand() < dt * 0.06 && g.time - r.saidAt > 6) bubble(r, "FREEDOM!!!");
      r.talk -= dt;
      r.bubble.position.set(r.pos.x, r.pos.y + (r.def.centerY ?? 1.5) * 2 + 0.4, r.pos.z);
      r.bubble.visible = r.talk > 0 && r.pos.distanceTo(player.pos) < 70;
    }
    if (base && base.jail) {                              // the kiosk's light flashes red and blue in a prison break
      const on = INV && INV.isBreak && Math.floor(g.time * 5) % 2 === 0;
      base.jail.lamp.material.emissive.setHex(on ? 0xff1010 : 0x1030ff); base.jail.lamp.material.color.setHex(on ? 0xff2020 : 0x2050ff);
    }
  }
  function updateJail(dt) {
    updateTalkers(dt);
    if (!g.jailed.length) return;
    const inside = base.roomAt(player.pos) === base.jail.room, y0 = base.jail.floor;
    for (const j of g.jailed) {
      const root = j.r.model.root, def = j.r.def;
      root.visible = inside;
      if (!inside) continue;
      const dx = j.tx - j.x, dz = j.tz - j.z, d = Math.hypot(dx, dz);
      let moving = 0;
      if (d < 0.3) { if ((j.wait -= dt) <= 0) { j.wait = 1 + rand() * 3; j.tx = j.cell.x + (rand() - 0.5) * j.cell.hw * 2; j.tz = j.cell.z + (rand() - 0.5) * j.cell.hd * 2; } }
      else {
        const sp = Math.min(d, def.speed * 0.4 * dt);
        j.x += dx / d * sp; j.z += dz / d * sp; moving = 1;
        let t = Math.atan2(-dx, -dz) - j.yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); j.yaw += t * Math.min(1, dt * 5);
      }
      j.step += dt * (0.6 + 0.4 * moving);
      root.position.set(j.x, y0 + (def.hover || 0), j.z);
      root.rotation.set(0, j.yaw, 0);
      if (j.r.model.anim) j.r.model.anim(j.r.model, j.step, moving, g.time + j.r.seed);
      else if (j.r.kind === "drone") animateDrone(j.r.model, g.time + j.r.seed);
      else animateWalker(j.r.model, j.step, moving);
    }
  }
  function updatePolice(dt) {
    for (const c of [...g.police]) {
      let target = null, best = Infinity;
      for (const r of g.robots) { if (r.runner) continue; const d = r.pos.distanceTo(c.pos); if (d < best) { best = d; target = r; } }
      let goal = null, want = 0;
      const P = c.prisoner;
      if (P && c.beamT < 1) {                              // pulling the robot up into the car with the beam
        c.beamT = Math.min(1, c.beamT + dt * 1.1);
        const k = c.beamT * c.beamT * (3 - 2 * c.beamT), root = P.model.root, top = tmp2.copy(c.pos).setY(c.pos.y + 1.3);
        root.position.lerpVectors(c.beamFrom, top, k);
        root.scale.setScalar(1 - 0.85 * k);
        root.rotation.y += dt * 9;
        c.beam.position.copy(top); c.beam.lookAt(root.position); c.beam.scale.set(1, 1, Math.max(0.1, top.distanceTo(root.position) + 0.5));
        if (c.beamT >= 1) { root.visible = false; c.beam.visible = false; }
      } else if (P) {                                      // off to the jail with it
        const J = base.jail, dd = Math.hypot(J.drop.x - c.pos.x, J.drop.z - c.pos.z);
        c.carry = (c.carry || 0) + dt;
        if (dd < 9 || (c.carry > 60 && c.pos.distanceTo(player.pos) > 100)) { lockUp(P); c.prisoner = null; c.carry = 0; if (rand() < 0.5) talk(c, "police"); }
        else {
          // (far from you and from the jail: it skips ahead, out of sight, to a street near the jail)
          if (dd > 200 && c.pos.distanceTo(player.pos) > 220) {
            const sx = Math.abs(player.pos.x - (J.drop.x + 200)) > Math.abs(player.pos.x - (J.drop.x - 200)) ? 1 : -1;
            const nx = J.drop.x + sx * 200;
            if (Math.hypot(player.pos.x - nx, player.pos.z - J.drop.z) > 120) { c.pos.set(nx, standAt(nx, J.drop.z) + 0.6, J.drop.z); c.yaw = sx > 0 ? Math.PI / 2 : -Math.PI / 2; }
          }
          goal = Math.abs(c.pos.z - J.drop.z) < 4 ? J.drop : streetStep(c, J.drop).clone(); want = dd < 30 ? 12 : 30;
        }
      } else if (target) {
        if ((c.see -= dt) <= 0) { c.see = 0.3; c.clear = best < 70 && clearLine(tmp2.copy(c.pos).setY(c.pos.y + 1.2), target.pos.clone().setY(target.pos.y + (target.def.centerY ?? 1.4))); }
        if (c.clear && best < 30) {                       // stop and shoot out of the window
          let d = Math.atan2(-(target.pos.x - c.pos.x), -(target.pos.z - c.pos.z)) - c.yaw;
          c.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 3);
          if ((c.fire -= dt) <= 0) {
            c.fire = 0.45;
            const from = c.pos.clone().setY(c.pos.y + 1.2), to = target.pos.clone().setY(target.pos.y + (target.def.centerY ?? 1.4)).add(new THREE.Vector3((rand() - 0.5), (rand() - 0.5) * 0.6, (rand() - 0.5)));
            tracer(from, to, rand() < 0.5 ? 0xff4040 : 0x4a7aff);
            burst(to, 4, 0xffffff, 3, 1);
            if (target.health <= Math.max(3, target.def.health * 0.5) && canArrest(target)) arrest(c, target);       // beaten: under arrest!
            else {
              target.health -= 3; target.flash = 0.08; target.alert = true;
              if (target.health <= 0) { destroyRobot(target); if (rand() < 0.6) talk(c, "police"); }
            }
          }
          if (rand() < dt * 0.08) talk(c, "police");
        } else { goal = c.clear || best < 14 ? target.pos : streetStep(c, target.pos).clone(); want = best < 40 ? 14 : 26; }
      } else if (INV && INV.active) {                     // waiting for the robots: drive up near you
        if (Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z) > 18) { goal = streetStep(c, player.pos).clone(); want = 20; }
      } else {                                            // it's over: drive away, then gone
        c.leave += dt;
        goal = tmp.set(c.pos.x - Math.sin(c.yaw) * 20, 0, c.pos.z - Math.cos(c.yaw) * 20); want = 24;
        if (c.leave > 12) { scene.remove(c.model.root); if (c.bubble) scene.remove(c.bubble); if (c.beam) scene.remove(c.beam); g.police.splice(g.police.indexOf(c), 1); continue; }
      }
      c.speed += (want - c.speed) * Math.min(1, dt * 1.5);
      if (goal) {
        const dx = goal.x - c.pos.x, dz = goal.z - c.pos.z, dist = Math.hypot(dx, dz);
        let d = Math.atan2(-dx, -dz) - c.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        c.yaw += d * Math.min(1, dt * 3.5);
        if (Math.abs(d) > 1.2) c.speed *= 1 - Math.min(1, dt * 3);      // (slows down to turn a corner)
        if (dist < 1) c.speed = Math.min(c.speed, dist * 4);
      }
      const bx = c.pos.x, bz = c.pos.z;
      c.pos.x -= Math.sin(c.yaw) * c.speed * dt; c.pos.z -= Math.cos(c.yaw) * c.speed * dt;
      pushOut(c.pos, 1.5);
      if (c.speed > 4 && Math.hypot(c.pos.x - bx, c.pos.z - bz) < c.speed * dt * 0.3) c.yaw += dt * 2;   // (bumped into something: turn away)
      c.pos.y = standAt(c.pos.x, c.pos.z) + 0.6;
      const m = c.model;
      m.root.position.set(c.pos.x, c.pos.y + Math.sin(g.time * 2.2 + c.flash) * 0.06, c.pos.z);
      m.root.rotation.set(0, c.yaw, 0);
      m.under.position.y = -0.55;
      c.flash += dt;
      const on = Math.floor(c.flash * 6) % 2 === 0;       // the lights flash red, blue, red, blue...
      c.red.visible = on; c.blue.visible = !on;
      if (c.bubble) { c.bubble.position.set(c.pos.x, c.pos.y + 2.2, c.pos.z); c.talk -= dt; c.bubble.visible = c.talk > 0 && c.pos.distanceTo(player.pos) < 50; }
    }
  }
  function updateWaves(dt) {
    if (PLANET.peaceful) { updateInvasion(dt); updateHelpers(dt); updatePolice(dt); updateJail(dt); return; }    // BASE: no waves, but robot invasions now and then
    if (g.wave >= CFG.waves.levelEnd && !g.robots.length && g.toSpawn === 0) { winLevel(); return; }   // there is no wave 11
    if (g.robots.length || g.toSpawn > 0) {
      if (g.toSpawn > 0 && (g.spawnTimer -= dt) <= 0) {        // the robots of a wave arrive one after another
        g.spawnTimer = 0.8;
        g.toSpawn--;
        const n = g.spawned++;
        const bossWave = g.wave % CFG.waves.bossEvery === 0;
        const B = PLANET.bosses, bossKind = B[g.wave] || (g.wave % 10 === 0 && B.tens) || B.normal;
        spawnRobot(bossWave && n === 0 ? bossKind : g.wave >= CFG.waves.dronesFrom && n % 3 === 2 ? "drone" : "walker");
      }
      return;
    }
    if ((g.waveTimer -= dt) > 0) return;
    g.wave++;
    g.toSpawn = Math.min(CFG.waves.most, CFG.waves.first + CFG.waves.more * (g.wave - 1));
    if (g.wave % CFG.waves.bossEvery === 0) g.toSpawn = Math.ceil(g.toSpawn / 2) + 1;   // the boss, with fewer helpers
    g.spawned = 0;
    g.spawnTimer = 0;
    hooks.banner("WAVE " + g.wave);
    hooks.sound("wave");
  }
  function updateEffects(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.v.y -= 12 * dt;
      s.p.addScaledVector(s.v, dt);
    }
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparks[i];
      if (!s) { sparkPos[i * 3 + 1] = -9999; continue; }
      sparkPos.set([s.p.x, s.p.y, s.p.z], i * 3);
      const f = Math.min(1, s.life / 0.3);
      sparkCol.set([s.c.r * f, s.c.g * f, s.c.b * f], i * 3);
    }
    sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.color.needsUpdate = true;
    sparkGeo.setDrawRange(0, sparks.length);            // only draw the sparks in use (unused ones made a big glowing blob on some computers)
    sparkPoints.visible = sparks.length > 0;
    for (const t of [...g.tracers]) {
      let done;
      if (t.moving) { t.s += t.speed * dt; placeTracer(t); done = t.s - t.streak >= t.len; }
      else { t.life -= dt; for (const m of t.parts) m.material.opacity = Math.max(0, t.life / t.max) * m.userData.op; done = t.life <= 0; }
      if (done) { for (const m of t.parts) { scene.remove(m); m.material.dispose(); } g.tracers.splice(g.tracers.indexOf(t), 1); }
    }
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 60);
    if (flashLight.intensity <= 0) muzzleFlash.visible = false;
    booms.update(dt);
    for (const p of [...g.pieces]) {
      p.life -= dt;
      p.v.y -= 20 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; p.m.rotation.z += p.spin.z * dt;
      const floor = standAt(p.m.position.x, p.m.position.z) + 0.08;
      if (p.m.position.y < floor) { p.m.position.y = floor; p.v.y *= -0.3; p.v.x *= 0.6; p.v.z *= 0.6; p.spin.multiplyScalar(0.6); }
      if (p.life < 0.6) p.m.scale.multiplyScalar(Math.max(0, 1 - dt * 4));
      if (p.life <= 0) { scene.remove(p.m); p.m.geometry.dispose(); g.pieces.splice(g.pieces.indexOf(p), 1); }
    }
    for (const b of [...g.bolts]) {
      b.life -= dt;
      if (b.gravity) b.v.y -= b.gravity * dt;
      if (b.homing && b.m.position.distanceTo(player.inShip ? ship.pos : player.pos) > 6) {     // turns toward you (but you can still dodge it up close)
        const speed = b.v.length();
        b.v.lerp(target().sub(b.m.position).setLength(speed), Math.min(1, b.homing * dt)).setLength(speed);
        b.m.lookAt(tmp2.copy(b.m.position).add(b.v));
      }
      b.m.position.addScaledVector(b.v, dt);
      if (b.spin) { b.m.rotation.x += b.spin * dt; b.m.rotation.z += b.spin * 0.6 * dt; }
      const p = b.m.position, body = tmp.copy(player.pos);
      const hitY = Math.min(Math.max(p.y, body.y + 0.2), body.y + 1.7);
      let gone = b.life <= 0, hit = false;
      if (player.inShip && p.distanceTo(ship.pos) < SH.radius + b.radius - 0.55) { hurtShip(b.damage); gone = hit = true; }
      else if (!player.inShip && player.health > 0 && Math.hypot(p.x - body.x, p.y - hitY, p.z - body.z) < b.radius) { hurtPlayer(b.damage); gone = hit = true; }
      else if (p.y < standAt(p.x, p.z) || hitsObstacle(p)) gone = true;
      if (gone && b.ice) { burst(p.clone(), 25, 0xcff2ff, 5, 2); hooks.sound("iceCrack", p); }
      else if (gone && b.leaves) { burst(p.clone(), 30, 0x4f9a2c, 5, 3); burst(p.clone(), 12, 0x7a5a3a, 4, 2); hooks.sound("treeCrash", p); }
      else if (gone && b.splash) {              // splashes: hurts you if you are close, even if it missed
        burst(p.clone(), 35, b.color, 7, 3); burst(p.clone(), 12, 0xffffff, 3, 1.5);
        hooks.sound("splash", p);
        const you = player.inShip ? ship.pos : tmp2.copy(player.pos).setY(player.pos.y + 1);
        if (!hit && player.health > 0 && p.distanceTo(you) < b.splash) { if (player.inShip) hurtShip(b.damage * 0.6); else hurtPlayer(b.damage * 0.6); }
      }
      else if (gone && b.life > 0) burst(p.clone(), 8, b.color || 0xff6040, 3, 1);
      if (gone) { scene.remove(b.m); g.bolts.splice(g.bolts.indexOf(b), 1); }
    }
    updateRockets(dt);
    updateBeams(dt);
    for (const c of [...g.collapses]) {                   // the giant station blowing up: explosions all over it, then it falls apart
      c.t += dt;
      const root = c.r.model.root, R = c.r.model.R;
      if ((c.next -= dt) <= 0 && c.t < 2.6) {
        c.next = 0.09;
        const d = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
        explosion(root.position.clone().addScaledVector(d, R * (0.8 + rand() * 0.3)), 3 + rand() * 2);
      }
      if (c.t > 2.2) { root.scale.setScalar(Math.max(0.01, 1 - (c.t - 2.2) * 1.6)); root.rotation.z += dt * 0.6; }
      if (c.t > 2.8 && !c.flashed) { c.flashed = true; explosion(root.position.clone(), 12); hooks.sound("bossDown"); }
      if (c.t > 3) { scene.remove(root); g.collapses.splice(g.collapses.indexOf(c), 1); }
    }
    for (const w of [...g.warps]) {                       // aliens warping away
      w.t += dt;
      w.m.scale.set(Math.max(0.01, 1 - w.t * 2.5), 1 + w.t * 3, Math.max(0.01, 1 - w.t * 2.5));
      w.m.rotation.y += dt * 12;
      if (w.t > 0.4) { scene.remove(w.m); g.warps.splice(g.warps.indexOf(w), 1); }
    }
    for (const d of [...g.guns]) {
      d.life -= dt;
      d.model.rotation.y += dt * 1.5;
      d.model.position.y = 0.6 + Math.sin(g.time * 2.5) * 0.1;
      if (d.life <= 0) removeGun(d);
    }
    for (const d of [...g.drops]) {
      d.life -= dt;
      d.m.rotation.y += dt * 2;
      d.m.position.y = d.base + Math.sin(g.time * 3) * 0.15;
      if (d.life <= 0) { scene.remove(d.m); g.drops.splice(g.drops.indexOf(d), 1); }
    }
  }

  g.update = (dt) => {
    g.time += dt;
    if (base && g.state !== "paused") base.update(dt, player.pos, player.inCar);
    if (world.country && g.state !== "paused") world.country.update(dt);
    if (g.state === "playing") {
      updatePlayer(dt);
      if (!player.inShip) updateEmptyShip(dt);
      updateWaves(dt);
      for (const r of [...g.robots]) updateRobot(r, dt);
    } else if (g.state === "over") {
      for (const r of [...g.robots]) updateRobot(r, dt);
    } else if (g.state === "won") {                     // you can still walk around while the fireworks go off
      updatePlayer(dt);
      if (!player.inShip) updateEmptyShip(dt);
    }
    if (g.state !== "paused") updateEffects(dt);
    updateCamera(dt);
  };
  // Starts a game with the guns you picked in the shop.
  g.start = (loadout) => {
    if (loadout && loadout.length) {
      player.slots = [0, 1, 2].map((i) => loadout[i] ? { type: loadout[i], ammo: GUNS[loadout[i]].magazine } : null);
      player.current = 0;
      setRangerGun(player.model, player.slots[0].type);
    }
    g.state = "playing";
    hooks.banner(PLANET.peaceful ? "WELCOME TO " + PLANET.name.toUpperCase() : "GET READY");
  };
  g.setSkin = (id) => setRangerSkin(player.model, id);
  // Your bought ship and upgrades change the stats (from the normal ones, kept here).
  const BASE_P = { ...P }, BASE_SH = { ...SH };
  g.applyStats = (save) => {
    const U = CFG.upgrades, lv = (side, k) => (save.upgrades && save.upgrades[side + "." + k]) || 0;
    const up = (side, k) => 1 + lv(side, k) * U[side][k].times;
    P.health = BASE_P.health + lv("player", "health") * U.player.health.add;
    P.shield = BASE_P.shield + lv("player", "shield") * U.player.shield.add;
    P.walk = BASE_P.walk * up("player", "speed"); P.sprint = BASE_P.sprint * up("player", "speed");
    P.jump = BASE_P.jump * Math.sqrt(up("player", "jump"));           // (jump height grows with the square of the jump speed)
    P.power = up("player", "power");
    const S = CFG.ships[save.ship] || CFG.ships.hopper;
    SH.health = BASE_SH.health * S.health * up("ship", "armor");
    for (const k of ["speed", "boost", "climb"]) SH[k] = BASE_SH[k] * S.speed * up("ship", "engine");
    SH.damage = BASE_SH.damage * S.damage * up("ship", "lasers");
    SH.every = BASE_SH.every * S.every / up("ship", "cooler");
    SH.color = S.look.laser;
    if (g.state === "menu") { player.health = P.health; ship.health = SH.health; }
  };
  g.setShip = (id) => {                                   // swaps the spaceship's model (in the menu and the shop)
    scene.remove(ship.model.root);
    ship.model = makeShip(id);
    ship.model.root.visible = !ship.broken;
    scene.add(ship.model.root);
    placeShip();
  };
  g.showGun = (type) => setRangerGun(player.model, type);
  g.shopView = false;
  g.hurtPlayer = hurtPlayer;          // (for testing)
  g.camera = camera;
  g.spawnRobot = spawnRobot;
  g.toSpawn = 0;
  return g;
}
