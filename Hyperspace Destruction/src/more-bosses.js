// ---- More bosses: the final bosses (every 10th wave) and the bosses of the newest planets ----
// Each one is built from a body shape with its own colors. Their attacks are "moves" (see `moves` in config.js).

const crystalMat = (color, glow) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1, emissive: glow, emissiveIntensity: 0.45 });
const skinMat = (color, slimy = 0.4) => new THREE.MeshPhysicalMaterial({ color, map: getGraySkin(), roughness: 0.45 - slimy * 0.2, clearcoat: slimy, envMapIntensity: 0.4 });
// A tentacle: a chain of pieces that can wave (see waveChains).
function chainLimb(parent, x, y, z, n, r0, r1, len, mat, glow) {
  const chain = [];
  let j = joint(x, y, z, parent);
  for (let k = 0; k < n; k++) {
    const r = r0 + (r1 - r0) * k / Math.max(1, n - 1);
    part(limbGeo(r, r * 0.85, len + r, 10), mat, 0, 0, 0, j);
    if (glow && k % 2 === 0) part(new THREE.SphereGeometry(r * 0.35, 8, 6), glow, 0, -len * 0.5, -r * 0.8, j);
    chain.push(j);
    j = joint(0, -len, 0, j);
  }
  return chain;
}
function waveChains(chains, t, amount = 0.18) {
  chains.forEach((chain, i) => chain.forEach((j, k) => {
    j.rotation.x = Math.sin(t * 1.6 + i + k * 0.6) * amount;
    j.rotation.z = Math.cos(t * 1.3 + i * 0.7 + k * 0.5) * amount;
  }));
}

// ---- A giant flying serpent (the Magma Leviathan, the Abyss Leviathan, the Crystal Dragon) ----
// A horned dragon head with glowing eyes (its weak spot), and a long body that winds through the air.
function makeSerpent(p) {
  const skin = skinMat(p.skin, 0.4), belly = solidMat(p.belly, 0.6, 0.1), eye = MAT.glow(p.eye), glow = MAT.glow(p.glow);
  const spikes = p.crystal ? crystalMat(p.spike, p.glow) : solidMat(p.spike, 0.5, 0.2), teeth = solidMat(0xf0ead8, 0.4, 0);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  const head = joint(0, 0.5, -3, body);
  P(new THREE.SphereGeometry(2.2, 28, 18), skin, 0, 0.3, -1.4, head).scale.set(1, 0.72, 1.6);
  const jaw = joint(0, -0.5, -0.4, head);
  P(new THREE.SphereGeometry(1.8, 24, 14), belly, 0, -0.3, -1.7, jaw).scale.set(0.9, 0.4, 1.5);
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    const tooth = P(new THREE.ConeGeometry(0.15, 0.6, 6), teeth, side * (1.1 - k * 0.15), -0.45, -1.4 - k * 0.55, head);
    tooth.rotation.x = Math.PI;
  }
  P(new THREE.SphereGeometry(0.7, 16, 10), glow, 0, -0.4, -2.6, head);                    // glowing throat
  for (const s of [-1, 1]) {
    P(new THREE.SphereGeometry(0.4, 14, 10), eye, s * 1.15, 0.95, -2.3, head).name = "head";
    const horn = P(new THREE.ConeGeometry(0.4, 3.2, 8), spikes, s * 1.0, 1.7, 0.2, head);
    horn.rotation.set(1.1, 0, s * -0.25);
  }
  const segs = [];
  for (let i = 0; i < 14; i++) {
    const r = 2.4 - i * 0.12, s = joint(0, 0, i * 2.3, body);
    P(new THREE.SphereGeometry(r, 22, 14), skin, 0, 0, 0, s).scale.set(1, 0.9, 1.25);
    P(new THREE.SphereGeometry(r * 0.9, 18, 10), belly, 0, -r * 0.32, 0, s).scale.set(0.85, 0.5, 1.2);
    const spike = P(new THREE.ConeGeometry(r * 0.3, r * 1.2, 6), spikes, 0, r * 1.0, 0, s);
    spike.rotation.x = 0.5;
    if (i % 2 === 0) for (const side of [-1, 1]) P(new THREE.SphereGeometry(r * 0.16, 8, 6), glow, side * r * 0.95, 0, 0, s);
    segs.push(s);
  }
  const tip = P(new THREE.ConeGeometry(0.9, 3.5, 8), spikes, 0, 0, 14 * 2.3 + 0.5, body);
  tip.rotation.x = Math.PI / 2;
  if (p.wings) for (const s of [-1, 1]) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.2); shape.lineTo(s * 4, -2.4); shape.lineTo(s * 8, 0.8); shape.lineTo(s * 5, 0.4); shape.lineTo(s * 3, 1.6); shape.lineTo(0, 1.4); shape.lineTo(0, -1.2);
    const geo = new THREE.ShapeGeometry(shape); geo.rotateX(-Math.PI / 2);
    const w = joint(s * 1.6, 1.2, 0, segs[1]);
    P(geo, new THREE.MeshStandardMaterial({ color: p.wings, transparent: true, opacity: 0.75, side: THREE.DoubleSide, roughness: 0.5, emissive: p.glow, emissiveIntensity: 0.15 }), 0, 0, 0, w);
    segs[1].userData.wings = (segs[1].userData.wings || []).concat(w);
  }
  dimReflections(root, 0.35);
  const muzzles = [joint(0, -0.3, -3.6, head), joint(0, 2.8, 0, segs[3]), joint(0, 2.6, 0, segs[7]), joint(0, 2.4, 0, segs[11])];
  return { root, body, head, jaw, segs, muzzles, core: head, coreMat: eye, glowMat: glow, mats: [skin, belly], anim: animateSerpent };
}
function animateSerpent(m, t, charge) {
  m.segs.forEach((s, i) => {
    s.position.x = Math.sin(t * 1.4 - i * 0.45) * (0.5 + i * 0.25);
    s.position.y = Math.cos(t * 1.1 - i * 0.4) * (0.3 + i * 0.12);
  });
  m.head.position.x = Math.sin(t * 1.4 + 0.45) * 0.4;
  m.head.rotation.y = Math.sin(t * 1.4) * 0.12;
  m.jaw.rotation.x = -(0.12 + charge * 0.55);
  (m.segs[1].userData.wings || []).forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(t * 1.8) * 0.35));
  m.coreMat.emissiveIntensity = 2 + charge * 4;
  m.glowMat.emissiveIntensity = 1.6 + charge * 3;
}

