// Ion Overdrive: extra scenery details, added around the track that src/map.js built.
//  - The field gets a soft patchy pattern (lighter and darker patches), so it isn't one flat color.
//  - Mountains far away all around (faded into the sky color), with snowy tops on the snowy tracks.
//  - Clouds drifting slowly in the sky by day; stars at night.
//  - Small things on the ground near the road: grass tufts and flowers on grassy tracks, pebbles everywhere else.
// Neon City and Neon Harbor (the cities) keep their own look, with only the stars added.
//  - At the corners: skid marks on the road, yellow chevron signs and metal guardrails on the outside.
// Uses scene, along, N, curve, TRACK_W, groundMat, sp from src/map.js. updateScenery(dt) is called every frame.

const city = TRACK.trees === "buildings";
let sceneSeed = 3;
const srand = () => (sceneSeed = (sceneSeed * 16807) % 2147483647) / 2147483647;
const skyColor = new THREE.Color(TRACK.sky);
const groundHSL = new THREE.Color(TRACK.ground).getHSL({});
const grassy = groundHSL.h > 0.17 && groundHSL.h < 0.45 && groundHSL.s > 0.2;   // (a green field: grass tufts and flowers)
const snowy = new THREE.Color(TRACK.ground).getHSL({}).l > 0.85;

// ---- The patchy field ----
if (!city) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = "#e6e6e6"; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 220; k++) {                          // (soft round patches, some lighter, some darker)
    const px = srand() * 256, py = srand() * 256, r = 6 + srand() * 26, v = Math.floor(160 + srand() * 95);
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.55)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 36);
  groundMat.map = t; groundMat.color.multiplyScalar(1.1);  // (the pattern is light gray, so brighten the color a little to match)
  groundMat.needsUpdate = true;
}

const farGroup = new THREE.Group(); scene.add(farGroup);   // (the mountains and clouds)
// ---- Mountains far away (they don't get foggy: they are colored partly like the sky instead) ----
if (!city) {
  const rockCol = new THREE.Color(TRACK.hemiGround).lerp(skyColor, TRACK.night ? 0.25 : 0.45);
  const capCol = new THREE.Color(0xf4f8fc).lerp(skyColor, 0.3);
  const mat = new THREE.MeshBasicMaterial({ color: rockCol, fog: false }), capMat = new THREE.MeshBasicMaterial({ color: capCol, fog: false });
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2 + srand() * 0.12, d = 1150 + srand() * 200, h = 90 + srand() * 170, r = 160 + srand() * 140;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + Math.floor(srand() * 3)), mat);
    peak.position.set(Math.cos(a) * d, h / 2 - 10, Math.sin(a) * d); peak.rotation.y = srand() * 3;
    farGroup.add(peak);
    if (snowy || TRACK.trees === "pine") {                 // (a snowy top on the snowy tracks)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, peak.geometry.parameters.radialSegments), capMat);
      cap.position.set(0, h * 0.35 + 0.5, 0); peak.add(cap);
    }
  }
}
camera.far = 2600; camera.updateProjectionMatrix();       // (so the far mountains and the sky are drawn)

// ---- Clouds by day, stars at night ----
const clouds = [];
if (TRACK.night) {
  const n = 1400, pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const a = srand() * Math.PI * 2, e = 0.12 + srand() * 1.3, d = 2200;
    pos.set([Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d], k * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  farGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
} else {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9aa4b0, fog: false, flatShading: true });
  const puff = new THREE.IcosahedronGeometry(1, 1);
  for (let k = 0; k < 26; k++) {
    const cloud = new THREE.Group();
    for (let b = 0; b < 5 + Math.floor(srand() * 4); b++) {   // (each cloud is a few flattened balls)
      const ball = new THREE.Mesh(puff, mat), s = 18 + srand() * 20;
      ball.scale.set(s * 1.4, s * 0.6, s); ball.position.set((srand() - 0.5) * 80, srand() * 10, (srand() - 0.5) * 40);
      cloud.add(ball);
    }
    const a = srand() * Math.PI * 2, d = 300 + srand() * 900;
    cloud.position.set(Math.cos(a) * d, 130 + srand() * 90, Math.sin(a) * d);
    farGroup.add(cloud); clouds.push(cloud);
  }
}

