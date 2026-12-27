// Ion Overdrive: the race track (the map). It builds the track picked in src/tracks.js (TRACK):
//  - one closed track with curves, on a big field (grass, sand or snow);
//  - red and white curbs along both edges, a checkered start/finish line;
//  - a grandstand by the start, trees (round trees, cactuses or pines) around.
// The car and the camera that follows it are in src/car.js, the AI racers in src/racers.js,
// laps and positions in src/race.js, the map in the corner in src/minimap.js,
// online races in src/online.js.

const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(TRACK.sky);
scene.fog = new THREE.Fog(TRACK.sky, 300, 900);
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 2000);

// ---- Light: sun and sky ----
scene.add(new THREE.HemisphereLight(0xdff0ff, TRACK.hemiGround, 0.7));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.1);
sun.position.set(150, 250, 100);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 700 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// ---- The field (grass, sand or snow) ----
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: TRACK.ground, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---- The track: a smooth closed loop through these points (meters) ----
const TRACK_W = 14;
const points = TRACK.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
const curve = new THREE.CatmullRomCurve3(points, true, "centripetal");
const N = 600;                                            // how many pieces the track is cut into
const along = curve.getSpacedPoints(N);

// A flat ribbon along the track from `in` to `out` (distances from the middle line; + is to the left).
function ribbon(inner, outer, y, material, stripes) {
  const pos = [], col = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = along[i % N], t = curve.getTangentAt((i % N) / N), left = new THREE.Vector3(-t.z, 0, t.x);
    for (const d of [inner, outer]) pos.push(p.x + left.x * d, y, p.z + left.z * d);
    if (stripes) {                                        // curbs: red and white blocks
      const c = Math.floor(i / 2) % 2 ? [0.85, 0.1, 0.1] : [0.95, 0.95, 0.95];
      col.push(...c, ...c);
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (stripes) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
const road = ribbon(TRACK_W / 2, -TRACK_W / 2, 0.05, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.9, side: THREE.DoubleSide }));
const curbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
ribbon(TRACK_W / 2, TRACK_W / 2 + 1.6, 0.08, curbMat, true);
ribbon(-TRACK_W / 2, -TRACK_W / 2 - 1.6, 0.08, curbMat, true);
// The white dashed line down the middle.
const dashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
for (let i = 0; i < N; i += 6) {
  const p = along[i], t = curve.getTangentAt(i / N);
  const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 3), dashMat);
  dash.rotation.set(-Math.PI / 2, 0, Math.atan2(t.x, t.z));
  dash.position.set(p.x, 0.07, p.z);
  scene.add(dash);
}

// ---- The start/finish line: a checkered strip across the track, with a gantry over it ----
const START = 0, sp = along[START], st = curve.getTangentAt(START), sl = new THREE.Vector3(-st.z, 0, st.x);
const yaw = Math.atan2(st.x, st.z);
const check = (() => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 32;
  const x = c.getContext("2d");
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#fff"; x.fillRect(i * 16, j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  return t;
})();
const line = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, 1.75), new THREE.MeshStandardMaterial({ map: check, roughness: 0.6 }));
line.rotation.set(-Math.PI / 2, 0, yaw);
line.position.set(sp.x, 0.09, sp.z);
scene.add(line);
const steel = new THREE.MeshStandardMaterial({ color: 0x8a929c, metalness: 0.6, roughness: 0.4 });
for (const s of [-1, 1]) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), steel);
  post.position.set(sp.x + sl.x * s * (TRACK_W / 2 + 2.5), 4, sp.z + sl.z * s * (TRACK_W / 2 + 2.5));
  post.castShadow = true;
  scene.add(post);
}
const bannerTex = (() => {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#0a1428"; x.fillRect(0, 0, 1024, 128);
  x.font = "bold 84px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#6ae8ff"; x.fillText("ION OVERDRIVE", 512, 68);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  return t;
})();
const banner = new THREE.Mesh(new THREE.BoxGeometry(TRACK_W + 6, 2.2, 0.4), [steel, steel, steel, steel, new THREE.MeshStandardMaterial({ map: bannerTex, emissive: 0xffffff, emissiveMap: bannerTex, emissiveIntensity: 0.4 }), new THREE.MeshStandardMaterial({ map: bannerTex, emissive: 0xffffff, emissiveMap: bannerTex, emissiveIntensity: 0.4 })]);
banner.position.set(sp.x, 8.6, sp.z);
banner.rotation.y = yaw;                                  // (across the track)
banner.castShadow = true;
scene.add(banner);