// ---- A giant flower monster (the Great Bloom, the Spore Mother) ----
// Huge petals around a mouth full of teeth with a glowing throat (its weak spot), vines and two big leaves.
function makeBloom(p) {
  const stem = solidMat(p.stem, 0.65, 0), center = solidMat(p.center, 0.6, 0), teeth = solidMat(0xf4f0e0, 0.4, 0), glow = MAT.glow(p.glow);
  const petal = new THREE.MeshStandardMaterial({ color: p.petal, emissive: p.petal, emissiveIntensity: 0.18, roughness: 0.55, side: THREE.DoubleSide });
  const spot = MAT.glow(p.spots);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(new THREE.SphereGeometry(2.4, 28, 18), stem, 0, -3.2, 0.6).scale.set(1, 1.15, 1);        // the bulb
  P(new THREE.CylinderGeometry(0.9, 1.3, 3, 16), stem, 0, -1.2, 0.3);
  const head = joint(0, 0.8, -0.8, body);
  P(new THREE.CylinderGeometry(2.4, 2.8, 1.2, 32), center, 0, 0, 0, head).rotation.x = Math.PI / 2;
  const throat = P(new THREE.SphereGeometry(1.35, 24, 16), glow, 0, 0, -0.35, head);
  throat.scale.z = 0.5; throat.name = "head";
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, tooth = P(new THREE.ConeGeometry(0.16, 0.8, 6), teeth, Math.cos(a) * 1.65, Math.sin(a) * 1.65, -0.75, head);
    tooth.rotation.z = a + Math.PI / 2; tooth.rotateX(-0.6);
  }
  const cups = [];
  for (let i = 0; i < 10; i++) {
    const pj = joint(0, 0, 0, head); pj.rotation.z = i / 10 * Math.PI * 2;
    const cup = joint(0, 2.3, 0, pj);
    P(new THREE.SphereGeometry(1, 18, 12), petal, 0, 1.9, 0, cup).scale.set(1.35, 2.3, 0.22);
    P(new THREE.SphereGeometry(0.22, 10, 8), spot, 0, 1.8, -0.24, cup);
    cups.push(cup);
  }
  const vines = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; vines.push(chainLimb(body, Math.cos(a) * 1.6, -4.6, Math.sin(a) * 1.6 + 0.6, 6, 0.32, 0.14, 1.3, stem, spot)); }
  const leaves = [];
  for (const s of [-1, 1]) {
    const leaf = joint(s * 2, -1.6, 0.3, body);
    P(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshStandardMaterial({ color: p.leaf, roughness: 0.55, side: THREE.DoubleSide }), s * 4.2, 0, 0, leaf).scale.set(4.2, 0.12, 1.7);
    leaves.push(leaf);
  }
  dimReflections(root, 0.35);
  const muzzles = [joint(0, 0, -1.2, head), joint(-7.5, 0.4, 0, leaves[0]), joint(7.5, 0.4, 0, leaves[1])];
  return { root, body, head, cups, vines, leaves, muzzles, core: head, coreMat: glow, mats: [stem, center], anim: animateBloom };
}
function animateBloom(m, t, charge) {
  m.body.position.y = Math.sin(t * 1.3) * 0.5;
  m.cups.forEach((c, i) => (c.rotation.x = -0.55 + Math.sin(t * 1.2 + i * 0.3) * 0.08 + charge * 0.5));   // the petals open wide before it attacks
  m.head.rotation.z = Math.sin(t * 0.4) * 0.15;
  waveChains(m.vines, t, 0.22);
  m.leaves[0].rotation.z = Math.sin(t * 1.6) * 0.3; m.leaves[1].rotation.z = -Math.sin(t * 1.6) * 0.3;
  m.coreMat.emissiveIntensity = 1.8 + charge * 4;
}