// ---- Small things on the ground near the road ----
if (!city) {
  const near = (x, z) => {                                 // (how far from the middle of the road)
    let best = Infinity;
    for (let i = 0; i < N; i += 2) { if (!shown(i)) continue; const d = (along[i].x - x) ** 2 + (along[i].z - z) ** 2; if (d < best) best = d; }
    return Math.sqrt(best);
  };
  const scatter = (count, geo, mat, minD, maxD, size, colors) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      let x, z, d, tries = 0;
      do { const i = Math.floor(srand() * (FIN ? FIN + 60 : N)), a = srand() * Math.PI * 2, r = minD + srand() * (maxD - minD);
        x = along[i].x + Math.cos(a) * r; z = along[i].z + Math.sin(a) * r; d = near(x, z); } while ((d < minD || d > maxD + 4 || nearShortcut(x, z, 1.5)) && ++tries < 8);
      const s = size * (0.6 + srand() * 0.8) * (nearShortcut(x, z, 1.5) ? 0 : 1);   // (nothing on the secret shortcut's dirt)
      m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), srand() * 6.3), new THREE.Vector3(s, s, s));
      mesh.setMatrixAt(k, m);
      if (colors) mesh.setColorAt(k, c.set(colors[Math.floor(srand() * colors.length)]));
    }
    scene.add(mesh);
  };
  const ground = new THREE.Color(TRACK.ground);
  if (grassy) {
    const tuft = new THREE.ConeGeometry(0.25, 0.9, 4); tuft.translate(0, 0.45, 0);
    scatter(2600, tuft, new THREE.MeshLambertMaterial({ color: ground.clone().multiplyScalar(0.75) }), TRACK_W / 2 + 2.5, 70, 1.4);
    const flower = new THREE.IcosahedronGeometry(0.22, 0); flower.translate(0, 0.35, 0);
    scatter(700, flower, new THREE.MeshLambertMaterial({ color: 0xffffff }), TRACK_W / 2 + 3, 60, 1, [0xffe14a, 0xff6ab0, 0xffffff, 0xb07aff, 0xff7a3a]);
  }
  const pebble = new THREE.DodecahedronGeometry(0.35, 0); pebble.scale(1, 0.6, 1);
  scatter(grassy ? 300 : 900, pebble, new THREE.MeshLambertMaterial({ color: new THREE.Color(TRACK.hemiGround).lerp(ground, 0.35), flatShading: true }), TRACK_W / 2 + 2.5, 60, 1.3);
}

function updateScenery(dt) {
  if (FIN) farGroup.position.set(camera.position.x, 0, camera.position.z);   // (a one-way level: the far mountains and clouds stay far away)
  for (const c of clouds) {                               // (the clouds drift slowly across the sky)
    c.position.x += dt * 4;
    if (c.position.x > 1300) c.position.x -= 2600;
  }
}

