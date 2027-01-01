// Ion Overdrive: the race track (the map). It builds the track picked in src/tracks.js (TRACK):
//  - one closed track with curves, on a big field (grass, sand or snow);
//  - red and white curbs along both edges, a checkered start/finish line;
//  - a grandstand by the start (seats, stairs, railings, a roof and a sign; the crowd is in src/crowd.js), trees (round trees, cactuses, pines, palms, rocks or glowing crystals) around;
//  - Neon City and Neon Harbor: night, tall buildings with lit windows, glowing curbs and street lights.
//  - other night tracks (Midnight Dunes, Frozen Night, Moon Base, Crystal Caverns) have glowing curbs too.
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
scene.fog = new THREE.Fog(TRACK.sky, TRACK.night ? 220 : 300, TRACK.night ? 750 : 900);
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 2000);

// ---- Light: sun and sky (at night: a dim blue sky light and the moon) ----
scene.add(TRACK.night ? new THREE.HemisphereLight(0x6a78e8, TRACK.hemiGround, 0.32) : new THREE.HemisphereLight(0xdff0ff, TRACK.hemiGround, 0.7));
const sun = TRACK.night ? new THREE.DirectionalLight(0xa8b4ff, 0.45) : new THREE.DirectionalLight(0xfff4e0, 1.1);
sun.position.set(150, 250, 100);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -320, right: 320, top: 320, bottom: -320, near: 10, far: 700 });
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// ---- The field (grass, sand or snow) ----
const groundMat = new THREE.MeshStandardMaterial({ color: TRACK.ground, roughness: 1 });
if (TRACK.trees === "buildings") {                        // in the city at night the ground has faint glowing grid lines (city blocks)
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = "#2a5ab0"; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.encoding = THREE.sRGBEncoding;
  groundMat.emissive.set(0xffffff); groundMat.emissiveMap = t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---- The track: a smooth closed loop through these points (meters) ----
const TRACK_W = 14;
const points = TRACK.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
const curve = new THREE.CatmullRomCurve3(points, true, "centripetal");
const N = TRACK.pieces || 600;                            // how many pieces the track is cut into (a very long track has more)
const along = curve.getSpacedPoints(N);
// A one-way level (TRACK.finishAt): the finish line is far from the start, at piece FIN. The road from there back
// round to the start is never driven, so it isn't drawn (`shown`); the race ends at the finish line (src/race.js).
const FIN = TRACK.finishAt ? Math.round(TRACK.finishAt * N) : 0;
const shown = (i) => !FIN || (i % N) <= FIN + 70 || (i % N) >= N - 70;

// A flat ribbon along the track from `in` to `out` (distances from the middle line; + is to the left).
// With `tile` (meters), it also gets texture coordinates: across from 0 to 1, along the road 1 per `tile` meters.
// ---- A secret shortcut (on some levels): a narrow dirt path that leaves the road and comes back further on. ----
// SC.pts are the points down its middle, from where it leaves the road (piece SC.a) to where it comes back (SC.b).
// It bends left and right on the way. The hedges, rocks and how it drives are in src/shortcuts.js.
const SC_W = 7;                                           // (how wide the dirt path is: half the road)
const SC = TRACK.shortcut ? (() => {
  const [fa, fb, round] = TRACK.shortcut, a = Math.round(fa * N), b = Math.round(fb * N), P = along[a], Q = along[b], d = P.distanceTo(Q);
  const c = new THREE.CubicBezierCurve3(P, P.clone().addScaledVector(curve.getTangentAt(a / N), d * round),   // (a smooth curve that leaves and joins the road gently)
    Q.clone().addScaledVector(curve.getTangentAt(b / N), -d * round), Q);
  const pts = c.getSpacedPoints(Math.ceil(c.getLength() / 2));
  const M = pts.length - 1, out = pts.map((p, k) => {           // (plus a gentle wiggle left and right in the middle)
    const u = k / M, t = c.getTangentAt(u), w = TRACK.shortcut[3] === "tunnel" ? 0 : Math.sin(u * Math.PI * 4) * Math.sin(u * Math.PI) * 2;   // (a tunnel is smooth)
    return p.clone().add(new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(w));
  });
  let len = 0; for (let k = 1; k <= M; k++) len += out[k].distanceTo(out[k - 1]);
  return { a, b, len, pts: out };
})() : null;
// Is (x, z) on the shortcut? Gives how far along it (0 to 1), or -1.
function onShortcut(x, z) {
  if (!SC) return -1;
  let best = Infinity, k = 0;
  for (let i = 0; i < SC.pts.length; i++) { const d = (SC.pts[i].x - x) ** 2 + (SC.pts[i].z - z) ** 2; if (d < best) { best = d; k = i; } }
  return Math.sqrt(best) < SC_W / 2 + 0.6 ? k / (SC.pts.length - 1) : -1;
}
const nearShortcut = (x, z, gap) => SC && SC.pts.some((p, i) => i % 2 === 0 && Math.hypot(p.x - x, p.z - z) < SC_W / 2 + gap);
const alongDist = [0];                                    // (how far along the road each piece is, in meters)
for (let i = 1; i <= N; i++) alongDist.push(alongDist[i - 1] + along[i % N].distanceTo(along[i - 1]));
function ribbon(inner, outer, y, material, stripes, tile) {
  const pos = [], col = [], idx = [], uv = [];
  for (let i = 0; i <= N; i++) {
    if (tile) uv.push(0, alongDist[i] / tile, 1, alongDist[i] / tile);
    const p = along[i % N], t = curve.getTangentAt((i % N) / N), left = new THREE.Vector3(-t.z, 0, t.x);
    for (const d of [inner, outer]) pos.push(p.x + left.x * d, y, p.z + left.z * d);
    if (stripes) {                                        // curbs: red and white blocks
      const [c1, c2] = TRACK.curbs || [[0.85, 0.1, 0.1], [0.95, 0.95, 0.95]];   // (red and white, or the track's own colors)
      const c = Math.floor(i / 2) % 2 ? c1 : c2;
      col.push(...c, ...c);
    }
    if (i < N && shown(i) && shown(i + 1)) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  if (stripes) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (tile) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
// The asphalt: a picture of one 14 m square of road, repeated along it. Little light and dark specks, a few cracks
// and patches, darker tire tracks where the cars drive, and white lines along both edges.
const asphalt = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = "#9a9a9a"; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 9000; k++) { const v = Math.floor(120 + rnd() * 70); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5); }
  for (let k = 0; k < 5; k++) {                           // (darker patches where the road was fixed)
    x.fillStyle = "rgba(60,60,60,0.25)"; x.fillRect(30 + rnd() * 180, rnd() * 230, 18 + rnd() * 30, 12 + rnd() * 26);
  }
  x.strokeStyle = "rgba(40,40,40,0.55)"; x.lineWidth = 1.2;  // (thin cracks)
  for (let k = 0; k < 7; k++) {
    let px = 30 + rnd() * 196, py = rnd() * 256; x.beginPath(); x.moveTo(px, py);
    for (let j = 0; j < 6; j++) { px += (rnd() - 0.5) * 18; py += 4 + rnd() * 8; x.lineTo(px, py); }
    x.stroke();
  }
  for (const lane of [0.5 - 3.2 / TRACK_W, 0.5 + 3.2 / TRACK_W]) for (const w of [-0.9, 0.9]) {   // (tire tracks)
    const g = x.createLinearGradient((lane + (w - 0.5) / TRACK_W) * 256, 0, (lane + (w + 0.5) / TRACK_W) * 256, 0);
    g.addColorStop(0, "rgba(50,50,50,0)"); g.addColorStop(0.5, "rgba(50,50,50,0.22)"); g.addColorStop(1, "rgba(50,50,50,0)");
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  x.fillStyle = "#f2f2f2";                                // (white lines along both edges)
  x.fillRect(256 * 0.025, 0, 256 * 0.022, 256); x.fillRect(256 * (1 - 0.047), 0, 256 * 0.022, 256);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
})();
const road = ribbon(TRACK_W / 2, -TRACK_W / 2, 0.05, new THREE.MeshStandardMaterial({ color: TRACK.night ? 0x4a5068 : 0x6a6e76, map: asphalt, roughness: 0.9, side: THREE.DoubleSide }), false, TRACK_W);
const curbMat = TRACK.night                               // (at night the curbs glow)
  ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
