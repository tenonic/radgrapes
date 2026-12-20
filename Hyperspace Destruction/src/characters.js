// The characters, built from simple 3D shapes with realistic materials.
// Everyone faces -Z (forward) when not turned.

const MAT = {
  suit: () => new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.62, metalness: 0.05 }),
  accent: () => new THREE.MeshStandardMaterial({ color: 0x1e8fbf, roughness: 0.45, metalness: 0.2 }),
  dark: () => new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: 0.4, metalness: 0.7 }),
  visor: () => new THREE.MeshStandardMaterial({ color: 0x1a1206, roughness: 0.05, metalness: 1, emissive: 0x3a2200, emissiveIntensity: 0.25 }),
  glow: (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2, roughness: 0.3 }),
  gunmetal: () => new THREE.MeshStandardMaterial({ color: 0x3b3f46, roughness: 0.35, metalness: 0.9 }),
  hazard: () => new THREE.MeshStandardMaterial({ color: 0xd94f1e, roughness: 0.5, metalness: 0.4 })
};
function part(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
function joint(x, y, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// ---- Shapes for a more realistic body ----
// A smooth tapered limb hanging down from its joint: radius r1 at the top, r2 at the bottom.
function limbGeo(r1, r2, len, seg = 16) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r2, -len + r2 + Math.sin(a) * r2)); }
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -r1 + Math.sin(a) * r1)); }
  pts[0].x = pts[pts.length - 1].x = 0;
  return new THREE.LatheGeometry(pts, seg);
}
// A body shape spun around from a side outline ([height, radius] pairs), smoothed.
function latheGeo(outline, seg = 24) {
  const curve = new THREE.SplineCurve(outline.map(([y, r]) => new THREE.Vector2(r, y)));
  return new THREE.LatheGeometry(curve.getPoints(48), seg);
}
// A box with rounded edges.
function roundBox(w, h, d, r = 0.015) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const s = new THREE.Shape(), W = w / 2 - r, H = h / 2 - r;
  s.moveTo(-W, -H); s.lineTo(W, -H); s.lineTo(W, H); s.lineTo(-W, H); s.lineTo(-W, -H);
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
  geo.center();
  return geo;
}
const DOWN = new THREE.Vector3(0, -1, 0);
// The bright sky reflects strongly in shiny things; this keeps them from looking washed out.
function dimReflections(obj, amount = 0.4) {
  obj.traverse((o) => { if (o.material && !(o.material.emissive && o.material.emissive.getHex())) o.material.envMapIntensity = amount; });
}

// The suit cloth: a fine woven pattern with small color changes, so it looks like real fabric.
let suitTextures = null;
function getSuitTextures() {
  if (suitTextures) return suitTextures;
  const weave = (u, v) => {
    return fbm(u * 8, v * 8, 4, 8) * 0.8 + fbm(u * 32, v * 32, 2, 32) * 0.2;
  };
  const map = noiseTexture(256, (u, v) => { const n = weave(u, v), c = 178 + n * 34 + (fbm(u * 3 + 5, v * 3, 3, 3) - 0.5) * 26; return [c, c * 0.98, c * 0.94]; }, 2);
  map.encoding = THREE.sRGBEncoding;
  const bump = noiseTexture(256, (u, v) => { const n = weave(u, v) * 255; return [n, n, n]; }, 2);
  return (suitTextures = { map, bump });
}