// ---- A giant floating eye inside spinning rings (the Eclipse, the Prism Sentinel) ----
function makeOrbBoss(p) {
  const shell = p.crystal ? crystalMat(p.shell, p.glow) : solidMat(p.shell, 0.35, 0.55);
  const white = solidMat(p.white || 0xf0ecff, 0.25, 0), iris = MAT.glow(p.iris), ring = MAT.glow(p.glow), shard = crystalMat(p.shard, p.glow);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(new THREE.SphereGeometry(4, 40, 28), shell);
  const eye = joint(0, 0, -2.4, body);
  P(new THREE.SphereGeometry(2.1, 32, 20), white, 0, 0, 0, eye).name = "head";
  P(new THREE.SphereGeometry(1.05, 24, 16), iris, 0, 0, -1.65, eye).name = "head";
  P(new THREE.SphereGeometry(0.45, 16, 10), solidMat(0x05030a, 0.2, 0), 0, 0, -2.5, eye);
  for (let i = 0; i < 14; i++) {                                                       // spikes out the back
    const d = new THREE.Vector3(Math.cos(i * 2.4) * 0.9, Math.sin(i * 1.7) * 0.9, 0.6 + (i % 3) * 0.2).normalize();
    const s = P(new THREE.ConeGeometry(0.5, 3 + (i % 3), 6), p.crystal ? shard : shell, 0, 0, 0);
    s.position.copy(d).multiplyScalar(4.6); along(s, d);
  }
  const rings = [], muzzles = [joint(0, 0, -2.8, eye)];
  [[6.5, 0.3, 0], [8.2, -0.5, 1.1], [9.8, 1.2, -0.6]].forEach(([r, tx, tz], k) => {
    const tilt = joint(0, 0, 0, body); tilt.rotation.set(tx, 0, tz);
    const spin = joint(0, 0, 0, tilt);
    P(new THREE.TorusGeometry(r, 0.16, 8, 96), ring, 0, 0, 0, spin).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + k;
      P(new THREE.OctahedronGeometry(0.9 - k * 0.15), shard, Math.cos(a) * r, 0, Math.sin(a) * r, spin).scale.y = 1.8;
      if (k === 0) muzzles.push(joint(Math.cos(a) * r, 0, Math.sin(a) * r, spin));
    }
    rings.push(spin);
  });
  dimReflections(root, 0.4);
  return { root, body, eye, rings, muzzles, cannons: [muzzles[0]], core: eye, coreMat: iris, mats: [white, p.crystal ? white : shell], anim: animateOrbBoss };
}
function animateOrbBoss(m, t, charge) {
  m.body.position.y = Math.sin(t * 1.1) * 0.6;
  m.rings.forEach((r, i) => (r.rotation.y = t * (0.5 + i * 0.3) * (i % 2 ? -1 : 1)));
  m.eye.scale.setScalar(1 + charge * 0.12);
  m.coreMat.emissiveIntensity = 2 + charge * 5;
}

