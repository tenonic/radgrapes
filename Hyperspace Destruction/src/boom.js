// Realistic explosions, for the planets and for space: a blinding flash, a rolling fireball that cools
// from white to orange to dark red, thick smoke that rises and spreads, a shockwave, burning debris
// with smoke trails, a flash of light, and a camera shake.
//
// createBooms(scene, { space, groundAt }) returns { spawn(at, size), update(dt), shake }.
//   space: true in space (no gravity, smoke thins out fast, nothing rises).
//   groundAt(x, z): the ground height, so debris lands on it (on planets).

const BOOM_TEX = (() => {
  const make = (size, paint) => {
    const c = document.createElement("canvas"); c.width = c.height = size;
    paint(c.getContext("2d"), size);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return t;
  };
  const blotchy = (x, s, rgb, soft, seed) => {                     // a soft, lumpy puff (fire or smoke)
    const rnd = mulberry(seed);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * s * 0.22, r = s * (0.12 + rnd() * 0.2);
      const cx = s / 2 + Math.cos(a) * d, cy = s / 2 + Math.sin(a) * d;
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${rgb},${0.55 * soft})`); g.addColorStop(0.6, `rgba(${rgb},${0.25 * soft})`); g.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }
    const g = x.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);   // fade out the edges
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
    x.globalCompositeOperation = "destination-out"; x.fillStyle = g; x.fillRect(0, 0, s, s); x.globalCompositeOperation = "source-over";
  };
  return {
    fire: [1, 2, 3].map((k) => make(128, (x, s) => blotchy(x, s, "255,255,255", 1, k * 17))),
    smoke: [1, 2, 3].map((k) => make(128, (x, s) => blotchy(x, s, "255,255,255", 0.8, k * 29 + 5))),
    flash: make(128, (x, s) => {
      const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.15, "rgba(255,250,230,0.85)"); g.addColorStop(0.4, "rgba(255,200,120,0.25)"); g.addColorStop(1, "rgba(255,160,60,0)");
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    }),
    ring: make(128, (x, s) => {
      const g = x.createRadialGradient(s / 2, s / 2, s * 0.3, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.75, "rgba(255,240,220,0.6)"); g.addColorStop(0.88, "rgba(255,255,255,0.25)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, s, s);
    })
  };
})();

function createBooms(scene, opts = {}) {
  const space = !!opts.space, groundAt = opts.groundAt || (() => -1e9);
  const sprites = [], debris = [], lights = [];
  const MAX = 500;
  const pool = [];
  function sprite(tex, additive) {                                  // a free sprite (reused)
    let s = pool.find((p) => !p.used && p.additive === additive);
    if (!s) {
      if (pool.length >= MAX) return null;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.frustumCulled = false;
      s = { m, additive, used: false };
      pool.push(s); scene.add(m);
    }
    s.used = true; s.m.visible = true; s.m.material.map = tex;
    return s;
  }
  for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffa050, 0, 50, 2); scene.add(l); lights.push({ l, t: 9, size: 1 }); }
  const chunkGeo = [new THREE.DodecahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1, 0), new THREE.BoxGeometry(1.4, 0.5, 1)];
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.8, metalness: 0.4, emissive: 0x401204, emissiveIntensity: 1 });
  const rnd = Math.random, V = () => new THREE.Vector3();
  const fireColor = new THREE.Color(), smokeColor = new THREE.Color();
  const api = { shake: 0, camera: opts.camera || null };

  function add(kind, tex, additive, at, vel, s0, s1, life, extra = {}) {
    const s = sprite(tex, additive);
    if (!s) return;
    s.m.position.copy(at);
    s.m.material.rotation = rnd() * Math.PI * 2;
    sprites.push(Object.assign({ s, kind, vel, s0, s1, life, t: 0, spin: (rnd() - 0.5) * 1.2, delay: 0 }, extra));
  }
  api.spawn = (at, size = 1) => {
    const k = Math.sqrt(size);
    // The flash and the shockwave.
    add("flash", BOOM_TEX.flash, true, at.clone(), V(), 3 * size, 9 * size, 0.16);
    add("ring", BOOM_TEX.ring, true, at.clone(), V(), size * 0.5, size * (space ? 16 : 11), space ? 0.55 : 0.35);
    // The fireball: lots of hot puffs pushed outwards.
    const nFire = Math.min(28, Math.round(9 + 5 * size));
    for (let i = 0; i < nFire; i++) {
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5 + (space ? 0 : 0.25), rnd() - 0.5).normalize();
      const p = at.clone().addScaledVector(dir, rnd() * 0.5 * size);
      add("fire", BOOM_TEX.fire[i % 3], true, p, dir.multiplyScalar((2.5 + rnd() * 6) * k * (space ? 1.6 : 1)),
          (0.8 + rnd() * 0.6) * size, (2.2 + rnd() * 1.6) * size, (0.55 + rnd() * 0.5) * (0.8 + k * 0.25), { heat: rnd() * 0.15 });
    }
    // Smoke: dark puffs that come a moment later and linger (thin and short-lived in space).
    const nSmoke = Math.min(24, Math.round((space ? 4 : 7) + 4 * size));
    for (let i = 0; i < nSmoke; i++) {
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5 + (space ? 0 : 0.4), rnd() - 0.5).normalize();
      add("smoke", BOOM_TEX.smoke[i % 3], false, at.clone().addScaledVector(dir, rnd() * size * 0.8), dir.multiplyScalar((1 + rnd() * 3) * k),
          (1.2 + rnd()) * size, (space ? 5 : 4 + rnd() * 2.5) * size, space ? 1.4 + rnd() * 0.8 : 2.4 + rnd() * 2.2,
          { delay: 0.08 + rnd() * 0.22, gray: 0.08 + rnd() * 0.12, peak: space ? 0.35 : 0.7 + rnd() * 0.2 });
    }
    // Burning debris that flies out and trails smoke.
    const nBits = Math.min(16, Math.round(4 + 3 * size));
    for (let i = 0; i < nBits; i++) {
      const m = new THREE.Mesh(chunkGeo[i % 3], chunkMat);
      m.scale.setScalar((0.06 + rnd() * 0.12) * Math.min(3, size));
      m.position.copy(at);
      scene.add(m);
      const v = new THREE.Vector3(rnd() - 0.5, space ? rnd() - 0.5 : 0.4 + rnd() * 0.8, rnd() - 0.5).normalize().multiplyScalar((7 + rnd() * 12) * k);
      debris.push({ m, v, spin: new THREE.Vector3(rnd(), rnd(), rnd()).multiplyScalar(14), life: 1.6 + rnd() * 1.6, trail: 0, burn: 0.6 + rnd() * 0.9, size });
    }
    // A flash of light on everything nearby.
    const L = lights.reduce((a, b) => (a.t > b.t ? a : b));
    L.l.position.copy(at); L.t = 0; L.size = size; L.l.distance = 30 * size + 20;
    // Shake the camera (more when it is close).
    if (api.camera) {
      const d = api.camera.position.distanceTo(at);
      api.shake = Math.min(1.4, api.shake + size * 0.6 / (1 + Math.pow(d / (14 * k + 6), 2)));
    }
  };

  api.update = (dt) => {
    for (let i = sprites.length - 1; i >= 0; i--) {
      const p = sprites[i], m = p.s.m, mat = m.material;
      if (p.delay > 0) { p.delay -= dt; m.visible = false; continue; }
      m.visible = true;
      p.t += dt;
      const f = p.t / p.life;
      if (f >= 1) { p.s.used = false; m.visible = false; sprites.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - f, 3);
      m.scale.setScalar(p.s0 + (p.s1 - p.s0) * ease);
      mat.rotation += p.spin * dt;
      m.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.max(0, 1 - dt * (p.kind === "smoke" ? 1.2 : 3.2)));   // the air slows it down
      if (p.kind === "fire") {
        // white-hot, then yellow, orange, deep red, and gone
        const h = Math.min(1, f + p.heat);
        if (h < 0.12) fireColor.setRGB(1, 0.95, 0.8);
        else if (h < 0.4) fireColor.setRGB(1, 0.75 - (h - 0.12) * 0.9, 0.3 - (h - 0.12) * 0.7);
        else fireColor.setRGB(1 - (h - 0.4) * 0.9, 0.5 - (h - 0.4) * 0.75, 0.06);
        mat.color.copy(fireColor);
        mat.opacity = Math.min(1, (1 - f) * 1.6);
        if (!space) p.vel.y += dt * 2.5;                             // hot air rises
      } else if (p.kind === "smoke") {
        smokeColor.setRGB(p.gray, p.gray * 0.95, p.gray * 0.9);
        mat.color.copy(smokeColor);
        mat.opacity = p.peak * Math.min(1, f * 6) * (1 - f);
        if (!space) p.vel.y += dt * 1.2;
      } else if (p.kind === "flash") {
        mat.color.setRGB(1, 0.95, 0.85); mat.opacity = 1 - f;
      } else {
        mat.color.setRGB(1, 0.9, 0.75); mat.opacity = (1 - f) * 0.8;
      }
    }
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (!space) d.v.y -= 20 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt;
      const gy = groundAt(d.m.position.x, d.m.position.z);
      if (d.m.position.y < gy) { d.m.position.y = gy; d.v.multiplyScalar(0.3); d.v.y = Math.abs(d.v.y) * 0.3; d.burn = Math.min(d.burn, 0.2); }
      d.burn -= dt;
      if (d.burn > 0 && (d.trail -= dt) <= 0) {                     // a little fire and smoke behind it
        d.trail = 0.035;
        add("fire", BOOM_TEX.fire[i % 3], true, d.m.position.clone(), new THREE.Vector3(), 0.35 * Math.min(2, d.size), 0.8 * Math.min(2, d.size), 0.3, { heat: 0.1 });
        if (rnd() < 0.5) add("smoke", BOOM_TEX.smoke[i % 3], false, d.m.position.clone(), new THREE.Vector3(0, space ? 0 : 0.8, 0), 0.4 * Math.min(2, d.size), 1.6 * Math.min(2, d.size), 1.2, { gray: 0.15, peak: space ? 0.2 : 0.45 });
      }
      if (d.life <= 0) { scene.remove(d.m); debris.splice(i, 1); }
    }
    for (const L of lights) {
      L.t += dt;
      const f = Math.max(0, 1 - L.t / (0.5 + L.size * 0.12));
      L.l.intensity = f * f * 14 * Math.min(4, L.size);
      L.l.color.setRGB(1, 0.55 + f * 0.4, 0.2 + f * 0.6);
    }
    api.shake = Math.min(1.4, Math.max(0, api.shake - Math.max(0, dt) * 2.2));
  };
  // Moves the camera a little (call after the camera is placed).
  api.shakeCamera = (camera) => {
    if (api.shake <= 0.001) return;
    const s = api.shake * api.shake * 0.6, t = performance.now() / 1000;
    camera.position.x += (Math.sin(t * 73) + Math.sin(t * 41)) * s * 0.5;
    camera.position.y += (Math.sin(t * 67 + 1) + Math.sin(t * 29)) * s * 0.5;
    camera.position.z += (Math.sin(t * 59 + 2)) * s * 0.4;
  };
  return api;
}
