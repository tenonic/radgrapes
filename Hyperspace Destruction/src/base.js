// BASE: your home world. A huge metal city on the sea:
//  - metal roads with glowing lane lines, bridges over the canals, street lights;
//  - towers of metal and glass (with lit windows), blinking lights on the tallest ones;
//  - space cars: hover cars parked near the start that you can drive (E), and traffic driving around;
//  - a huge bridge east over the sea (towers, cables), to an island with a lighthouse.
//  - a subway in a tunnel under the city (stairs down from the street, 4 stations, 2 trains);
//  - buildings you can go into: a lobby with an elevator up to the roof, where flying cars are parked.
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
    { name: "Far city corner", x: -1436, z: -1436 },
    { name: "Airport", x: -2000, z: -24 }
  ];
  // ---- Walls, floors and ceilings (for the lobbies inside buildings and the subway under the city) ----
  // A wall facing (nx, nz), centered at (cx, cz), hr wide each way, from y0 to y1. sz is the size of its picture in metres.
  function wall(kind, cx, cz, nx, nz, hr, y0, y1, sz = 16, u0 = 0) {
    const P = bucket(kind, cx, cz), rx = nz, rz = -nx;
    const a = [cx - rx * hr, y0, cz - rz * hr], b = [cx + rx * hr, y0, cz + rz * hr], u1 = u0 + hr * 2 / sz;
    quad(P, a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], [nx, 0, nz], [[u0, y0 / sz], [u1, y0 / sz], [u1, y1 / sz], [u0, y1 / sz]]);
  }
  // The same wall with a doorway in the middle (dw wide, dh high).
  function doorWall(kind, cx, cz, nx, nz, hr, y0, y1, dw, dh, sz = 16) {
    const rx = nz, rz = -nx, side = (hr - dw / 2) / 2, off = dw / 2 + side;
    wall(kind, cx - rx * off, cz - rz * off, nx, nz, side, y0, y1, sz);
    wall(kind, cx + rx * off, cz + rz * off, nx, nz, side, y0, y1, sz, (hr + dw / 2) / sz);
    if (y1 > y0 + dh) wall(kind, cx, cz, nx, nz, dw / 2, y0 + dh, y1, sz, (hr - dw / 2) / sz);
  }
  function flat(kind, x0, x1, z0, z1, y, up, sz = 8) {           // a floor (facing up) or a ceiling (facing down)
    const P = bucket(kind, (x0 + x1) / 2, (z0 + z1) / 2), uv = [[x0 / sz, z1 / sz], [x1 / sz, z1 / sz], [x1 / sz, z0 / sz], [x0 / sz, z0 / sz]];
    if (up) quad(P, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], uv);
    else quad(P, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [uv[3], uv[2], uv[1], uv[0]]);
  }
  base.rooms = []; base.lifts = [];
  const LOBBY_H = 6, DOOR_W = 3.2, DOOR_H = 4;
  // A building you can go into: a door facing the street, a lobby with an elevator, and flying cars on the roof.
  function enterable(kind, x, z, w, d, h, dn) {
    const y1 = top + h, [dx, dz] = dn, rx = dz, rz = -dx, hnD = dx ? w / 2 : d / 2;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hn = nx ? w / 2 : d / 2, hr = nx ? d / 2 : w / 2, door = nx === dx && nz === dz;
      if (door) doorWall(kind, x + nx * hn, z + nz * hn, nx, nz, hr, top, y1, DOOR_W, DOOR_H);
      else wall(kind, x + nx * hn, z + nz * hn, nx, nz, hr, top, y1);
      const ih = hn - 0.3, ihr = hr - 0.3;                         // the lobby's wall, facing in
      if (door) doorWall("lobbyWall", x + nx * ih, z + nz * ih, -nx, -nz, ihr, top, top + LOBBY_H, DOOR_W, DOOR_H, 4);
      else wall("lobbyWall", x + nx * ih, z + nz * ih, -nx, -nz, ihr, top, top + LOBBY_H, 4);
      // The wall around the lobby is solid (with a gap for the door). Above the lobby the whole building is solid.
      const t = { r: 1, top: top + LOBBY_H + 0.3 };
      if (!door) world.obstacles.push(Object.assign({ x: x + nx * (hn - 0.15), z: z + nz * (hn - 0.15), hx: nx ? 0.15 : w / 2, hz: nx ? d / 2 : 0.15 }, t));
      else for (const s of [-1, 1]) {
        const len = (hr - DOOR_W / 2) / 2, o = DOOR_W / 2 + len, cx = x + nx * (hn - 0.15) + rx * o * s, cz = z + nz * (hn - 0.15) + rz * o * s;
        world.obstacles.push(Object.assign({ x: cx, z: cz, hx: nx ? 0.15 : len, hz: nx ? len : 0.15 }, t));
      }
    }
    flat("roof", x - w / 2, x + w / 2, z - d / 2, z + d / 2, y1, true);
    flat("lobbyFloor", x - w / 2 + 0.3, x + w / 2 - 0.3, z - d / 2 + 0.3, z + d / 2 - 0.3, top + 0.04, true, 4);
    flat("lobbyCeil", x - w / 2 + 0.3, x + w / 2 - 0.3, z - d / 2 + 0.3, z + d / 2 - 0.3, top + LOBBY_H, false, 4);
    // The sides and top of the doorway, and a glowing frame around it.
    const dcx = x + dx * (hnD - 0.15), dcz = z + dz * (hnD - 0.15);
    for (const s of [-1, 1]) wall("steel", dcx + rx * s * DOOR_W / 2, dcz + rz * s * DOOR_W / 2, -rx * s, -rz * s, 0.15, top, top + DOOR_H, 4);
    const lx = [dcx - rx * DOOR_W / 2 - dx * 0.15, dcx + rx * DOOR_W / 2 + dx * 0.15], lz = [dcz - rz * DOOR_W / 2 - dz * 0.15, dcz + rz * DOOR_W / 2 + dz * 0.15];
    flat("steel", Math.min(...lx), Math.max(...lx), Math.min(...lz), Math.max(...lz), top + DOOR_H, false, 4);
    const fx = x + dx * (hnD + 0.06), fz = z + dz * (hnD + 0.06);
    for (const s of [-1, 1]) box("glow", fx + rx * s * (DOOR_W / 2 + 0.12), top, fz + rz * s * (DOOR_W / 2 + 0.12), 0.24, DOOR_H + 0.24, 0.24, false);
    box("glow", fx, top + DOOR_H, fz, dx ? 0.24 : DOOR_W + 0.48, 0.24, dx ? DOOR_W + 0.48 : 0.24, false);
    doorSigns.push([fx + dx * 0.1, top + DOOR_H + 1.1, fz + dz * 0.1, Math.atan2(dx, dz)]);
    // The elevator, on the back wall of the lobby.
    const hnB = hnD - 0.3, bx = x - dx * hnB, bz = z - dz * hnB;
    liftDoors(bx, bz, dx, dz, top, false);
    // On the roof: the elevator's little house, a landing pad and two flying cars. A low railing all around.
    const hut = [bx + dx * 2.15, bz + dz * 2.15];
    box("roof", hut[0], y1, hut[1], dx ? 4 : 5.4, 3.6, dx ? 5.4 : 4, true).bottom = y1 - 0.5;
    liftDoors(bx + dx * 4.15, bz + dz * 4.15, dx, dz, y1, true);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hn = nx ? w / 2 : d / 2, cx = x + nx * (hn - 0.1), cz = z + nz * (hn - 0.1);
      box("steel", cx, y1, cz, nx ? 0.14 : w, 1.05, nx ? d : 0.14, false);
      world.obstacles.push({ x: cx, z: cz, hx: nx ? 0.1 : w / 2, hz: nx ? d / 2 : 0.1, r: 1, top: y1 + 1.05, bottom: y1 - 0.6 });
    }
    const pad = [x + dx * Math.min(5, hnD * 0.3), z + dz * Math.min(5, hnD * 0.3)];
    pads.push([pad[0], y1 + 0.05, pad[1]]);
    const roofCars = [-1, 1].map((s) => [pad[0] + rx * s * 2.8, pad[1] + rz * s * 2.8, Math.atan2(-dx, -dz), y1]);
    const room = { lobby: true, view: [x - w / 2 + 0.4, x + w / 2 - 0.4, top + 0.2, top + LOBBY_H - 0.3, z - d / 2 + 0.4, z + d / 2 - 0.4], light: new THREE.Vector3(x, top + LOBBY_H - 1, z) };
    base.rooms.push(room);
    base.lifts.push({ lobby: new THREE.Vector3(bx + dx * 2.2, top, bz + dz * 2.2), roof: new THREE.Vector3(bx + dx * 6, y1, bz + dz * 6), roofY: y1, floors: Math.max(5, Math.round(h / 4)), yaw: Math.atan2(-dx, -dz) });
    return { o: solid({ x, z, hx: w / 2, hz: d / 2, r: Math.hypot(w, d) / 2, top: y1, bottom: top + LOBBY_H + 0.3, lobby: room }), roofCars };
  }
  // Elevator doors on a wall facing (dx, dz): a steel frame, two shiny doors, a call button and an arrow sign.
  function liftDoors(cx, cz, dx, dz, y0, roof) {
    const rx = dz, rz = -dx;
    wall("steel", cx + dx * 0.03, cz + dz * 0.03, dx, dz, 1.45, y0, y0 + 3.3, 4);
    wall("liftdoor", cx + dx * 0.06, cz + dz * 0.06, dx, dz, 1.1, y0, y0 + 2.95, 2.2);
    wall("glow", cx + dx * 0.05 + rx * 1.9, cz + dz * 0.05 + rz * 1.9, dx, dz, 0.16, y0 + 1.15, y0 + 1.55, 1);
    liftSigns.push([cx + dx * 0.08, y0 + 3.65, cz + dz * 0.08, Math.atan2(dx, dz), roof]);
  }
  const doorSigns = [], liftSigns = [], pads = [], roofCarSpots = [];
  // The subway runs in a tunnel under the city (a loop 400 m out from the middle), deep below the street and the canals.
  const SUB = { half: 400, r: 40, y: top - 22, tw: 4.5, th: 6.6 };
  // ---- The city's buildings ----
  // The pieces of land between the roads (and canals) where buildings go.
  const lines = [-half, ...C.roads, half], spans = [];
  for (let i = 0; i < lines.length - 1; i++) {
    let a = lines[i] + (i === 0 ? 4 : C.roadW / 2 + 4), b = lines[i + 1] - (i === lines.length - 2 ? 4 : C.roadW / 2 + 4);
    const canal = C.canals.find((c) => c > a && c < b);
    if (canal == null) spans.push([a, b]);
    else { spans.push([a, canal - C.canalW / 2 - 2], [canal + C.canalW / 2 + 2, b]); }
  }
  const lots = [];
  for (const [x0, x1] of spans) for (const [z0, z1] of spans) {
    if (x1 - x0 < 8 || z1 - z0 < 8) continue;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (Math.abs(cx) < 80 && Math.abs(cz) < 80) continue;                // the four blocks around the start are an open square
    const nx = x1 - x0 > 40 ? 2 : 1, nz = z1 - z0 > 40 ? 2 : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx0 = x0 + (x1 - x0) * i / nx, lx1 = x0 + (x1 - x0) * (i + 1) / nx, lz0 = z0 + (z1 - z0) * j / nz, lz1 = z0 + (z1 - z0) * (j + 1) / nz;
      if (base.places.some((p) => p.x > lx0 - 8 && p.x < lx1 + 8 && p.z > lz0 - 8 && p.z < lz1 + 8)) continue;   // an open square for a taxi stand
      lots.push({ lx0, lx1, lz0, lz1, x: (lx0 + lx1) / 2, z: (lz0 + lz1) / 2 });
    }
  }
  // Which way is the nearest road from this lot? (The door goes on that side.)
  const roadSide = (L) => {
    let best = null, bd = Infinity;
    for (const [dx, dz, edge] of [[1, 0, L.lx1], [-1, 0, L.lx0], [0, 1, L.lz1], [0, -1, L.lz0]]) {
      const r = C.roads.find((q) => Math.abs(q - edge) < C.roadW / 2 + 5);
      if (r != null && Math.abs(r - edge) < bd) { bd = Math.abs(r - edge); best = [dx, dz]; }
    }
    return best;
  };
  // The buildings you can go into: 16 of the big ones near the start (no two in the same block).
  const blocks = new Set(), ENTER = new Set();
  for (const L of [...lots].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) {
    if (ENTER.size >= 16) break;
    const key = Math.round(L.x / 80) + "," + Math.round(L.z / 80);
    if (blocks.has(key) || L.lx1 - L.lx0 < 24 || L.lz1 - L.lz0 < 24 || !roadSide(L)) continue;
    blocks.add(key); ENTER.add(L);
  }
  for (const L of lots) {
    const { lx0, lx1, lz0, lz1, x, z } = L;
    const w = (lx1 - lx0 - 3) * (0.75 + rand() * 0.25), d = (lz1 - lz0 - 3) * (0.75 + rand() * 0.25);
    const far = Math.max(Math.abs(x), Math.abs(z)) / half;
    let h = (16 + rand() * 40) * (1.9 - far * 1.1) * (rand() < 0.12 ? 1.8 : 1), kind = rand() < 0.5 ? "glass" : "metal";
    if (x < -900 && Math.abs(z - C.airport.rz) < 80) h = Math.min(h, 28);       // (low buildings under the airplanes' way in to land)
    if (ENTER.has(L)) {                                                  // (a building you can go into: as big as its lot, with a flat roof)
      const dn = roadSide(L), ww = lx1 - lx0 - 3, dd = lz1 - lz0 - 3;
      const e = enterable(kind, x + dn[0] * 0, z + dn[1] * 0, ww, dd, Math.max(36, Math.min(80, h)), dn);
      roofCarSpots.push(...e.roofCars);
      continue;
    }
    const o = box(kind, x, top, z, w, h, d);
    if (h > 45 && rand() < 0.7) {                                      // a narrower tower on top (solid too: you can stand on the lower roof)
      const h2 = h * (0.25 + rand() * 0.4);
      box(kind, x, top + h, z, w * 0.65, h2, d * 0.65, true);
      if (h + h2 > 90) blinkers.push(new THREE.Vector3(x, top + h + h2 + 6, z));
    } else for (let k = 0; k < 2; k++) box("roof", x + (rand() - 0.5) * w * 0.6, top + h, z + (rand() - 0.5) * d * 0.6, 2 + rand() * 3, 1 + rand() * 1.5, 2 + rand() * 3, false);   // machines on the roof
  }
  // Is there a roof (or the top of a building) right under this point? Its height, or -Infinity.
  base.roofAt = (x, z, y) => {
    let f = -Infinity;
    for (const o of base.boxesAt(x, z)) if (o.top > f && o.top <= y + 0.75 && Math.abs(x - o.x) <= o.hx && Math.abs(z - o.z) <= o.hz) f = o.top;
    return f;
  };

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
  // ---- The subway: a tunnel loop under the city, 4 underground stations, and a 4-car train going round and round ----
  const tp = new THREE.CurvePath(), V3 = (x, z) => new THREE.Vector3(x, SUB.y, z), H = SUB.half, R = SUB.r, TW = SUB.tw, TH = SUB.th;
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
  const HALL = 30, PW = 12, PY = SUB.y + 1.1;                       // a station hall is 60 m long; the platform is 1.1 m up, beside the track
  const stations = [["South Station", 0, -H], ["East Station", H, 0], ["North Station", 0, H], ["West Station", -H, 0]].map(([name, x, z]) => {
    let best = 0, bd = Infinity;                                  // (where it is along the track)
    for (let s = 0; s < TL; s += 1) { const p = at(s), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }
    const t = dirAt(best), n = [-t.z, t.x];                       // (n points to the middle of the city: the platform is on that side)
    const P2 = (along, lat) => [x + t.x * along + n[0] * lat, z + t.z * along + n[1] * lat];
    const area = (a0, a1, l0, l1) => {                            // a box given along / across the track: [x0, x1, z0, z1]
      const p = P2(a0, l0), q = P2(a1, l1);
      return [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])];
    };
    return { name, s: best, x, z, t, n, P2, area };
  });
  const inHall = (s) => stations.some((st) => { const d = Math.abs(((s - st.s) % TL + TL * 1.5) % TL - TL / 2); return d < HALL; });
  for (let i = 0; i < NS; i++) {                                  // the tunnel: walls, a ceiling with a light, the track bed and two rails
    const s0 = i * TL / NS, s1 = (i + 1) * TL / NS, a = at(s0), b = at(s1), ta = dirAt(s0), tb = dirAt(s1);
    const na = [-ta.z, ta.x], nb = [-tb.z, tb.x], uv = [[s0 / 4, 0], [s1 / 4, 0], [s1 / 4, 1], [s0 / 4, 1]];
    const A = (o, y) => [a.x + na[0] * o, a.y + y, a.z + na[1] * o], B = (o, y) => [b.x + nb[0] * o, b.y + y, b.z + nb[1] * o];
    const wallUV = (y0, y1) => [[s0 / 4, y0 / 4], [s1 / 4, y0 / 4], [s1 / 4, y1 / 4], [s0 / 4, y1 / 4]];
    const up = (kind, o0, o1, y) => quad(bucket(kind, a.x, a.z), A(o0, y), A(o1, y), B(o1, y), B(o0, y), [0, 1, 0], uv);
    const down = (kind, o0, o1, y) => quad(bucket(kind, a.x, a.z), A(o0, y), B(o0, y), B(o1, y), A(o1, y), [0, -1, 0], uv);
    const facePlus = (kind, o, y0, y1) => quad(bucket(kind, a.x, a.z), A(o, y0), B(o, y0), B(o, y1), A(o, y1), [na[0], 0, na[1]], wallUV(y0, y1));    // facing +n
    const faceMinus = (kind, o, y0, y1) => quad(bucket(kind, a.x, a.z), B(o, y0), A(o, y0), A(o, y1), B(o, y1), [-na[0], 0, -na[1]], wallUV(y0, y1)); // facing -n
    for (const r of [-0.75, 0.75]) { up("rail", r - 0.07, r + 0.07, 0); facePlus("rail", r + 0.07, -0.25, 0); faceMinus("rail", r - 0.07, -0.25, 0); }
    if (inHall((s0 + s1) / 2)) continue;                          // (in a station the hall is the tunnel)
    up("trackbed", -TW, TW, -0.25);
    facePlus("tile", -TW, -0.25, TH); faceMinus("tile", TW, -0.25, TH);
    down("tunnelTop", -TW, TW, TH);
    down("glow", -0.35, 0.35, TH - 0.02);
    if (i % 6 === 0) { facePlus("glow", -TW + 0.02, 2.6, 2.9); faceMinus("glow", TW - 0.02, 2.6, 2.9); }   // lights along the walls
  }
  const trainSign = (() => {
    const c = document.createElement("canvas"); c.width = 256; c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#1a3a8a"; x.fillRect(0, 0, 256, 64);
    x.fillStyle = "#fff"; x.beginPath(); x.arc(34, 32, 22, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#1a3a8a"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("M", 34, 34);
    x.fillStyle = "#fff"; x.font = "bold 38px sans-serif"; x.fillText("SUBWAY", 152, 34);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.8 });
  })();
  const textSign = (text, bg, fg) => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 96;
    const x = c.getContext("2d");
    x.fillStyle = bg; x.fillRect(0, 0, 512, 96);
    let size = 54;
    do x.font = "bold " + size + "px sans-serif"; while (x.measureText(text).width > 480 && (size -= 2) > 10);   // (smaller letters if it's long)
    x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, 256, 50);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1 });
  };
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x6ac8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringAt = (x, y, z) => { const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 32), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.06, z); scene.add(ring); };
  const signAt = (mat, w, h, x, y, z, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = yaw; scene.add(m); return m; };
  const exitMat = textSign("EXIT  ▲  STREET", "#0d4a2a", "#fff");
  for (const st of stations) {
    const { t, n, P2, area } = st, yawAlong = Math.atan2(t.x, t.z);
    // The hall: floor, ceiling and walls (the track runs through it), with the platform beside the track.
    const hall = area(-HALL, HALL, -TW, PW), [x0, x1, z0, z1] = hall;
    flat("trackbed", x0, x1, z0, z1, SUB.y - 0.25, true, 4);
    flat("hallTop", x0, x1, z0, z1, SUB.y + TH + 0.6, false, 4);
    const mid = P2(0, (PW - TW) / 2), lenA = HALL, wid = (PW + TW) / 2;
    const [ax, az] = P2(0, -TW), [bx2, bz2] = P2(0, PW);
    wall("tile", ax, az, n[0], n[1], lenA, SUB.y - 0.25, SUB.y + TH + 0.6, 4);           // the far wall (past the track)
    wall("tile", bx2, bz2, -n[0], -n[1], lenA, SUB.y - 0.25, SUB.y + TH + 0.6, 4);       // the wall behind the platform
    for (const s of [-1, 1]) {                                                          // the end walls, beside the tunnel's mouth
      const [ex, ez] = P2(s * HALL, (TW + PW) / 2);
      wall("tile", ex, ez, -t.x * s, -t.z * s, (PW - TW) / 2, SUB.y - 0.25, SUB.y + TH + 0.6, 4);
      const [mx, mz] = P2(s * HALL, 0);
      wall("tile", mx, mz, -t.x * s, -t.z * s, TW, SUB.y + TH, SUB.y + TH + 0.6, 4);   // (a strip over the tunnel's mouth)
    }
    for (let k = -HALL + 5; k < HALL; k += 10) {                                         // ceiling lights
      const L = area(k - 3, k + 3, 6.2, 7.2);
      flat("glow", L[0], L[1], L[2], L[3], SUB.y + TH + 0.58, false, 4);
    }
    const plat = area(-HALL, HALL, 2.35, PW);                                           // the platform, with a yellow line at its edge
    box("platform", (plat[0] + plat[1]) / 2, SUB.y - 0.25, (plat[2] + plat[3]) / 2, plat[1] - plat[0], PY - SUB.y + 0.25, plat[3] - plat[2], false);
    const edge = area(-HALL, HALL, 2.6, 3.1);
    flat("yellow", edge[0], edge[1], edge[2], edge[3], PY + 0.01, true, 4);
    // The way up: stairs at the end of the platform, with a green EXIT sign.
    for (let k = 0; k < 11; k++) {
      const sA = area(HALL - 11 + k, HALL - 10 + k, PW - 4.6, PW - 0.6);
      box("platform", (sA[0] + sA[1]) / 2, PY, (sA[2] + sA[3]) / 2, sA[1] - sA[0], 0.5 * (k + 1), sA[3] - sA[2], false);
    }
    const ex = P2(HALL - 12.5, PW - 2.6);
    st.exit = new THREE.Vector3(ex[0], PY, ex[1]);
    signAt(exitMat, 3.2, 0.6, ex[0] - t.x * 0.6, PY + 3.3, ex[1] - t.z * 0.6, yawAlong + Math.PI);
    ringAt(ex[0], PY, ex[1]);
    const nameMat = textSign(st.name.toUpperCase(), "#1a3a8a", "#fff");
    for (const k of [-15, 0, 15]) { const p = P2(k, PW - 0.05); signAt(nameMat, 5, 0.95, p[0], PY + 3.1, p[1], Math.atan2(-n[0], -n[1])); }
    const pw = area(-HALL + 1, HALL - 13.5, 3.2, PW - 0.6);                             // where you can walk (not onto the track)
    st.room = { under: true, station: st, walk: pw, y0: PY, view: [x0 + 0.3, x1 - 0.3, SUB.y + 0.3, SUB.y + TH + 0.3, z0 + 0.3, z1 - 0.3], light: new THREE.Vector3(mid[0], SUB.y + TH - 0.4, mid[1]) };
    base.rooms.push(st.room);
    const pf = P2(0, 4.2);
    st.platform = new THREE.Vector3(pf[0], PY, pf[1]);                                // (where you step off the train)
    // Up on the street: the stairs down, under a glass roof, with a SUBWAY sign (on the sidewalk beside the road).
    const hole = area(9.6, 14.6, 8.5, 10);
    flat("dark", hole[0], hole[1], hole[2], hole[3], top + 0.05, true, 4);
    const roofA = area(9.2, 15, 8.2, 10.3);
    box("roof", (roofA[0] + roofA[1]) / 2, top + 2.9, (roofA[2] + roofA[3]) / 2, roofA[1] - roofA[0], 0.15, roofA[3] - roofA[2], false);
    for (const [al, la] of [[9.3, 8.3], [9.3, 10.2], [14.9, 8.3], [14.9, 10.2]]) { const p = P2(al, la); box("steel", p[0], top, p[1], 0.12, 2.9, 0.12, false); }
    for (const la of [8.35, 10.15]) { const r = area(9.6, 14.6, la - 0.05, la + 0.05); box("steel", (r[0] + r[1]) / 2, top, (r[2] + r[3]) / 2, r[1] - r[0], 1.0, r[3] - r[2], false); }
    const tp2 = P2(5, 3.5);
    st.taxi = { x: tp2[0], z: tp2[1] };                                               // (where a taxi lets you out: on the road by the stairs)
    const gp = P2(7.4, 9.25);
    st.ground = new THREE.Vector3(gp[0], top, gp[1]);
    const sp = P2(9.2, 9.25);
    signAt(trainSign, 2.8, 0.7, sp[0], top + 3.4, sp[1], yawAlong + Math.PI);
    ringAt(gp[0], top, gp[1]);
  }
  base.stations = stations;
  // ---- The police jail: under the start square. The police bring the robots they catch here and lock them in the cells.
  // Stairs go down from a little police kiosk on the square. ----
  const J = { x0: -58, x1: -22, z0: 18, z1: 42, y: top - 20, h: 6, bars: 35 }, JX = (J.x0 + J.x1) / 2;
  flat("platform", J.x0, J.x1, J.z0, J.z1, J.y, true, 4);
  flat("hallTop", J.x0, J.x1, J.z0, J.z1, J.y + J.h, false, 4);
  wall("tile", JX, J.z0, 0, 1, (J.x1 - J.x0) / 2, J.y, J.y + J.h, 4);
  wall("tile", JX, J.z1, 0, -1, (J.x1 - J.x0) / 2, J.y, J.y + J.h, 4);
  wall("tile", J.x0, (J.z0 + J.z1) / 2, 1, 0, (J.z1 - J.z0) / 2, J.y, J.y + J.h, 4);
  wall("tile", J.x1, (J.z0 + J.z1) / 2, -1, 0, (J.z1 - J.z0) / 2, J.y, J.y + J.h, 4);
  const cells = [], CW = (J.x1 - J.x0) / 6, BAR_H = 3.4;
  for (let i = 0; i < 6; i++) {                                     // six cells along the back wall, behind bars
    const cx0 = J.x0 + i * CW, cx = cx0 + CW / 2;
    if (i > 0) for (const s of [1, -1]) wall("tile", cx0, (J.bars + J.z1) / 2, s, 0, (J.z1 - J.bars) / 2, J.y, J.y + J.h, 4);
    for (let x = cx0 + 0.35; x < cx0 + CW - 0.2; x += 0.42) box("steel", x, J.y, J.bars, 0.07, BAR_H, 0.07, false);
    box("steel", cx0 + 0.06, J.y, J.bars, 0.22, BAR_H, 0.22, false);
    const L = [cx - 1.2, cx + 1.2, J.z1 - 4, J.z1 - 3];
    flat("glow", L[0], L[1], L[2], L[3], J.y + J.h - 0.02, false, 4);
    signAt(textSign("CELL " + (i + 1), "#1a2a4a", "#fff"), 2.2, 0.45, cx, J.y + BAR_H + 0.7, J.bars - 0.03, Math.PI);
    cells.push({ x: cx, z: (J.bars + J.z1) / 2 + 0.4, hw: CW / 2 - 1.2, hd: (J.z1 - J.bars) / 2 - 1.2 });
  }
  box("steel", JX, J.y + BAR_H - 0.15, J.bars, J.x1 - J.x0, 0.15, 0.14, false);           // the beam on top of the bars
  wall("tile", JX, J.bars, 0, -1, (J.x1 - J.x0) / 2, J.y + BAR_H, J.y + J.h, 4);            // (and the wall above them)
  for (let x = J.x0 + 6; x < J.x1; x += 12) flat("glow", x - 2.5, x + 2.5, 25, 26, J.y + J.h - 0.02, false, 4);
  signAt(textSign("BASE POLICE JAIL", "#14203a", "#fff"), 6, 1.1, J.x0 + 0.05, J.y + 3.4, 26.5, Math.PI / 2);
  signAt(textSign("NO ROBOTS ALLOWED OUT", "#5a1414", "#fff"), 5, 0.9, J.x1 - 0.05, J.y + 3.4, 26.5, -Math.PI / 2);
  signAt(exitMat, 3.2, 0.6, JX, J.y + 3.3, J.z0 + 0.06, 0);
  ringAt(JX, J.y, J.z0 + 2.2);
  const jailRoom = { under: true, jail: true, walk: [J.x0 + 0.6, J.x1 - 0.6, J.z0 + 0.8, J.bars - 0.6], y0: J.y,
                     view: [J.x0 + 0.3, J.x1 - 0.3, J.y + 0.3, J.y + J.h - 0.3, J.z0 + 0.3, J.z1 - 0.3], light: new THREE.Vector3(JX, J.y + J.h - 0.6, 27) };
  base.rooms.push(jailRoom);
  // Up on the square: the kiosk over the stairs (a glass roof, railings, a POLICE JAIL sign and a blue light).
  const K = { x: JX, z: 13 };
  flat("dark", K.x - 2.5, K.x + 2.5, K.z - 1.5, K.z + 1.5, top + 0.05, true, 4);
  box("roof", K.x, top + 2.9, K.z, 6, 0.15, 3.8, false);
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) box("steel", K.x + sx * 2.9, top, K.z + sz * 1.8, 0.12, 2.9, 0.12, false);
  box("steel", K.x, top, K.z + 1.75, 5.4, 1.0, 0.1, false);
  for (const s of [-1, 1]) box("steel", K.x + s * 2.65, top, K.z, 0.1, 1.0, 3.4, false);
  signAt(textSign("POLICE  ▼  JAIL", "#14203a", "#fff"), 3.4, 0.7, K.x, top + 3.45, K.z - 1.95, Math.PI);
  const jailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: 0x2050ff, emissive: 0x1030ff, emissiveIntensity: 3 }));
  jailLamp.position.set(K.x, top + 3.2, K.z);
  scene.add(jailLamp);
  ringAt(K.x, top, K.z - 3.2);
  base.jail = { room: jailRoom, cells, floor: J.y, bars: J.bars, exit: new THREE.Vector3(JX, J.y, J.z0 + 2.2), ground: new THREE.Vector3(K.x, top, K.z - 3.2), drop: new THREE.Vector3(K.x, top, 2.5), lamp: jailLamp };
  // Is this point in one of the rooms (a station under the ground, the jail, or a building's lobby)?
  base.roomAt = (p) => {
    if (p.y < top - 6) {
      if (p.x > J.x0 - 1 && p.x < J.x1 + 1 && p.z > J.z0 - 1 && p.z < J.z1 + 1) return jailRoom;
      return stations.map((s) => s.room).find((r) => p.x > r.view[0] - 1 && p.x < r.view[1] + 1 && p.z > r.view[4] - 1 && p.z < r.view[5] + 1) || null;
    }
    for (const o of base.boxesAt(p.x, p.z)) if (o.lobby && p.y < o.bottom - 0.5 && Math.abs(p.x - o.x) < o.hx - 0.25 && Math.abs(p.z - o.z) < o.hz - 0.25) return o.lobby;
    return null;
  };
  // Something to do with E here? (The elevator up or down, the stairs down to the subway or up to the street.)
  base.actionAt = (p) => {
    for (const L of base.lifts) {
      if (Math.abs(p.y - top) < 1.2 && Math.hypot(p.x - L.lobby.x, p.z - L.lobby.z) < 2.2) return { kind: "liftUp", to: L.roof, yaw: L.yaw, floors: L.floors };
      if (Math.abs(p.y - L.roofY) < 1.2 && Math.hypot(p.x - L.roof.x, p.z - L.roof.z) < 2.2) return { kind: "liftDown", to: L.lobby, yaw: L.yaw, floors: L.floors };
    }
    const jl = base.jail;
    if (p.y > top - 1 && Math.hypot(p.x - jl.ground.x, p.z - jl.ground.z) < 2.4) return { kind: "jailDown", to: jl.exit, yaw: Math.PI };
    if (p.y < top - 6 && Math.hypot(p.x - jl.exit.x, p.z - jl.exit.z) < 2.4) return { kind: "jailUp", to: jl.ground, yaw: 0 };
    for (const st of stations) {
      if (p.y > top - 1 && Math.hypot(p.x - st.ground.x, p.z - st.ground.z) < 2.4) return { kind: "subDown", to: st.exit, yaw: Math.atan2(st.t.x, st.t.z), name: st.name };
      if (p.y < top - 6 && Math.hypot(p.x - st.exit.x, p.z - st.exit.z) < 2.4) return { kind: "subUp", to: st.ground, yaw: Math.atan2(st.t.x, st.t.z), name: st.name };
    }
    return null;
  };
  // The train's cars: silver with a blue stripe and a band of windows (lit). The first car has a rounded nose and headlights.
  const trainBody = new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.7, roughness: 0.3, envMapIntensity: 0.25 });
  const trainBlue = new THREE.MeshStandardMaterial({ color: 0x1a5ad8, metalness: 0.4, roughness: 0.35 });
  const trainWin = new THREE.MeshStandardMaterial({ color: 0x101820, metalness: 0.9, roughness: 0.08, emissive: 0xffe8b0, emissiveIntensity: 0.7 });
  const CAR_L = 16;
  function makeCars() {
    const cars = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
      add(new THREE.BoxGeometry(3, 2.6, CAR_L), trainBody, 0, 1.9, 0);
      add(new THREE.BoxGeometry(3.04, 0.9, CAR_L - 1.2), trainWin, 0, 2.3, 0);
      add(new THREE.BoxGeometry(3.06, 0.3, CAR_L - 0.2), trainBlue, 0, 1.3, 0);
      add(new THREE.BoxGeometry(2.4, 0.5, CAR_L - 2), trainBody, 0, 0.5, 0);
      if (i === 0) {
        const nose = add(new THREE.SphereGeometry(1.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), trainBody, 0, 0.6, -CAR_L / 2); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 1.6, 0.95);
        for (const sx of [-0.8, 0.8]) add(new THREE.SphereGeometry(0.18, 12, 8), CAR_MATS.head, sx, 1.0, -CAR_L / 2 - 1.15);
      }
      g.rotation.order = "YXZ";
      scene.add(g);
      cars.push(g);
    }
    return cars;
  }
  // Two trains, on opposite sides of the loop (so you never wait long).
  base.trains = [0, 2].map((k) => ({ s: stations[k].s, speed: 0, state: "stop", wait: 6, next: (k + 1) % 4, at: k, pos: new THREE.Vector3(), yaw: 0, front: new THREE.Vector3(), cars: makeCars() }));
  base.train = base.trains[0];
  function updateTrain(dt, you) {
    const show = you.y < top - 4;                                  // (they're only seen from under the ground)
    for (const train of base.trains) {
      if (train.state === "stop") {
        if ((train.wait -= dt) <= 0) { train.state = "run"; train.at = -1; if (show && you.distanceTo(train.pos) < 150) Sound.play("trainHorn"); }
      } else {
        const goal = stations[train.next], left = ((goal.s - train.s) % TL + TL) % TL;
        train.speed = Math.min(train.speed + dt * 3.5, 40, Math.sqrt(2 * 2.2 * left) + 0.4);   // speeds up, then slows down for the station
        train.s += Math.min(left, train.speed * dt);
        if (left < 0.05) { train.s = goal.s; train.state = "stop"; train.wait = 9; train.speed = 0; train.at = train.next; train.next = (train.next + 1) % stations.length; }
      }
      train.cars.forEach((g, i) => {
        g.visible = show;
        const sc = train.s + 24 - i * (CAR_L + 1), p = at(sc), t = dirAt(sc);   // (stopped, the train fills the station)
        g.position.set(p.x, p.y + 0.1, p.z);
        g.rotation.y = Math.atan2(-t.x, -t.z);
        if (i === 0) { train.pos.copy(g.position); train.yaw = g.rotation.y; train.front.set(p.x + t.x * 6.5, p.y + 2.7, p.z + t.z * 6.5); }
      });
    }
  }
  base.atStation = (p) => stations.find((st) => st.room === base.roomAt(p));

  // ---- The airport: west of the city on land of its own. A long runway with lights, a taxiway, a terminal with gates and
  // parked airplanes, hangars and a control tower. Two airplanes take off, fly round the city and land again, over and over. ----
  const AP = C.airport, RZ = AP.rz, TZ = -300, RE = -1760, RW = -2800;
  {
    const rep2 = (AP.x1 + 8 - AP.x0) / (900 / 110), apMap = world.ground.material.map.clone(), apNormal = world.ground.material.normalMap.clone();
    for (const t of [apMap, apNormal]) { t.repeat.set(rep2, rep2 * (AP.z1 - AP.z0) / (AP.x1 + 8 - AP.x0)); t.needsUpdate = true; }
    const W2 = AP.x1 - 8 - AP.x0, D2 = AP.z1 - AP.z0;                 // (the city's own ground goes 8 m past its edge)
    const g = new THREE.PlaneGeometry(W2, D2, Math.ceil(W2 / 4), Math.ceil(D2 / 4));
    g.rotateX(-Math.PI / 2); g.translate(AP.x0 + W2 / 2, top, (AP.z0 + AP.z1) / 2);
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: PLANET.sand, map: apMap, normalMap: apNormal, metalness: 0.6, roughness: 0.42 }));
    land.receiveShadow = true;
    scene.add(land);
    box("steel", (AP.x0 + AP.x1) / 2, -40, AP.z0 + 0.5, AP.x1 - AP.x0, 42, 1, false);        // the sea walls around it
    box("steel", (AP.x0 + AP.x1) / 2, -40, AP.z1 - 0.5, AP.x1 - AP.x0, 42, 1, false);
    box("steel", AP.x0 + 0.5, -40, (AP.z0 + AP.z1) / 2, 1, 42, AP.z1 - AP.z0, false);
  }
  const strip = (kind, x0, x1, z0, z1, y, step = 16) => { for (let x = x0; x < x1 - 0.01; x += step) flat(kind, x, Math.min(x1, x + step), z0, z1, y, true, 8); };
  strip("tarmac", RW, RE, RZ - 23, RZ + 23, top + 0.05);                       // the runway
  strip("tarmac", RW + 20, RE - 20, TZ - 11.5, TZ + 11.5, top + 0.05);           // the taxiway, and the two links to the runway
  for (const x of [RW + 30, RE - 30]) strip("tarmac", x - 12, x + 12, RZ + 22, TZ - 11, top + 0.05, 24);
  strip("apron", -2420, -1800, -290 + 11.5, -128, top + 0.04, 20);              // the apron in front of the terminal
  for (let x = RW + 120; x < RE - 120; x += 50) flat("paint", x, x + 28, RZ - 0.6, RZ + 0.6, top + 0.08, true, 8);   // the middle line
  for (let x = RW + 60; x < RE - 60; x += 40) flat("yellowline", x, x + 40, TZ - 0.3, TZ + 0.3, top + 0.08, true, 8);
  for (const x0 of [RW + 12, RE - 42]) for (let k = -18; k <= 18; k += 4) if (Math.abs(k) > 2) flat("paint", x0, x0 + 30, RZ + k - 0.9, RZ + k + 0.9, top + 0.08, true, 8);  // the stripes at each end
  for (const [x, n, a] of [[RW + 62, "27", Math.PI / 2], [RE - 62, "09", -Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), textSign(n, "#2a2d31", "#f0f0f0"));
    m.rotation.set(-Math.PI / 2, 0, a); m.position.set(x, top + 0.09, RZ); scene.add(m);
  }
  {                                                                               // runway lights: white along the sides, green and red at the ends
    const lights = [];
    for (let x = RW; x <= RE; x += 30) for (const s of [-1, 1]) lights.push([x, RZ + s * 24.5, 0xfff4d8]);
    for (let z = RZ - 22; z <= RZ + 22; z += 4) { lights.push([RE + 2, z, 0x40ff60]); lights.push([RW - 2, z, 0xff3030]); }
    for (let x = RW + 40; x <= RE - 40; x += 30) for (const s of [-1, 1]) lights.push([x, TZ + s * 13, 0x3a8aff]);
    const geo = new THREE.BoxGeometry(0.5, 0.35, 0.5);
    for (const col of [0xfff4d8, 0x40ff60, 0xff3030, 0x3a8aff]) {
      const list = lights.filter((l) => l[2] === col), im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.5 }), list.length);
      list.forEach(([x, z], i) => { mtx.makeTranslation(x, top + 0.2, z); im.setMatrixAt(i, mtx); });
      scene.add(im);
    }
  }
  // The terminal: a long glass building with an AIRPORT sign, and jet bridges out to the gates.
  const TERM = { x: -2110, z: -100, w: 380, d: 52, h: 18 };
  box("glass", TERM.x, top, TERM.z, TERM.w, TERM.h, TERM.d);
  box("roof", TERM.x, top + TERM.h, TERM.z, TERM.w + 8, 1.2, TERM.d + 8, false);
  const gates = [-2260, -2185, -2110, -2035, -1960];
  for (const gx of gates) box("steel", gx, top + 3.4, TERM.z - TERM.d / 2 - 9, 3.4, 3.2, 18, false);
  signAt(textSign("BASE AIRPORT", "#0a1a2a", "#bff6ff"), 40, 6, TERM.x, top + TERM.h - 4, TERM.z + TERM.d / 2 + 0.1, 0);
  signAt(textSign("DEPARTURES  ✈  ARRIVALS", "#1a3a8a", "#fff"), 22, 2.4, TERM.x, top + 5, TERM.z + TERM.d / 2 + 0.1, 0);
  for (const [k, gx] of gates.entries()) signAt(textSign("GATE " + (k + 1), "#1a2a4a", "#ffd21a"), 6, 1.4, gx, top + TERM.h - 3, TERM.z - TERM.d / 2 - 0.1, Math.PI);
  // The check-in desk in front of the terminal: board a plane here and pick where to fly.
  const CK = { x: TERM.x, z: TERM.z + TERM.d / 2 + 9 };
  box("steel", CK.x, top, CK.z - 2.2, 7, 1.1, 1.2, false);
  signAt(textSign("\u2708  CHECK-IN  \u00B7  FLIGHTS", "#1a3a8a", "#fff"), 9, 1.3, CK.x, top + 3.4, CK.z - 2.85, 0);
  for (const s of [-1, 1]) box("steel", CK.x + s * 4.3, top, CK.z - 2.85, 0.2, 4.1, 0.2, false);
  ringAt(CK.x, top, CK.z);
  base.airport = { name: "BASE", rz: RZ, re: RE, rw: RW, y: top, checkin: new THREE.Vector3(CK.x, top, CK.z), cx: 0, cz: 0, R: 3000, alt: 650 };
  // Hangars with round roofs, and the control tower (a red light blinks on top).
  for (const hx of [-2690, -2560]) {
    box("metal", hx, top, -190, 100, 14, 70);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(35, 35, 100, 32, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.7, roughness: 0.4 }));
    roof.rotation.z = Math.PI / 2; roof.scale.set(0.35, 1, 1); roof.position.set(hx, top + 14, -190);   // (a flattened half-cylinder, along x)
    roof.castShadow = true; scene.add(roof);
    world.obstacles.push({ x: hx, z: -190, hx: 50, hz: 35, r: 61, top: top + 26 });
  }
  const TW2 = { x: -1820, z: -150 }, towerMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.5, metalness: 0.2 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 52, 24), towerMat); shaft.position.set(TW2.x, top + 26, TW2.z);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8, 6.5, 7, 24), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, metalness: 0.9, roughness: 0.08, emissive: 0x6ab8ff, emissiveIntensity: 0.35 }));
  cab.position.set(TW2.x, top + 55.5, TW2.z);
  const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.2, 24), towerMat); cabRoof.position.set(TW2.x, top + 59.6, TW2.z);
  for (const m of [shaft, cab, cabRoof]) { m.castShadow = true; scene.add(m); }
  blinkers.push(new THREE.Vector3(TW2.x, top + 61, TW2.z));
  world.obstacles.push({ x: TW2.x, z: TW2.z, r: 8, top: top + 61 });
  // A sign over the road where it comes into the airport.
  const apSign = textSign("✈  BASE AIRPORT", "#0a1a2a", "#bff6ff");
  for (const s of [1, -1]) signAt(apSign, 22, 4, -1700, top + 12, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2).position.x += s * 0.3;
  for (const s of [-1, 1]) { box("steel", -1700, top, s * 12, 0.8, 14, 0.8); }
  // Where a road crosses a canal: a little bridge (a deck underneath and rails).
  for (const r of C.roads) for (const along of ["x", "z"]) for (const c of C.canals) {
    const len2 = C.canalW + 2, P = (u, v) => along === "x" ? [c + u, v] : [v, c + u];
    const [dx, dz] = P(0, r);
    box("steel", dx, top - 0.5, dz, along === "x" ? len2 : C.roadW + 2, 0.5, along === "x" ? C.roadW + 2 : len2, false);   // (thin, so boats fit under)
    for (const s of [-1, 1]) { const [rx, rz] = P(0, r + s * (C.roadW / 2 + 0.6)); box("steel", rx, top, rz, along === "x" ? len2 : 0.25, 1.0, along === "x" ? 0.25 : len2, false); }
  }
  // ---- Draw all the box shapes ----
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.6, roughness: 0.5 });
  // Pictures for the insides: lobby walls, floor tiles and ceiling lights, elevator doors, subway tiles.
  const tex = (w, h, draw, glowDraw) => { const t = canvasTex(w, h, draw); t.encoding = THREE.sRGBEncoding; return t; };
  const lobbyWallMap = tex(256, 256, (x, w, h) => {
    x.fillStyle = "#d8d2c6"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#b8b0a2"; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 2, h);
    x.fillStyle = "#6a4a32"; x.fillRect(0, h - 34, w, 30);                  // a wooden strip along the bottom
    x.fillStyle = "#e8e4dc"; x.fillRect(0, 0, w, 6);
  });
  const lobbyFloorMap = tex(256, 256, (x, w, h) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? "#2a2e34" : "#e6e2da"; x.fillRect(i * 64, j * 64, 64, 64); }
    x.fillStyle = "rgba(0,0,0,0.25)"; for (let i = 0; i <= 4; i++) { x.fillRect(i * 64 - 1, 0, 2, h); x.fillRect(0, i * 64 - 1, w, 2); }
  });
  const ceilMap = tex(128, 128, (x, w, h) => { x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h); x.fillStyle = "#c9ccd0"; x.fillRect(0, 0, w, 4); x.fillRect(0, 0, 4, h); });
  const ceilGlow = tex(128, 128, (x, w, h) => { x.fillStyle = "#000"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff4e0"; x.fillRect(32, 32, 64, 64); });
  const doorMap = tex(128, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#9aa2ac"); g.addColorStop(0.5, "#e4e8ec"); g.addColorStop(1, "#9aa2ac");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { x.fillStyle = "rgba(255,255,255,0.15)"; x.fillRect(Math.random() * w, Math.random() * h, 1, 8); }
    x.fillStyle = "#30343a"; x.fillRect(w / 2 - 1.5, 0, 3, h);              // where the two doors meet
  });
  const tileMap = tex(256, 256, (x, w, h) => {
    x.fillStyle = "#e9ecee"; x.fillRect(0, 0, w, h);
    x.fillStyle = "#b9c0c6"; for (let i = 0; i <= 16; i++) { x.fillRect(i * 16, 0, 1, h); x.fillRect(0, i * 16, w, 1); }
    x.fillStyle = "#1a5ad8"; x.fillRect(0, 96, w, 26);                     // a blue band
    x.fillStyle = "#565d66"; x.fillRect(0, 208, w, 48);
  });
  tileMap.repeat.set(1, 1);
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 1.5 });
  const mats = { glass: facade(true), metal: facade(false), roof: roofMat, steel: steelMat, glow: glowMat,
    lobbyWall: new THREE.MeshStandardMaterial({ envMapIntensity: 0.3, map: lobbyWallMap, emissiveMap: lobbyWallMap, emissive: 0xffffff, emissiveIntensity: 0.08, roughness: 0.6 }),
    lobbyFloor: new THREE.MeshStandardMaterial({ envMapIntensity: 0.4, map: lobbyFloorMap, emissiveMap: lobbyFloorMap, emissive: 0xffffff, emissiveIntensity: 0.04, roughness: 0.12, metalness: 0.2 }),
    lobbyCeil: new THREE.MeshStandardMaterial({ envMapIntensity: 0.2, map: ceilMap, emissiveMap: ceilGlow, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.8 }),
    liftdoor: new THREE.MeshStandardMaterial({ envMapIntensity: 0.6, map: doorMap, metalness: 0.85, roughness: 0.25, emissiveMap: doorMap, emissive: 0xffffff, emissiveIntensity: 0.12 }),
    tile: new THREE.MeshStandardMaterial({ envMapIntensity: 0.1, map: tileMap, emissiveMap: tileMap, emissive: 0xffffff, emissiveIntensity: 0.06, roughness: 0.35 }),
    tunnelTop: new THREE.MeshStandardMaterial({ envMapIntensity: 0.08, color: 0x3a3f46, roughness: 0.8 }),
    hallTop: new THREE.MeshStandardMaterial({ envMapIntensity: 0.08, color: 0x9aa2aa, roughness: 0.7, emissive: 0x444a50, emissiveIntensity: 0.1 }),
    trackbed: new THREE.MeshStandardMaterial({ envMapIntensity: 0.08, color: 0x2a2d31, roughness: 0.9 }),
    rail: new THREE.MeshStandardMaterial({ envMapIntensity: 0.4, color: 0xb8bcc2, metalness: 0.9, roughness: 0.25 }),
    platform: new THREE.MeshStandardMaterial({ envMapIntensity: 0.12, color: 0x8a9096, roughness: 0.6, emissive: 0x30343a, emissiveIntensity: 0.1 }),
    yellow: new THREE.MeshStandardMaterial({ envMapIntensity: 0.2, color: 0xffd21a, emissive: 0x806800, emissiveIntensity: 0.6 }),
    dark: new THREE.MeshBasicMaterial({ color: 0x050607 }),
    tarmac: new THREE.MeshStandardMaterial({ envMapIntensity: 0.3, color: 0x2c3035, roughness: 0.85, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    apron: new THREE.MeshStandardMaterial({ envMapIntensity: 0.3, color: 0x7c8288, roughness: 0.8, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.6, emissive: 0x404040, emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
    yellowline: new THREE.MeshStandardMaterial({ color: 0xffd21a, roughness: 0.6, emissive: 0x806800, emissiveIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }) };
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

  // Signs over the building doors and over the elevators, and the landing pads on the roofs.
  const doorSignMat = textSign("ELEVATOR \u25B2 ROOF", "#0a1a2a", "#bff6ff");
  for (const [x, y, z, yaw] of doorSigns) signAt(doorSignMat, 4.6, 0.86, x, y, z, yaw);
  const upMat = textSign("\u25B2  ROOF", "#101418", "#7affb0"), downMat = textSign("\u25BC  LOBBY", "#101418", "#7affb0");
  for (const [x, y, z, yaw, roof] of liftSigns) signAt(roof ? downMat : upMat, 1.6, 0.3, x, y, z, yaw);
  const padTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "#1c2128"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "#ffd21a"; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 104, 0, Math.PI * 2); x.stroke();
    x.fillStyle = "#5fe8ff"; x.font = "bold 120px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("\u25B2", 128, 134);
  });
  padTex.encoding = THREE.sRGBEncoding; padTex.wrapS = padTex.wrapT = THREE.ClampToEdgeWrapping;
  const padMat = new THREE.MeshStandardMaterial({ map: padTex, emissiveMap: padTex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (const [x, y, z] of pads) { const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), padMat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); }
  // A light that switches on in the room you're in (a lobby or a subway station).
  const roomLight = new THREE.PointLight(0xfff2e0, 0, 40, 1.4);
  scene.add(roomLight);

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
  road(-2330, -half, 0, 0.03, false);                         // (the main road goes on west into the airport, to the terminal)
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
  // Flying cars on the roofs of the buildings you can go into (take the elevator to the top).
  roofCarSpots.forEach(([x, z, yaw, y], i) => { const c = newCar(COLORS[(i * 7 + 3) % COLORS.length], x, z, yaw, "flyer"); c.pos.y = y + 0.6; base.cars.push(c); });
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
   [half + 4, 40, -Math.PI / 2], [half + 4, 52, -Math.PI / 2], [half + 4, -40, -Math.PI / 2], [I.x - I.half - 4, 60, Math.PI / 2], [I.x - I.half - 4, 72, Math.PI / 2], [10, -C.half - 4, Math.PI]]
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
  // ---- Airplanes: parked at the gates, and two that fly. A flying one taxis to the end of the runway, takes off to the west,
  // flies a big loop round the city, comes back over the city to land, slows down and taxis back to go again. ----
  const LIVERIES = [0x1a5ad8, 0xd8343a, 0x2ab87a, 0xf0b020, 0x9a4ad8, 0x1a1c20, 0xff7a2a];
  gates.forEach((gx, i) => { if (i === 2) return; const p = makePlane(scene, LIVERIES[i]); p.root.position.set(gx, top, TERM.z - TERM.d / 2 - 30); p.root.rotation.y = Math.PI; p.strobe.visible = false; });
  // The flying route (points: x, z, height, speed).
  const route = [
    [RE - 20, TZ, 0, 9], [RE + 6, TZ - 28, 0, 6], [RE - 14, RZ + 10, 0, 6], [RE - 50, RZ, 0, 9], [RE - 200, RZ, 0, 35], [RE - 450, RZ, 0, 62], [RE - 650, RZ, 3, 76],
    [RW, RZ, 50, 86], [RW - 500, RZ - 150, 170, 100], [RW - 600, -1300, 260, 110], [-1700, -2300, 320, 120], [800, -2300, 350, 120], [2250, -1300, 350, 120],
    [2350, 300, 340, 115], [1500, RZ + 40, 310, 108], [300, RZ, 260, 100], [-800, RZ, 170, 92], [-1350, RZ, 100, 84], [-1640, RZ, 60, 80], [RE - 150, RZ, 16, 74],
    [RE - 320, RZ, 0, 70], [RE - 620, RZ, 0, 40], [RW + 220, RZ, 0, 14], [RW + 110, RZ, 0, 7], [RW + 66, RZ + 26, 0, 6], [RW + 90, TZ, 0, 7], [RW + 160, TZ, 0, 10], [-2300, TZ, 0, 12], [-1900, TZ, 0, 12]
  ];
  const curve = new THREE.CatmullRomCurve3(route.map(([x, z, h]) => new THREE.Vector3(x, top + h, z)), true, "centripetal");
  const PNS = 6000, rP = [], rL = [0], rV = [];
  for (let k = 0; k <= PNS; k++) {
    const t = k / PNS, f = t * route.length, i = Math.floor(f) % route.length;
    rP.push(curve.getPoint(t)); rV.push(THREE.MathUtils.lerp(route[i][3], route[(i + 1) % route.length][3], f - Math.floor(f)));
    if (k) rL.push(rL[k - 1] + rP[k].distanceTo(rP[k - 1]));
  }
  const RL = rL[PNS];
  base.planes = [0, 0.5].map((f, i) => ({ s: RL * f, k: 0, bank: 0, yaw: 0, ...makePlane(scene, LIVERIES[(i * 3 + 2) % LIVERIES.length]) }));
  function updatePlanes(dt) {
    for (const p of base.planes) {
      while (rL[p.k + 1] <= p.s) p.k++;
      if (p.k >= PNS) { p.k = 0; p.s -= RL; }
      p.s += rV[p.k] * dt;
      while (p.k < PNS && rL[p.k + 1] <= p.s) p.k++;
      if (p.k >= PNS) { p.k = 0; p.s -= RL; }
      const a = rP[p.k], b = rP[p.k + 1], u = (p.s - rL[p.k]) / Math.max(1e-6, rL[p.k + 1] - rL[p.k]);
      p.root.position.lerpVectors(a, b, u);
      const dx = b.x - a.x, dz = b.z - a.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(b.y - a.y, Math.hypot(dx, dz));
      let turn = yaw - p.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      p.yaw += turn * Math.min(1, dt * 4);
      const air = p.root.position.y - top > 1.5;
      p.bank += ((air ? THREE.MathUtils.clamp(Math.atan(rV[p.k] * turn * 4 / 9.8), -0.6, 0.6) : 0) - p.bank) * Math.min(1, dt * 1.5);   // (leans into the turns)
      p.root.rotation.set(0, p.yaw, 0);
      p.body.rotation.set(pitch, 0, p.bank, "YXZ");
      p.gear.visible = p.root.position.y - top < 60;
      p.strobe.visible = Math.sin(time * 7 + p.s) > 0.85;
    }
  }
  base.update = (dt, you, driving) => {
    time += dt;
    updatePlanes(dt);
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
      const near = Math.abs(c.pos.x - you.x) < 700 && Math.abs(c.pos.z - you.z) < 700;
      c.model.root.visible = near;
      if (!near) continue;
      if (c.flies && !c.ride) {                        // a flying car you got out of floats gently down to the ground (or a roof)
        const floor = Math.max(heightAt(c.pos.x, c.pos.z), waterTop(), base.roofAt(c.pos.x, c.pos.z, c.pos.y)) + 0.6;
        if (c.pos.y > floor) c.pos.y = Math.max(floor, c.pos.y - dt * 5);
        c.pitch *= 0.95; c.roll *= 0.95;
      }
      base.place(c, time);
    }
    const on = Math.sin(time * 3) > 0.4;
    for (const l of blinkMeshes) l.visible = on;
    beam.rotation.y = time * 0.8;                       // the lighthouse light turns
    updateTrain(dt, you);
    const room = base.roomAt(you);                      // inside: the room's light is on, and the sun is shut out
    if (room) roomLight.position.copy(room.light);
    roomLight.intensity += ((room ? (room.under ? 1.3 : 1.0) : 0) - roomLight.intensity) * Math.min(1, dt * 6 + (dt === 0 ? 1 : 0));
    world.indoor = (world.indoor || 0) + (((room || you.y < top - 6) ? 1 : 0) - (world.indoor || 0)) * Math.min(1, dt * 5);
    const night = world.night || 0;                     // at night: lit windows, bright street lights and glowing roads
    if (night !== lastNight) {
      lastNight = night;
      mats.glass.emissiveIntensity = mats.metal.emissiveIntensity = 0.35 + night * 1.8;
      lamps.material.emissiveIntensity = 1.6 + night * 4;
      roadMat.emissiveIntensity = 0.8 + night * 1.2;
      beam.material.opacity = 0.12 + night * 0.25;
    }
  };
  base.update(0, new THREE.Vector3(9999, 0, 9999));
  return base;
}
