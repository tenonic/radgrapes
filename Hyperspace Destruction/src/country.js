// The countries you can fly to (Sunvale, Frostmark, Coralia, Greenhollow): Earth-like lands, each with
//  - an airport by the start: a runway with lights, a terminal, a check-in desk (fly on to another country or home to BASE),
//    a control tower and a parked airplane;
//  - a little town north of the airport (houses in the country's own style along two streets);
//  - a landmark (a sun temple, an ice palace, a lighthouse, or a castle with windmills);
//  - trees all over the land (cacti, pines with snow, palms, or a green forest).
// The land around the airport and the town is flat (see heightAt in world.js).

function createCountry(scene, world) {
  const P = PLANET, K = P.country, Y = K.y, rand = mulberry(P.seed + 7);
  const country = { spin: [] };
  const RZ = -60, RE = 420, RW = -420;

  // ---- Little helpers ----
  const sign = (text, bg, fg, w = 512, h = 100) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d");
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    let size = 64; x.font = `bold ${size}px sans-serif`;
    while (x.measureText(text).width > w - 30 && size > 16) { size -= 2; x.font = `bold ${size}px sans-serif`; }
    x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, w / 2, h / 2 + 2);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.5 });
  };
  const plane = (mat, w, h, x, y, z, yaw, flat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    if (flat) m.rotation.set(-Math.PI / 2, 0, yaw); else m.rotation.y = yaw;
    scene.add(m); return m;
  };
  const mesh = (geo, mat, x, y, z, solid) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    if (solid) world.solids.push(m);
    return m;
  };
  const block = (mat, x, y0, z, w, h, d, solid = true) => {            // a box standing on y0 (solid: you can't walk through it)
    const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y0 + h / 2, z, solid);
    if (solid) world.obstacles.push({ x, z, hx: w / 2, hz: d / 2, r: Math.hypot(w, d) / 2, top: y0 + h });
    return m;
  };
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75 }, o));
  // Flat strips on the ground, cut into pieces so they curve with the round planet like the ground does.
  const strips = new Map();
  const strip = (m, x0, x1, z0, z1, lift, step = 16) => {
    if (!strips.has(m)) strips.set(m, []);
    const a = strips.get(m);
    for (let x = x0; x < x1 - 0.01; x += step) for (let z = z0; z < z1 - 0.01; z += step) {
      const xa = x, xb = Math.min(x1, x + step), za = z, zb = Math.min(z1, z + step), y = Y + lift;
      a.push(xa, y, zb, xb, y, zb, xb, y, za, xa, y, zb, xb, y, za, xa, y, za);
    }
  };
  const tarmac = mat(0x34383d, { roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const concrete = mat(0x9a9ea2, { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const paint = mat(0xf2f2f2, { emissive: 0x404040, emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const street = mat(K.kind === "desert" ? 0xb89a70 : K.kind === "snow" ? 0x8a929a : 0x5a5a58, { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

  // ---- The airport ----
  strip(tarmac, RW, RE, RZ - 20, RZ + 20, 0.06);                               // the runway
  strip(concrete, -170, 170, RZ + 20, 14, 0.05);                               // the apron
  for (let x = RW + 70; x < RE - 70; x += 45) strip(paint, x, x + 24, RZ - 0.5, RZ + 0.5, 0.09, 24);
  for (const x0 of [RW + 8, RE - 34]) for (let k = -16; k <= 16; k += 4) if (Math.abs(k) > 2) strip(paint, x0, x0 + 26, RZ + k - 0.8, RZ + k + 0.8, 0.09, 26);
  {
    const lights = [];
    for (let x = RW; x <= RE; x += 30) for (const s of [-1, 1]) lights.push([x, RZ + s * 21.5]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), mat(0xfff4d8, { emissive: 0xfff4d8, emissiveIntensity: 2.5 }), lights.length);
    const m4 = new THREE.Matrix4();
    lights.forEach(([x, z], i) => { m4.makeTranslation(x, Y + 0.2, z); im.setMatrixAt(i, m4); });
    scene.add(im);
  }
  // The terminal: a long low glass building with the airport's name on it.
  const glass = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = "#c8ccd0"; x.fillRect(0, 0, 128, 128);
    x.fillStyle = "#24405a"; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 2, 6, 28, 116);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 1.5); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.25 });
  })();
  const TERM = { x: 0, z: 40, w: 140, d: 30, h: 12 };
  block(glass, TERM.x, Y, TERM.z, TERM.w, TERM.h, TERM.d);
  block(mat(0xe8e8e4), TERM.x, Y + TERM.h, TERM.z, TERM.w + 6, 1.2, TERM.d + 6, false);
  const nameSign = sign(P.name.toUpperCase() + " AIRPORT", "#14203a", "#ffffff");
  plane(nameSign, 34, 6.6, TERM.x, Y + TERM.h - 3.6, TERM.z + TERM.d / 2 + 0.1, 0);
  plane(nameSign, 34, 6.6, TERM.x, Y + TERM.h - 3.6, TERM.z - TERM.d / 2 - 0.1, Math.PI);
  // The check-in desk (on the town side of the terminal): pick a flight here.
  const CK = { x: 0, z: TERM.z + TERM.d / 2 + 11 };
  block(mat(0x5e6a78, { metalness: 0.7, roughness: 0.4 }), CK.x, Y, CK.z - 2.2, 7, 1.1, 1.2, false);
  plane(sign("✈  CHECK-IN  ·  FLIGHTS", "#1a3a8a", "#ffffff"), 9, 1.3, CK.x, Y + 3.4, CK.z - 2.85, 0);
  for (const s of [-1, 1]) block(mat(0x5e6a78), CK.x + s * 4.3, Y, CK.z - 2.85, 0.2, 4.1, 0.2, false);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.0, 32), new THREE.MeshBasicMaterial({ color: 0x6ac8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(CK.x, Y + 0.12, CK.z); scene.add(ring);
  // A control tower, and an airplane parked on the apron.
  mesh(new THREE.CylinderGeometry(2.4, 3.2, 26, 16), mat(0xe0e2e4), 200, Y + 13, 20, true);
  mesh(new THREE.CylinderGeometry(5.5, 4.5, 5, 16), mat(0x1a2a3a, { metalness: 0.9, roughness: 0.1, emissive: 0x6ab8ff, emissiveIntensity: 0.3 }), 200, Y + 28.5, 20, true);
  world.obstacles.push({ x: 200, z: 20, r: 5.5, top: Y + 31 });
  const parked = makePlane(scene, [0x1a5ad8, 0xd8343a, 0x2ab87a, 0xf0b020][["desert", "snow", "tropic", "forest"].indexOf(K.kind)] || 0x1a5ad8);
  parked.root.position.set(80, Y, -10); parked.root.rotation.y = Math.PI; parked.strobe.visible = false;
  country.airport = { name: P.name, rz: RZ, re: RE, rw: RW, y: Y, checkin: new THREE.Vector3(CK.x, Y, CK.z), cx: 0, cz: 0, R: CFG.world.edge * 0.8, alt: 520 };

  // ---- The town: a main street going north from the terminal and a cross street, with houses along them ----
  strip(street, -6, 6, TERM.z + TERM.d / 2 + 16, 450, 0.05);
  strip(street, -340, 340, 254, 266, 0.05);
  const wallMats = K.houses.map((c) => mat(c, { roughness: 0.85 }));
  const roofMat = mat(K.kind === "desert" ? 0xc8a070 : K.kind === "snow" ? 0x3a3a40 : K.kind === "tropic" ? 0xc8a860 : 0xa8402a, { roughness: 0.8 });
  const snowRoof = mat(0xffffff, { roughness: 0.9 });
  const doorMat = mat(0x5a3a22), winMat = mat(0x1a2a3a, { emissive: 0xffd89a, emissiveIntensity: 0.25, metalness: 0.4, roughness: 0.2 });
  const roofGeo = new THREE.ConeGeometry(1, 1, 4, 1); roofGeo.rotateY(Math.PI / 4);
  const LM = { x: 330, z: 380 };                                             // (the landmark's spot: no houses there)
  function house(x, z, face) {                                               // face: which way the door looks (an angle)
    const w = 9 + rand() * 5, d = 8 + rand() * 4, h = (K.kind === "desert" ? 4.5 : 5) + rand() * (K.kind === "desert" ? 4 : 3);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMats[Math.floor(rand() * wallMats.length)]);
    body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    if (K.kind === "desert") {                                               // flat roofs with a little wall around
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.6, d + 0.4), roofMat); rim.position.y = h + 0.3; g.add(rim);
    } else {
      const rh = K.kind === "snow" ? 5 : K.kind === "tropic" ? 4 : 3.6;
      const r = new THREE.Mesh(roofGeo, roofMat); r.scale.set(w * 0.78, rh, d * 0.78); r.position.y = h + rh / 2; r.castShadow = true; g.add(r);
      if (K.kind === "snow") { const s = new THREE.Mesh(roofGeo, snowRoof); s.scale.set(w * 0.42, rh * 0.5, d * 0.42); s.position.y = h + rh * 0.76; g.add(s); }
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.12), doorMat); door.position.set(0, 1.3, d / 2 + 0.05); g.add(door);
    for (const sx of [-1, 1]) { const wdw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.12), winMat); wdw.position.set(sx * w * 0.3, h * 0.55, d / 2 + 0.05); g.add(wdw); }
    g.position.set(x, Y, z); g.rotation.y = face;
    scene.add(g); world.solids.push(body);
    const c = Math.abs(Math.cos(face)), s = Math.abs(Math.sin(face));
    world.obstacles.push({ x, z, hx: (w * c + d * s) / 2, hz: (w * s + d * c) / 2, r: Math.hypot(w, d) / 2, top: Y + h });
  }
  for (let z = TERM.z + TERM.d / 2 + 40; z < 440; z += 26) for (const s of [-1, 1]) if (Math.abs(z - 260) > 14) house(s * 17, z, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  for (let x = -320; x <= 320; x += 26) for (const s of [-1, 1]) {
    if (Math.abs(x) < 26 || Math.hypot(x - LM.x, 260 + s * 17 - LM.z) < 70) continue;
    house(x, 260 + s * 17, s > 0 ? Math.PI : 0);
  }
  const welcome = sign("WELCOME TO " + P.name.toUpperCase(), "#2a4a2a", "#ffffff");
  plane(welcome, 14, 2.8, 0, Y + 6.5, TERM.z + TERM.d / 2 + 30, Math.PI);
  plane(welcome, 14, 2.8, 0, Y + 6.5, TERM.z + TERM.d / 2 + 30.05, 0);
  for (const s of [-1, 1]) block(mat(0x6a4a32), s * 7.2, Y, TERM.z + TERM.d / 2 + 30, 0.4, 8, 0.4);

  // ---- The landmark ----
  const LY = Y;
  if (K.kind === "desert") {                                                 // the sun temple: big steps of sandstone, a gold sun on top
    const stone = mat(0xd8b078, { roughness: 0.9 });
    for (let k = 0; k < 6; k++) block(stone, LM.x, LY + k * 6, LM.z, 70 - k * 11, 6, 70 - k * 11);
    const sun = mesh(new THREE.CylinderGeometry(4, 4, 0.8, 32), mat(0xffc830, { metalness: 0.9, roughness: 0.2, emissive: 0xffa010, emissiveIntensity: 0.6 }), LM.x, LY + 42, LM.z);
    sun.rotation.x = Math.PI / 2; country.spin.push([sun, "y", 0.6]);
    for (const [dx, dz] of [[-50, -50], [50, -50], [-50, 50], [50, 50]]) block(stone, LM.x + dx, LY, LM.z + dz, 4, 18, 4);
  } else if (K.kind === "snow") {                                            // the ice palace: icy towers with pointed tops
    const ice = mat(0xbfe6ff, { metalness: 0.2, roughness: 0.12, emissive: 0x4a9ad8, emissiveIntensity: 0.25, transparent: true, opacity: 0.9 });
    for (const [dx, dz, r, h] of [[0, 0, 9, 46], [-24, -14, 5, 30], [24, -14, 5, 30], [-24, 18, 5, 26], [24, 18, 5, 26], [0, -26, 4, 22], [0, 28, 4, 20]]) {
      mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 16), ice, LM.x + dx, LY + h / 2, LM.z + dz, true);
      mesh(new THREE.ConeGeometry(r * 1.3, r * 2.6, 16), ice, LM.x + dx, LY + h + r * 1.3, LM.z + dz, true);
      world.obstacles.push({ x: LM.x + dx, z: LM.z + dz, r: r * 1.1, top: LY + h + r * 2.6 });
    }
    block(ice, LM.x, LY, LM.z - 14, 44, 10, 3);                              // (an icy wall between the front towers)
  } else if (K.kind === "tropic") {                                          // the lighthouse: white and teal rings, a glowing top
    for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(5 - (k + 1) * 0.4, 5 - k * 0.4, 7, 24), mat(k % 2 ? 0x2ab8c8 : 0xf8f8f4), LM.x, LY + 3.5 + k * 7, LM.z, true);
    const lamp = mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.2, 20), mat(0xfff6c8, { emissive: 0xffe9a0, emissiveIntensity: 2.5 }), LM.x, LY + 44, LM.z);
    mesh(new THREE.ConeGeometry(3.4, 3.4, 20), mat(0x2ab8c8), LM.x, LY + 47.3, LM.z);
    world.obstacles.push({ x: LM.x, z: LM.z, r: 5.2, top: LY + 49 });
    country.lamp = lamp;
  } else {                                                                   // the castle: a stone keep, four round towers and walls
    const stone = mat(0x8a8a82, { roughness: 0.95 }), slate = mat(0x3a4048);
    block(stone, LM.x, LY, LM.z, 22, 26, 22);
    for (const [dx, dz] of [[-28, -28], [28, -28], [-28, 28], [28, 28]]) {
      mesh(new THREE.CylinderGeometry(5, 5.5, 20, 16), stone, LM.x + dx, LY + 10, LM.z + dz, true);
      mesh(new THREE.ConeGeometry(6.2, 8, 16), slate, LM.x + dx, LY + 24, LM.z + dz);
      world.obstacles.push({ x: LM.x + dx, z: LM.z + dz, r: 5.5, top: LY + 28 });
    }
    for (const [dx, dz, w, d] of [[0, -28, 52, 2.4], [-28, 0, 2.4, 52], [28, 0, 2.4, 52]]) block(stone, LM.x + dx, LY, LM.z + dz, w, 10, d);
    for (const s of [-1, 1]) block(stone, LM.x + s * 17, LY, LM.z + 28, 18, 10, 2.4);   // (a gate in the south wall)
  }
  if (K.kind === "forest") {                                                 // windmills on the edge of town, turning in the wind
    for (const [x, z] of [[-300, 150], [-380, 330], [-200, 420]]) {
      mesh(new THREE.CylinderGeometry(2.6, 4, 16, 12), mat(0xf0e8d8), x, Y + 8, z, true);
      mesh(new THREE.ConeGeometry(3.4, 4, 12), mat(0xa8402a), x, Y + 18, z);
      world.obstacles.push({ x, z, r: 4, top: Y + 20 });
      const hub = new THREE.Group(); hub.position.set(x, Y + 15, z + 3.4); scene.add(hub);
      for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 0.2), mat(0xe8e0d0)); b.position.y = 5.5; const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; arm.add(b); hub.add(arm); }
      country.spin.push([hub, "z", 0.9]);
    }
  }

  // ---- Trees all over the land (not on the airport, the town, the water or steep slopes) ----
  const F = K.flat, inFlat = (x, z, pad) => x > F[0] - pad && x < F[1] + pad && z > F[2] - pad && z < F[3] + pad;
  const W = CFG.world, wt = waterTop();
  const kinds = {
    desert: { n: 420, trunk: [0.5, 0.6, 5, 0x4a7a3a], top: null, cactus: true },
    snow: { n: 2600, trunk: [0.35, 0.5, 3, 0x5a3a22], top: [3.2, 9, 0x1e4a2e, "cone"], snowTop: true },
    tropic: { n: 1400, trunk: [0.35, 0.5, 9, 0x8a6a42], top: [3.6, 1.2, 0x3a8a2a, "palm"] },
    forest: { n: 3000, trunk: [0.4, 0.55, 4, 0x5a3a22], top: [3.6, 0, 0x3a7a2a, "ball"] }
  }[K.kind];
  const spots = [];
  for (let tries = 0; spots.length < kinds.n && tries < kinds.n * 12; tries++) {
    const x = (rand() - 0.5) * W.edge * 2, z = (rand() - 0.5) * W.edge * 2;
    if (Math.hypot(x, z) > W.edge - 30 || inFlat(x, z, 40) || Math.hypot(x - LM.x, z - LM.z) < 60) continue;
    const h = heightAt(x, z);
    if (wt != null && h < wt + (K.kind === "tropic" ? 0.6 : 0.3)) continue;
    if (K.kind === "tropic" && h > wt + 14) continue;                        // (palms grow near the beach)
    if (Math.abs(heightAt(x + 2, z) - h) > 1.6 || Math.abs(heightAt(x, z + 2) - h) > 1.6) continue;
    spots.push([x, h, z, 0.75 + rand() * 0.6, rand() * Math.PI * 2]);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const place = (geo, material, fn) => {
    const im = new THREE.InstancedMesh(geo, material, spots.length);
    spots.forEach((s, i) => { fn(s, m4); im.setMatrixAt(i, m4); });
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
  };
  const [tr0, tr1, th, tc] = kinds.trunk;
  const trunkGeo = new THREE.CylinderGeometry(tr0, tr1, th, 7); trunkGeo.translate(0, th / 2, 0);
  const lean = (s) => K.kind === "tropic" ? q.setFromAxisAngle(new THREE.Vector3(Math.cos(s[4]), 0, Math.sin(s[4])), 0.12) : q.setFromAxisAngle(up, s[4]);
  place(trunkGeo, mat(tc, { roughness: 0.9 }), (s, M) => M.compose(new THREE.Vector3(s[0], s[1] - 0.3, s[2]), lean(s), new THREE.Vector3(s[3], s[3], s[3])));
  if (kinds.cactus) {                                                        // cactus arms
    const arm = new THREE.CylinderGeometry(0.35, 0.4, 2.4, 7); arm.translate(1.1, 2.8, 0);
    const armMat = mat(tc, { roughness: 0.9 });
    place(arm, armMat, (s, M) => M.compose(new THREE.Vector3(s[0], s[1], s[2]), q.setFromAxisAngle(up, s[4]), new THREE.Vector3(s[3], s[3], s[3])));
  } else {
    const [r, h, c, shape] = kinds.top;
    let geo;
    if (shape === "cone") { geo = new THREE.ConeGeometry(r, h, 8); geo.translate(0, th + h / 2 - 1, 0); }
    else if (shape === "ball") { geo = new THREE.IcosahedronGeometry(r, 1); geo.scale(1, 1.15, 1); geo.translate(0, th + r * 0.8, 0); }
    else {                                                                   // palm leaves: a flat star of long leaves drooping down
      geo = new THREE.ConeGeometry(r * 1.6, h * 1.6, 7, 1, true); geo.rotateX(Math.PI); geo.translate(0, th + 0.2, 0);
    }
    const topMat = mat(c, { roughness: 0.8, side: THREE.DoubleSide });
    place(geo, topMat, (s, M) => M.compose(new THREE.Vector3(s[0], s[1] - 0.3, s[2]), lean(s), new THREE.Vector3(s[3], s[3], s[3])));
    if (kinds.snowTop) { const sg = new THREE.ConeGeometry(r * 0.55, h * 0.4, 8); sg.translate(0, th + h * 0.8 - 1, 0); place(sg, mat(0xffffff, { roughness: 0.9 }), (s, M) => M.compose(new THREE.Vector3(s[0], s[1] - 0.3, s[2]), lean(s), new THREE.Vector3(s[3], s[3], s[3]))); }
  }
  for (const s of spots) world.obstacles.push({ x: s[0], z: s[2], r: 0.6 * s[3], top: s[1] + 8 });

  // ---- Draw the strips ----
  for (const [m, a] of strips) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
    g.computeVertexNormals();
    const s = new THREE.Mesh(g, m); s.receiveShadow = true; scene.add(s);
  }

  let time = 0;
  country.update = (dt) => {
    time += dt;
    for (const [o, axis, speed] of country.spin) o.rotation[axis] += dt * speed;
    if (country.lamp) country.lamp.material.emissiveIntensity = 1.5 + (world.night || 0) * 3;
  };
  return country;
}
