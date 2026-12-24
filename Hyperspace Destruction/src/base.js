// BASE: your home world. A huge metal city on the sea:
//  - metal roads with glowing lane lines, bridges over the canals, street lights;
//  - towers of metal and glass (with lit windows), blinking lights on the tallest ones;
//  - space cars: hover cars parked near the start that you can drive (E), and traffic driving around;
//  - a huge bridge east over the sea (towers, cables), to an island with a lighthouse.
//
// createBase(scene, world) returns { cars, traffic, boxes, boxesAt(x, z), place(car), update(dt, you, driving) }.
// The city's layout (roads, canals, the sea) is CITY in world.js.

// A hover car. Its front points to -Z (the same way as the ranger and the ship).
// Its parts are joined into one shape per material, made once and shared by every car (so many cars stay fast to draw).
const CAR_SHAPES = {};
const CAR_MATS = {
  dark: new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.6, roughness: 0.45 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.4 }),
  glow: new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x5fe8ff, emissiveIntensity: 2.2 }),
  head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 2.5 }),
  tail: new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff1a1a, emissiveIntensity: 2.2 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f2ee, metalness: 0.1, roughness: 0.35 }),
  fire: new THREE.MeshStandardMaterial({ color: 0xffd0a0, emissive: 0xff8a3a, emissiveIntensity: 3 }),
  sign: (() => {                                      // a glowing TAXI sign
    const c = document.createElement("canvas"); c.width = 128; c.height = 48;
    const x = c.getContext("2d");
    x.fillStyle = "#ffe14a"; x.fillRect(0, 0, 128, 48);
    x.fillStyle = "#1a1a1a"; x.font = "bold 34px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("TAXI", 64, 26);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.4 });
  })()
};
const PAINTS = {};
let UNDER_MAT = null;
// kind: "car" (hovers over the road), "flyer" (a flying car with wings and jets), "taxi" (a yellow flying car with a TAXI sign) or "boat".
function carShapes(kind) {
  const parts = {};
  const add = (geo, key, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)), new THREE.Vector3(sx, sy, sz)));
    (parts[key] = parts[key] || []).push(g);
  };
  const ball = new THREE.SphereGeometry(1, 40, 20);
  if (kind === "boat") return joinShapes(boatParts(add, ball, parts));
  add(ball, "paint", 0, 0.45, 0, 1.05, 0.4, 2.25);                         // the smooth body
  add(new THREE.BoxGeometry(2.0, 0.28, 3.6), "dark", 0, 0.25, 0.1);           // the skirt underneath
  add(ball, "glass", 0, 0.72, 0.15, 0.72, 0.42, 1.05);                      // the glass bubble on top
  add(new THREE.BoxGeometry(0.08, 0.5, 0.9), "paint", 0, 0.95, 1.6, 1, 1, 1, -0.5);   // a tail fin
  const pod = new THREE.CylinderGeometry(0.27, 0.3, 1.2, 20);
  pod.rotateX(Math.PI / 2);
  const disc = new THREE.CircleGeometry(0.24, 20);
  disc.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                  // four hover engines with glowing bottoms
    add(pod, "dark", sx * 1.02, 0.28, sz * 1.25);
    add(disc, "glow", sx * 1.02, 0.0, sz * 1.25);
  }
  for (const sx of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.42, 0.1, 0.06), "head", sx, 0.47, -2.2);
  add(new THREE.BoxGeometry(1.5, 0.08, 0.06), "tail", 0, 0.5, 2.22);
  if (kind === "taxi") add(new THREE.BoxGeometry(0.9, 0.3, 0.3), "sign", 0, 1.22, 0.25);   // the TAXI sign on the roof
  if (kind === "flyer" || kind === "taxi") {                               // wings and two jets at the back
    for (const sx of [-1, 1]) {
      const wing = new THREE.BoxGeometry(1.5, 0.07, 1.3);
      wing.translate(sx * 0.75, 0, 0);
      add(wing, "paint", sx * 0.9, 0.5, 0.7);
      add(new THREE.BoxGeometry(0.06, 0.45, 0.7), "paint", sx * 2.2, 0.68, 0.9);   // wing tips
      const jet = new THREE.CylinderGeometry(0.22, 0.28, 1.0, 16); jet.rotateX(Math.PI / 2);
      add(jet, "dark", sx * 0.6, 0.55, 2.0);
      const flame = new THREE.CircleGeometry(0.2, 16);
      add(flame, "fire", sx * 0.6, 0.55, 2.51);
    }
  }
  return joinShapes(parts);
}
// A speedboat: a pointed hull, a white deck, a windscreen, seats and a motor at the back.
function boatParts(add, ball, parts) {
  const hull = new THREE.BoxGeometry(2.3, 0.9, 5.2, 6, 3, 12), hp = hull.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const front = Math.max(0, (-z - 0.8) / 1.8);                      // narrower toward the pointed front
    hp.setX(i, x * (1 - front * front * 0.95) * (y < 0 ? 0.55 + 0.45 * (1 + y / 0.45) : 1));   // (a V shape underneath)
    hp.setY(i, y + front * front * 0.35 * (y < 0 ? 1 : 0.4));       // (the front lifts up)
  }
  hull.computeVertexNormals();
  add(hull, "paint", 0, 0.15, 0);
  add(new THREE.BoxGeometry(2.0, 0.08, 3.4), "white", 0, 0.62, 0.55);       // the deck
  add(new THREE.BoxGeometry(1.9, 0.55, 0.06), "glass", 0, 0.95, -0.75, 1, 1, 1, -0.6);   // the windscreen
  add(new THREE.BoxGeometry(1.7, 0.4, 0.6), "white", 0, 0.82, -0.35);     // the dashboard
  for (const sx of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.6, 0.35, 0.6), "dark", sx, 0.85, 0.6);   // seats
  add(new THREE.BoxGeometry(1.8, 0.35, 0.5), "dark", 0, 0.85, 1.75);      // the back seat
  add(new THREE.BoxGeometry(0.5, 0.9, 0.55), "dark", 0, 0.6, 2.75);       // the motor
  add(new THREE.BoxGeometry(2.32, 0.12, 4.0), "white", 0, 0.38, 0.4);     // a white stripe on the sides
  return parts;
}
function joinShapes(parts) {
  const shapes = {};
  for (const key in parts) {
    const n = parts[key].reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let at = 0;
    for (const g of parts[key]) { pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3); at += g.attributes.position.count; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    geo.computeBoundingSphere();
    shapes[key] = geo;
  }
  return shapes;
}
function makeHoverCar(color, kind = "car") {
  const shapes = CAR_SHAPES[kind] = CAR_SHAPES[kind] || carShapes(kind);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  PAINTS[color] = PAINTS[color] || new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.25 });
  for (const key in shapes) {
    const m = new THREE.Mesh(shapes[key], key === "paint" ? PAINTS[color] : CAR_MATS[key]);
    m.castShadow = true;
    body.add(m);
  }
  // A soft blue glow on the ground under it.
  if (!UNDER_MAT) {
    const gc = document.createElement("canvas"); gc.width = gc.height = 64;
    const gx = gc.getContext("2d"), grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(120,230,255,0.7)"); grad.addColorStop(1, "rgba(120,230,255,0)");
    gx.fillStyle = grad; gx.fillRect(0, 0, 64, 64);
    UNDER_MAT = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), UNDER_MAT);
  under.rotation.x = -Math.PI / 2;
  under.visible = kind !== "boat";
  root.add(under);
  root.rotation.order = "YXZ";
  return { root, body, glows: [], under };
}