ribbon(TRACK_W / 2, TRACK_W / 2 + 1.6, 0.08, curbMat, true);
ribbon(-TRACK_W / 2, -TRACK_W / 2 - 1.6, 0.08, curbMat, true);
// The white dashed line down the middle.
const dashMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
for (let i = 0; i < N; i += 6) {
  if (!shown(i)) continue;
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
if (FIN) {                                                // (a one-way level: a second gantry, the finish, far away at the end)
  const fp = along[FIN], ft = curve.getTangentAt(FIN / N), fl = new THREE.Vector3(-ft.z, 0, ft.x), fyaw = Math.atan2(ft.x, ft.z);
  const fline = line.clone(); fline.rotation.set(-Math.PI / 2, 0, fyaw); fline.position.set(fp.x, 0.09, fp.z); scene.add(fline);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), steel);
    post.position.set(fp.x + fl.x * s * (TRACK_W / 2 + 2.5), 4, fp.z + fl.z * s * (TRACK_W / 2 + 2.5)); scene.add(post);
  }
  const ft2 = (() => {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 128; const x = c.getContext("2d");
    x.fillStyle = "#0a1428"; x.fillRect(0, 0, 1024, 128); x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillStyle = "#ffd23a"; x.fillText("FINISH", 512, 68);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  })();
  const fm = new THREE.MeshStandardMaterial({ map: ft2, emissive: 0xffffff, emissiveMap: ft2, emissiveIntensity: 0.5 });
  const fb = new THREE.Mesh(new THREE.BoxGeometry(TRACK_W + 6, 2.2, 0.4), [steel, steel, steel, steel, fm, fm]);
  fb.position.set(fp.x, 8.6, fp.z); fb.rotation.y = fyaw; scene.add(fb);
}

