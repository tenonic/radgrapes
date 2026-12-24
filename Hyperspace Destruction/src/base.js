// BASE: your home world. A huge metal city on the sea:
//  - metal roads with glowing lane lines, bridges over the canals, street lights;
//  - towers of metal and glass (with lit windows), blinking lights on the tallest ones;
//  - space cars: hover cars parked near the start that you can drive (E), and traffic driving around.
//
// createBase(scene, world) returns { cars, traffic, boxes, update(dt, you) }.
// The city's layout (roads, canals, the sea) is CITY in world.js.

// A hover car. Its front points to -Z (the same way as the ranger and the ship).
function makeHoverCar(color) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c2026, metalness: 0.6, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x9ff4ff, emissive: 0x5fe8ff, emissiveIntensity: 2.2 });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e0, emissiveIntensity: 2.5 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff1a1a, emissiveIntensity: 2.2 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    m.castShadow = true;
    body.add(m);
    return m;
  };
  const ball = new THREE.SphereGeometry(1, 40, 20);
  add(ball, paint, 0, 0.45, 0, 1.05, 0.4, 2.25);                         // the smooth body
  add(new THREE.BoxGeometry(2.0, 0.28, 3.6), dark, 0, 0.25, 0.1);           // the skirt underneath
  add(ball, glass, 0, 0.72, 0.15, 0.72, 0.42, 1.05);                      // the glass bubble on top
  add(new THREE.BoxGeometry(0.08, 0.5, 0.9), paint, 0, 0.95, 1.6).rotation.x = -0.5;   // a tail fin
  const pod = new THREE.CylinderGeometry(0.27, 0.3, 1.2, 20);
  pod.rotateX(Math.PI / 2);
  const disc = new THREE.CircleGeometry(0.24, 20);
  disc.rotateX(Math.PI / 2);
  const glows = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                  // four hover engines with glowing bottoms
    add(pod, dark, sx * 1.02, 0.28, sz * 1.25);
    glows.push(add(disc, glow, sx * 1.02, 0.0, sz * 1.25));
  }
  for (const sx of [-0.55, 0.55]) add(new THREE.BoxGeometry(0.42, 0.1, 0.06), head, sx, 0.47, -2.2);
  add(new THREE.BoxGeometry(1.5, 0.08, 0.06), tail, 0, 0.5, 2.22);
  // A soft blue glow on the ground under it.
  const gc = document.createElement("canvas"); gc.width = gc.height = 64;
  const gx = gc.getContext("2d"), grad = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(120,230,255,0.7)"); grad.addColorStop(1, "rgba(120,230,255,0)");
  gx.fillStyle = grad; gx.fillRect(0, 0, 64, 64);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  under.rotation.x = -Math.PI / 2;
  root.add(under);
  root.rotation.order = "YXZ";
  return { root, body, glows, under };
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

  // ---- Buildings: all the boxes go into a few big shapes (fast to draw) ----
  const parts = { glass: [[], [], []], metal: [[], [], []], roof: [[], [], []] };   // positions, normals, uvs
  const quad = (P, p0, p1, p2, p3, n, uv) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const p = [p0, p1, p2, p3][k];
      P[0].push(p[0], p[1], p[2]); P[1].push(n[0], n[1], n[2]); P[2].push(uv[k][0], uv[k][1]);
    }
  };
  function box(kind, x, y0, z, w, h, d, solid = true) {
    const P = parts[kind], y1 = y0 + h, uo = rand();
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hn = nx ? w / 2 : d / 2, hr = nx ? d / 2 : w / 2, rx = nz, rz = -nx;        // (right = up x normal)
      const cx = x + nx * hn, cz = z + nz * hn, W = hr * 2 / 16;
      const a = [cx - rx * hr, y0, cz - rz * hr], b = [cx + rx * hr, y0, cz + rz * hr];
      quad(P, a, b, [b[0], y1, b[2]], [a[0], y1, a[2]], [nx, 0, nz], [[uo, y0 / 16], [uo + W, y0 / 16], [uo + W, y1 / 16], [uo, y1 / 16]]);
    }
    const R = parts.roof;
    quad(R, [x - w / 2, y1, z + d / 2], [x + w / 2, y1, z + d / 2], [x + w / 2, y1, z - d / 2], [x - w / 2, y1, z - d / 2], [0, 1, 0],
      [[0, 0], [w / 8, 0], [w / 8, d / 8], [0, d / 8]]);
    if (solid) {
      const o = { x, z, hx: w / 2, hz: d / 2, r: Math.hypot(w, d) / 2, top: y1 };
      world.obstacles.push(o); base.boxes.push(o);
    }
  }
  // The pieces of land between the roads (and canals) where buildings go.
  const lines = [-half, ...C.roads, half], spans = [];
  for (let i = 0; i < lines.length - 1; i++) {
    let a = lines[i] + (i === 0 ? 4 : C.roadW / 2 + 4), b = lines[i + 1] - (i === lines.length - 2 ? 4 : C.roadW / 2 + 4);
    const canal = C.canals.find((c) => c > a && c < b);
    if (canal == null) spans.push([a, b]);
    else { spans.push([a, canal - C.canalW / 2 - 2], [canal + C.canalW / 2 + 2, b]); }
  }
  for (const [x0, x1] of spans) for (const [z0, z1] of spans) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (Math.abs(cx) < 80 && Math.abs(cz) < 80) continue;                // the four blocks around the start are an open square
    const nx = x1 - x0 > 40 ? 2 : 1, nz = z1 - z0 > 40 ? 2 : 1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx0 = x0 + (x1 - x0) * i / nx, lx1 = x0 + (x1 - x0) * (i + 1) / nx, lz0 = z0 + (z1 - z0) * j / nz, lz1 = z0 + (z1 - z0) * (j + 1) / nz;
      const w = (lx1 - lx0 - 3) * (0.75 + rand() * 0.25), d = (lz1 - lz0 - 3) * (0.75 + rand() * 0.25);
      const x = (lx0 + lx1) / 2, z = (lz0 + lz1) / 2, far = Math.max(Math.abs(x), Math.abs(z)) / half;
      const h = (16 + rand() * 40) * (1.9 - far * 1.1) * (rand() < 0.12 ? 1.8 : 1), kind = rand() < 0.5 ? "glass" : "metal";
      box(kind, x, top, z, w, h, d);
      if (h > 45 && rand() < 0.7) {                                      // a narrower tower on top
        const h2 = h * (0.25 + rand() * 0.4);
        box(kind, x, top + h, z, w * 0.65, h2, d * 0.65, false);
        base.boxes[base.boxes.length - 1].top = top + h + h2;
        world.obstacles[world.obstacles.length - 1].top = top + h + h2;
        if (h + h2 > 90) blinkers.push(new THREE.Vector3(x, top + h + h2 + 6, z));
      } else for (let k = 0; k < 3; k++) box("roof", x + (rand() - 0.5) * w * 0.6, top + h, z + (rand() - 0.5) * d * 0.6, 2 + rand() * 3, 1 + rand() * 1.5, 2 + rand() * 3, false);   // machines on the roof
    }
  }
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.6, roughness: 0.5 });
  const mats = { glass: facade(true), metal: facade(false), roof: roofMat };
  for (const kind of ["glass", "metal", "roof"]) {
    const [p, n, uv] = parts[kind];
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
  // Antennas with blinking red lights on the tallest towers.
  const redMat = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 3 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x8a9098, metalness: 0.8, roughness: 0.3 });
  const blinkMeshes = blinkers.map((p) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 12, 8), mastMat);
    mast.position.set(p.x, p.y - 6, p.z);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), redMat);
    light.position.copy(p);
    scene.add(mast, light);
    return light;
  });

  // ---- Roads, bridges over the canals, street lights ----
  const roadMat = new THREE.MeshStandardMaterial({ map: roadMap, emissiveMap: roadGlow, emissive: 0xffffff, emissiveIntensity: 0.8, metalness: 0.4, roughness: 0.55,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  roadMap.repeat.set(half * 2 / 14, 1); roadGlow.repeat.set(half * 2 / 14, 1);
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x6a7078, metalness: 0.7, roughness: 0.4 });
  for (const r of C.roads) for (const along of ["x", "z"]) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, C.roadW, 160, 1), roadMat);   // (many pieces, so it curves with the round planet)
    road.rotation.set(-Math.PI / 2, 0, along === "x" ? 0 : Math.PI / 2);
    road.position.set(along === "x" ? 0 : r, top + (along === "x" ? 0.03 : 0.06), along === "x" ? r : 0);
    road.receiveShadow = true;
    scene.add(road);
    for (const c of C.canals) {                                    // a bridge where the road crosses a canal: a deck underneath and rails
      const len = C.canalW + 2, P = (u, v) => along === "x" ? [c + u, v] : [v, c + u];
      const deck = new THREE.Mesh(new THREE.BoxGeometry(along === "x" ? len : C.roadW + 2, 1.4, along === "x" ? C.roadW + 2 : len), bridgeMat);
      const [dx, dz] = P(0, r);
      deck.position.set(dx, top - 0.72, dz);
      deck.receiveShadow = deck.castShadow = true;
      scene.add(deck);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(along === "x" ? len : 0.25, 1.0, along === "x" ? 0.25 : len), bridgeMat);
        const [rx, rz] = P(0, r + s * (C.roadW / 2 + 0.6));
        rail.position.set(rx, top + 0.5, rz);
        rail.castShadow = true;
        scene.add(rail);
      }
    }
  }
  // Street lights along both sides of every road (one shape drawn many times).
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.16, 7, 8); poleGeo.translate(0, 3.5, 0);
  const lampGeo = new THREE.BoxGeometry(0.5, 0.18, 1.6); lampGeo.translate(0, 7, 0.6);
  const spots = [];
  for (const r of C.roads) for (const along of ["x", "z"]) for (let t = -half + 20; t < half - 10; t += 40) for (const s of [-1, 1]) {
    if (C.roads.some((q) => Math.abs(t - q) < 10)) continue;              // not in the crossings
    const off = r + s * (C.roadW / 2 + 1.2), x = along === "x" ? t : off, z = along === "x" ? off : t;
    if (cityHeight(x, z) < top - 0.01) continue;                          // not over the water
    spots.push([x, z, along === "x" ? (s > 0 ? Math.PI : 0) : (s > 0 ? -Math.PI / 2 : Math.PI / 2)]);
  }
  const poles = new THREE.InstancedMesh(poleGeo, mastMat, spots.length);
  const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: 0xfff0d8, emissiveIntensity: 1.6 }), spots.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  spots.forEach(([x, z, a], i) => {
    mtx.compose(new THREE.Vector3(x, top, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), one);
    poles.setMatrixAt(i, mtx); lamps.setMatrixAt(i, mtx);
  });
  poles.castShadow = true;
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
  function newCar(color, x, z, yaw) {
    const model = makeHoverCar(color);
    const car = { model, pos: new THREE.Vector3(x, top + 0.6, z), yaw, speed: 0, roll: 0, pitch: 0, bob: rand() * 6 };
    scene.add(model.root);
    return car;
  }
  base.place = (car, t) => {                                   // hovering and gently bobbing
    const m = car.model.root;
    m.position.set(car.pos.x, car.pos.y + Math.sin(t * 2.2 + car.bob) * 0.06, car.pos.z);
    m.rotation.set(car.pitch, car.yaw, car.roll);
    const floor = Math.max(heightAt(car.pos.x, car.pos.z), waterTop());
    car.model.under.position.y = floor - car.pos.y + 0.05;
  };
  // Parked cars you can drive: a row on the square in front of you, and a few more behind.
  for (let i = 0; i < 6; i++) base.cars.push(newCar(COLORS[i], -16 - i * 4.4, -18, 0));
  for (let i = 0; i < 4; i++) base.cars.push(newCar(COLORS[6 + i], 18 + i * 4.4, 18, Math.PI));
  // Traffic: cars driving along the roads (on the right side), turning back at the edge of the city.
  for (let i = 0; i < 18; i++) {
    const r = C.roads[i % C.roads.length], along = i % 2 ? "x" : "z", dir = rand() < 0.5 ? 1 : -1;
    const car = newCar(COLORS[Math.floor(rand() * COLORS.length)], 0, 0, 0);
    Object.assign(car, { road: r, along, dir, t: (rand() - 0.5) * (half * 2 - 40), cruise: 14 + rand() * 10, speed: 14 });
    base.traffic.push(car);
  }
  const ahead = new THREE.Vector3();
  function drive(car, dt, you) {
    const edge = half - 14;
    if (car.t * car.dir > edge) car.dir = -car.dir;               // the end of the road: turn back
    const lane = car.dir * 3.5;
    // Slow down and stop if you (or your car) are just in front.
    const fx = car.along === "x" ? car.dir : 0, fz = car.along === "z" ? car.dir : 0;
    ahead.set(you.x - car.pos.x, 0, you.z - car.pos.z);
    const front = ahead.x * fx + ahead.z * fz, side = Math.abs(ahead.x * fz - ahead.z * fx);
    const want = front > 0 && front < 12 && side < 2.6 && Math.abs(you.y - car.pos.y) < 4 ? 0 : car.cruise;
    car.speed += (want - car.speed) * Math.min(1, dt * (want < car.speed ? 4 : 1));
    car.t += car.dir * car.speed * dt;
    if (car.along === "x") car.pos.set(car.t, top + 0.6, car.road + lane);
    else car.pos.set(car.road - lane, top + 0.6, car.t);
    car.yaw = Math.atan2(-fx, -fz);
  }
  let time = 0;
  base.update = (dt, you, driving) => {
    time += dt;
    for (const c of base.traffic) { drive(c, dt, you); base.place(c, time); }
    for (const c of base.cars) if (c !== driving) base.place(c, time);
    const on = Math.sin(time * 3) > 0.4;
    for (const l of blinkMeshes) l.visible = on;
  };
  base.update(0, new THREE.Vector3(9999, 0, 9999));
  return base;
}
