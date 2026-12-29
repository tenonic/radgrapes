// Ion Overdrive: tire smoke, dust, skid marks and sparks, for your car and the AI cars.
//  - Tire smoke: soft white clouds from the rear wheels when you drift, brake hard at speed, or spin on oil.
//    The AI cars smoke a little in their hardest turns.
//  - Dust: brown clouds from the wheels when a car drives fast on grass or sand (white on snow).
//  - Skid marks: dark tire lines left on the road while drifting or braking hard (the oldest ones go away).
//  - Sparks: bright orange sparks that fly and fall when cars bump into each other, scrape the invisible
//    barrier by a stunt, or land hard after a jump.
// sparks(x, y, z, howMany) is called from src/racers.js (bumps) and src/stunts.js (barrier, landing).
// updateEffects(dt) is called every frame.

// ---- Smoke and dust: a pool of soft round sprites that grow, rise and fade ----
const smokeTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const clouds2 = [];
for (let i = 0; i < 160; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 }));
  s.visible = false; scene.add(s); clouds2.push({ s, age: 9, life: 1, size: 1, vx: 0, vy: 0, vz: 0, alpha: 0.5 });
}
let nextCloud = 0;
function puff(x, y, z, color, size, life, alpha, vx, vz) {
  const p = clouds2[nextCloud = (nextCloud + 1) % clouds2.length];
  p.s.position.set(x, y, z); p.s.material.color.setHex(color); p.s.visible = true;
  p.age = 0; p.life = life; p.size = size; p.alpha = alpha;
  p.vx = vx + (Math.random() - 0.5) * 1.2; p.vy = 0.6 + Math.random() * 0.6; p.vz = vz + (Math.random() - 0.5) * 1.2;
}

// ---- Skid marks: short dark pieces on the road, in one instanced mesh ----
const SKIDS = 900;
const skidGeo = new THREE.PlaneGeometry(0.32, 1); skidGeo.rotateX(-Math.PI / 2);
const skids = new THREE.InstancedMesh(skidGeo, new THREE.MeshBasicMaterial({ color: 0x0c0c0c, transparent: true, opacity: 0.45, depthWrite: false }), SKIDS);
{ const hide = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < SKIDS; i++) skids.setMatrixAt(i, hide); }
skids.frustumCulled = false; scene.add(skids);
let nextSkid = 0;
const lastWheel = new Map();                                     // (where each wheel was last frame, to draw a line from there)
function skidLine(key, x, z) {
  const last = lastWheel.get(key);
  lastWheel.set(key, { x, z });
  if (!last) return;
  const dx = x - last.x, dz = z - last.z, len = Math.hypot(dx, dz);
  if (len < 0.05 || len > 4) return;
  const m = new THREE.Matrix4().compose(new THREE.Vector3((x + last.x) / 2, 0.07, (z + last.z) / 2),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)), new THREE.Vector3(1, 1, len + 0.05));
  skids.setMatrixAt(nextSkid = (nextSkid + 1) % SKIDS, m); skids.instanceMatrix.needsUpdate = true;
}

// ---- Sparks: glowing points that fly out, fall and fade ----
const SPARKS = 240;
const sparkPos = new Float32Array(SPARKS * 3).fill(-999), sparkCol = new Float32Array(SPARKS * 3);
const sparkVel = new Float32Array(SPARKS * 3), sparkAge = new Float32Array(SPARKS).fill(9);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3)); sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 0.35, map: smokeTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sparkPoints.frustumCulled = false; scene.add(sparkPoints);
let nextSpark = 0, sparkCooldown = 0;
function sparks(x, y, z, howMany) {
  for (let k = 0; k < howMany; k++) {
    const i = nextSpark = (nextSpark + 1) % SPARKS, a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 8;
    sparkPos.set([x, y, z], i * 3);
    sparkVel.set([Math.cos(a) * sp, 2 + Math.random() * 5, Math.sin(a) * sp], i * 3);
    sparkAge[i] = 0;
  }
}