// The player: a space ranger in a cloth suit with hard white armor plates and blue trim,
// a helmet with a gold mirrored visor, a life-support backpack, and a gun held in both hands.
function makeRanger() {
  const tx = getSuitTextures();
  const cloth = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx.map, roughness: 0.92, metalness: 0 });
  const armor = new THREE.MeshPhysicalMaterial({ color: 0xdedbd3, roughness: 0.42, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x1d78aa, roughness: 0.4, metalness: 0.15, clearcoat: 0.5 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.92, metalness: 0 });
  const metal = MAT.dark(), glow = MAT.glow(0x5ff2ff);
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0xc8963a, roughness: 0.06, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.02 });
  const root = new THREE.Group(), body = joint(0, 0, 0, root);

  // Hips and legs.
  const torsoShape = [[0, 0.001], [0.03, 0.12], [0.09, 0.165], [0.2, 0.152], [0.3, 0.143], [0.42, 0.165], [0.52, 0.186], [0.6, 0.19], [0.66, 0.168], [0.7, 0.115], [0.72, 0.06], [0.73, 0.001]];
  const hips = joint(0, 0.92, 0, body);
  const pelvis = part(latheGeo(torsoShape.filter(([y]) => y <= 0.3).concat([[0.32, 0.001]])), cloth, 0, -0.06, 0, hips);
  pelvis.scale.set(1.3, 1, 0.8);
  const belt = part(new THREE.TorusGeometry(0.15, 0.022, 8, 32), rubber, 0, 0.15, 0, hips);
  belt.rotation.x = Math.PI / 2; belt.scale.set(1.34, 0.84, 1);
  part(roundBox(0.08, 0.06, 0.03, 0.008), metal, 0, 0.15, -0.125, hips);                 // buckle
  for (const side of [-1, 1]) part(roundBox(0.08, 0.09, 0.06, 0.012), rubber, side * 0.17, 0.1, -0.02, hips);   // pouches
  const legs = [], knees = [];
  for (const side of [-1, 1]) {
    const hip = joint(side * 0.1, 0, 0, hips);
    part(limbGeo(0.095, 0.066, 0.46), cloth, 0, 0.02, 0, hip);
    part(roundBox(0.06, 0.1, 0.1, 0.015), rubber, side * 0.085, -0.2, 0, hip);             // thigh pocket
    part(roundBox(0.13, 0.14, 0.06, 0.02), armor, 0, -0.18, -0.07, hip).rotation.x = 0.05; // thigh plate
    const knee = joint(0, -0.43, 0, hip);
    part(roundBox(0.11, 0.11, 0.05, 0.02), trim, 0, 0, -0.06, knee);                      // knee pad
    part(limbGeo(0.068, 0.05, 0.42), cloth, 0, 0.02, 0, knee);
    part(roundBox(0.1, 0.24, 0.05, 0.02), armor, 0, -0.18, -0.045, knee);                 // shin guard
    const ankle = joint(0, -0.39, 0, knee);
    part(new THREE.CylinderGeometry(0.06, 0.065, 0.08, 16), rubber, 0, 0, 0, ankle);       // boot cuff
    part(roundBox(0.12, 0.09, 0.26, 0.035), armor, 0, -0.03, -0.04, ankle);               // boot
    part(roundBox(0.125, 0.03, 0.27, 0.01), rubber, 0, -0.075, -0.04, ankle);             // sole
    legs.push(hip); knees.push(knee);
  }

  // Upper body (it bends at the waist to aim up and down).
  const chest = joint(0, 1.12, 0, body);
  const torso = part(latheGeo(torsoShape.filter(([y]) => y >= 0.2)), cloth, 0, -0.26, 0, chest);
  torso.scale.set(1.3, 1, 0.8);
  part(roundBox(0.34, 0.24, 0.08, 0.03), armor, 0, 0.21, -0.13, chest).rotation.x = -0.12;       // chest plate
  part(roundBox(0.3, 0.035, 0.02, 0.008), trim, 0, 0.28, -0.178, chest).rotation.x = -0.12;
  part(roundBox(0.05, 0.02, 0.01, 0.004), glow, 0.09, 0.17, -0.18, chest);                        // status light
  for (let i = 0; i < 2; i++) for (const side of [-1, 1])
    part(roundBox(0.09, 0.06, 0.03, 0.012), armor, side * 0.055, 0.02 - i * 0.07, -0.115, chest); // stomach plates
  const collar = part(new THREE.TorusGeometry(0.085, 0.025, 10, 28), metal, 0, 0.45, 0, chest);
  collar.rotation.x = Math.PI / 2;
  // Life-support backpack with two air tanks and glowing vents.
  part(roundBox(0.34, 0.42, 0.14, 0.035), armor, 0, 0.22, 0.2, chest);
  part(roundBox(0.3, 0.06, 0.02, 0.01), trim, 0, 0.36, 0.275, chest);
  for (const side of [-1, 1]) {
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 16), metal, side * 0.1, 0.2, 0.3, chest);
    part(new THREE.SphereGeometry(0.05, 16, 8), metal, side * 0.1, 0.37, 0.3, chest);
    part(roundBox(0.025, 0.2, 0.01, 0.005), glow, side * 0.04, 0.18, 0.276, chest);
  }
  // Helmet.
  const neck = joint(0, 0.47, 0, chest);
  part(new THREE.CylinderGeometry(0.055, 0.065, 0.08, 16), rubber, 0, 0.02, 0, neck);
  const head = joint(0, 0.06, 0, neck);
  const shell = part(new THREE.SphereGeometry(0.15, 32, 24), armor, 0, 0.12, 0.005, head);
  shell.scale.set(0.97, 1.05, 1.06);
  const visor = part(new THREE.SphereGeometry(0.153, 32, 16, Math.PI * 1.17, Math.PI * 0.66, Math.PI * 0.27, Math.PI * 0.36), visorMat, 0, 0.12, 0.005, head);
  visor.scale.set(0.97, 1.05, 1.06);
  part(roundBox(0.04, 0.05, 0.2, 0.015), trim, 0, 0.27, 0.02, head);                     // crest on top
  for (const side of [-1, 1]) {
    const ear = part(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20), metal, side * 0.145, 0.11, 0.01, head);
    ear.rotation.z = Math.PI / 2;
  }
  part(new THREE.CylinderGeometry(0.018, 0.018, 0.035, 10), glow, 0.16, 0.16, -0.02, head).rotation.z = Math.PI / 2;   // helmet lamp
  part(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6), metal, -0.14, 0.24, 0.05, head);  // antenna

  // Shoulders and arms. The hands hold the gun (the arms bend to reach it every frame).
  const arms = [];
  for (const side of [-1, 1]) {
    const pad = part(new THREE.SphereGeometry(0.095, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), armor, side * 0.21, 0.37, 0, chest);
    pad.scale.set(1, 0.8, 1.05); pad.rotation.z = -side * 0.35;
    part(new THREE.TorusGeometry(0.083, 0.01, 6, 24), trim, side * 0.205, 0.345, 0, chest).rotation.set(Math.PI / 2, side * 0.35, 0);
    const shoulder = joint(side * 0.2, 0.355, 0, chest);
    part(limbGeo(0.068, 0.055, 0.3), cloth, 0, 0.02, 0, shoulder);
    const elbow = joint(0, -0.29, 0, shoulder);
    part(new THREE.SphereGeometry(0.05, 14, 10), trim, 0, 0, 0.025, elbow);                // elbow pad
    part(limbGeo(0.057, 0.045, 0.26), cloth, 0, 0.01, 0, elbow);
    part(roundBox(0.085, 0.14, 0.085, 0.025), armor, 0, -0.15, 0, elbow);                  // bracer
    part(roundBox(0.04, 0.05, 0.01, 0.004), glow, side * 0.044, -0.15, 0, elbow).rotation.y = Math.PI / 2;   // wrist screen
    const hand = joint(0, -0.255, 0, elbow);
    part(roundBox(0.075, 0.08, 0.035, 0.014), rubber, 0, -0.035, 0, hand);                 // glove palm
    part(roundBox(0.07, 0.06, 0.032, 0.013), rubber, 0, -0.08, -0.012, hand).rotation.x = 0.7;   // fingers
    part(roundBox(0.022, 0.05, 0.022, 0.009), rubber, -side * 0.035, -0.04, -0.02, hand).rotation.z = side * 0.5;  // thumb
    arms.push({ shoulder, elbow, hand, l1: 0.29, l2: 0.3, side });
  }

  const gun = joint(0.11, 0.22, -0.24, chest);
  const m = { root, body, hips, chest, legs, knees, arms, head, gun, muzzle: null, gunModel: null, kick: 0, spinV: 0, type: null,
              mats: { cloth, armor, trim, rubber, visor: visorMat, glow } };
  setRangerGun(m, "pulse");
  dimReflections(root);
  setRangerSkin(m, "classic");
  return m;
}

// Changes the ranger's colors to a skin from CFG.skins.
let camoTexture = null;
function setRangerSkin(m, id) {
  const k = CFG.skins[id] || CFG.skins.classic, M = m.mats;
  if (k.camo && !camoTexture) {
    camoTexture = noiseTexture(256, (u, v) => {
      const n = fbm(u * 6, v * 6, 4, 6), n2 = fbm(u * 6 + 9, v * 6 + 4, 4, 6);
      const c = n > 0.62 ? [38, 46, 26] : n2 > 0.55 ? [96, 82, 52] : n > 0.45 ? [74, 92, 48] : [122, 128, 86];
      return c;
    }, 2);
    camoTexture.encoding = THREE.sRGBEncoding;
  }
  M.cloth.map = k.camo ? camoTexture : getSuitTextures().map;
  M.cloth.color.set(k.cloth);
  M.cloth.needsUpdate = true;
  M.armor.color.set(k.armor);
  M.armor.metalness = k.metal ? 0.85 : 0.05;
  M.armor.roughness = k.metal ? 0.25 : 0.42;
  M.trim.color.set(k.trim);
  M.trim.emissive.set(k.shine ? k.trim : 0x000000);
  M.trim.emissiveIntensity = k.shine ? 1.4 : 1;
  M.rubber.color.set(k.rubber);
  M.visor.color.set(k.visor);
  M.glow.color.set(k.glow);
  M.glow.emissive.set(k.glow);
  m.skin = id;
}

// Puts a different gun in the ranger's hands.
function setRangerGun(m, type) {
  if (m.type === type) return;
  if (m.gunModel) m.gun.remove(m.gunModel.group);
  m.gunModel = makeGun(type);
  m.gun.add(m.gunModel.group);
  m.muzzle = m.gunModel.muzzle;
  m.type = type;
}