// ---- A giant floating blob creature (the Blight Titan, the Mycelium King) ----
// Slimy skin with glowing bumps, a row of eyes (its weak spot), a glowing mouth, tentacles,
// and sometimes a huge mushroom cap on top.
function makeBlob(p) {
  const skin = skinMat(p.skin, 0.8), glow = MAT.glow(p.glow), eye = MAT.glow(p.eye), dark = solidMat(0x120a10, 0.5, 0);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  const blob = joint(0, 0, 0, body);
  P(lumpyGeo(5, p.seed || 4, 44), skin, 0, 0, 0, blob).scale.set(1.2, 0.9, 1);
  const rnd = mulberry(p.seed || 4), muzzles = [joint(0, -1.6, -5.4, body)];
  for (let i = 0; i < 18; i++) {
    const d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.2 - 0.2, rnd() * 2 - 1).normalize();
    if (d.z < -0.6) continue;
    const b = P(new THREE.SphereGeometry(0.4 + rnd() * 0.5, 12, 8), glow, 0, 0, 0, blob);
    b.position.set(d.x * 5.6, d.y * 4.2, d.z * 4.7);
    if (muzzles.length < 4 && d.y > 0.4) muzzles.push(joint(d.x * 6, d.y * 4.8, d.z * 5, body));
  }
  for (let i = 0; i < 5; i++) {                                                       // a row of eyes
    const x = (i - 2) * 1.3, y = 1.2 + Math.abs(i - 2) * -0.3;
    P(new THREE.SphereGeometry(0.55 - Math.abs(i - 2) * 0.08, 16, 10), eye, x, y, -4.7, body).name = "head";
    P(new THREE.SphereGeometry(0.22, 10, 8), dark, x, y, -5.2, body);
  }
  P(roundBox(3.4, 0.4, 0.4, 0.15), glow, 0, -1.6, -4.9);                                // the mouth
  const tentacles = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; tentacles.push(chainLimb(body, Math.cos(a) * 3, -3.4, Math.sin(a) * 3, 6, 0.6, 0.2, 1.6, skin, glow)); }
  if (p.cap) {                                                                         // a mushroom cap
    const cap = solidMat(p.cap, 0.6, 0);
    P(new THREE.SphereGeometry(7.5, 44, 22, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, 2.6, 0.6).scale.y = 0.55;
    P(new THREE.CylinderGeometry(7.4, 6.2, 0.5, 44, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8d8c0, side: THREE.DoubleSide, roughness: 0.8 }), 0, 2.4, 0.6);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, r = 2 + (i % 4) * 1.3;
      const s = P(new THREE.SphereGeometry(0.6 + (i % 3) * 0.25, 12, 8), MAT.glow(p.spots), Math.cos(a) * r, 2.6 + Math.sqrt(Math.max(0, 1 - (r / 7.5) ** 2)) * 4.1, Math.sin(a) * r + 0.6);
      s.scale.y = 0.35;
    }
  }
  dimReflections(root, 0.35);
  return { root, body, blob, tentacles, muzzles, core: body, coreMat: eye, glowMat: glow, mats: [skin], anim: animateBlob };
}
function animateBlob(m, t, charge) {
  const s = Math.sin(t * 1.7);
  m.blob.scale.set(1 + s * 0.04 + charge * 0.06, 1 - s * 0.04, 1 + s * 0.04);
  m.body.position.y = Math.sin(t * 0.9) * 0.6;
  waveChains(m.tentacles, t, 0.22);
  m.coreMat.emissiveIntensity = 2 + charge * 4;
  m.glowMat.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.4;
}

// ---- A giant warship (the Starbreaker, the Foundry Ark) ----
// A long armored hull, a bridge tower, turrets, a huge cannon under its nose, engines with flames,
// a glowing hangar (drones fly out) and a glowing reactor underneath (its weak spot).
function makeBattleship(p) {
  const hull = solidMat(p.hull, p.rough ?? 0.45, 0.6), trim = solidMat(p.trim, 0.35, 0.85), dark = MAT.dark(), glow = MAT.glow(p.glow), core = MAT.glow(p.core);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(roundBox(7, 3.2, 30, 0.8), hull, 0, 0, 0);
  const nose = P(new THREE.ConeGeometry(3.6, 10, 6), hull, 0, 0, -19.6); nose.rotation.x = -Math.PI / 2; nose.scale.set(1.25, 1, 0.55);
  for (const s of [-1, 1]) {
    P(roundBox(0.3, 0.3, 26, 0.1), glow, s * 3.55, 0.4, 0);                             // lights along the sides
    P(roundBox(2, 1, 22, 0.3), trim, s * 4, -0.8, 1);                                   // side armor
  }
  P(roundBox(5, 0.4, 24, 0.15), trim, 0, 1.7, 0);
  P(roundBox(3.2, 4, 5.5, 0.5), hull, 0, 3.6, 8);                                       // the bridge
  P(roundBox(3.3, 0.5, 0.2, 0.1), glow, 0, 4.6, 5.2);
  P(new THREE.CylinderGeometry(0.08, 0.08, 3, 6), trim, 0.8, 7, 8);
  const muzzles = [];
  for (const z of [-10, -4, 2]) for (const s of [-1, 1]) {                              // turrets
    P(new THREE.CylinderGeometry(0.9, 1.1, 0.6, 16), dark, s * 1.9, 2.1, z);
    for (const b of [-0.25, 0.25]) P(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), trim, s * 1.9 + b, 2.4, z - 1.2).rotation.x = Math.PI / 2;
    muzzles.push(joint(s * 1.9, 2.4, z - 2.5, body));
  }
  P(new THREE.CylinderGeometry(0.8, 1.1, 9, 16), trim, 0, -1.9, -14).rotation.x = Math.PI / 2;   // the big cannon
  P(new THREE.TorusGeometry(0.85, 0.15, 8, 24), glow, 0, -1.9, -18.5);
  const cannon = joint(0, -1.9, -19, body);
  const flames = [];
  for (const x of [-2.4, 0, 2.4]) {
    P(new THREE.CylinderGeometry(1.1, 1.3, 2, 16), dark, x, 0, 15.5).rotation.x = Math.PI / 2;
    const f = P(new THREE.ConeGeometry(1, 5, 14, 1, true), flameMat(p.flame), x, 0, 19); f.rotation.x = -Math.PI / 2;
    flames.push(f);
  }
  P(roundBox(4, 0.3, 5, 0.1), glow, 0, -1.7, 6);                                        // hangar door
  const nest = joint(0, -3, 6, body);
  const reactor = joint(0, -1.9, -2, body);
  P(new THREE.SphereGeometry(1.5, 24, 16), core, 0, 0, 0, reactor).name = "head";
  P(new THREE.TorusGeometry(1.6, 0.3, 10, 28), dark, 0, 0, 0, reactor).rotation.x = Math.PI / 2;
  if (p.teeth) {                                                                       // a row of big teeth along the nose
    const tooth = solidMat(0xf0ead8, 0.35, 0.1);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const t = P(new THREE.ConeGeometry(0.35, 1.5, 6), tooth, s * (3.4 - i * 0.42), -1.2, -15 - i * 1.3);
      t.rotation.x = Math.PI;
    }
  }
  dimReflections(root, 0.45);
  return { root, body, flames, muzzles: [cannon, ...muzzles], cannons: [cannon], nest, core: reactor, coreMat: core, mats: [hull, trim], anim: animateBattleship };
}
function animateBattleship(m, t, charge) {
  m.body.rotation.z = Math.sin(t * 0.6) * 0.04;
  m.body.position.y = Math.sin(t * 0.9) * 0.5;
  m.flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 27 + i * 2) * 0.15, 1));
  m.coreMat.emissiveIntensity = 2 + Math.sin(t * 3) * 0.3 + charge * 4;
}