function createBase(scene, world) {
  const C = CITY, top = C.top, rand = mulberry(PLANET.seed), half = C.half;
  const base = { cars: [], traffic: [], boxes: [] };
  const blinkers = [];

  // ---- Pictures drawn in code ----
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
    return t;
  }
  // The road: dark metal, white edge lines and a dashed glowing middle line. (Across = v, along = u.)
  const roadPaint = (lines) => (x, w, h) => {
    x.fillStyle = lines ? "#000" : "#2b3036"; x.fillRect(0, 0, w, h);
    if (!lines) for (let i = 0; i < 2500; i++) { const g = 30 + Math.random() * 40; x.fillStyle = `rgba(${g},${g + 3},${g + 8},0.5)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.fillStyle = lines ? "#555" : "#d8dde2"; x.fillRect(0, h * 0.05, w, h * 0.03); x.fillRect(0, h * 0.92, w, h * 0.03);
    x.fillStyle = lines ? "#4ad8ff" : "#8af0ff"; x.fillRect(0, h * 0.485, w * 0.5, h * 0.03);
  };
  const roadMap = canvasTex(256, 256, roadPaint(false)), roadGlow = canvasTex(256, 256, roadPaint(true));
  roadMap.encoding = roadGlow.encoding = THREE.sRGBEncoding;
  // Building sides: a 16 m x 16 m piece of wall with 4 x 4 windows. Some windows are lit.
  function facade(glassy) {
    const map = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = glassy ? "#8a96a4" : "#9aa0a8"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const g = x.createLinearGradient(0, j * 64, 0, j * 64 + 64);
        g.addColorStop(0, glassy ? "#3a5a7a" : "#2a3644"); g.addColorStop(1, glassy ? "#16263a" : "#121a24");
        x.fillStyle = g;
        if (glassy) x.fillRect(i * 64 + 3, j * 64 + 4, 58, 54); else x.fillRect(i * 64 + 14, j * 64 + 14, 36, 34);
      }
      x.fillStyle = "rgba(0,0,0,0.25)"; for (let j = 0; j < 4; j++) x.fillRect(0, j * 64 + 60, w, 4);
    });
    map.encoding = THREE.sRGBEncoding;
    const lit = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        if (Math.random() > 0.3) continue;
        x.fillStyle = Math.random() < 0.5 ? "#ffd89a" : "#cfe8ff";
        if (glassy) x.fillRect(i * 64 + 3, j * 64 + 4, 58, 54); else x.fillRect(i * 64 + 14, j * 64 + 14, 36, 34);
      }
    });
    lit.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 0.35, metalness: glassy ? 0.85 : 0.6, roughness: glassy ? 0.12 : 0.35, envMapIntensity: 1.2 });
  }

  // ---- Everything made of boxes goes into big shapes: one per kind for each 400 m piece of the city (fast to draw) ----
  const CH = 400, buckets = new Map();
  const bucket = (kind, x, z) => {
    const key = kind + "|" + Math.floor(x / CH) + "|" + Math.floor(z / CH);
    let b = buckets.get(key);
    if (!b) buckets.set(key, b = { kind, a: [[], [], []] });
    return b.a;
  };
  const quad = (P, p0, p1, p2, p3, n, uv) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = [p0, p1, p2, p3][k];
      P[0].push(p[0], p[1], p[2]); P[1].push(n[0], n[1], n[2]); P[2].push(uv[k][0], uv[k][1]);
    }
  };
  // Buildings are kept in a grid of 50 m squares too, so the camera can quickly find the ones near it.
  const grid = new Map(), NONE = [], G = 50;
  base.boxesAt = (x, z) => grid.get(Math.floor(x / G) + "," + Math.floor(z / G)) || NONE;
  function solid(o) {
    world.obstacles.push(o); base.boxes.push(o);
    for (let i = Math.floor((o.x - o.hx) / G); i <= Math.floor((o.x + o.hx) / G); i++)
      for (let j = Math.floor((o.z - o.hz) / G); j <= Math.floor((o.z + o.hz) / G); j++) {
        const k = i + "," + j;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(o);
      }
    return o;
  }
  function box(kind, x, y0, z, w, h, d, isSolid = true) {
    const P = bucket(kind, x, z), y1 = y0 + h, uo = rand();
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hn = nx ? w / 2 : d / 2, hr = nx ? d / 2 : w / 2, rx = nz, rz = -nx;        // (right = up x normal)
      const cx = x + nx * hn, cz = z + nz * hn, W = hr * 2 / 16;
      const a = [cx - rx * hr, y0, cz - rz * hr], b = [cx + rx * hr, y0, cz + rz * hr];
      quad(P, a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], [nx, 0, nz], [[uo, y0 / 16], [uo + W, y0 / 16], [uo + W, y1 / 16], [uo, y1 / 16]]);
    }
    const R = bucket(kind === "glass" || kind === "metal" ? "roof" : kind, x, z);
    quad(R, [x - w / 2, y1, z + d / 2], [x + w / 2, y1, z + d / 2], [x + w / 2, y1, z - d / 2], [x - w / 2, y1, z - d / 2], [0, 1, 0],
      [[0, 0], [w / 8, 0], [w / 8, d / 8], [0, d / 8]]);
    return isSolid ? solid({ x, z, hx: w / 2, hz: d / 2, r: Math.hypot(w, d) / 2, top: y1 }) : null;
  }
  // A long beam that follows the bridge's arch (from x0 to x1, between z0 and z1, from b0 to b1 above the road).
  function arch(kind, x0, x1, n, z0, z1, b0, b1) {
    for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, ya = bridgeY(xa), yb = bridgeY(xb), P = bucket(kind, xa, (z0 + z1) / 2);
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      quad(P, [xa, ya + b1, z1], [xb, yb + b1, z1], [xb, yb + b1, z0], [xa, ya + b1, z0], [0, 1, 0], uv);
      quad(P, [xa, ya + b0, z0], [xb, yb + b0, z0], [xb, yb + b0, z1], [xa, ya + b0, z1], [0, -1, 0], uv);
      quad(P, [xa, ya + b0, z1], [xb, yb + b0, z1], [xb, yb + b1, z1], [xa, ya + b1, z1], [0, 0, 1], uv);
      quad(P, [xb, yb + b0, z0], [xa, ya + b0, z0], [xa, ya + b1, z0], [xb, yb + b1, z0], [0, 0, -1], uv);
    }
  }

  // The taxi stands (see the taxis below). No buildings right around them.
  base.places = [
    { name: "Start", x: -20, z: -42 },
    { name: "Boats (canal)", x: 30, z: -66 },
    { name: "Bridge", x: 1225, z: 26 },
    { name: "Top of the bridge", x: (C.bridge.x0 + C.bridge.x1) / 2, z: -9.5 },
    { name: "Island & lighthouse", x: C.island.x - 170, z: 40 },
    { name: "South sea edge", x: 3.5, z: -C.half + 10 },
    { name: "Far city corner", x: -1036, z: -1036 }
  ];
  // The train line: a loop over the roads 400 m out from the middle, with round corners (no buildings in the corners).
  const TR = { half: 400, r: 40, y: top + 14 };
  const TRAIN_CLEAR = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * (TR.half - TR.r / 2), b * (TR.half - TR.r / 2)]);
  // ---- The city's buildings ----
  // The pieces of land between the roads (and canals) where buildings go.
  const lines = [-half, ...C.roads, half], spans = [];
  for (let i = 0; i < lines.length - 1; i++) {
    let a = lines[i] + (i === 0 ? 4 : C.roadW / 2 + 4), b = lines[i + 1] - (i === lines.length - 2 ? 4 : C.roadW / 2 + 4);
    const canal = C.canals.find((c) => c > a && c < b);
    if (canal == null) spans.push([a, b]);
    else { spans.push([a, canal - C.canalW / 2 - 2], [canal + C.canalW / 2 + 2, b]); }
  }
  for (const [x0, x1] of spans) for (const [z0, z1] of spans) {
    if (x1 - x0 < 8 || z1 - z0 < 8) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (Math.abs(cx) < 80 && Math.abs(cz) < 80) continue;                // the four blocks around the start are an open square
    const nx = x1 - x0 > 40 ? 2 : 1, nz = z1 - z0 > 40 ? 2 : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx0 = x0 + (x1 - x0) * i / nx, lx1 = x0 + (x1 - x0) * (i + 1) / nx, lz0 = z0 + (z1 - z0) * j / nz, lz1 = z0 + (z1 - z0) * (j + 1) / nz;
      const w = (lx1 - lx0 - 3) * (0.75 + rand() * 0.25), d = (lz1 - lz0 - 3) * (0.75 + rand() * 0.25);
      if (base.places.some((p) => p.x > lx0 - 8 && p.x < lx1 + 8 && p.z > lz0 - 8 && p.z < lz1 + 8)) continue;   // an open square for a taxi stand
      if (TRAIN_CLEAR.some(([px, pz]) => px > lx0 - 26 && px < lx1 + 26 && pz > lz0 - 26 && pz < lz1 + 26)) continue;   // room for the train's curves
      const x = (lx0 + lx1) / 2, z = (lz0 + lz1) / 2, far = Math.max(Math.abs(x), Math.abs(z)) / half;
      const h = (16 + rand() * 40) * (1.9 - far * 1.1) * (rand() < 0.12 ? 1.8 : 1), kind = rand() < 0.5 ? "glass" : "metal";
      const o = box(kind, x, top, z, w, h, d);
      if (h > 45 && rand() < 0.7) {                                      // a narrower tower on top
        const h2 = h * (0.25 + rand() * 0.4);
        box(kind, x, top + h, z, w * 0.65, h2, d * 0.65, false);
        o.top = top + h + h2;
        if (h + h2 > 90) blinkers.push(new THREE.Vector3(x, top + h + h2 + 6, z));
      } else for (let k = 0; k < 2; k++) box("roof", x + (rand() - 0.5) * w * 0.6, top + h, z + (rand() - 0.5) * d * 0.6, 2 + rand() * 3, 1 + rand() * 1.5, 2 + rand() * 3, false);   // machines on the roof
    }
  }

  // ---- The huge bridge: a long arch over the sea, two giant towers and the cables that hold it up ----
  const B = C.bridge, I = C.island, len = B.x1 - B.x0, towers = [B.x0 + 250, B.x1 - 250], TOP = 132;
  arch("steel", B.x0, B.x1, 305, -B.width / 2, B.width / 2, -3, 0);                // the deck
  for (const s of [-1, 1]) {
    arch("steel", B.x0, B.x1, 305, s * 12.4 - 0.2, s * 12.4 + 0.2, 0, 1.3);           // the side rails
    for (let k = 0; k < 20; k++) {                                                  // (you can't drive off the bridge)
      const xa = B.x0 + len * k / 20, xb = B.x0 + len * (k + 1) / 20;
      solid({ x: (xa + xb) / 2, z: s * 12.6, hx: (xb - xa) / 2, hz: 0.3, r: (xb - xa) / 2, top: Math.max(bridgeY(xa), bridgeY(xb)) + 1.5, bottom: Math.min(bridgeY(xa), bridgeY(xb)) - 3 });
    }
  }
  for (const xT of towers) {
    for (const s of [-1, 1]) {
      box("steel", xT, -40, s * 16, 5, TOP + 40, 5);
      blinkers.push(new THREE.Vector3(xT, TOP + 2, s * 16));
    }
    for (const y of [70, TOP - 6]) box("steel", xT, y, 0, 5, 5, 37, false);              // the beams between the legs
    box("steel", xT, bridgeY(xT) - 7, 0, 5, 4, 37, false);
  }
  const ym = bridgeY((towers[0] + towers[1]) / 2) + 4;
  const cableY = (x) => {
    if (x < towers[0]) { const t = (x - B.x0) / (towers[0] - B.x0); return bridgeY(B.x0) + 2 + (TOP - 4) * t - Math.sin(Math.PI * t) * 8; }
    if (x > towers[1]) { const t = (B.x1 - x) / (B.x1 - towers[1]); return bridgeY(B.x1) + 2 + (TOP - 4) * t - Math.sin(Math.PI * t) * 8; }
    const u = (x - (towers[0] + towers[1]) / 2) / ((towers[1] - towers[0]) / 2);
    return ym + (TOP - 2 - ym) * u * u;
  };
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x5e6a78, metalness: 0.7, roughness: 0.4 });
  const hangers = [];
  for (const s of [-1, 1]) {
    const pts = [];
    for (let x = B.x0; x <= B.x1 + 0.1; x += 10) pts.push(new THREE.Vector3(x, cableY(x), s * 14));
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.55, 8), steelMat);
    cable.castShadow = true;
    scene.add(cable);
    for (let x = B.x0 + 10; x < B.x1; x += 10) { const h = cableY(x) - bridgeY(x); if (h > 1.5) hangers.push([x, s * 14, bridgeY(x) - 0.5, h + 0.5]); }
  }
  const hangGeo = new THREE.CylinderGeometry(0.1, 0.1, 1, 6); hangGeo.translate(0, 0.5, 0);
  const hang = new THREE.InstancedMesh(hangGeo, steelMat, hangers.length), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  hangers.forEach(([x, z, y, h], i) => hang.setMatrixAt(i, mtx.compose(new THREE.Vector3(x, y, z), q.identity(), new THREE.Vector3(1, h, 1))));
  scene.add(hang);

  // ---- The island at the end of the bridge: a metal pier with a few buildings and a lighthouse ----
  const gm = world.ground.material, rep = I.half * 2 / (900 / 110);
  const islandMap = gm.map.clone(), islandNormal = gm.normalMap.clone();
  for (const t of [islandMap, islandNormal]) { t.repeat.set(rep, rep); t.needsUpdate = true; }
  const islandGeo = new THREE.PlaneGeometry(I.half * 2, I.half * 2, 100, 100);
  islandGeo.rotateX(-Math.PI / 2); islandGeo.translate(I.x, top, I.z);
  const island = new THREE.Mesh(islandGeo, new THREE.MeshStandardMaterial({ color: PLANET.sand, map: islandMap, normalMap: islandNormal, metalness: 0.6, roughness: 0.42 }));
  island.receiveShadow = true;
  scene.add(island);
  for (const s of [-1, 1]) {
    box("steel", I.x, -40, I.z + s * (I.half - 0.5), I.half * 2, 42, 1, false);
    box("steel", I.x + s * (I.half - 0.5), -40, I.z, 1, 42, I.half * 2, false);
  }
  for (const [dx, dz, w, d, h] of [[-110, 90, 50, 40, 34], [-110, -95, 44, 50, 26], [-10, 120, 60, 36, 48], [-20, -120, 40, 40, 62], [70, -90, 46, 46, 30]])
    box(rand() < 0.5 ? "glass" : "metal", I.x + dx, top, I.z + dz, w, h, d);
  const LH = { x: I.x + 140, z: I.z + 110 };                     // the lighthouse: white and red rings, a glass top and a turning light
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }), red = new THREE.MeshStandardMaterial({ color: 0xc8202a, roughness: 0.5 });
  for (let k = 0; k < 6; k++) {
    const r0 = 6 - k * 0.45, r1 = 6 - (k + 1) * 0.45, ring = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 9, 32), k % 2 ? red : white);
    ring.position.set(LH.x, top + 4.5 + k * 9, LH.z);
    ring.castShadow = true;
    scene.add(ring);
  }
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4, 24), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0xffe9a0, emissiveIntensity: 2.5 }));
  lantern.position.set(LH.x, top + 56, LH.z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4, 24), red);
  cap.position.set(LH.x, top + 60, LH.z);
  scene.add(lantern, cap);
  const beamGeo = new THREE.CylinderGeometry(0.8, 10, 160, 24, 1, true); beamGeo.translate(0, 80, 0); beamGeo.rotateZ(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.copy(lantern.position);
  scene.add(beam);
  world.obstacles.push({ x: LH.x, z: LH.z, r: 6.3, top: top + 62 });

  const mastMat = new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 0.8, roughness: 0.3 });
  // ---- The train: an elevated track on pillars, 4 stations, and a 4-car train going round and round ----
  const tp = new THREE.CurvePath(), V3 = (x, z) => new THREE.Vector3(x, TR.y, z), H = TR.half, R = TR.r;
  tp.add(new THREE.LineCurve3(V3(-H + R, -H), V3(H - R, -H)));
  tp.add(new THREE.QuadraticBezierCurve3(V3(H - R, -H), V3(H, -H), V3(H, -H + R)));
  tp.add(new THREE.LineCurve3(V3(H, -H + R), V3(H, H - R)));
  tp.add(new THREE.QuadraticBezierCurve3(V3(H, H - R), V3(H, H), V3(H - R, H)));
  tp.add(new THREE.LineCurve3(V3(H - R, H), V3(-H + R, H)));
  tp.add(new THREE.QuadraticBezierCurve3(V3(-H + R, H), V3(-H, H), V3(-H, H - R)));
  tp.add(new THREE.LineCurve3(V3(-H, H - R), V3(-H, -H + R)));
  tp.add(new THREE.QuadraticBezierCurve3(V3(-H, -H + R), V3(-H, -H), V3(-H + R, -H)));
  const TL = tp.getLength(), NS = Math.ceil(TL / 4);
  const at = (s) => tp.getPointAt(((s % TL) + TL) % TL / TL), dirAt = (s) => tp.getTangentAt(((s % TL) + TL) % TL / TL);
  for (let i = 0; i < NS; i++) {                                  // the track: a steel beam with two rails on top
    const a = at(i * TL / NS), b = at((i + 1) * TL / NS), ta = dirAt(i * TL / NS), tb = dirAt((i + 1) * TL / NS);
    const na = [-ta.z, ta.x], nb = [-tb.z, tb.x], P = bucket("steel", a.x, a.z), uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const side = (o, y0, y1) => {                                // one side of the beam (at distance o from the middle)
      const A0 = [a.x + na[0] * o, a.y + y0, a.z + na[1] * o], B0 = [b.x + nb[0] * o, b.y + y0, b.z + nb[1] * o];
      const A1 = [A0[0], a.y + y1, A0[2]], B1 = [B0[0], b.y + y1, B0[2]];
      if (o > 0) quad(P, B0, A0, A1, B1, [na[0], 0, na[1]], uv); else quad(P, A0, B0, B1, A1, [-na[0], 0, -na[1]], uv);
    };
    const topQ = (o0, o1, y) => quad(P, [a.x + na[0] * o1, a.y + y, a.z + na[1] * o1], [b.x + nb[0] * o1, b.y + y, b.z + nb[1] * o1], [b.x + nb[0] * o0, b.y + y, b.z + nb[1] * o0], [a.x + na[0] * o0, a.y + y, a.z + na[1] * o0], [0, 1, 0], uv);
    side(2.2, -1.6, 0); side(-2.2, -1.6, 0); topQ(-2.2, 2.2, 0);
    for (const r of [-0.75, 0.75]) { side(r + 0.08, 0, 0.18); side(r - 0.08, 0, 0.18); topQ(r - 0.08, r + 0.08, 0.18); }
  }
  for (let s = 0; s < TL; s += 24) {                              // pillars
    const p = at(s);
    box("steel", p.x, top, p.z, 1.3, TR.y - 1.6 - top, 1.3, false);
    world.obstacles.push({ x: p.x, z: p.z, r: 0.9, top: TR.y });
  }
  const stations = [["South Station", 0, -H], ["East Station", H, 0], ["North Station", 0, H], ["West Station", -H, 0]].map(([name, x, z]) => {
    let best = 0, bd = Infinity;                                  // (where it is along the track)
    for (let s = 0; s < TL; s += 1) { const p = at(s), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }
    const t = dirAt(best), n = [-t.z, t.x];
    box("steel", x + n[0] * 4.6, TR.y - 1.4, z + n[1] * 4.6, Math.abs(n[0]) * 3 + Math.abs(t.x) * 40 + 0.1, 0.9, Math.abs(n[1]) * 3 + Math.abs(t.z) * 40 + 0.1, false);   // the platform
    box("roof", x + n[0] * 4.6, TR.y + 4.5, z + n[1] * 4.6, Math.abs(n[0]) * 5 + Math.abs(t.x) * 42 + 0.1, 0.4, Math.abs(n[1]) * 5 + Math.abs(t.z) * 42 + 0.1, false);   // its roof
    for (const k of [-16, 0, 16]) box("steel", x + n[0] * 6 + t.x * k, TR.y - 1.4, z + n[1] * 6 + t.z * k, 0.4, 6, 0.4, false);
    // Where you get on, down on the street: at the edge of the road, just past the crossing, with a TRAIN sign.
    const gx = x + t.x * 12 + n[0] * 5.5, gz = z + t.z * 12 + n[1] * 5.5;
    return { name, s: best, x, z, ground: new THREE.Vector3(gx, top, gz) };
  });
  base.stations = stations;
  const trainSign = (() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#1a3a8a"; x.fillRect(0, 0, 256, 64); x.fillStyle = "#fff"; x.font = "bold 40px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("TRAIN", 128, 34);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.8 });
  })();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x6ac8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const st of stations) {
    const g = st.ground, sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.12), trainSign), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3, 8), mastMat);
    pole.position.set(g.x, top + 1.5, g.z); sign.position.set(g.x, top + 3.1, g.z);
    sign.lookAt(st.x, top + 3.1, st.z);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 32), ringMat);       // a glowing circle to stand in
    ring.rotation.x = -Math.PI / 2; ring.position.set(g.x, top + 0.08, g.z);
    scene.add(pole, sign, ring);
  }
  // The train's cars: silver with a blue stripe and a band of windows (lit at night). The first car has a rounded nose.
  const trainBody = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 0.6, roughness: 0.3 });
  const trainBlue = new THREE.MeshStandardMaterial({ color: 0x1a5ad8, metalness: 0.4, roughness: 0.35 });
  const trainWin = new THREE.MeshStandardMaterial({ color: 0x101820, metalness: 0.9, roughness: 0.08, emissive: 0xffe8b0, emissiveIntensity: 0.05 });
  const CAR_L = 16, cars4 = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(new THREE.BoxGeometry(3, 2.6, CAR_L), trainBody, 0, 1.9, 0);
    add(new THREE.BoxGeometry(3.04, 0.9, CAR_L - 1.2), trainWin, 0, 2.3, 0);
    add(new THREE.BoxGeometry(3.06, 0.3, CAR_L - 0.2), trainBlue, 0, 1.3, 0);
    add(new THREE.BoxGeometry(2.4, 0.5, CAR_L - 2), trainBody, 0, 0.5, 0);
    if (i === 0) { const nose = add(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), trainBody, 0, 0.6, -CAR_L / 2); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 1.6, 0.95); }
    g.rotation.order = "YXZ";
    scene.add(g);
    cars4.push(g);
  }
  const train = base.train = { s: stations[0].s, speed: 0, state: "stop", wait: 6, next: 1, at: 0, pos: new THREE.Vector3(), yaw: 0 };
  function updateTrain(dt, you) {
    if (train.state === "stop") {
      if ((train.wait -= dt) <= 0) { train.state = "run"; train.at = -1; if (you.distanceTo(train.pos) < 200) Sound.play("trainHorn"); }
    } else {
      const goal = stations[train.next], left = ((goal.s - train.s) % TL + TL) % TL;
      train.speed = Math.min(train.speed + dt * 2.5, 30, Math.sqrt(2 * 1.6 * left) + 0.4);   // speeds up, then slows down for the station
      train.s += Math.min(left, train.speed * dt);
      if (left < 0.05) { train.s = goal.s; train.state = "stop"; train.wait = 8; train.speed = 0; train.at = train.next; train.next = (train.next + 1) % stations.length; }
    }
    cars4.forEach((g, i) => {
      const sc = train.s - i * (CAR_L + 1), p = at(sc), t = dirAt(sc);
      g.position.set(p.x, p.y + 0.1, p.z);
      g.rotation.y = Math.atan2(-t.x, -t.z);
      if (i === 0) { train.pos.copy(g.position); train.yaw = g.rotation.y; }
    });
  }
  base.atStation = (p) => stations.find((st) => Math.hypot(p.x - st.ground.x, p.z - st.ground.z) < 3.5 && p.y < top + 3);

  // Where a road crosses a canal: a little bridge (a deck underneath and rails).
  for (const r of C.roads) for (const along of ["x", "z"]) for (const c of C.canals) {
    const len2 = C.canalW + 2, P = (u, v) => along === "x" ? [c + u, v] : [v, c + u];
    const [dx, dz] = P(0, r);
    box("steel", dx, top - 0.5, dz, along === "x" ? len2 : C.roadW + 2, 0.5, along === "x" ? C.roadW + 2 : len2, false);   // (thin, so boats fit under)
    for (const s of [-1, 1]) { const [rx, rz] = P(0, r + s * (C.roadW / 2 + 0.6)); box("steel", rx, top, rz, along === "x" ? len2 : 0.25, 1.0, along === "x" ? 0.25 : len2, false); }
  }
  // ---- Draw all the box shapes ----
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.6, roughness: 0.5 });
  const mats = { glass: facade(true), metal: facade(false), roof: roofMat, steel: steelMat };
  for (const { kind, a: [p, n, uv] } of buckets.values()) {
    if (!p.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mats[kind]);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    world.solids.push(m);
  }
  // Antennas with blinking red lights on the tallest towers (and on the bridge towers).
  const redMat = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 3 });
  const blinkGeo = new THREE.SphereGeometry(0.6, 12, 8), mastGeo = new THREE.CylinderGeometry(0.15, 0.3, 12, 8);
  const blinkMeshes = blinkers.map((p) => {
    const light = new THREE.Mesh(blinkGeo, redMat);
    light.position.copy(p);
    if (p.y > TOP + 3) { const mast = new THREE.Mesh(mastGeo, mastMat); mast.position.set(p.x, p.y - 6, p.z); scene.add(mast); }
    scene.add(light);
    return light;
  });

  // ---- Roads (in the city, over the bridge and on the island), bridges over the canals, street lights ----
  const roadMat = new THREE.MeshStandardMaterial({ map: roadMap, emissiveMap: roadGlow, emissive: 0xffffff, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.55,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  function road(x0, x1, z, lift, alongZ, arched) {          // a road from x0 to x1 (or along z), cut into 4 m pieces so it curves with the round planet
    const L = x1 - x0, g = new THREE.PlaneGeometry(L, C.roadW, Math.ceil(L / 4), 1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 14);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, top + lift, z);
    if (arched) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, bridgeY(p.getX(i)) + lift); }
    if (alongZ) g.rotateY(-Math.PI / 2);                    // (turned to go along z: it ends up at x = -z)
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, roadMat);
    m.receiveShadow = true;
    scene.add(m);
  }
  for (const r of C.roads) { road(-half, half, r, 0.03, false); road(-half, half, -r, 0.06, true); }
  road(B.x0, B.x1, 0, 0.05, false, true);
  road(B.x1, I.x + I.half - 6, 0, 0.03, false);
  // Street lights along both sides of every road and over the bridge (one shape drawn many times).
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, 7, 8); poleGeo.translate(0, 3.5, 0);
  const lampGeo = new THREE.BoxGeometry(0.5, 0.18, 1.6); lampGeo.translate(0, 7, 0.6);
  const spots = [];
  for (const r of C.roads) for (const along of ["x", "z"]) for (let t = -half + 20; t < half - 10; t += 40) for (const s of [-1, 1]) {
    if (C.roads.some((q2) => Math.abs(t - q2) < 10)) continue;             // not in the crossings
    const off = r + s * (C.roadW / 2 + 1.2), x = along === "x" ? t : off, z = along === "x" ? off : t;
    if (cityHeight(x, z) < top - 0.01) continue;                          // not over the water
    spots.push([x, top, z, along === "x" ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2)]);
  }
  for (let x = B.x0 + 20; x < B.x1; x += 40) for (const s of [-1, 1]) spots.push([x, bridgeY(x), s * 11.6, s > 0 ? Math.PI : 0]);
  const poles = new THREE.InstancedMesh(poleGeo, mastMat, spots.length);
  const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xfff0d8, emissiveIntensity: 1.6 }), spots.length);
  spots.forEach(([x, y, z, a], i) => {
    mtx.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), one);
    poles.setMatrixAt(i, mtx); lamps.setMatrixAt(i, mtx);
  });
  scene.add(poles, lamps);

  // ---- The square at the start: a big BASE sign ----
  const sign = canvasTex(512, 128, (x, w, h) => {
    x.fillStyle = "#0a1a2a"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#5fe8ff"; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
    x.font = "bold 96px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#bff6ff"; x.fillText("BASE", w / 2, h / 2 + 4);
  });
  sign.encoding = THREE.sRGBEncoding;
  const signMat = new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.4 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(16, 4, 0.5), [mastMat, mastMat, mastMat, mastMat, signMat, signMat]);
  board.position.set(40, top + 9, -45);
  board.castShadow = true;
  scene.add(board);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), mastMat);
    leg.position.set(40 + s * 6, top + 4.5, -45);
    leg.castShadow = true;
    scene.add(leg);
  }
  world.obstacles.push({ x: 34, z: -45, r: 0.7, top: top + 11 }, { x: 46, z: -45, r: 0.7, top: top + 11 });

  // ---- Space cars ----
  const COLORS = [0xd8343a, 0x2a6ad8, 0xf0f2f4, 0x1a1c20, 0xf0b020, 0x2ab87a, 0x9a4ad8, 0xff7a2a, 0x5ad0e8, 0xc0c4c8];
  function newCar(color, x, z, yaw, kind = "car") {
    const model = makeHoverCar(color, kind);
    const car = { kind, flies: kind === "flyer" || kind === "taxi", model, pos: new THREE.Vector3(x, kind === "boat" ? waterTop() : heightAt(x, z) + 0.6, z), yaw, speed: 0, roll: 0, pitch: 0, bob: rand() * 6, vx: 0, vz: 0 };
    scene.add(model.root);
    return car;
  }
  base.place = (car, t) => {                                   // hovering and gently bobbing (boats rock on the waves)
    const m = car.model.root;
    if (car.kind === "boat") {
      m.position.set(car.pos.x, car.pos.y + Math.sin(t * 1.6 + car.bob) * 0.08, car.pos.z);
      m.rotation.set(car.pitch + Math.sin(t * 1.3 + car.bob) * 0.03, car.yaw, car.roll + Math.sin(t * 1.1 + car.bob * 2) * 0.05);
      return;
    }
    m.position.set(car.pos.x, car.pos.y + Math.sin(t * 2.2 + car.bob) * 0.06, car.pos.z);
    m.rotation.set(car.pitch, car.yaw, car.roll);
    const floor = Math.max(heightAt(car.pos.x, car.pos.z), waterTop());
    car.model.under.position.y = floor - car.pos.y + 0.05;
  };
  // Parked cars you can drive: a row on the square in front of you, a few more behind, and some on the island.
  for (let i = 0; i < 6; i++) base.cars.push(newCar(COLORS[i], -16 - i * 4.4, -18, 0));
  for (let i = 0; i < 4; i++) base.cars.push(newCar(COLORS[6 + i], 18 + i * 4.4, 18, Math.PI));
  for (let i = 0; i < 3; i++) base.cars.push(newCar(COLORS[i * 3], I.x - 150 + i * 4.4, 22, Math.PI / 2));
  // Flying cars you can fly: a row on the square, to your right.
  for (let i = 0; i < 4; i++) base.cars.push(newCar(COLORS[(i * 3 + 1) % COLORS.length], 16 + i * 5.5, -34, 0, "flyer"));
  // Taxis: a taxi stand at each of these places. Get in a taxi and pick where to go: it flies you there.
  base.taxis = [];
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8); postGeo.translate(0, 1.6, 0);
  const boardGeo = new THREE.BoxGeometry(1.4, 0.5, 0.12); boardGeo.translate(0, 3.2, 0);
  for (const p of base.places) {
    const taxi = newCar(0xffc81a, p.x, p.z, -Math.PI / 2, "taxi");
    base.cars.push(taxi); base.taxis.push(taxi);
    const post = new THREE.Mesh(postGeo, mastMat), board = new THREE.Mesh(boardGeo, CAR_MATS.sign);   // a TAXI sign on a post
    const y = heightAt(p.x - 3, p.z + 3.5);
    post.position.set(p.x - 3, y, p.z + 3.5); board.position.copy(post.position);
    scene.add(post, board);
  }
  // Boats: in the canal near the start, at the edge of the city by the sea, and next to the island.
  const BOAT = [0xf0f2f4, 0xd8343a, 0x2a6ad8, 0xf0b020, 0x1a1c20, 0x2ab87a];
  [[20, -111, -Math.PI / 2], [34, -111, -Math.PI / 2], [48, -111, -Math.PI / 2], [20, -129, Math.PI / 2], [-30, 111, -Math.PI / 2], [-44, 111, -Math.PI / 2],
   [1244, 40, -Math.PI / 2], [1244, 52, -Math.PI / 2], [1244, -40, -Math.PI / 2], [I.x - I.half - 4, 60, Math.PI / 2], [I.x - I.half - 4, 72, Math.PI / 2], [10, -C.half - 4, Math.PI]]
    .forEach(([x, z, yaw], i) => base.cars.push(newCar(BOAT[i % BOAT.length], x, z, yaw, "boat")));
  // Flying traffic: flying cars cruising in the air above the roads, at different heights.
  const sky = [];
  const middle = C.roads.filter((r) => Math.abs(r) <= 400);                // (most of them fly over the middle of the city, where you start)
  for (let i = 0; i < 90; i++) {
    const roads = rand() < 0.7 ? middle : C.roads, r = roads[Math.floor(rand() * roads.length)], along = i % 2 ? "x" : "z", dir = rand() < 0.5 ? 1 : -1;
    const car = newCar(COLORS[Math.floor(rand() * COLORS.length)], 0, 0, 0, "flyer");
    car.model.under.visible = false;
    Object.assign(car, { road: r, along, dir, alt: 14 + Math.floor(rand() * 4) * 10 + (dir > 0 ? 0 : 5), t: (rand() - 0.5) * (half * 2 - 40), cruise: 28 + rand() * 18 });
    sky.push(car);
  }
  base.sky = sky;
  // Traffic: cars driving along the roads (on the right side), turning back at the end of the road.
  // Some drive along the main road east, over the bridge to the island.
  for (let i = 0; i < 70; i++) {
    const onBridge = i < 8, r = onBridge ? 0 : C.roads[Math.floor(rand() * C.roads.length)], along = onBridge || i % 2 ? "x" : "z", dir = rand() < 0.5 ? 1 : -1;
    const tMin = -half + 14, tMax = r === 0 && along === "x" ? I.x + I.half - 20 : half - 14;
    const car = newCar(COLORS[Math.floor(rand() * COLORS.length)], 0, 0, 0);
    Object.assign(car, { road: r, along, dir, tMin, tMax, t: onBridge ? B.x0 + rand() * (B.x1 - B.x0) : tMin + rand() * (tMax - tMin), cruise: 14 + rand() * 10, speed: 14 });
    base.traffic.push(car);
  }
  const ahead = new THREE.Vector3();
  function drive(car, dt, you) {
    if (car.dir > 0 ? car.t > car.tMax : car.t < car.tMin) car.dir = -car.dir;     // the end of the road: turn back
    const lane = car.dir * 3.5;
    // Slow down and stop if you (or your car) are just in front.
    const fx = car.along === "x" ? car.dir : 0, fz = car.along === "z" ? car.dir : 0;
    ahead.set(you.x - car.pos.x, 0, you.z - car.pos.z);
    const front = ahead.x * fx + ahead.z * fz, side = Math.abs(ahead.x * fz - ahead.z * fx);
    const want = front > 0 && front < 12 && side < 2.6 && Math.abs(you.y - car.pos.y) < 4 ? 0 : car.cruise;
    car.speed += (want - car.speed) * Math.min(1, dt * (want < car.speed ? 4 : 1));
    car.t += car.dir * car.speed * dt;
    const x = car.along === "x" ? car.t : car.road - lane, z = car.along === "x" ? car.road + lane : car.t;
    car.pos.set(x, heightAt(x, z) + 0.6, z);
    car.yaw = Math.atan2(-fx, -fz);
    car.pitch = Math.atan((heightAt(x + fx * 2, z + fz * 2) - heightAt(x - fx * 2, z - fz * 2)) / 4);   // nose up going up the bridge
  }
  let time = 0, lastNight = -1;
  base.update = (dt, you, driving) => {
    time += dt;
    for (const c of base.traffic) {
      drive(c, dt, you);
      const near = Math.abs(c.pos.x - you.x) < 700 && Math.abs(c.pos.z - you.z) < 700;     // (far away cars aren't drawn)
      c.model.root.visible = near;
      if (near) base.place(c, time);
    }
    for (const c of sky) {                              // flying cars: straight lines in the air, turning back at the edge of the city
      if (c.t * c.dir > half - 30) c.dir = -c.dir;
      c.t += c.dir * c.cruise * dt;
      const fx = c.along === "x" ? c.dir : 0, fz = c.along === "z" ? c.dir : 0, lane = c.dir * 3;
      c.pos.set(c.along === "x" ? c.t : c.road - lane, c.alt + Math.sin(time * 0.7 + c.bob) * 1.5, c.along === "x" ? c.road + lane : c.t);
      c.yaw = Math.atan2(-fx, -fz);
      const near = Math.abs(c.pos.x - you.x) < 700 && Math.abs(c.pos.z - you.z) < 700;
      c.model.root.visible = near;
      if (near) base.place(c, time);
    }
    for (const c of base.cars) {
      if (c === driving) continue;
      if (c.flies && !c.ride) {                        // a flying car you got out of floats gently down to the ground
        const floor = Math.max(heightAt(c.pos.x, c.pos.z), waterTop()) + 0.6;
        if (c.pos.y > floor) c.pos.y = Math.max(floor, c.pos.y - dt * 5);
        c.pitch *= 0.95; c.roll *= 0.95;
      }
      base.place(c, time);
    }
    const on = Math.sin(time * 3) > 0.4;
    for (const l of blinkMeshes) l.visible = on;
    beam.rotation.y = time * 0.8;                       // the lighthouse light turns
    updateTrain(dt, you);
    const night = world.night || 0;                     // at night: lit windows, bright street lights and glowing roads
    if (night !== lastNight) {
      lastNight = night;
      mats.glass.emissiveIntensity = mats.metal.emissiveIntensity = 0.35 + night * 1.8;
      lamps.material.emissiveIntensity = 1.6 + night * 4;
      roadMat.emissiveIntensity = 0.8 + night * 1.2;
      trainWin.emissiveIntensity = 0.05 + night * 1.5;
      beam.material.opacity = 0.12 + night * 0.25;
    }
  };
  base.update(0, new THREE.Vector3(9999, 0, 9999));
  return base;
}