// Bends an arm (shoulder and elbow) so the hand reaches `target`. `pole` is where the elbow points.
const ik = { v: new THREE.Vector3(), up: new THREE.Vector3(), axis: new THREE.Vector3(), e: new THREE.Vector3(), q: new THREE.Quaternion() };
function reachArm(arm, target, pole) {
  const S = arm.shoulder.position, v = ik.v.copy(target).sub(S);
  const d = Math.max(Math.abs(arm.l1 - arm.l2) + 0.01, Math.min(v.length(), arm.l1 + arm.l2 - 0.002));
  v.normalize();
  const a = Math.acos(Math.max(-1, Math.min(1, (arm.l1 * arm.l1 + d * d - arm.l2 * arm.l2) / (2 * arm.l1 * d))));
  ik.axis.crossVectors(v, pole).normalize();
  ik.up.copy(v).applyAxisAngle(ik.axis, a);
  arm.shoulder.quaternion.setFromUnitVectors(DOWN, ik.up);
  ik.e.copy(S).addScaledVector(ik.up, arm.l1);
  const low = ik.v.copy(target).sub(ik.e).normalize().applyQuaternion(ik.q.copy(arm.shoulder.quaternion).invert());
  arm.elbow.quaternion.setFromUnitVectors(DOWN, low);
}
const RIGHT_POLE = new THREE.Vector3(1, -1.2, 0.3).normalize(), LEFT_POLE = new THREE.Vector3(-1, -1.4, 0).normalize();
const _t = new THREE.Vector3();

// Walking, running and jumping. `run` is how fast it's moving (0 to 1), `air` is true in a jump.
function animateRanger(m, t, run, air, aimPitch) {
  const ph = t * (7 + run * 5), swing = air ? 0 : Math.sin(ph) * 0.75 * run;
  m.legs[0].rotation.x = air ? 0.7 : swing;
  m.legs[1].rotation.x = air ? 0.15 : -swing;
  m.knees[0].rotation.x = air ? -1.1 : -Math.max(0, Math.sin(ph + 1.4)) * 1.2 * run - 0.05;
  m.knees[1].rotation.x = air ? -0.5 : -Math.max(0, -Math.sin(ph + 1.4)) * 1.2 * run - 0.05;
  m.body.position.y = air ? 0 : (Math.abs(Math.cos(ph)) - 0.6) * 0.06 * run - 0.02 * run;
  m.hips.rotation.y = swing * 0.12;
  const breathe = Math.sin(t * 1.6) * 0.012 * (1 - run);
  m.chest.rotation.set(aimPitch * 0.55 - run * 0.12 + breathe, -swing * 0.1, Math.sin(ph) * 0.02 * run);
  m.head.rotation.x = aimPitch * 0.35;
  // The gun points where you aim, and kicks back when it fires.
  m.kick = Math.max(0, m.kick - 0.12);
  m.gun.position.z = -0.24 + m.kick * 0.07;
  m.gun.rotation.x = aimPitch * 0.4 + m.kick * 0.12;
  const g = m.gunModel;
  if (g.spin) { g.spin.rotation.z += m.spinV * 0.7; m.spinV *= 0.9; }     // the Ion Repeater's barrels spin
  reachArm(m.arms[1], _t.copy(g.grip).applyEuler(m.gun.rotation).add(m.gun.position), RIGHT_POLE);
  reachArm(m.arms[0], _t.copy(g.fore).applyEuler(m.gun.rotation).add(m.gun.position), LEFT_POLE);
}