// ---- A grandstand beside the start: rows of seats, stairs, railings, a roof and a crowd of fans ----
// The crowd (in src/crowd.js) bounces and waves flags, and cheers harder when cars go past.
const standSpot = sp.clone().add(sl.clone().multiplyScalar(-(TRACK_W / 2 + 14)));
const stand = new THREE.Group();
{
  const W = 60, ROWS = 8, RH = 0.9, RD = 1.7;                     // (width, rows of seats, each row's height and depth)
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb8bcc0, roughness: 0.9 });
  const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x8a8e94, roughness: 0.95 });
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; stand.add(m); return m; };
  // The steps of concrete, and a wall at the front and the back.
  for (let k = 0; k < ROWS; k++) box(W, RH, RD, concrete, 0, RH / 2 + k * RH, 1.5 + k * RD + RD / 2);
  box(W, 1.2, 0.4, darkConcrete, 0, 0.6, 1.3);                                     // (the low wall in front)
  box(W, ROWS * RH + 3, 0.5, darkConcrete, 0, (ROWS * RH + 3) / 2, 1.5 + ROWS * RD + 0.25);   // (the back wall)
  for (const x of [-W / 2 - 0.25, W / 2 + 0.25]) {               // (side walls, shaped like the steps)
    const sh = new THREE.Shape(); sh.moveTo(1.3, 0); sh.lineTo(1.5 + ROWS * RD + 0.5, 0); sh.lineTo(1.5 + ROWS * RD + 0.5, ROWS * RH + 3); sh.lineTo(1.5, 1.4); sh.lineTo(1.3, 1.4);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }); g.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(g, darkConcrete); m.position.x = x + 0.25; m.castShadow = true; stand.add(m);
  }
  // Seats: one little seat per spot, in team colors, with gaps for 3 stairways.
  const seatColors = [0x2a6ad8, 0x2a6ad8, 0xe8ecf0, 0xe83a2a].map((c) => new THREE.Color(c));
  const seatSpots = [];
  for (let k = 0; k < ROWS; k++) for (let x = -W / 2 + 0.6; x < W / 2 - 0.4; x += 0.75) {
    if ([-15, 0, 15].some((sx) => Math.abs(x - sx) < 1.0)) continue;
    seatSpots.push([x, (k + 1) * RH, 1.5 + k * RD + 0.75, k]);
  }
  const seatGeo = new THREE.BoxGeometry(0.6, 0.35, 0.55); seatGeo.translate(0, 0.17, 0);
  const backGeo = new THREE.BoxGeometry(0.6, 0.5, 0.08); backGeo.translate(0, 0.45, 0.3);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const seats = new THREE.InstancedMesh(seatGeo, seatMat, seatSpots.length), backs = new THREE.InstancedMesh(backGeo, seatMat, seatSpots.length);
  const m4 = new THREE.Matrix4();
  seatSpots.forEach(([x, y, z, k], i) => {
    m4.makeTranslation(x, y, z); seats.setMatrixAt(i, m4); backs.setMatrixAt(i, m4);
    const c = seatColors[(k + Math.floor((x + 30) / 15)) % 4]; seats.setColorAt(i, c); backs.setColorAt(i, c);
  });
  stand.add(seats, backs);
  // Stairways: yellow-edged steps down the middle of each gap.
  const yellow = new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.6 });
  for (const sx of [-15, 0, 15]) for (let k = 0; k < ROWS * 2; k++) box(1.4, 0.06, 0.12, yellow, sx, (Math.floor(k / 2) + 1) * RH - (k % 2 ? 0 : RH / 2) + 0.03, 1.5 + k * RD / 2 + 0.06);
  // Railings along the front wall and down the stairs.
  const rail = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.8, roughness: 0.3 });
  box(W, 0.08, 0.08, rail, 0, 2.2, 1.3);
  for (let x = -W / 2; x <= W / 2; x += 3) box(0.06, 1.0, 0.06, rail, x, 1.7, 1.3);
  for (const sx of [-15, 0, 15]) for (const d of [-0.75, 0.75]) {
    const len = Math.hypot(ROWS * RD, ROWS * RH), r = box(0.07, 0.07, len, rail, sx + d, 1.0 + ROWS * RH / 2, 1.5 + ROWS * RD / 2);
    r.rotation.x = -Math.atan2(ROWS * RH, ROWS * RD);
  }
  // The roof: a slanted white roof held up by steel posts at the back, with a sign along the front edge.
  const roofY = ROWS * RH + 6;
  const roof = box(W + 4, 0.35, ROWS * RD + 5, new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.5 }), 0, roofY, 1.5 + (ROWS * RD) / 2 - 0.5);
  roof.rotation.x = -0.06;
  for (let x = -W / 2; x <= W / 2 + 0.1; x += 10) {
    box(0.5, roofY, 0.5, steel, x, roofY / 2, 1.5 + ROWS * RD + 0.9);
    const beam = box(0.3, 0.5, ROWS * RD + 5, steel, x, roofY - 0.4, 1.5 + (ROWS * RD) / 2 - 0.5); beam.rotation.x = -0.06;
  }
  const signTex = (() => {
    const c = document.createElement("canvas"); c.width = 2048; c.height = 64; const x = c.getContext("2d");
    x.fillStyle = "#11131a"; x.fillRect(0, 0, 2048, 64);
    x.font = "bold 40px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    ["ION OVERDRIVE", "GO GO GO!", TRACK.name.toUpperCase(), "ION OVERDRIVE"].forEach((t, i) => { x.fillStyle = ["#4ad8ff", "#ffd23a", "#ff6ad5", "#4ad8ff"][i]; x.fillText(t, 256 + i * 512, 34); });
    return new THREE.CanvasTexture(c);
  })();
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, 1.2), signMat);
  sign.position.set(0, roofY - 0.9, 1.5 + (ROWS * RD) / 2 - 0.5 - (ROWS * RD + 5) / 2 - 0.05); sign.rotation.y = Math.PI; stand.add(sign);
  stand.userData = { W, ROWS, RH, RD, seatSpots };
  stand.position.copy(standSpot);
  stand.lookAt(sp.x, 0, sp.z); stand.rotation.y += Math.PI;   // (the seats rise away from the track)
  scene.add(stand);
}

