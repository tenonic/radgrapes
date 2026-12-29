// Ion Overdrive: extra scenery details, added around the track that src/map.js built.
//  - The field gets a soft patchy pattern (lighter and darker patches), so it isn't one flat color.
//  - Mountains far away all around (faded into the sky color), with snowy tops on the snowy tracks.
//  - Clouds drifting slowly in the sky by day; stars at night.
//  - Small things on the ground near the road: grass tufts and flowers on grassy tracks, pebbles everywhere else.
// Neon City and Neon Harbor (the cities) keep their own look, with only the stars added.
// Uses scene, along, N, TRACK_W, groundMat, sp from src/map.js. updateScenery(dt) is called every frame.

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

// ---- Mountains far away (they don't get foggy: they are colored partly like the sky instead) ----
if (!city) {
  const rockCol = new THREE.Color(TRACK.hemiGround).lerp(skyColor, TRACK.night ? 0.25 : 0.45);
  const capCol = new THREE.Color(0xf4f8fc).lerp(skyColor, 0.3);
  const mat = new THREE.MeshBasicMaterial({ color: rockCol, fog: false }), capMat = new THREE.MeshBasicMaterial({ color: capCol, fog: false });
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2 + srand() * 0.12, d = 1150 + srand() * 200, h = 90 + srand() * 170, r = 160 + srand() * 140;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6 + Math.floor(srand() * 3)), mat);
    peak.position.set(Math.cos(a) * d, h / 2 - 10, Math.sin(a) * d); peak.rotation.y = srand() * 3;
    scene.add(peak);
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
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, fog: false })));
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
    scene.add(cloud); clouds.push(cloud);
  }
}

// ---- Small things on the ground near the road ----
if (!city) {
  const near = (x, z) => {                                 // (how far from the middle of the road)
    let best = Infinity;
    for (let i = 0; i < N; i += 2) { const d = (along[i].x - x) ** 2 + (along[i].z - z) ** 2; if (d < best) best = d; }
    return Math.sqrt(best);
  };
  const scatter = (count, geo, mat, minD, maxD, size, colors) => {
    const mesh = new THREE.InstancedMesh(geo, mat, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      let x, z, d, tries = 0;
      do { const i = Math.floor(srand() * N), a = srand() * Math.PI * 2, r = minD + srand() * (maxD - minD);
        x = along[i].x + Math.cos(a) * r; z = along[i].z + Math.sin(a) * r; d = near(x, z); } while ((d < minD || d > maxD + 4) && ++tries < 8);
      const s = size * (0.6 + srand() * 0.8);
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
  for (const c of clouds) {                               // (the clouds drift slowly across the sky)
    c.position.x += dt * 4;
    if (c.position.x > 1300) c.position.x -= 2600;
  }
}