// ---- Every frame: make new smoke, dust and skid marks for each car, and move everything ----
const dustColor = (() => {                                     // (dust is the color of the ground: lighter, browner)
  const g = new THREE.Color(TRACK.ground), hsl = {}; g.getHSL(hsl);
  if (hsl.l > 0.8) return 0xffffff;                            // (snow)
  return new THREE.Color(0x9a7a52).lerp(g, 0.35).getHex();
})();
let smokeTimer = 0;
function wheelSpots(g, h) {                                    // (the two rear wheels of a car, on the ground)
  const fx = Math.sin(h), fz = Math.cos(h), p = g.position;
  return [-1, 1].map((side) => [p.x - fx * 1.4 + fz * side * 0.95, p.z - fz * 1.4 - fx * side * 0.95, side]);
}
function updateEffects(dt) {
  smokeTimer -= dt; sparkCooldown -= dt;
  const emit = smokeTimer <= 0;
  if (emit) smokeTimer = 0.035;
  const go = countdown <= 0.5;
  // Your car.
  const braking = go && (keys.KeyS || keys.ArrowDown) && speed > 15;
  const youRoad = onRoadFast(car.position, 0);
  const youSkid = car.position.y < 0.3 && youRoad && (drifting || braking || playerFx.spin > 0);
  const youDust = car.position.y < 0.3 && !youRoad && Math.abs(speed) > 8;
  for (const [x, z, side] of wheelSpots(car, heading)) {
    if (youSkid) skidLine("you" + side, x, z); else lastWheel.delete("you" + side);
    if (!emit) continue;
    const vx = -Math.sin(moveDir) * speed * 0.15, vz = -Math.cos(moveDir) * speed * 0.15;
    if (youSkid) puff(x, 0.4, z, WEATHER === "rain" ? 0xc8d4e0 : 0xf4f4f4, 1.4, 1.2, drifting ? 0.8 : 0.55, vx, vz);
    else if (youDust) puff(x, 0.35, z, dustColor, 1.2, 1.1, Math.min(0.65, Math.abs(speed) / 45), vx, vz);
  }
  // The AI cars: smoke in their hardest turns, dust on the grass.
  racers.forEach((r, k) => {
    const g = r.group;
    if (g.position.y > 0.3 || !g.visible) return;
    const hardTurn = Math.abs(r.steer) > 0.85 && r.speed > 26, road = onRoadFast(g.position, k + 1), dust = !road && r.speed > 8;
    for (const [x, z, side] of wheelSpots(g, r.heading)) {
      if (hardTurn && road) skidLine(k + "" + side, x, z); else lastWheel.delete(k + "" + side);
      if (!emit || Math.random() < 0.5) continue;
      if (hardTurn && road) puff(x, 0.4, z, 0xf4f4f4, 1.2, 1.0, 0.5, 0, 0);
      else if (dust) puff(x, 0.35, z, dustColor, 1.0, 0.9, 0.35, 0, 0);
    }
  });
  // Move the clouds: they drift, rise, grow and fade.
  for (const p of clouds2) {
    if (p.age >= p.life) { if (p.s.visible) p.s.visible = false; continue; }
    p.age += dt; const k = p.age / p.life;
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
    p.vx *= 1 - dt * 2; p.vz *= 1 - dt * 2;
    p.s.scale.setScalar(p.size * (1 + k * 3));
    p.s.material.opacity = p.alpha * (1 - k) * Math.min(1, k * 8);
  }
  // Move the sparks: they fall, bounce off the ground and fade from yellow-white to dark red.
  for (let i = 0; i < SPARKS; i++) {
    if (sparkAge[i] > 0.6) { if (sparkPos[i * 3 + 1] > -900) sparkPos[i * 3 + 1] = -999; continue; }
    sparkAge[i] += dt;
    sparkVel[i * 3 + 1] -= 20 * dt;
    for (let a = 0; a < 3; a++) sparkPos[i * 3 + a] += sparkVel[i * 3 + a] * dt;
    if (sparkPos[i * 3 + 1] < 0.05) { sparkPos[i * 3 + 1] = 0.05; sparkVel[i * 3 + 1] *= -0.35; }
    const k = 1 - sparkAge[i] / 0.6;
    sparkCol.set([k, (0.25 + 0.55 * k) * k, 0.12 * k * k * k], i * 3);
  }
  sparkGeo.attributes.position.needsUpdate = true; sparkGeo.attributes.color.needsUpdate = true;
}

// A fast "on the road" check that remembers each car's last track piece and only looks nearby.
const roadIdx = [];
function onRoadFast(p, who) {
  let i0 = roadIdx[who] ?? -1, best = Infinity, bi = 0;
  const from = i0 < 0 ? 0 : i0 - 15, to = i0 < 0 ? N : i0 + 15;
  for (let i = from; i < to; i++) { const a = along[(i + N) % N], d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < best) { best = d; bi = (i + N) % N; } }
  roadIdx[who] = bi;
  return Math.sqrt(best) < TRACK_W / 2 + 1.6;
}
