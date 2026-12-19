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

// The player: a space ranger in a white suit with blue panels, a gold mirrored visor,
// a backpack with glowing vents, and a blaster rifle.
function makeRanger() {
  const suit = MAT.suit(), accent = MAT.accent(), dark = MAT.dark(), glow = MAT.glow(0x5ff2ff);
  const root = new THREE.Group(), body = joint(0, 0, 0, root);
  const hips = joint(0, 0.98, 0, body);
  part(new THREE.CapsuleGeometry(0.17, 0.12, 4, 12), suit, 0, 0, 0, hips).scale.set(1.25, 1, 0.9);
  const legs = [], knees = [];
  for (const side of [-1, 1]) {
    const hip = joint(side * 0.12, -0.05, 0, hips);
    part(new THREE.CapsuleGeometry(0.085, 0.3, 4, 10), suit, 0, -0.22, 0, hip);
    part(new THREE.BoxGeometry(0.13, 0.12, 0.05), accent, 0, -0.2, -0.085, hip);     // knee pad
    const knee = joint(0, -0.43, 0, hip);
    part(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), suit, 0, -0.2, 0, knee);
    part(new THREE.BoxGeometry(0.15, 0.12, 0.27), dark, 0, -0.45, -0.04, knee);       // boot
    legs.push(hip); knees.push(knee);
  }
  const chest = joint(0, 1.36, 0, body);
  part(new THREE.CapsuleGeometry(0.21, 0.25, 4, 14), suit, 0, 0, 0, chest).scale.set(1.2, 1, 0.85);
  part(new THREE.BoxGeometry(0.34, 0.22, 0.06), accent, 0, 0.05, -0.17, chest);       // chest plate
  part(new THREE.BoxGeometry(0.1, 0.03, 0.02), glow, 0, 0.12, -0.205, chest);
  part(new THREE.BoxGeometry(0.36, 0.42, 0.18), dark, 0, 0.02, 0.24, chest);         // backpack
  for (const side of [-1, 1]) part(new THREE.BoxGeometry(0.05, 0.28, 0.02), glow, side * 0.11, 0.02, 0.335, chest);
  const neck = joint(0, 0.3, 0, chest);
  const head = joint(0, 0.08, 0, neck);
  part(new THREE.SphereGeometry(0.2, 24, 16), suit, 0, 0.1, 0, head);
  const visor = part(new THREE.SphereGeometry(0.205, 24, 16, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.28, Math.PI * 0.4), MAT.visor(), 0, 0.1, 0, head);
  visor.rotation.y = Math.PI;
  part(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), dark, 0.13, 0.3, 0.04, head);   // antenna
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(side * 0.29, 0.14, 0, chest);
    part(new THREE.SphereGeometry(0.1, 14, 10), accent, 0, 0, 0, shoulder);
    part(new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), suit, 0, -0.17, 0, shoulder);
    const elbow = joint(0, -0.33, 0, shoulder);
    part(new THREE.CapsuleGeometry(0.065, 0.22, 4, 10), suit, 0, -0.15, 0, elbow);
    part(new THREE.SphereGeometry(0.07, 10, 8), dark, 0, -0.3, 0, elbow);              // glove
    arms.push({ shoulder, elbow });
  }
  // The rifle, held in both hands in front.
  const gun = joint(0.16, -0.12, -0.32, chest);
  const metal = MAT.gunmetal();
  part(new THREE.BoxGeometry(0.08, 0.13, 0.62), metal, 0, 0, 0, gun);
  part(new THREE.BoxGeometry(0.06, 0.06, 0.3), dark, 0, 0.02, -0.43, gun);
  part(new THREE.BoxGeometry(0.02, 0.025, 0.5), glow, 0.042, 0.03, -0.05, gun);
  part(new THREE.BoxGeometry(0.06, 0.16, 0.08), dark, 0, -0.12, 0.08, gun);           // grip
  part(new THREE.BoxGeometry(0.05, 0.07, 0.14), metal, 0, 0.1, 0.05, gun);           // sight
  const muzzle = joint(0, 0.02, -0.6, gun);
  // Arms reach to the rifle.
  arms[1].shoulder.rotation.set(1.05, 0, -0.12); arms[1].elbow.rotation.set(0.55, 0, 0);
  arms[0].shoulder.rotation.set(1.2, 0, 0.6); arms[0].elbow.rotation.set(0.75, 0, 0);
  return { root, body, hips, chest, legs, knees, arms, head, gun, muzzle };
}
// Walking, running and jumping. `run` is how fast it's moving (0 to 1), `air` is true in a jump.
function animateRanger(m, t, run, air, aimPitch) {
  const swing = air ? 0 : Math.sin(t * (7 + run * 5)) * 0.7 * run;
  m.legs[0].rotation.x = air ? -0.6 : swing;
  m.legs[1].rotation.x = air ? 0.3 : -swing;
  m.knees[0].rotation.x = air ? 0.9 : Math.max(0, -Math.sin(t * (7 + run * 5) + 1.2)) * 1.1 * run;
  m.knees[1].rotation.x = air ? 0.4 : Math.max(0, Math.sin(t * (7 + run * 5) + 1.2)) * 1.1 * run;
  m.body.position.y = air ? 0 : Math.abs(Math.sin(t * (7 + run * 5))) * 0.05 * run;
  m.chest.rotation.x = aimPitch * 0.5 - run * 0.08;            // leans to aim up and down
  m.head.rotation.x = aimPitch * 0.4;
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