// ---- A giant storm bird (the Storm Hawk) ----
function makeRaptor(p) {
  const feather = solidMat(p.body, 0.75, 0.05), wingMat = solidMat(p.wing, 0.7, 0.05), glow = MAT.glow(p.glow), eye = MAT.glow(p.eye), beakMat = solidMat(p.beak, 0.35, 0.4);
  const root = new THREE.Group(), body = joint(0, 0, 0, root), P = (geo, mat, x, y, z, parent = body) => part(geo, mat, x, y, z, parent);
  P(new THREE.SphereGeometry(2, 28, 18), feather, 0, 0, 0).scale.set(0.95, 0.85, 1.8);
  const head = joint(0, 0.9, -3.1, body);
  P(new THREE.SphereGeometry(1.15, 22, 14), feather, 0, 0, 0, head).scale.set(0.9, 0.9, 1.15);
  const beak = P(new THREE.ConeGeometry(0.5, 1.8, 10), beakMat, 0, -0.15, -1.6, head); beak.rotation.x = -Math.PI / 2 - 0.25;
  for (const s of [-1, 1]) {
    P(new THREE.SphereGeometry(0.22, 12, 8), eye, s * 0.55, 0.3, -0.75, head).name = "head";
    for (let k = 0; k < 3; k++) { const c = P(new THREE.ConeGeometry(0.12, 1.4, 6), wingMat, s * 0.2 * k, 0.8, 0.6 + k * 0.2, head); c.rotation.x = 1.3; }
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const w = joint(s * 1.4, 0.7, -0.6, body);
    for (let k = 0; k < 9; k++) {
      const f = P(roundBox(3.4 - k * 0.12, 0.14, 1.1, 0.05), k % 3 === 2 ? feather : wingMat, s * (1.6 + k * 0.95), 0, k * 0.22, w);
      f.rotation.y = s * k * 0.06;
      if (k % 2 === 0) P(roundBox(1.2, 0.05, 0.08, 0.02), glow, s * (1.6 + k * 0.95), 0.09, -0.4 + k * 0.22, w).rotation.y = s * 0.5;   // lightning marks
    }
    wings.push(w);
  }
  for (let k = 0; k < 7; k++) {                                                         // tail feathers
    const f = P(roundBox(0.8, 0.1, 3.4, 0.05), wingMat, (k - 3) * 0.45, 0, 4.4, body);
    f.rotation.y = (k - 3) * 0.14;
  }
  for (const s of [-1, 1]) {
    const leg = P(limbGeo(0.28, 0.18, 1.8, 8), beakMat, s * 0.8, -1.4, 0.3);
    for (let k = -1; k <= 1; k++) { const claw = P(new THREE.ConeGeometry(0.1, 0.6, 6), solidMat(0x1a1a1a, 0.3, 0.3), s * 0.8 + k * 0.18, -3.2, 0.1, body); claw.rotation.x = -2.4; }
    leg.rotation.x = 0.2;
  }
  dimReflections(root, 0.35);
  return { root, body, head, wings, muzzles: [joint(0, -0.2, -2.6, head), joint(-9.5, 0, 0.6, wings[0]), joint(9.5, 0, 0.6, wings[1])], core: head, coreMat: eye, glowMat: glow, mats: [feather, wingMat], anim: animateRaptor };
}
function animateRaptor(m, t, charge) {
  const flap = Math.sin(t * 2.2);
  m.wings[0].rotation.z = flap * 0.45; m.wings[1].rotation.z = -flap * 0.45;
  m.body.position.y = -flap * 0.7;
  m.head.rotation.y = Math.sin(t * 0.9) * 0.25;
  m.coreMat.emissiveIntensity = 2 + charge * 4;
  m.glowMat.emissiveIntensity = 1.4 + Math.max(0, Math.sin(t * 13) * Math.sin(t * 3.1)) * 3;   // lightning flickers
}