// ---- The guns ----
// Each gun is built around where the right hand holds it; `fore` is where the left hand goes.
function makeGun(type) {
  const def = CFG.guns[type];
  const metal = MAT.gunmetal(), dark = MAT.dark(), glow = MAT.glow(def.color);
  const paint = new THREE.MeshStandardMaterial({ color: new THREE.Color(def.color).multiplyScalar(0.3), roughness: 0.45, metalness: 0.3 });
  const group = new THREE.Group(), P = (geo, mat, x, y, z) => part(geo, mat, x, y, z, group);
  const tube = (r, len, mat, x, y, z) => { const c = P(new THREE.CylinderGeometry(r, r, len, 16), mat, x, y, z); c.rotation.x = Math.PI / 2; return c; };
  let muzzleZ, grip = new THREE.Vector3(0, -0.06, 0.07), fore, spin = null;
  if (type === "pulse") {
    P(roundBox(0.065, 0.11, 0.5, 0.015), metal, 0, 0, -0.08);
    P(roundBox(0.07, 0.06, 0.24, 0.012), paint, 0, 0.005, -0.25);
    tube(0.018, 0.22, dark, 0, 0.02, -0.44);
    P(roundBox(0.05, 0.1, 0.22, 0.02), paint, 0, -0.01, 0.27);                       // stock
    P(roundBox(0.04, 0.13, 0.06, 0.01), dark, 0, -0.1, -0.12).rotation.x = 0.2;     // magazine
    P(roundBox(0.04, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;    // grip
    tube(0.022, 0.12, dark, 0, 0.09, 0.0);                                           // scope
    P(roundBox(0.012, 0.02, 0.36, 0.004), glow, 0.035, 0.02, -0.12);
    muzzleZ = -0.56; fore = new THREE.Vector3(0, -0.05, -0.25);
  } else if (type === "storm") {
    P(roundBox(0.065, 0.11, 0.34, 0.015), paint, 0, 0, -0.07);
    tube(0.03, 0.14, metal, 0, 0.015, -0.3);
    tube(0.015, 0.06, dark, 0, 0.015, -0.4);
    P(roundBox(0.035, 0.2, 0.05, 0.01), dark, 0, -0.14, -0.08).rotation.x = 0.1;    // long magazine
    P(roundBox(0.04, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;
    P(roundBox(0.02, 0.05, 0.18, 0.006), metal, 0, -0.01, 0.2);                     // thin stock
    P(roundBox(0.02, 0.07, 0.03, 0.006), metal, 0, -0.02, 0.29);
    P(roundBox(0.012, 0.018, 0.22, 0.004), glow, 0.034, 0.025, -0.08);
    muzzleZ = -0.43; fore = new THREE.Vector3(0, -0.05, -0.2);
  } else if (type === "scatter") {
    P(roundBox(0.09, 0.12, 0.36, 0.02), metal, 0, 0, -0.05);
    for (const s of [-1, 1]) tube(0.026, 0.42, dark, s * 0.024, 0.03, -0.38);
    P(roundBox(0.1, 0.07, 0.18, 0.02), paint, 0, -0.03, -0.32);                      // pump
    P(roundBox(0.055, 0.11, 0.24, 0.02), paint, 0, -0.03, 0.26);                     // stock
    P(roundBox(0.045, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;
    for (let i = 0; i < 4; i++) tube(0.012, 0.05, glow, 0.05, -0.02, -0.12 + i * 0.05);   // shells
    muzzleZ = -0.6; fore = new THREE.Vector3(0, -0.07, -0.32);
  } else if (type === "rail") {
    P(roundBox(0.065, 0.11, 0.6, 0.015), paint, 0, 0, -0.12);
    for (const s of [-1, 1]) P(roundBox(0.014, 0.03, 0.5, 0.005), metal, s * 0.025, 0.02, -0.62);   // the rails
    for (let i = 0; i < 4; i++) { const c = P(new THREE.TorusGeometry(0.04, 0.008, 6, 20), glow, 0, 0.02, -0.45 - i * 0.12); }
    tube(0.03, 0.26, dark, 0, 0.1, -0.08);                                           // long scope
    tube(0.034, 0.02, glow, 0, 0.1, -0.215);
    P(roundBox(0.05, 0.12, 0.26, 0.02), paint, 0, -0.02, 0.3);
    P(roundBox(0.04, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;
    P(roundBox(0.04, 0.08, 0.07, 0.01), dark, 0, -0.09, -0.12);
    muzzleZ = -0.88; fore = new THREE.Vector3(0, -0.05, -0.3);
  } else if (type === "ion") {
    P(roundBox(0.09, 0.14, 0.4, 0.02), paint, 0, 0, -0.02);
    P(roundBox(0.13, 0.12, 0.16, 0.02), dark, -0.1, -0.05, 0.02);                    // ammo box
    P(roundBox(0.03, 0.05, 0.22, 0.01), metal, 0, 0.1, -0.02);                       // carry handle
    P(roundBox(0.045, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;
    spin = joint(0, 0, -0.22, group);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, b = part(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), metal, Math.cos(a) * 0.04, Math.sin(a) * 0.04, -0.2, spin);
      b.rotation.x = Math.PI / 2;
    }
    part(new THREE.TorusGeometry(0.055, 0.01, 6, 20), glow, 0, 0, -0.38, spin);
    part(new THREE.TorusGeometry(0.055, 0.012, 6, 20), metal, 0, 0, -0.1, spin);
    muzzleZ = -0.64; fore = new THREE.Vector3(0, -0.08, -0.2);
  } else if (type === "arc") {
    P(roundBox(0.08, 0.13, 0.42, 0.02), paint, 0, 0, -0.05);
    for (const sx of [-1, 1]) P(roundBox(0.018, 0.022, 0.34, 0.006), metal, sx * 0.036, 0.02, -0.42);   // the forks
    for (let i = 0; i < 3; i++) P(new THREE.TorusGeometry(0.045, 0.009, 6, 20), glow, 0, 0.02, -0.18 - i * 0.07);
    P(new THREE.SphereGeometry(0.03, 12, 8), glow, 0, 0.02, -0.58);
    P(roundBox(0.05, 0.11, 0.22, 0.02), paint, 0, -0.02, 0.24);
    P(roundBox(0.04, 0.1, 0.05, 0.01), dark, 0, -0.08, 0.07).rotation.x = -0.25;
    P(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), glow, 0, -0.1, -0.1);        // battery
    muzzleZ = -0.6; fore = new THREE.Vector3(0, -0.06, -0.2);
  } else {   // nova
    tube(0.075, 0.82, paint, 0, 0.05, -0.12);
    const mouth = P(new THREE.CylinderGeometry(0.09, 0.075, 0.1, 20, 1, true), metal, 0, 0.05, -0.56);
    mouth.rotation.x = Math.PI / 2; mouth.material.side = THREE.DoubleSide;
    P(new THREE.TorusGeometry(0.085, 0.012, 8, 24), glow, 0, 0.05, -0.6);
    P(new THREE.TorusGeometry(0.078, 0.01, 8, 24), glow, 0, 0.05, 0.29);
    P(roundBox(0.04, 0.1, 0.05, 0.01), dark, 0, -0.06, 0.07).rotation.x = -0.25;
    P(roundBox(0.04, 0.09, 0.05, 0.01), dark, 0, -0.05, -0.25).rotation.x = -0.2;
    P(roundBox(0.06, 0.06, 0.12, 0.015), dark, -0.09, 0.08, -0.05);                // sight box
    muzzleZ = -0.6; fore = new THREE.Vector3(0, -0.07, -0.25);
  }
  const muzzle = joint(0, type === "nova" ? 0.05 : 0.02, muzzleZ, group);
  glow.emissiveIntensity = 1.3;
  dimReflections(group);
  return { group, muzzle, grip, fore, spin };
}

// A walking robot: a heavy body on two bent-back legs, a head with one red eye, a blaster arm,
// and orange hazard stripes. Each robot gets its own materials, so it can flash when hit.
function makeWalker() {
  const metal = MAT.gunmetal(), dark = MAT.dark(), hazard = MAT.hazard(), eye = MAT.glow(0xff2a1a);
  const root = new THREE.Group(), body = joint(0, 0, 0, root);
  const pelvis = joint(0, 1.25, 0, body);
  part(new THREE.BoxGeometry(0.6, 0.25, 0.45), dark, 0, 0, 0, pelvis);
  const legs = [], knees = [];
  for (const side of [-1, 1]) {
    const hip = joint(side * 0.34, 0, 0, pelvis);
    part(new THREE.BoxGeometry(0.2, 0.62, 0.24), metal, 0, -0.28, -0.08, hip).rotation.x = -0.35;
    const knee = joint(0, -0.56, -0.2, hip);
    part(new THREE.SphereGeometry(0.12, 12, 8), dark, 0, 0, 0, knee);
    part(new THREE.BoxGeometry(0.16, 0.66, 0.18), metal, 0, -0.3, 0.12, knee).rotation.x = 0.4;
    part(new THREE.BoxGeometry(0.3, 0.1, 0.46), dark, 0, -0.62, 0.12, knee);          // foot
    legs.push(hip); knees.push(knee);
  }
  const torso = joint(0, 1.8, 0, body);
  part(new THREE.BoxGeometry(1.0, 0.8, 0.75), metal, 0, 0, 0, torso);
  part(new THREE.BoxGeometry(1.02, 0.12, 0.77), hazard, 0, 0.22, 0, torso);
  part(new THREE.BoxGeometry(0.5, 0.35, 0.05), dark, 0, -0.05, -0.39, torso);
  for (let i = 0; i < 3; i++) part(new THREE.BoxGeometry(0.4, 0.04, 0.02), eye, 0, -0.13 + i * 0.08, -0.42, torso).material = MAT.glow(0xff7a1a);
  const head = joint(0, 0.55, -0.05, torso);
  const skull = part(new THREE.BoxGeometry(0.52, 0.34, 0.5), metal, 0, 0, 0, head);
  skull.name = "head";
  const eyeBall = part(new THREE.SphereGeometry(0.1, 16, 10), eye, 0, 0.02, -0.25, head);
  eyeBall.name = "head";
  part(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), dark, 0.18, 0.35, 0.1, head);
  const gunArm = joint(0.62, 0.1, 0, torso);
  part(new THREE.BoxGeometry(0.28, 0.28, 0.28), hazard, 0, 0, 0, gunArm);
  part(new THREE.BoxGeometry(0.2, 0.2, 0.9), dark, 0, -0.05, -0.45, gunArm);
  part(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10), metal, 0, -0.05, -1.0, gunArm).rotation.x = Math.PI / 2;
  const muzzle = joint(0, -0.05, -1.18, gunArm);
  const otherArm = joint(-0.62, 0.1, 0, torso);
  part(new THREE.BoxGeometry(0.24, 0.24, 0.24), hazard, 0, 0, 0, otherArm);
  part(new THREE.BoxGeometry(0.16, 0.7, 0.16), metal, 0, -0.4, 0, otherArm);
  part(new THREE.BoxGeometry(0.22, 0.2, 0.22), dark, 0, -0.8, 0, otherArm);
  return { root, body, legs, knees, torso, head, muzzle, eye, mats: [metal, dark, hazard] };
}
function animateWalker(m, t, moving) {
  const s = Math.sin(t * 6) * 0.5 * moving;
  m.legs[0].rotation.x = s; m.legs[1].rotation.x = -s;
  m.body.position.y = Math.abs(Math.cos(t * 6)) * 0.08 * moving;
  m.torso.rotation.z = Math.sin(t * 6) * 0.04 * moving;
}

// A flying drone: a round armored body, a spinning ring, one red eye and a blaster underneath.
function makeDrone() {
  const metal = MAT.gunmetal(), dark = MAT.dark(), hazard = MAT.hazard(), eye = MAT.glow(0xff2a1a);
  const root = new THREE.Group(), body = joint(0, 0, 0, root);
  const shell = part(new THREE.SphereGeometry(0.5, 24, 16), metal, 0, 0, 0, body);
  shell.scale.y = 0.75;
  part(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 24), hazard, 0, 0, 0, body);
  const ring = joint(0, 0.05, 0, body);
  part(new THREE.TorusGeometry(0.85, 0.05, 8, 32), dark, 0, 0, 0, ring).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const blade = part(new THREE.BoxGeometry(0.7, 0.03, 0.12), metal, 0, 0, 0, ring);
    blade.rotation.y = i * Math.PI * 2 / 3;
    blade.position.set(Math.cos(i * 2.09) * 0.35, 0, Math.sin(i * 2.09) * 0.35);
  }
  const head = joint(0, 0, 0, body);
  const lens = part(new THREE.SphereGeometry(0.14, 16, 10), eye, 0, 0.02, -0.44, head);
  lens.name = "head";
  part(new THREE.BoxGeometry(0.12, 0.12, 0.5), dark, 0, -0.4, -0.15, body);
  const muzzle = joint(0, -0.4, -0.42, body);
  return { root, body, ring, head, muzzle, eye, mats: [metal, dark, hazard] };
}
function animateDrone(m, t) {
  m.ring.rotation.y = t * 18;
  m.body.position.y = Math.sin(t * 2.2) * 0.15;
  m.body.rotation.z = Math.sin(t * 1.3) * 0.08;
}

// The spaceship: a sleek white hull with a dark glass cockpit, swept wings with a laser at each tip,
// two tail fins, two engines with flames, and landing legs that fold away in flight.
function makeShip() {
  const hull = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.32, metalness: 0.6 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x4a4f58, roughness: 0.45, metalness: 0.7 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xe2621b, roughness: 0.4, metalness: 0.3 });
  const dark = MAT.dark(), glow = MAT.glow(0x6fe8ff), laserGlow = MAT.glow(CFG.ship.color);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b1a26, roughness: 0.04, metalness: 0.3, clearcoat: 1, transparent: true, opacity: 0.8 });
  const root = new THREE.Group();
  root.rotation.order = "YXZ";
  const P = (geo, mat, x, y, z, parent = root) => part(geo, mat, x, y, z, parent);

  const body = latheGeo([[-3.4, 0.001], [-3.3, 0.55], [-2.6, 0.75], [-1.2, 0.92], [0, 0.95], [1.4, 0.8], [2.6, 0.5], [3.3, 0.18], [3.5, 0.001]], 32);
  body.rotateX(-Math.PI / 2);
  P(body, hull, 0, 0, 0).scale.set(1.1, 0.62, 1);
  P(roundBox(0.32, 0.16, 2.6, 0.06), panel, 0, 0.5, 0.9);                          // spine
  for (const s of [-1, 1]) P(roundBox(0.05, 0.16, 2.8, 0.02), stripe, s * 1.02, 0.02, 0.1);
  const canopy = P(new THREE.SphereGeometry(0.6, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.3, -1.3);
  canopy.scale.set(0.85, 0.75, 2.0);
  // The pilot (you), seen through the glass while flying.
  const pilot = new THREE.Group();
  pilot.position.set(0, 0.42, -1.05);
  root.add(pilot);
  P(new THREE.SphereGeometry(0.19, 20, 14), new THREE.MeshStandardMaterial({ color: 0xdedbd3, roughness: 0.4 }), 0, 0.05, 0, pilot);
  P(new THREE.SphereGeometry(0.195, 20, 10, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.3, Math.PI * 0.35),
    new THREE.MeshStandardMaterial({ color: 0xc8963a, metalness: 1, roughness: 0.1 }), 0, 0.05, 0, pilot);
  pilot.visible = false;

  const muzzles = [];
  for (const s of [-1, 1]) {
    // A swept wing.
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.8); shape.lineTo(s * 3.4, 0.9); shape.lineTo(s * 3.6, 1.7); shape.lineTo(0, 2.0); shape.lineTo(0, -0.8);
    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    wingGeo.rotateX(Math.PI / 2);
    const wing = P(wingGeo, hull, 0, 0.0, 0);
    wing.rotation.z = s * 0.06;
    const tipStripe = P(roundBox(0.9, 0.03, 0.5, 0.01), stripe, s * 2.7, 0.03, 1.15);
    tipStripe.rotation.y = -s * 0.46;
    // The laser cannon on the wing tip.
    const gun = P(new THREE.CylinderGeometry(0.09, 0.11, 2.0, 14), panel, s * 3.5, 0.12, 0.85);
    gun.rotation.x = Math.PI / 2;
    const tip = P(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 12), laserGlow, s * 3.5, 0.12, -0.18);
    tip.rotation.x = Math.PI / 2;
    muzzles.push(joint(s * 3.5, 0.12, -0.3, root));
    // A tail fin.
    const fin = new THREE.Shape();
    fin.moveTo(0, 0); fin.lineTo(1.3, 0); fin.lineTo(1.6, 1.25); fin.lineTo(1.05, 1.25); fin.lineTo(0, 0);
    const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    finGeo.rotateY(-Math.PI / 2);
    const f = P(finGeo, hull, s * 0.5, 0.25, 1.3);
    f.rotation.z = -s * 0.4;
    P(roundBox(0.03, 0.3, 0.5, 0.01), stripe, s * 0.85, 1.0, 2.5).rotation.z = -s * 0.4;
    // An engine.
    const eng = P(new THREE.CylinderGeometry(0.38, 0.42, 1.9, 20), panel, s * 0.85, -0.05, 2.35);
    eng.rotation.x = Math.PI / 2;
    P(new THREE.TorusGeometry(0.36, 0.05, 8, 24), glow, s * 0.85, -0.05, 3.3);
    P(new THREE.CircleGeometry(0.33, 20), glow, s * 0.85, -0.05, 3.28).rotation.y = Math.PI;
  }
  // Engine flames (they grow with speed).
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x59c8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameGeo = new THREE.ConeGeometry(0.32, 2.4, 16, 1, true); flameGeo.translate(0, 1.2, 0); flameGeo.rotateX(Math.PI / 2);
  const coreGeo = new THREE.ConeGeometry(0.16, 1.3, 12, 1, true); coreGeo.translate(0, 0.65, 0); coreGeo.rotateX(Math.PI / 2);
  const flames = [];
  for (const s of [-1, 1]) {
    const f = joint(s * 0.85, -0.05, 3.3, root);
    f.add(new THREE.Mesh(flameGeo, flameMat), new THREE.Mesh(coreGeo, coreMat));
    flames.push(f);
  }
  // Landing legs.
  const legs = [];
  for (const [x, z] of [[0, -1.9], [-0.95, 1.5], [0.95, 1.5]]) {
    const leg = joint(x, -0.5, z, root);
    P(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), dark, 0, -0.45, 0, leg);
    P(new THREE.CylinderGeometry(0.22, 0.25, 0.08, 16), dark, 0, -0.92, 0, leg);
    legs.push(leg);
  }
  dimReflections(root, 0.6);
  return { root, flames, legs, muzzles, pilot };
}