// ---- A grandstand beside the start (steps of seats with a roof) ----
{
  const out = sl.clone().multiplyScalar(-(TRACK_W / 2 + 14)), c = sp.clone().add(out);
  const stand = new THREE.Group();
  const seat = new THREE.MeshStandardMaterial({ color: 0x2a6ad8, roughness: 0.7 }), concrete = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.9 });
  for (let k = 0; k < 6; k++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(60, 1.2, 2.2), k % 2 ? seat : concrete);
    step.position.set(0, 0.6 + k * 1.2, k * 2.2);
    step.castShadow = step.receiveShadow = true;
    stand.add(step);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(62, 0.4, 16), new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.5 }));
  roof.position.set(0, 12, 5.5); roof.castShadow = true; stand.add(roof);
  for (const x of [-29, 0, 29]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 12, 0.6), steel); p.position.set(x, 6, 12.5); stand.add(p); }
  stand.position.copy(c);
  stand.lookAt(sp.x, 0, sp.z); stand.rotation.y += Math.PI;   // (the seats rise away from the track)
  scene.add(stand);
}

// ---- Trees around the field (not on the track): round trees, cactuses or pines ----
{
  let trunkGeo, leafGeo;
  if (TRACK.trees === "cactus") {                         // a tall green column with two arms
    trunkGeo = new THREE.CylinderGeometry(0.55, 0.65, 6, 8); trunkGeo.translate(0, 3, 0);
    leafGeo = new THREE.BoxGeometry(3.2, 0.8, 0.8); leafGeo.translate(0, 3.2, 0);
  } else if (TRACK.trees === "pine") {                     // a short trunk and a tall dark cone
    trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 2.5, 7); trunkGeo.translate(0, 1.25, 0);
    leafGeo = new THREE.ConeGeometry(2.8, 8, 8); leafGeo.translate(0, 6, 0);
  } else {                                                // a trunk and a round top
    trunkGeo = new THREE.CylinderGeometry(0.4, 0.6, 4, 7); trunkGeo.translate(0, 2, 0);
    leafGeo = new THREE.IcosahedronGeometry(3.4, 1); leafGeo.translate(0, 6.5, 0);
  }
  const spots = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nearTrack = (x, z) => { for (let i = 0; i < N; i += 3) if (Math.hypot(along[i].x - x, along[i].z - z) < TRACK_W / 2 + 12) return true; return false; };
  while (spots.length < TRACK.treeCount) {
    const x = (rand() - 0.5) * 900, z = (rand() - 0.5) * 900;
    if (!nearTrack(x, z) && Math.hypot(x - sp.x, z - sp.z) > 60) spots.push([x, z, 0.7 + rand() * 0.7]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: TRACK.trunk }), spots.length);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: TRACK.leaves, roughness: 0.9 }), spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(([x, z, s], i) => { m.makeScale(s, s, s).setPosition(x, 0, z); trunks.setMatrixAt(i, m); leaves.setMatrixAt(i, m); });
  trunks.castShadow = leaves.castShadow = true;
  scene.add(trunks, leaves);
}

// ---- The camera follows the car (see src/car.js). ----

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  updateCar(dt);                                          // (moves your car and the camera, in src/car.js)
  updateRacers(dt);                                       // (moves the AI racers, in src/racers.js)
  updateRace(dt);                                         // (laps, positions and the finish, in src/race.js)
  updateBestLap(dt);                                      // (best lap times, in src/bestlap.js)
  updateOnline(dt);                                       // (online races, in src/online.js)
  updateMinimap();                                        // (the map in the corner, in src/minimap.js)
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
window.addEventListener("load", () => requestAnimationFrame(frame));   // (starts once the other scripts have loaded too)