// ---- Trees around the field (not on the track): round trees, cactuses, pines, palms, rocks or crystals ----
// Each kind is made of a few parts (a trunk, and leaves or arms). Every tree is turned a different way,
// and its leaves are a slightly different shade, so the forest doesn't look copied.
if (TRACK.trees !== "buildings") {
  const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
  let trunkParts, leafParts;
  if (TRACK.trees === "cactus") {                         // a tall column with two arms that bend upward
    trunkParts = [at(new THREE.CylinderGeometry(0.55, 0.65, 6, 8), 0, 3, 0)];
    leafParts = [at(new THREE.CylinderGeometry(0.3, 0.3, 1.4, 6).rotateZ(Math.PI / 2), 1.2, 3, 0), at(new THREE.CylinderGeometry(0.32, 0.32, 1.8, 6), 1.85, 3.8, 0),
      at(new THREE.CylinderGeometry(0.28, 0.28, 1.2, 6).rotateZ(Math.PI / 2), -1.1, 2.3, 0), at(new THREE.CylinderGeometry(0.3, 0.3, 1.5, 6), -1.6, 2.9, 0),
      at(new THREE.SphereGeometry(0.55, 8, 6), 0, 6, 0)];
  } else if (TRACK.trees === "pine") {                     // a short trunk and three cones stacked up
    trunkParts = [at(new THREE.CylinderGeometry(0.35, 0.5, 3, 7), 0, 1.5, 0)];
    leafParts = [at(new THREE.ConeGeometry(3.1, 4.4, 8), 0, 4.2, 0), at(new THREE.ConeGeometry(2.4, 3.8, 8), 0, 6.4, 0), at(new THREE.ConeGeometry(1.6, 3.2, 8), 0, 8.5, 0)];
  } else if (TRACK.trees === "palm") {                     // a leaning trunk, drooping leaves and coconuts
    trunkParts = [at(new THREE.CylinderGeometry(0.22, 0.42, 8, 7).rotateZ(0.12), -0.5, 4, 0), at(new THREE.SphereGeometry(0.35, 6, 5), -0.75, 7.9, 0.3), at(new THREE.SphereGeometry(0.35, 6, 5), -1.25, 7.8, -0.2)];
    leafParts = [];
    for (let k = 0; k < 7; k++) {                         // (each leaf is a long thin box that droops down from the top)
      const g = new THREE.BoxGeometry(0.9, 0.12, 4.2); g.translate(0, 0, 2.1); g.rotateX(0.45); g.rotateY((k / 7) * Math.PI * 2); g.translate(-1, 8.3, 0);
      leafParts.push(g);
    }
  } else if (TRACK.trees === "rock") {                     // a big lumpy rock with two smaller ones beside it
    trunkParts = [at(new THREE.DodecahedronGeometry(1.4, 0), 2.6, 0.7, 1), at(new THREE.DodecahedronGeometry(0.8, 0), -2.4, 0.4, -1.4)];
    leafParts = [at(new THREE.DodecahedronGeometry(3, 0).scale(1, 0.75, 1), 0, 1.6, 0)];
  } else if (TRACK.trees === "bricks") {                   // toy bricks: a brick trunk and a stack of bricks with studs on top
    trunkParts = [at(new THREE.BoxGeometry(1.2, 3, 1.2), 0, 1.5, 0)];
    leafParts = [at(new THREE.BoxGeometry(5, 1.6, 3.4), 0, 3.8, 0), at(new THREE.BoxGeometry(3.4, 1.6, 3.4), 0, 5.4, 0), at(new THREE.BoxGeometry(1.8, 1.6, 1.8), 0, 7, 0)];
    for (const [sx, sy, sz] of [[-1.6, 4.75, -0.8], [1.6, 4.75, 0.8], [-0.8, 6.35, 0.8], [0.8, 6.35, -0.8], [0, 7.95, 0]])
      leafParts.push(at(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), sx, sy, sz));
  } else if (TRACK.trees === "crystal") {                  // a tall pointy crystal and two short ones (they glow)
    trunkParts = [at(new THREE.OctahedronGeometry(1.6, 0).scale(1, 2.2, 1), 2.4, 2.2, 0.8), at(new THREE.OctahedronGeometry(1.1, 0).scale(1, 2, 1).rotateZ(0.4), -2.2, 1.6, -0.6)];
    leafParts = [at(new THREE.OctahedronGeometry(2.2, 0).scale(1, 3.2, 1), 0, 6, 0)];
  } else {                                                // a trunk and a bumpy round top made of three balls
    trunkParts = [at(new THREE.CylinderGeometry(0.4, 0.6, 4.4, 7), 0, 2.2, 0)];
    leafParts = [at(new THREE.IcosahedronGeometry(3.2, 1), 0, 6.5, 0), at(new THREE.IcosahedronGeometry(2.3, 1), 1.9, 5.6, 0.7), at(new THREE.IcosahedronGeometry(2.2, 1), -1.4, 7.7, -0.9)];
  }
  const spots = [];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nearTrack = (x, z) => { for (let i = 0; i < N; i += 3) if (shown(i) && Math.hypot(along[i].x - x, along[i].z - z) < TRACK_W / 2 + 12) return true; return false; };
  while (spots.length < TRACK.treeCount) {
    let x = (rand() - 0.5) * (TRACK.big ? 1300 : 900), z = (rand() - 0.5) * (TRACK.big ? 1300 : 900);
    if (FIN) {                                            // (a one-way level: trees all along the road, up to 250 m from it)
      const p = along[Math.floor(rand() * (FIN + 60))], a = rand() * Math.PI * 2, r = 20 + rand() * 230;
      x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r;
    }
    if (!nearTrack(x, z) && !nearShortcut(x, z, 9) && Math.hypot(x - sp.x, z - sp.z) > 60) spots.push([x, z, 0.7 + rand() * 0.7, rand() * Math.PI * 2, rand()]);
  }
  const glow = TRACK.trees === "crystal" ? 0.7 : 0;      // (crystals glow in the dark)
  const flat = TRACK.trees !== "palm";
  const brickCols = [0xe8352a, 0x2a6ae8, 0xffcc22, 0x2fbf3a, 0xffffff].map((c) => new THREE.Color(c));   // (toy bricks come in bright colors)                    // (flat-shaded faces: a neat low-poly look)
  const trunkMat = new THREE.MeshStandardMaterial({ color: TRACK.trunk, emissive: TRACK.trunk, emissiveIntensity: glow, flatShading: flat, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, emissive: TRACK.leaves, emissiveIntensity: glow, flatShading: flat });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), base = new THREE.Color(TRACK.leaves), shade = new THREE.Color();
  const build = (geo, mat, tint) => {
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, z, s, turn, c], i) => {
      m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s * (0.9 + c * 0.25), s));
      mesh.setMatrixAt(i, m);
      if (tint && TRACK.trees === "bricks") mesh.setColorAt(i, brickCols[Math.floor(c * 5) % 5]);
      else if (tint) mesh.setColorAt(i, shade.copy(base).offsetHSL((c - 0.5) * 0.05, (c - 0.5) * 0.15, (c - 0.5) * 0.12));
    });
    mesh.castShadow = true; scene.add(mesh);
  };
  for (const g of trunkParts) build(g, trunkMat, false);
  for (const g of leafParts) build(g, leafMat, true);
}