// Which body and colors each boss uses.
const BOSS_MAKERS = {
  // Final bosses for Pyros-3, Verdania, Nyx-4, Toxica and Luminar-5.
  leviathan:   () => makeSerpent({ skin: 0x2a1c18, belly: 0x5a2a14, spike: 0x1a1210, eye: 0xffd04a, glow: 0xff6a1a, wings: 0x3a1a10 }),
  bloom:       () => makeBloom({ stem: 0x2f6a24, center: 0x4a2a1a, petal: 0xff5aa8, spots: 0xfff04a, glow: 0xd8ff4a, leaf: 0x3f8a2a }),
  eclipse:     () => makeOrbBoss({ shell: 0x1a1428, iris: 0xff4ad5, glow: 0xb04aff, shard: 0x8a5aff }),
  blight:      () => makeBlob({ skin: 0x6a8a3a, glow: 0xb0ff3a, eye: 0xffe03a, seed: 4 }),
  starbreaker: () => makeBattleship({ hull: 0xe4e4e0, trim: 0xd8a83a, glow: 0x8ad8ff, core: 0x6ad8ff, flame: 0x6ac8ff }),
  // The newest planets' bosses.
  tyrant:      () => makeWarden({ white: 0x8a4a2a, gold: 0x4a4440, glow: 0xff8a2a, visor: 0xffb02a, flame: 0xff8a3a, rough: 0.8 }),
  ark:         () => makeBattleship({ hull: 0x6a3a22, trim: 0x3a3634, glow: 0xff9a2a, core: 0xffb02a, flame: 0xff7a2a, rough: 0.85 }),
  sentinel:    () => makeOrbBoss({ shell: 0xe8e0ff, iris: 0x6affff, glow: 0xff8af0, shard: 0xc8f0ff, crystal: true }),
  crystaldragon: () => makeSerpent({ skin: 0xb8b0e8, belly: 0xe8e0ff, spike: 0xc8f0ff, eye: 0xff6af0, glow: 0x8af0ff, crystal: true, wings: 0xd8c8ff }),
  stormhawk:   () => makeRaptor({ body: 0x3a4450, wing: 0x26303a, beak: 0xd8b03a, eye: 0xfff06a, glow: 0x8ad8ff }),
  thunder:     () => makeTitan({ rock: [40, 46, 58], crack: [120, 200, 255], glow: 0x6ac8ff, hot: 0xfff06a, flame: 0x6ac8ff, flame2: 0xe0f4ff }),
  sporemother: () => makeBloom({ stem: 0x5a3a6a, center: 0x2a1a2a, petal: 0xb04aff, spots: 0x6affd2, glow: 0xff6ad5, leaf: 0x7a4a8a }),
  redmaw:      () => makeSerpent({ skin: 0x5a0e0e, belly: 0x2a0808, spike: 0x1a0606, eye: 0xffe0a0, glow: 0xff3a2a }),
  dreadmaw:    () => makeBattleship({ hull: 0x5a1010, trim: 0x1e0a0a, glow: 0xff3a2a, core: 0xff5a2a, flame: 0xff6a3a, rough: 0.55, teeth: true }),
  mycelium:    () => makeBlob({ skin: 0xc8a888, glow: 0xd86aff, eye: 0x6affd2, cap: 0xc8302a, spots: 0xfff0e0, seed: 9 })
};

