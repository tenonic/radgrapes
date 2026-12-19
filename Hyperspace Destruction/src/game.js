// The game itself: the player, the robots, shooting, waves, pickups and effects.
// `hooks` tell the screen and the sound what happened (see main.js).

function createGame(scene, camera, world, hooks) {
  const P = CFG.player, B = CFG.blaster, C = CFG.camera;
  const g = {
    state: "menu", time: 0, wave: 0, score: 0, waveTimer: 3, kills: 0,
    robots: [], bolts: [], pieces: [], drops: [], tracers: [], blasts: [],
    input: { keys: {}, fire: false, aim: false }
  };
  const rand = Math.random;
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ---- The player ----
  const ranger = makeRanger();
  scene.add(ranger.root);
  const player = g.player = {
    pos: new THREE.Vector3(0, heightAt(0, 0), 0), vel: new THREE.Vector3(), yaw: 0, pitch: -0.08,
    health: P.health, shield: P.startShield, onGround: true, ammo: B.magazine, reloading: 0, fireTimer: 0,
    model: ranger, aimT: 0, walk: 0
  };

  // ---- Effects: sparks, tracers, muzzle flash, explosions ----
  const MAX_SPARKS = 900, sparkPos = new Float32Array(MAX_SPARKS * 3), sparkCol = new Float32Array(MAX_SPARKS * 3), sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
  const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPoints.frustumCulled = false;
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
  function tracer(from, to, color, width = 0.025) {
    const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const len = from.distanceTo(to);
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tmp.copy(to).sub(from).normalize());
    m.scale.set(width, len, width);
    scene.add(m);
    g.tracers.push({ m, life: 0.07 });
  }
  const flashLight = new THREE.PointLight(0x7ff6ff, 0, 9, 2);
  scene.add(flashLight);
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbffcff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  muzzleFlash.visible = false;
  scene.add(muzzleFlash);
  const boomLight = new THREE.PointLight(0xff9a40, 0, 30, 2);
  scene.add(boomLight);
  const fireballGeo = new THREE.SphereGeometry(1, 16, 12);
  function explosion(at, size = 1) {
    burst(at, 60, 0xffb040, 10 * size, 4);
    burst(at, 30, 0xff5020, 6 * size, 2);
    const m = new THREE.Mesh(fireballGeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(at);
    scene.add(m);
    g.blasts.push({ m, t: 0, size });
    boomLight.position.copy(at);
    boomLight.intensity = 6;
  }

  // ---- Damage numbers and the screen ----
  const worldPoint = (obj) => obj.getWorldPosition(new THREE.Vector3());

  // ---- Robots ----
  function spawnRobot(kind) {
    const def = CFG.robots[kind], W = CFG.waves;
    let x, z, tries = 0;
    do {
      const a = rand() * Math.PI * 2, d = W.near + rand() * (W.far - W.near);
      x = player.pos.x + Math.cos(a) * d; z = player.pos.z + Math.sin(a) * d;
      tries++;
    } while ((Math.hypot(x, z) > CFG.world.edge - 15 || world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2)) && tries < 40);
    const model = kind === "drone" ? makeDrone() : makeWalker();
    const r = {
      kind, def, model, pos: new THREE.Vector3(x, heightAt(x, z) + (def.hover || 0), z), yaw: 0,
      health: def.health, shootTimer: 1 + rand() * def.shootEvery, seed: rand() * 100, alert: false, flash: 0,
      wander: new THREE.Vector3(x + (rand() - 0.5) * 40, 0, z + (rand() - 0.5) * 40), step: 0
    };
    model.root.userData.robot = r;
    model.root.position.copy(r.pos);
    scene.add(model.root);
    g.robots.push(r);
    burst(r.pos.clone().setY(r.pos.y + 1), 25, 0xff4030, 5, 3);       // they teleport in
  }
  function pushOut(pos, radius) {
    for (const o of world.obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min && d > 0.0001 && pos.y < o.top) { pos.x = o.x + dx / d * min; pos.z = o.z + dz / d * min; }
    }
    const d = Math.hypot(pos.x, pos.z), edge = CFG.world.edge;
    if (d > edge) { pos.x *= edge / d; pos.z *= edge / d; }
  }
  function updateRobot(r, dt) {
    const def = r.def, dx = player.pos.x - r.pos.x, dz = player.pos.z - r.pos.z, dist = Math.hypot(dx, dz);
    if (dist < def.sight || r.health < def.health) r.alert = true;
    const move = new THREE.Vector3();
    if (r.alert && player.health > 0) {
      const toward = new THREE.Vector3(dx / dist, 0, dz / dist), side = new THREE.Vector3(-toward.z, 0, toward.x);
      if (dist > def.range) move.add(toward);
      else if (dist < def.range * 0.45) move.sub(toward);
      move.addScaledVector(side, Math.sin(g.time * 0.8 + r.seed) * (dist < def.range ? 1 : 0.4));   // dodges side to side
    } else {
      tmp.copy(r.wander).sub(r.pos).setY(0);
      if (tmp.length() < 3) r.wander.set(r.pos.x + (rand() - 0.5) * 50, 0, r.pos.z + (rand() - 0.5) * 50);
      move.copy(tmp).normalize().multiplyScalar(0.5);
    }
    for (const o of g.robots) if (o !== r) {                  // don't bunch up
      const ox = r.pos.x - o.pos.x, oz = r.pos.z - o.pos.z, od = Math.hypot(ox, oz);
      if (od < 3 && od > 0.01) move.add(tmp2.set(ox / od, 0, oz / od).multiplyScalar((3 - od) * 0.6));
    }
    const speed = Math.min(1, move.length());
    if (speed > 0.01) move.normalize().multiplyScalar(def.speed * speed * dt);
    r.pos.add(move);
    pushOut(r.pos, def.radius);
    const ground = heightAt(r.pos.x, r.pos.z);
    r.pos.y = def.hover ? THREE.MathUtils.lerp(r.pos.y, Math.max(ground, heightAt(r.pos.x + move.x * 20, r.pos.z + move.z * 20)) + def.hover, Math.min(1, dt * 3)) : ground;
    // Turn to face the player (or where it's walking).
    const want = r.alert ? Math.atan2(-dx, -dz) : speed > 0.01 ? Math.atan2(-move.x, -move.z) : r.yaw;
    let turn = want - r.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    r.yaw += turn * Math.min(1, dt * 5);
    r.model.root.position.copy(r.pos);
    r.model.root.rotation.y = r.yaw;
    r.step += dt;
    if (r.kind === "drone") animateDrone(r.model, g.time + r.seed);
    else animateWalker(r.model, r.step, Math.min(1, move.length() / dt / def.speed));
    // Shoots glowing bolts at the player.
    if (r.alert && dist < def.range * 1.5 && player.health > 0 && (r.shootTimer -= dt) <= 0) {
      r.shootTimer = def.shootEvery * (0.7 + rand() * 0.6);
      const from = worldPoint(r.model.muzzle);
      const aim = tmp.copy(player.pos).setY(player.pos.y + 1.1).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(dist * 0.06));
      const v = aim.sub(from).normalize().multiplyScalar(def.boltSpeed);
      fireBolt(from, v, def.boltDamage);
      hooks.sound("enemyShot", from);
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
  function fireBolt(from, v, damage) {
    const m = new THREE.Mesh(boltGeo, boltMat);
    m.add(new THREE.Mesh(haloGeo, haloMat));
    m.position.copy(from);
    m.lookAt(tmp.copy(from).add(v));
    scene.add(m);
    g.bolts.push({ m, v, damage, life: 3 });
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
    const center = r.pos.clone().setY(r.pos.y + (r.kind === "drone" ? 0 : 1.5));
    explosion(center, r.kind === "drone" ? 0.7 : 1);
    hooks.sound("explode");
    // It breaks into its parts, which fly apart and bounce on the ground.
    r.model.root.updateMatrixWorld(true);
    const parts = [];
    r.model.root.traverse((o) => { if (o.isMesh) parts.push(o); });
    for (const m of parts) {
      scene.attach(m);
      const away = tmp.copy(m.position).sub(center).normalize();
      g.pieces.push({ m, v: away.multiplyScalar(4 + rand() * 6).add(new THREE.Vector3(0, 4 + rand() * 5, 0)), spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(12), life: 2.5 + rand() * 1.5 });
    }
    scene.remove(r.model.root);
    if (rand() < CFG.drops.chance) dropPickup(r.pos.clone(), rand() < 0.5 ? "health" : "shield");
    if (!g.robots.length && g.toSpawn === 0) { g.waveTimer = CFG.waves.gap; hooks.banner("WAVE " + g.wave + " CLEARED!"); hooks.sound("clear"); }
  }

  // ---- Pickups: green health and blue shield ----
  const dropGeo = new THREE.OctahedronGeometry(0.35, 0);
  function dropPickup(at, kind) {
    const color = kind === "health" ? 0x4dff7a : 0x4db8ff;
    const m = new THREE.Mesh(dropGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 }));
    m.position.set(at.x, heightAt(at.x, at.z) + 0.8, at.z);
    scene.add(m);
    g.drops.push({ m, kind, life: CFG.drops.lasts, base: m.position.y });
  }

  // ---- The player's blaster ----
  const ray = new THREE.Raycaster();
  function fire() {
    player.fireTimer = B.every;
    player.ammo--;
    const spread = THREE.MathUtils.lerp(B.spread, B.aimSpread, player.aimT) * (player.onGround ? 1 : 2.5);
    const dir = camera.getWorldDirection(new THREE.Vector3());
    dir.add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(spread * 2)).normalize();
    const origin = camera.position.clone();
    ray.set(origin, dir);
    ray.near = camera.position.distanceTo(player.pos) * 0.7;        // not the rocks behind the player
    ray.far = B.range;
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
    const far = point ? origin.distanceTo(point) : B.range;
    for (let t = ray.near; t < far; t += 0.8) {
      tmp.copy(origin).addScaledVector(dir, t);
      if (tmp.y < heightAt(tmp.x, tmp.z)) { point = tmp.clone(); robot = null; break; }
    }
    const end = point || origin.clone().addScaledVector(dir, B.range);
    const from = worldPoint(player.model.muzzle);
    tracer(from, end, 0x6ff8ff);
    muzzleFlash.position.copy(from);
    muzzleFlash.visible = true;
    muzzleFlash.scale.setScalar(0.8 + rand() * 0.8);
    flashLight.position.copy(from);
    flashLight.intensity = 3;
    hooks.sound("shoot");
    if (robot) { hurtRobot(robot, B.damage * (crit ? B.critical : 1), crit, end); burst(end, 12, 0x9ffcff, 5, 1); }
    else if (point) burst(end, 10, 0xffc080, 3, 2);
    if (player.ammo <= 0) reload();
  }
  function reload() {
    if (player.reloading > 0 || player.ammo === B.magazine) return;
    player.reloading = B.reload;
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

  // ---- Looking around and the camera ----
  g.look = (dx, dy) => {
    const s = C.sensitivity * (1 - player.aimT * 0.45);
    player.yaw -= dx * s;
    player.pitch = Math.max(-1.1, Math.min(0.95, player.pitch - dy * s));
  };
  function updateCamera(dt) {
    if (g.state === "menu") {                                     // a slow flight around the planet behind the menu
      const a = g.time * 0.05;
      camera.position.set(Math.cos(a) * 40, heightAt(Math.cos(a) * 40, Math.sin(a) * 40) + 9, Math.sin(a) * 40);
      camera.lookAt(0, 3, 0);
      return;
    }
    player.aimT += ((g.input.aim && g.state === "playing" ? 1 : 0) - player.aimT) * Math.min(1, dt * 12);
    const dist = THREE.MathUtils.lerp(C.distance, C.aimDistance, player.aimT);
    camera.fov = THREE.MathUtils.lerp(C.fov, C.aimFov, player.aimT);
    camera.updateProjectionMatrix();
    const cp = Math.cos(player.pitch), dir = tmp.set(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
    const right = tmp2.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const pivot = player.pos.clone().add(new THREE.Vector3(0, C.height, 0)).addScaledVector(right, C.side * (1 - player.aimT * 0.3));
    camera.position.copy(pivot).addScaledVector(dir, -dist);
    const floor = heightAt(camera.position.x, camera.position.z) + 0.35;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(pivot.addScaledVector(dir, 30));
  }

  // ---- One step of time ----
  function updatePlayer(dt) {
    const k = g.input.keys, f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const wish = fwd.multiplyScalar(f).addScaledVector(right, s);
    if (wish.lengthSq() > 0) wish.normalize().multiplyScalar((k.ShiftLeft || k.ShiftRight) && f > 0 && !g.input.aim ? P.sprint : P.walk * (g.input.aim ? 0.6 : 1));
    const grip = Math.min(1, dt * (player.onGround ? 12 : 2.5));
    player.vel.x += (wish.x - player.vel.x) * grip;
    player.vel.z += (wish.z - player.vel.z) * grip;
    if (k.Space && player.onGround) { player.vel.y = P.jump; player.onGround = false; hooks.sound("jump"); }
    player.vel.y -= P.gravity * dt;
    player.pos.addScaledVector(player.vel, dt);
    pushOut(player.pos, P.radius);
    const ground = heightAt(player.pos.x, player.pos.z);
    if (player.pos.y <= ground || (player.onGround && player.vel.y <= 0 && player.pos.y - ground < 0.45)) {
      if (!player.onGround && player.vel.y < -12) hooks.sound("land");
      player.pos.y = ground; player.vel.y = 0; player.onGround = true;
    } else player.onGround = false;
    const m = player.model;
    m.root.position.copy(player.pos);
    m.root.rotation.y = player.yaw;
    const run = Math.min(1, Math.hypot(player.vel.x, player.vel.z) / P.sprint);
    player.walk += dt * (0.4 + run);
    animateRanger(m, player.walk * 1.4, run, !player.onGround, player.pitch);
    world.follow(player.pos);
    // The blaster.
    player.fireTimer -= dt;
    if (player.reloading > 0 && (player.reloading -= dt) <= 0) player.ammo = B.magazine;
    if (g.input.fire && player.fireTimer <= 0 && player.ammo > 0 && player.reloading <= 0) fire();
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
  function updateWaves(dt) {
    if (g.robots.length || g.toSpawn > 0) {
      if (g.toSpawn > 0 && (g.spawnTimer -= dt) <= 0) {        // the robots of a wave arrive one after another
        g.spawnTimer = 0.8;
        g.toSpawn--;
        const n = g.spawned++;
        spawnRobot(g.wave >= CFG.waves.dronesFrom && n % 3 === 2 ? "drone" : "walker");
      }
      return;
    }
    if ((g.waveTimer -= dt) > 0) return;
    g.wave++;
    g.toSpawn = CFG.waves.first + CFG.waves.more * (g.wave - 1);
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
    for (const t of [...g.tracers]) {
      t.life -= dt;
      t.m.material.opacity = Math.max(0, t.life / 0.07) * 0.9;
      if (t.life <= 0) { scene.remove(t.m); t.m.material.dispose(); g.tracers.splice(g.tracers.indexOf(t), 1); }
    }
    flashLight.intensity = Math.max(0, flashLight.intensity - dt * 60);
    if (flashLight.intensity <= 0) muzzleFlash.visible = false;
    boomLight.intensity = Math.max(0, boomLight.intensity - dt * 10);
    for (const b of [...g.blasts]) {
      b.t += dt;
      b.m.scale.setScalar((0.5 + b.t * 9) * b.size);
      b.m.material.opacity = Math.max(0, 0.9 - b.t * 2.2);
      if (b.t > 0.45) { scene.remove(b.m); b.m.material.dispose(); g.blasts.splice(g.blasts.indexOf(b), 1); }
    }
    for (const p of [...g.pieces]) {
      p.life -= dt;
      p.v.y -= 20 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt; p.m.rotation.z += p.spin.z * dt;
      const floor = heightAt(p.m.position.x, p.m.position.z) + 0.08;
      if (p.m.position.y < floor) { p.m.position.y = floor; p.v.y *= -0.3; p.v.x *= 0.6; p.v.z *= 0.6; p.spin.multiplyScalar(0.6); }
      if (p.life < 0.6) p.m.scale.multiplyScalar(Math.max(0, 1 - dt * 4));
      if (p.life <= 0) { scene.remove(p.m); p.m.geometry.dispose(); g.pieces.splice(g.pieces.indexOf(p), 1); }
    }
    for (const b of [...g.bolts]) {
      b.life -= dt;
      b.m.position.addScaledVector(b.v, dt);
      const p = b.m.position, body = tmp.copy(player.pos);
      const hitY = Math.min(Math.max(p.y, body.y + 0.2), body.y + 1.7);
      let gone = b.life <= 0;
      if (player.health > 0 && Math.hypot(p.x - body.x, p.y - hitY, p.z - body.z) < 0.55) { hurtPlayer(b.damage); gone = true; }
      else if (p.y < heightAt(p.x, p.z) || world.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r * 0.9 && p.y < o.top)) { burst(p.clone(), 8, 0xff6040, 3, 1); gone = true; }
      if (gone) { scene.remove(b.m); g.bolts.splice(g.bolts.indexOf(b), 1); }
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
    if (g.state === "playing") {
      updatePlayer(dt);
      updateWaves(dt);
      for (const r of [...g.robots]) updateRobot(r, dt);
    } else if (g.state === "over") {
      for (const r of [...g.robots]) updateRobot(r, dt);
    }
    if (g.state !== "paused") updateEffects(dt);
    updateCamera(dt);
  };
  g.start = () => { g.state = "playing"; hooks.banner("GET READY"); };
  g.hurtPlayer = hurtPlayer;          // (for testing)
  g.spawnRobot = spawnRobot;
  g.toSpawn = 0;
  return g;
}