// ---- Neon City: tall buildings with lit windows and glowing roof edges, and street lights along the road ----
if (TRACK.trees === "buildings") {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Windows: a picture of a building's side with some windows lit, repeated up and across each building.
  const winTex = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = "#000"; x.fillRect(0, 0, 64, 128);
    for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) {
      const on = rand();
      x.fillStyle = on < 0.35 ? "#ffd98a" : on < 0.5 ? "#7fe8ff" : on < 0.58 ? "#ff8ae8" : "#0b0d18";
      x.fillRect(k * 16 + 4, r * 16 + 5, 8, 8);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding;
    return t;
  })();
  const nearTrack = (x, z, gap) => { for (let i = 0; i < N; i += 3) if (Math.hypot(along[i].x - x, along[i].z - z) < TRACK_W / 2 + gap) return true; return false; };
  const spots = [];
  while (spots.length < TRACK.treeCount) {
    const x = (rand() - 0.5) * 1000, z = (rand() - 0.5) * 1000, w = 12 + rand() * 12, d = 12 + rand() * 12;
    if (nearTrack(x, z, 10 + Math.max(w, d) * 0.75) || nearShortcut(x, z, 6 + Math.max(w, d) * 0.75) || Math.hypot(x - sp.x, z - sp.z) < 70) continue;
    if (spots.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.z - z) < (o.d + d) / 2 + 3)) continue;   // (no overlapping)
    spots.push({ x, z, w, d });
  }
  // Four heights. Each height gets its own copy of the window picture, repeated to fit (8 m wide, 16 m tall each).
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const neonColors = [0x22e8ff, 0xff3ad8, 0x8a5cff, 0xffd23a].map((c) => new THREE.Color(c));
  const trims = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), spots.length);
  const m = new THREE.Matrix4();
  let trimCount = 0;
  [24, 40, 64, 96].forEach((h, hi) => {
    const mine = spots.filter((_, i) => i % 4 === hi);
    const tex = winTex.clone(); tex.needsUpdate = true; tex.repeat.set(2, h / 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0x141826, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9 });
    const blocks = new THREE.InstancedMesh(box, mat, mine.length);
    mine.forEach((o, i) => {
      m.makeScale(o.w, h, o.d).setPosition(o.x, 0, o.z); blocks.setMatrixAt(i, m);
      if (i % 2 === 0) {                                  // a glowing edge around the roof of every other building
        m.makeScale(o.w + 0.8, 0.8, o.d + 0.8).setPosition(o.x, h + 0.4, o.z);
        trims.setMatrixAt(trimCount, m); trims.setColorAt(trimCount, neonColors[(i / 2 + hi) % 4]); trimCount++;
      }
    });
    blocks.castShadow = true;
    scene.add(blocks);
  });
  trims.count = trimCount;
  scene.add(trims);

  // Street lights: a pole with a glowing lamp every so often, on alternate sides, with a soft pool of light on the road.
  const poleGeo = new THREE.CylinderGeometry(0.15, 0.2, 7, 6); poleGeo.translate(0, 3.5, 0);
  const lampGeo = new THREE.BoxGeometry(0.8, 0.3, 2.4);
  const poolGeo = new THREE.CircleGeometry(7, 20); poolGeo.rotateX(-Math.PI / 2);
  const every = 14, count = Math.floor(N / every);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x2a2e3a, metalness: 0.6, roughness: 0.5 }), count);
  const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), count);
  const pools = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.11, depthWrite: false }), count);
  const q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), yAxis = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < count; k++) {
    const i = k * every, p = along[i], t = curve.getTangentAt(i / N), side = k % 2 ? 1 : -1;
    const lx = -t.z * side, lz = t.x * side;               // (to the left or right of the road)
    q.setFromAxisAngle(yAxis, Math.atan2(t.x, t.z));
    poles.setMatrixAt(k, m.compose(new THREE.Vector3(p.x + lx * (TRACK_W / 2 + 3), 0, p.z + lz * (TRACK_W / 2 + 3)), q, one));
    lamps.setMatrixAt(k, m.compose(new THREE.Vector3(p.x + lx * (TRACK_W / 2 + 2), 7, p.z + lz * (TRACK_W / 2 + 2)), q, one));
    pools.setMatrixAt(k, m.compose(new THREE.Vector3(p.x + lx * (TRACK_W / 4), 0.1 + k % 2 * 0.002, p.z + lz * (TRACK_W / 4)), q, one));
  }
  scene.add(poles, lamps, pools);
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
let timeScale = 1;                                         // (less than 1: slow motion, for the cliff jump clips in src/stunts.js)
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * timeScale; last = now;
  if (FIN) {                                              // (a one-way level is huge: the ground goes with you, its pattern stays put)
    ground.position.set(car.position.x, 0, car.position.z);
    if (groundMat.map) groundMat.map.offset.set(car.position.x / (1400 / groundMat.map.repeat.x), -car.position.z / (1400 / groundMat.map.repeat.y));
  }
  if (TRACK.big) {                                        // (a very big track: the sun and its shadows follow your car)
    sun.position.set(car.position.x + 150, 250, car.position.z + 100); sun.target.position.set(car.position.x, 0, car.position.z); sun.target.updateMatrixWorld();
  }
  updateCar(dt);                                          // (moves your car and the camera, in src/car.js)
  updateRacers(dt);                                       // (moves the AI racers, in src/racers.js)
  updateBoss(dt);                                         // (a boss race's intro clip, in src/boss.js)
  updateStunts(dt);                                       // (loop-the-loops and ramps over spikes on the daily level, in src/stunts.js)
  updateShortcuts(dt);                                    // (the secret shortcut's hedges, rocks and tunnel, in src/shortcuts.js; after the stunts, which set the car's height)
  updatePowerups(dt);                                     // (item boxes, turbo, shield and oil, in src/powerups.js)
  updateRace(dt);                                         // (laps, positions and the finish, in src/race.js)
  updateBadges(dt);                                       // (achievements, in src/achievements.js)
  updateChase(dt);                                        // (the police chase, in src/chase.js)
  updateBestLap(dt);                                      // (best lap times, in src/bestlap.js)
  updateOnline(dt);                                       // (online races, in src/online.js)
  updateMinimap();                                        // (the map in the corner, in src/minimap.js)
  updateScenery(dt);                                      // (clouds drifting, in src/scenery.js)
  updateCrowd(dt);                                        // (the fans in the grandstand, in src/crowd.js)
  updateEffects(dt);                                      // (tire smoke, dust, skid marks and sparks, in src/effects.js)
  updateWeather(dt);                                      // (rain or snow falling around the camera, in src/weather.js)
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
window.addEventListener("load", () => requestAnimationFrame(frame));   // (starts once the other scripts have loaded too)