// The boss: a huge robot battleship. A wide armored saucer with orange hazard bands, a command tower
// with a red eye, four cannon pods (two barrels each), red engines, and a glowing red core underneath (its weak spot).
function makeBoss() {
  const metal = MAT.gunmetal(), dark = MAT.dark(), hazard = MAT.hazard(), red = MAT.glow(0xff2a1a), core = MAT.glow(0xff3a1a);
  const root = new THREE.Group(), P = (geo, mat, x, y, z, parent = root) => part(geo, mat, x, y, z, parent);
  P(latheGeo([[-0.9, 0.001], [-0.8, 2.4], [-0.35, 4.1], [0, 4.5], [0.3, 4.1], [0.8, 2.6], [1.3, 0.001]], 40), metal, 0, 0, 0).scale.set(1, 1, 1.25);
  const band = P(new THREE.TorusGeometry(4.45, 0.18, 10, 48), hazard, 0, 0, 0);
  band.rotation.x = Math.PI / 2; band.scale.set(1, 1.25, 1);
  for (let i = 0; i < 12; i++) {                                // armor plates around the top
    const a = i / 12 * Math.PI * 2, plate = P(roundBox(1.4, 0.25, 0.9, 0.08), dark, Math.cos(a) * 2.6, 0.62, Math.sin(a) * 2.6 * 1.25);
    plate.rotation.y = -a;
  }
  // Command tower with a red eye.
  const tower = P(latheGeo([[0, 1.7], [0.5, 1.5], [1.2, 1.0], [1.5, 0.001]], 24), metal, 0, 1.1, 0.6);
  const eye = P(roundBox(1.6, 0.22, 0.2, 0.06), red, 0, 1.75, -0.65);
  eye.rotation.x = -0.35;
  P(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), dark, 0.5, 3.0, 0.9);
  P(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), dark, -0.5, 2.8, 1.0);
  // The core underneath: hit it for extra damage.
  const coreJoint = joint(0, -1.25, 0, root);
  const coreBall = P(new THREE.SphereGeometry(0.95, 24, 16), core, 0, 0, 0, coreJoint);
  coreBall.name = "head";
  const cage = P(new THREE.TorusGeometry(1.05, 0.12, 8, 32), dark, 0, 0.1, 0, coreJoint);
  cage.rotation.x = Math.PI / 2;
  // Four cannon pods with two barrels each.
  const muzzles = [];
  for (const [x, z] of [[-4.6, -1.6], [4.6, -1.6], [-3.4, 3.4], [3.4, 3.4]]) {
    P(roundBox(1.3, 0.9, 2.4, 0.2), dark, x, -0.2, z);
    P(roundBox(1.35, 0.15, 2.0, 0.05), hazard, x, 0.2, z);
    for (const s of [-1, 1]) {
      const barrel = P(new THREE.CylinderGeometry(0.13, 0.16, 1.8, 12), metal, x + s * 0.32, -0.3, z - 1.9);
      barrel.rotation.x = Math.PI / 2;
      P(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 12), red, x + s * 0.32, -0.3, z - 2.82).rotation.x = Math.PI / 2;
      muzzles.push(joint(x + s * 0.32, -0.3, z - 2.95, root));
    }
  }
  // Engines at the back.
  for (const x of [-1.6, 0, 1.6]) {
    const e = P(new THREE.CylinderGeometry(0.55, 0.65, 1.2, 18), dark, x, 0, 5.4);
    e.rotation.x = Math.PI / 2;
    P(new THREE.CircleGeometry(0.5, 18), red, x, 0, 6.01);
  }
  // A ring of red lights underneath that spins.
  const lights = joint(0, -0.75, 0, root);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; P(new THREE.SphereGeometry(0.14, 8, 6), red, Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2 * 1.25, lights); }
  return { root, muzzles, core: coreJoint, coreMat: core, eyeMat: red, lights, mats: [metal, dark, hazard] };
}
// `charge` (0 to 1) makes the core glow brighter just before it attacks.
function animateBoss(m, t, charge) {
  m.lights.rotation.y = t * 0.8;
  m.core.rotation.y = t * 2;
  m.coreMat.emissiveIntensity = 1.6 + Math.sin(t * 6) * 0.3 + charge * 4;
  m.core.scale.setScalar(1 + charge * 0.15);
}