// ---- The newest planets' enemies ----
Object.assign(LOOKS, {
  // Ferrox-2: rusty scrap robots with a claw, and saw-blade drones.
  scrapbot: { like: "walker", rough: 0.85, metal: 0x8a4a2a, dark: 0x2a2420, trim: 0xd8a020, glow: 0xff8a2a, eye: 0xffd04a },
  sawdrone: { like: "drone",  rough: 0.85, metal: 0x7a4a2e, dark: 0x2a2420, trim: 0x9a9a9a, glow: 0xff8a2a, eye: 0xffd04a },
  // Crystallis: crystal aliens covered in shards, and prism UFOs.
  prismling: { like: "alien", skin: 0xc8d0ff, dark: 0x3a3a6a, glow: 0xff8af0, eye: 0x6affff },
  prism:    { like: "ufo",    hull: 0xd8e0ff, dark: 0x3a3a6a, glow: 0xff8af0, eye: 0x6affff, pilot: 0xc8d0ff, lights: [0xff8af0, 0x6affff, 0xffffff] },
  // Tempestia: storm robots with lightning rods, and thundercloud drones.
  stormbot: { like: "walker", metal: 0x2a3a5a, dark: 0x14181e, trim: 0xe8c83a, glow: 0x8ad8ff, eye: 0xfff06a },
  thundercloud: { like: "drone", metal: 0x5a6270, dark: 0x2a2e36, trim: 0xe8c83a, glow: 0xfff06a, eye: 0x8ad8ff },
  // Fungara: mushroom-headed aliens, and puffball UFOs.
  sporeling: { like: "alien", skin: 0xb89a7a, dark: 0x3a2a2a, glow: 0xd86aff, eye: 0x6affd2 },
  // Ocr-685: dark red robots with rows of sharp teeth, and toothy drones.
  redjaw:   { like: "walker", metal: 0x5a0e0e, dark: 0x1a0606, trim: 0x8a1a12, glow: 0xff3a2a, eye: 0xffe0a0 },
  fangdrone: { like: "drone", metal: 0x5a0e0e, dark: 0x1a0606, trim: 0x8a1a12, glow: 0xff3a2a, eye: 0xffe0a0 },
  puffball: { like: "ufo",    hull: 0xc87a3a, dark: 0x3a2a1a, glow: 0xd86aff, eye: 0x6affd2, pilot: 0xb89a7a, lights: [0xd86aff, 0x6affd2, 0xffe06a], organic: true }
});
// Their extra parts (called from makeLook).
const MORE_LOOK_PARTS = {
  scrapbot(m, L, P, rnd) {
    const rust = solidMat(0x6a3a22, 0.9, 0.3), steel = solidMat(0x8a8a88, 0.4, 0.9);
    for (let i = 0; i < 6; i++) { const b = P(new THREE.BoxGeometry(0.25 + rnd() * 0.3, 0.2 + rnd() * 0.2, 0.04), i % 2 ? rust : steel, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.6, i % 2 ? -0.4 : 0.4, m.torso); b.rotation.z = (rnd() - 0.5) * 0.6; }
    P(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 8), steel, -0.3, 0.6, 0.3, m.torso);       // exhaust pipe
    for (const s of [-1, 1]) { const c = P(new THREE.ConeGeometry(0.08, 0.35, 6), steel, -0.62 + s * 0.08, -0.98, -0.1, m.torso); c.rotation.x = Math.PI; }   // claw
  },
  sawdrone(m, L, P, rnd) {
    const steel = solidMat(0xb8b8b4, 0.3, 0.95);
    const saw = P(new THREE.CylinderGeometry(0.75, 0.75, 0.04, 28), steel, 0, 0, 0, m.ring);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, tooth = P(new THREE.ConeGeometry(0.06, 0.16, 3), steel, Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, m.ring); tooth.rotation.set(Math.PI / 2, 0, -a); }
    saw.material = steel;
  },
  prismling(m, L, P, rnd) {
    const shard = crystalMat(0xc8f0ff, L.glow);
    for (let i = 0; i < 7; i++) {
      const s = P(new THREE.OctahedronGeometry(0.06 + rnd() * 0.06), shard, (rnd() - 0.5) * 0.4, 0.35 + rnd() * 0.3, 0.05 + rnd() * 0.08, m.chest);
      s.scale.y = 2.5; s.rotation.set(rnd() - 0.5, 0, rnd() - 0.5);
    }
    for (let i = 0; i < 3; i++) { const s = P(new THREE.OctahedronGeometry(0.05), shard, (i - 1) * 0.07, 0.24, 0.1, m.head); s.scale.y = 3; s.rotation.x = 0.5; }
  },
  prism(m, L, P, rnd) {
    const shard = crystalMat(0xc8f0ff, L.glow);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, s = P(new THREE.OctahedronGeometry(0.14), shard, Math.cos(a) * 1.2, -0.05, Math.sin(a) * 1.2, m.body); s.scale.set(1, 1, 2.5); s.rotation.y = -a + Math.PI / 2; }
  },
  stormbot(m, L, P, rnd) {
    const rod = solidMat(0xb8a060, 0.3, 0.9), spark = MAT.glow(0xbfe8ff);
    const tips = [];
    for (const s of [-1, 1]) {
      P(new THREE.CylinderGeometry(0.025, 0.03, 0.7, 6), rod, s * 0.42, 0.75, 0.15, m.torso);
      tips.push(P(new THREE.SphereGeometry(0.06, 8, 6), spark, s * 0.42, 1.12, 0.15, m.torso));
    }
    for (let i = 0; i < 3; i++) { const z = P(new THREE.BoxGeometry(0.03, 0.25, 0.02), spark, -0.25 + i * 0.25, 0, -0.39, m.torso); z.rotation.z = i % 2 ? 0.6 : -0.6; }
    return (t) => tips.forEach((tip, i) => tip.scale.setScalar(0.7 + Math.max(0, Math.sin(t * 17 + i * 3)) * 0.8));
  },
  thundercloud(m, L, P, rnd) {
    const cloud = solidMat(0x6a7280, 0.95, 0);
    for (let i = 0; i < 7; i++) P(new THREE.SphereGeometry(0.25 + rnd() * 0.2, 12, 8), cloud, (rnd() - 0.5) * 1.1, 0.25 + rnd() * 0.2, (rnd() - 0.5) * 0.9, m.body);
    const bolt = joint(0, -0.5, 0, m.body), boltMat = MAT.glow(0xfff06a);
    [[0, 0, 0.3], [0.1, -0.25, -0.5], [-0.05, -0.5, 0.4]].forEach(([x, y, r]) => { const b = P(new THREE.BoxGeometry(0.05, 0.3, 0.05), boltMat, x, y, 0, bolt); b.rotation.z = r; });
    return (t) => (bolt.visible = Math.sin(t * 9) * Math.sin(t * 2.3) > 0.2);
  },
  sporeling(m, L, P, rnd) {
    const cap = solidMat(0xc8302a, 0.6, 0), dots = solidMat(0xfff0e0, 0.6, 0);
    const c = P(new THREE.SphereGeometry(0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), cap, 0, 0.14, 0.04, m.head); c.scale.y = 0.6;
    for (let i = 0; i < 6; i++) { const a = i * 1.05, d = P(new THREE.SphereGeometry(0.035, 8, 6), dots, Math.cos(a) * 0.17, 0.27, Math.sin(a) * 0.17 + 0.04, m.head); d.scale.y = 0.4; }
    for (const s of [-1, 1]) { const mini = P(new THREE.SphereGeometry(0.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), MAT.glow(L.glow), s * 0.2, 0.62, 0, m.chest); mini.scale.y = 0.6; }
  },
  redjaw(m, L, P, rnd) {
    const tooth = solidMat(0xf0ead8, 0.35, 0.1), gum = solidMat(0x2a0404, 0.6, 0);
    P(new THREE.BoxGeometry(0.46, 0.14, 0.06), gum, 0, -0.12, -0.26, m.head);                // a mouth full of teeth
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.06;
      const top = P(new THREE.ConeGeometry(0.025, 0.09, 4), tooth, x, -0.07, -0.29, m.head); top.rotation.x = Math.PI;
      P(new THREE.ConeGeometry(0.025, 0.09, 4), tooth, x + 0.03, -0.17, -0.29, m.head);
    }
    P(new THREE.BoxGeometry(0.8, 0.3, 0.05), gum, 0, -0.05, -0.4, m.torso);                // a toothy maw in its chest
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 0.085;
      const top = P(new THREE.ConeGeometry(0.035, 0.13, 4), tooth, x, 0.06, -0.43, m.torso); top.rotation.x = Math.PI;
      P(new THREE.ConeGeometry(0.035, 0.13, 4), tooth, x + 0.04, -0.16, -0.43, m.torso);
    }
    for (const s of [-1, 1]) { const spike = P(new THREE.ConeGeometry(0.06, 0.3, 6), m.mats[1], s * 0.4, 0.5, 0, m.torso); spike.rotation.z = s * -0.4; }
  },
  fangdrone(m, L, P, rnd) {
    const tooth = solidMat(0xf0ead8, 0.35, 0.1);
    for (let i = 0; i < 12; i++) {                                                         // a ring of fangs around its eye
      const a = i / 12 * Math.PI * 2, t = P(new THREE.ConeGeometry(0.035, 0.16, 4), tooth, Math.cos(a) * 0.24, Math.sin(a) * 0.24 + 0.02, -0.44, m.body);
      t.rotation.set(-Math.PI / 2 - Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);     // pointing forward, leaning in
    }
    for (const s of [-1, 1]) { const f = P(new THREE.ConeGeometry(0.06, 0.35, 4), tooth, s * 0.18, -0.38, -0.3, m.body); f.rotation.x = Math.PI + 0.3; }   // two big fangs
  },
  puffball(m, L, P, rnd) {
    const spots = solidMat(0xf0e0c0, 0.7, 0);
    for (let i = 0; i < 10; i++) { const a = i * 0.63, s = P(new THREE.SphereGeometry(0.09, 8, 6), spots, Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8, m.body); s.scale.y = 0.4; }
    const puffs = [];
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; puffs.push(P(new THREE.SphereGeometry(0.12, 10, 8), MAT.glow(L.glow), Math.cos(a) * 0.5, -0.5, Math.sin(a) * 0.5, m.body)); }
    return (t) => puffs.forEach((p, i) => p.scale.setScalar(1 + Math.sin(t * 2.5 + i) * 0.25));
  }
};