// ---- Road details at the corners: skid marks, chevron signs and guardrails on the outside ----
{
  const tan = (i) => curve.getTangentAt((((i % N) + N) % N) / N);
  const turnAt = (i) => { const a = tan(i - 6), b = tan(i + 6); return Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z); };   // (+ = turning one way, - = the other)
  const stuntNear = (i) => (TRACK.stunts || []).some((s) => { const d = (i - Math.floor(s.at * N) + N) % N; return d < 40 || d > N - 50; });
  // Corners: runs of pieces where the road turns more than 0.3 radians over 12 pieces.
  const corners = [];
  for (let i = 0; i < N; i++) {
    const t = turnAt(i);
    if (Math.abs(t) < 0.3 || i < 20 || i > N - 20 || stuntNear(i) || !shown(i)) continue;
    const last = corners[corners.length - 1];
    if (last && i - last.end <= 2 && Math.sign(t) === last.dir) last.end = i;
    else corners.push({ start: i, end: i, dir: Math.sign(t) });
  }
  const left = (i) => { const t = tan(i); return new THREE.Vector3(-t.z, 0, t.x); };
  const strip = (from, to, off, w, y, mat) => {           // (a thin strip along the road, `off` meters to the left)
    const pos = [], idx = [];
    for (let i = from, k = 0; i <= to; i++, k++) {
      const p = along[i % N], l = left(i);
      pos.push(p.x + l.x * (off - w / 2), y, p.z + l.z * (off - w / 2), p.x + l.x * (off + w / 2), y, p.z + l.z * (off + w / 2));
      if (i < to) idx.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); scene.add(m); return m;
  };
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  // A chevron sign: black arrows on yellow, pointing the way the road turns.
  const chevronTex = (dir) => {
    const c = document.createElement("canvas"); c.width = 128; c.height = 64;
    const x = c.getContext("2d"); x.fillStyle = "#ffd23a"; x.fillRect(0, 0, 128, 64); x.fillStyle = "#111";
    for (let k = 0; k < 3; k++) {
      const cx = 24 + k * 40; x.beginPath();
      if (dir > 0) { x.moveTo(cx + 12, 8); x.lineTo(cx - 10, 32); x.lineTo(cx + 12, 56); x.lineTo(cx + 22, 56); x.lineTo(cx, 32); x.lineTo(cx + 22, 8); }
      else { x.moveTo(cx - 12, 8); x.lineTo(cx + 10, 32); x.lineTo(cx - 12, 56); x.lineTo(cx - 22, 56); x.lineTo(cx, 32); x.lineTo(cx - 22, 8); }
      x.fill();
    }
    return new THREE.CanvasTexture(c);
  };
  const signMats = { 1: new THREE.MeshBasicMaterial({ map: chevronTex(-1) }), [-1]: new THREE.MeshBasicMaterial({ map: chevronTex(1) }) };   // (dir 1 is a left turn for the driver, so its arrows point left)
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.5, roughness: 0.5 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.7, roughness: 0.35 });
  const railPieces = [];
  for (const cn of corners) {
    if (cn.end - cn.start < 4) continue;
    const from = cn.start - 6, to = cn.end + 10, out = -cn.dir;   // (the outside of the corner)
    // Skid marks: two dark lines curving through the corner, a little toward the outside.
    for (const off of [-0.8, 0.8]) strip(from, to, out * 2.2 + off, 0.28, 0.065, skidMat);
    // Two chevron signs on the outside, facing the cars coming into the corner.
    for (const i of [cn.start, Math.floor((cn.start + cn.end) / 2)]) {
      if (SC && (Math.abs(i % N - SC.a) < 14 || Math.abs(i % N - SC.b) < 14)) continue;
      const p = along[i % N], l = left(i), t = tan(i), pos = p.clone().addScaledVector(l, out * (TRACK_W / 2 + 7));
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), signMats[cn.dir > 0 ? 1 : -1]);
      sign.position.set(pos.x, 1.9, pos.z); sign.rotation.y = Math.atan2(-t.x, -t.z); scene.add(sign);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), postMat); post.position.set(pos.x, 0.7, pos.z); scene.add(post);
    }
    for (let i = from; i <= to; i++) if (!SC || (Math.abs((i + N) % N - SC.a) > 16 && Math.abs((i + N) % N - SC.b) > 16)) railPieces.push([i, out]);   // (no rail where the secret shortcut leaves or comes back)
  }
  // Guardrails: a metal rail on posts, well outside the corner (on the grass, past the curbs).
  if (!city && railPieces.length) {
    const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.35, 1), railMat, railPieces.length);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.8, 0.15), postMat, Math.ceil(railPieces.length / 2));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), upV = new THREE.Vector3(0, 1, 0);
    railPieces.forEach(([i, out], k) => {
      const a = along[i % N], b = along[(i + 1) % N], la = left(i), lb = left(i + 1), d = TRACK_W / 2 + 14;
      const pa = a.clone().addScaledVector(la, out * d), pb = b.clone().addScaledVector(lb, out * d);
      const mid = pa.clone().add(pb).multiplyScalar(0.5); mid.y = 0.65;
      m.compose(mid, q.setFromAxisAngle(upV, Math.atan2(pb.x - pa.x, pb.z - pa.z)), new THREE.Vector3(1, 1, pa.distanceTo(pb) + 0.05));
      rails.setMatrixAt(k, m);
      if (k % 2 === 0) { m.compose(new THREE.Vector3(pa.x, 0.4, pa.z), q, new THREE.Vector3(1, 1, 1)); posts.setMatrixAt(k / 2, m); }
    });
    rails.castShadow = true; scene.add(rails, posts);
  }
}