// ---- The Elder Tree (the 10th boss) ----
// Bark with deep up-and-down ridges, and clusters of leaves drawn in code.
let treeTextures = null;
function getTreeTextures() {
  if (treeTextures) return treeTextures;
  const bark = noiseTexture(256, (u, v) => {
    const n = fbm(u * 8, v * 8, 5, 8), ridge = Math.abs(Math.sin((u + n * 0.12) * Math.PI * 14));
    const c = 40 + n * 60 + ridge * 45;
    return [c * 1.0, c * 0.78, c * 0.58];
  }, 1);
  bark.repeat.set(2, 3);
  bark.encoding = THREE.sRGBEncoding;
  const can = document.createElement("canvas");
  can.width = can.height = 256;
  const c = can.getContext("2d"), r = mulberry(11);
  for (let i = 0; i < 110; i++) {
    const a0 = r() * Math.PI * 2, d = Math.sqrt(r()) * 100, x = 128 + Math.cos(a0) * d, y = 128 + Math.sin(a0) * d;
    const L = 12 + r() * 12, g = 80 + r() * 80;
    c.save(); c.translate(x, y); c.rotate(r() * Math.PI * 2);
    c.fillStyle = `rgb(${(30 + r() * 45) | 0},${g | 0},${(20 + r() * 30) | 0})`;
    c.beginPath(); c.ellipse(0, 0, L, L * 0.45, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(25,45,12,0.7)"; c.lineWidth = 1; c.beginPath(); c.moveTo(-L, 0); c.lineTo(L, 0); c.stroke();
    c.restore();
  }
  const leaves = new THREE.CanvasTexture(can);
  leaves.encoding = THREE.sRGBEncoding;
  return (treeTextures = { bark, leaves });
}
// A huge old tree that flies: a thick twisted trunk, big branches, thousands of leaves, roots hanging
// underneath, and a glowing amber heart in the trunk (its weak spot). Mini trees launch from the branches.
function makeTree() {
  const tx = getTreeTextures(), rnd = mulberry(42);
  const bark = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx.bark, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx.leaves, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  const heartMat = MAT.glow(0xffa020);
  const root = new THREE.Group(), canopy = joint(0, 0, 0, root);
  part(latheGeo([[-0.4, 0.001], [-0.3, 1.6], [0.5, 1.2], [1.6, 0.95], [4, 0.82], [6.5, 0.66], [8.6, 0.5], [9.6, 0.36], [9.8, 0.001]], 22), bark, 0, 0, 0, root);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const ends = [];
  function branch(start, dir, len, radius, depth, parent) {
    const end = start.clone().addScaledVector(dir, len).add(v(0, len * 0.25, 0));
    const bend = (t) => start.clone().lerp(end, t).add(v((rnd() - 0.5) * len * 0.15, (rnd() - 0.3) * len * 0.12, (rnd() - 0.5) * len * 0.15));
    const curve = new THREE.CatmullRomCurve3([start, bend(0.35), bend(0.7), end]);
    part(new THREE.TubeGeometry(curve, 10, radius, 7, false), bark, 0, 0, 0, parent);
    if (depth === 0) { ends.push(end); return; }
    for (let i = 0, n = 2 + (rnd() < 0.5 ? 1 : 0); i < n; i++) {
      const d = dir.clone().applyAxisAngle(v(0, 1, 0), (rnd() - 0.5) * 1.6).add(v(0, 0.35 + rnd() * 0.4, 0)).normalize();
      branch(curve.getPoint(0.6 + rnd() * 0.4), d, len * (0.55 + rnd() * 0.15), radius * 0.6, depth - 1, parent);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + rnd() * 0.5, h = 5 + rnd() * 4;
    branch(v(0, h, 0), v(Math.cos(a), 0.45 + rnd() * 0.3, Math.sin(a)).normalize(), 4 + rnd() * 1.5, 0.34, 2, canopy);
  }
  ends.push(v(0, 10.5, 0), v(0.8, 11.5, 0.6), v(-0.8, 11.2, -0.6));
  // Leaves: many leaf cards around each branch end.
  const per = 48, leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.1, 2.1), leafMat, ends.length * per);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
  let k = 0;
  for (const end of ends) for (let i = 0; i < per; i++) {
    const p = end.clone().add(v((rnd() - 0.5) * 3.8, (rnd() - 0.3) * 2.8, (rnd() - 0.5) * 3.8));
    q.setFromEuler(e.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI));
    mtx.compose(p, q, sc.setScalar(0.7 + rnd() * 0.6));
    leaves.setMatrixAt(k++, mtx);
  }
  leaves.castShadow = true;
  canopy.add(leaves);
  // Roots hanging underneath.
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + rnd() * 0.4, out = 1.2 + rnd() * 1.2;
    const curve = new THREE.CatmullRomCurve3([v(Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9), v(Math.cos(a) * out * 1.6, -0.8, Math.sin(a) * out * 1.6),
      v(Math.cos(a) * out * 1.9, -2.2 - rnd(), Math.sin(a) * out * 1.9), v(Math.cos(a + 0.4) * out * 1.6, -3.6 - rnd() * 1.5, Math.sin(a + 0.4) * out * 1.6)]);
    part(new THREE.TubeGeometry(curve, 12, 0.18 + rnd() * 0.1, 6, false), bark, 0, 0, 0, root);
  }
  // The glowing heart, set into the front of the trunk.
  const heart = joint(0, 3.2, -0.78, root);
  part(new THREE.SphereGeometry(0.55, 20, 14), heartMat, 0, 0, 0, heart).name = "head";
  const lip = part(new THREE.TorusGeometry(0.62, 0.16, 8, 20), bark, 0, 0, 0.05, heart);
  // Where the mini trees launch from.
  const muzzles = [[-3, 8, -3], [3, 8, -3], [0, 11, -3.4], [-5, 9, -1], [5, 9, -1], [0, 6.5, -2.6]].map(([x, y, z]) => joint(x, y, z, root));
  root.scale.setScalar(1.35);                       // it's huge
  return { root, canopy, muzzles, core: heart, coreMat: heartMat, mats: [bark, leafMat] };
}
function animateTree(m, t, charge) {
  m.canopy.rotation.z = Math.sin(t * 0.8) * 0.03;           // the branches sway
  m.canopy.rotation.x = Math.sin(t * 0.6 + 1) * 0.025;
  m.coreMat.emissiveIntensity = 1.5 + Math.sin(t * 3) * 0.3 + charge * 4;
  m.core.scale.setScalar(1 + charge * 0.2);
}
// A mini tree (the Elder Tree throws these): a little trunk with leafy tops.
let miniTreeParts = null;
function makeMiniTree() {
  if (!miniTreeParts) {
    miniTreeParts = {
      trunk: new THREE.CylinderGeometry(0.08, 0.13, 0.9, 7), blob: new THREE.IcosahedronGeometry(0.45, 1),
      bark: new THREE.MeshStandardMaterial({ map: getTreeTextures().bark, roughness: 0.95 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 0.85, flatShading: true })
    };
  }
  const P = miniTreeParts, g = new THREE.Group();
  g.add(new THREE.Mesh(P.trunk, P.bark));
  for (const [x, y, z, s] of [[0, 0.7, 0, 1], [0.24, 0.48, 0.1, 0.7], [-0.2, 0.52, -0.14, 0.75]]) {
    const b = new THREE.Mesh(P.blob, P.leaf);
    b.position.set(x, y, z); b.scale.setScalar(s);
    g.add(b);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---- The aliens of Glacius-7 ----
// Blue skin with darker spots, made in code.
let alienSkinTexture = null;
function getAlienSkin() {
  if (alienSkinTexture) return alienSkinTexture;
  alienSkinTexture = noiseTexture(256, (u, v) => {
    const n = fbm(u * 8, v * 8, 4, 8), spot = fbm(u * 16 + 3, v * 16, 3, 16) > 0.62 ? 0.6 : 1;
    const c = (165 + n * 70) * spot;
    return [c * 0.42, c * 0.72, c * 1.0];
  }, 1);
  alienSkinTexture.encoding = THREE.sRGBEncoding;
  return alienSkinTexture;
}
function alienMaterials() {
  return {
    skin: new THREE.MeshPhysicalMaterial({ color: 0x7ab4ff, map: getAlienSkin(), roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2440, roughness: 0.5, metalness: 0.35 }),
    glow: MAT.glow(0x5ad8ff), eye: MAT.glow(0xb8fff4)
  };
}
// A tall alien on two backward-bending legs, with a long head, three glowing eyes,
// glowing stripes on its body, and a plasma rifle held in both hands.
function makeAlien() {
  const M = alienMaterials();
  const root = new THREE.Group(), body = joint(0, 0, 0, root);
  const hips = joint(0, 1.0, 0, body);
  part(new THREE.SphereGeometry(0.16, 18, 12), M.skin, 0, 0, 0, hips).scale.set(1.3, 0.8, 0.9);
  const legs = [], knees = [];
  for (const side of [-1, 1]) {
    const hip = joint(side * 0.12, 0, 0, hips);
    hip.rotation.x = 0.45;
    part(limbGeo(0.085, 0.06, 0.44), M.skin, 0, 0.02, 0, hip);
    const knee = joint(0, -0.42, 0, hip);
    knee.rotation.x = -1.1;
    part(limbGeo(0.06, 0.045, 0.4), M.skin, 0, 0.01, 0, knee);
    part(roundBox(0.07, 0.16, 0.05, 0.02), M.dark, 0, -0.14, 0.05, knee);           // shin guard
    const ankle = joint(0, -0.38, 0, knee);
    ankle.rotation.x = 0.8;
    part(limbGeo(0.045, 0.035, 0.3), M.skin, 0, 0.01, 0, ankle);
    for (const t of [-1, 0, 1]) {                                                    // three toes
      const toe = part(new THREE.ConeGeometry(0.02, 0.12, 6), M.dark, t * 0.03, -0.3, -0.04, ankle);
      toe.rotation.x = -Math.PI / 2 - 0.6;
    }
    legs.push(hip); knees.push(knee);
  }
  const chest = joint(0, 1.06, 0, body);
  part(latheGeo([[0, 0.001], [0.05, 0.13], [0.25, 0.12], [0.45, 0.16], [0.6, 0.15], [0.68, 0.08], [0.7, 0.001]], 18), M.skin, 0, -0.04, 0, chest).scale.set(1.2, 1, 0.75);
  part(roundBox(0.24, 0.2, 0.06, 0.03), M.dark, 0, 0.42, -0.1, chest).rotation.x = -0.1;   // chest plate
  for (const side of [-1, 1]) part(roundBox(0.015, 0.42, 0.015, 0.006), M.glow, side * 0.16, 0.3, -0.04, chest).rotation.z = side * 0.12;   // glowing stripes
  const neck = joint(0, 0.64, 0.02, chest);
  part(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 12), M.skin, 0, 0.08, 0, neck);
  const head = joint(0, 0.2, 0, neck);
  const skull = part(new THREE.SphereGeometry(0.17, 24, 16), M.skin, 0, 0.06, 0.08, head);
  skull.scale.set(0.85, 0.9, 1.55); skull.rotation.x = -0.45; skull.name = "head";
  part(roundBox(0.02, 0.02, 0.3, 0.008), M.glow, 0, 0.2, 0.14, head).rotation.x = -0.45;   // glowing crest
  for (const [x, y, z, s] of [[-0.065, 0.06, -0.12, 1], [0, 0.1, -0.14, 1.15], [0.065, 0.06, -0.12, 1]]) {
    part(new THREE.SphereGeometry(0.028 * s, 12, 8), M.eye, x, y, z, head).name = "head";   // three eyes
  }
  for (const side of [-1, 1]) {                                                      // little jaw parts
    const jaw = part(new THREE.ConeGeometry(0.025, 0.12, 6), M.dark, side * 0.05, -0.04, -0.1, head);
    jaw.rotation.x = -Math.PI / 2 - 0.4;
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(side * 0.2, 0.56, 0, chest);
    part(new THREE.SphereGeometry(0.06, 12, 8), M.dark, 0, 0, 0, shoulder);
    part(limbGeo(0.05, 0.04, 0.32), M.skin, 0, 0.01, 0, shoulder);
    const elbow = joint(0, -0.31, 0, shoulder);
    part(limbGeo(0.04, 0.032, 0.3), M.skin, 0, 0.01, 0, elbow);
    for (const f of [-1, 0, 1]) part(new THREE.CylinderGeometry(0.008, 0.006, 0.08, 5), M.skin, f * 0.018, -0.33, -0.01, elbow);   // fingers
    arms.push({ shoulder, elbow, l1: 0.31, l2: 0.33, side });
  }
  // The plasma rifle.
  const gun = joint(0.1, 0.36, -0.26, chest);
  part(roundBox(0.07, 0.11, 0.46, 0.03), M.dark, 0, 0, -0.08, gun);
  part(new THREE.SphereGeometry(0.05, 14, 10), M.glow, 0, 0.05, -0.06, gun);       // glowing power core
  const barrel = part(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 10), M.dark, 0, 0.01, -0.42, gun);
  barrel.rotation.x = Math.PI / 2;
  for (let i = 0; i < 2; i++) part(new THREE.TorusGeometry(0.04, 0.008, 6, 16), M.glow, 0, 0.01, -0.38 - i * 0.1, gun);
  const muzzle = joint(0, 0.01, -0.6, gun);
  dimReflections(root, 0.3);
  return { root, body, hips, chest, legs, knees, head, arms, gun, muzzle, grip: new THREE.Vector3(0, -0.05, 0.06), fore: new THREE.Vector3(0, -0.05, -0.28),
           mats: [M.skin, M.dark], anim: animateAlien };
}
function animateAlien(m, t, moving) {
  const s = Math.sin(t * 7) * 0.45 * moving;
  m.legs[0].rotation.x = 0.45 + s; m.legs[1].rotation.x = 0.45 - s;
  m.body.position.y = Math.abs(Math.cos(t * 7)) * 0.05 * moving;
  m.chest.rotation.z = Math.sin(t * 7) * 0.04 * moving;
  m.head.rotation.y = Math.sin(t * 1.3) * 0.25;                 // it looks around
  reachArm(m.arms[1], _t.copy(m.grip).add(m.gun.position), RIGHT_POLE);
  reachArm(m.arms[0], _t.copy(m.fore).add(m.gun.position), LEFT_POLE);
}
// An alien flying a UFO: a shiny silver saucer with a ring of colored lights, a glass dome
// with a little blue alien inside, and a blaster underneath.
function makeUfo() {
  const M = alienMaterials();
  const hull = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, roughness: 0.25, metalness: 0.85 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35, clearcoat: 1 });
  const root = new THREE.Group(), body = joint(0, 0, 0, root);
  part(latheGeo([[-0.28, 0.001], [-0.22, 0.6], [-0.05, 1.15], [0, 1.2], [0.06, 1.1], [0.16, 0.55], [0.2, 0.001]], 36), hull, 0, 0, 0, body);
  part(new THREE.CylinderGeometry(0.35, 0.45, 0.12, 24), M.dark, 0, -0.3, 0, body);
  part(new THREE.CircleGeometry(0.3, 20), M.glow, 0, -0.37, 0, body).rotation.x = Math.PI / 2;   // glowing bottom
  const lights = joint(0, 0, 0, body), colors = [0x5ad8ff, 0x9dff6a, 0xff6ad5];
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    part(new THREE.SphereGeometry(0.06, 8, 6), MAT.glow(colors[i % 3]), Math.cos(a) * 1.05, 0.02, Math.sin(a) * 1.05, lights);
  }
  // The alien pilot.
  const pilot = joint(0, 0.2, 0, body);
  part(new THREE.CylinderGeometry(0.1, 0.14, 0.25, 12), M.skin, 0, 0.08, 0, pilot);
  const head = part(new THREE.SphereGeometry(0.15, 18, 12), M.skin, 0, 0.32, 0.03, pilot);
  head.scale.set(0.85, 0.9, 1.4); head.rotation.x = -0.45; head.name = "head";
  for (const [x, y, z, s] of [[-0.055, 0.32, -0.1, 1], [0, 0.36, -0.12, 1.15], [0.055, 0.32, -0.1, 1]]) part(new THREE.SphereGeometry(0.025 * s, 10, 8), M.eye, x, y, z, pilot).name = "head";
  part(new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 0.18, 0, body);   // glass dome
  // The blaster underneath.
  part(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 10), M.dark, 0, -0.38, -0.25, body).rotation.x = Math.PI / 2;
  const muzzle = joint(0, -0.38, -0.5, body);
  dimReflections(root, 0.5);
  return { root, body, lights, head: pilot, muzzle, mats: [hull, M.dark], anim: animateUfo };
}
function animateUfo(m, t, moving, time) {
  m.lights.rotation.y = time * 2;
  m.body.position.y = Math.sin(time * 2) * 0.12;
  m.body.rotation.z = Math.sin(time * 1.3) * 0.08;
  m.body.rotation.x = Math.sin(time * 0.9) * 0.05;
}
