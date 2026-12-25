// Airplanes: an airliner about 40 m long (white with a stripe and a tail in the airline's color, windows, engines, lights).
// Used at the airports in BASE and in the countries (parked, flying round, and the one you fly in).
let planeMats = null;
function getPlaneMats() {
  if (planeMats) return planeMats;
  return (planeMats = { body: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 0.3, roughness: 0.35 }),
  belly: new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.5, roughness: 0.4 }),
  win: new THREE.MeshStandardMaterial({ color: 0x0a1018, emissive: 0xffe8b0, emissiveIntensity: 0.6 }),
  engine: new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.8, roughness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 3 }),
  green: new THREE.MeshStandardMaterial({ color: 0x20ff40, emissive: 0x20ff40, emissiveIntensity: 3 }),
  strobe: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 4 }) });
}
function makePlane(scene, livery) {                          // about 40 m long, nose pointing to -z, wheels at y = 0
  const planeMats = getPlaneMats();
  const root = new THREE.Group(), body = new THREE.Group(), tail = new THREE.MeshStandardMaterial({ color: livery, metalness: 0.3, roughness: 0.4 });
  const add = (geo, mat, x, y, z, parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const fus = add(new THREE.CylinderGeometry(2.1, 2.1, 30, 20), planeMats.body, 0, 3.4, 0); fus.rotation.x = Math.PI / 2;
  const nose = add(new THREE.SphereGeometry(2.1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), planeMats.body, 0, 3.4, -15); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 2.2, 0.95);
  const back = add(new THREE.ConeGeometry(2.1, 9, 20), planeMats.body, 0, 4.0, 19.5); back.rotation.x = Math.PI / 2; back.scale.set(1, 1, 0.6);
  const cockpit = add(new THREE.BoxGeometry(2.6, 0.7, 1.6), planeMats.dark, 0, 4.9, -17.2); cockpit.rotation.x = -0.35;
  for (const sd of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.45, 25), planeMats.win, sd * 2.08, 4.0, 0.5);
  add(new THREE.BoxGeometry(4.25, 0.35, 30), tail, 0, 2.6, 0);                         // a stripe in the airline's color
  const wing = new THREE.Shape(); wing.moveTo(0, -3.5); wing.lineTo(17, 3.5); wing.lineTo(17, 5.5); wing.lineTo(0, 4.5); wing.lineTo(0, -3.5);
  for (const sd of [-1, 1]) {
    const w = add(new THREE.ExtrudeGeometry(wing, { depth: 0.45, bevelEnabled: false }), planeMats.body, 0, 2.4, 0);
    w.rotation.x = Math.PI / 2; w.scale.x = sd;
    const eng = add(new THREE.CylinderGeometry(1.15, 1.0, 4.2, 16), planeMats.engine, sd * 6.5, 1.6, -0.8); eng.rotation.x = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 16), planeMats.dark, sd * 6.5, 1.6, -2.95).rotation.x = Math.PI / 2;
    const st = add(new THREE.BoxGeometry(5.5, 0.25, 2.2), planeMats.body, sd * 3.2, 4.2, 17.5); st.rotation.y = sd * -0.35;
    add(new THREE.SphereGeometry(0.22, 8, 6), sd < 0 ? planeMats.red : planeMats.green, sd * 17, 2.65, 4.8);
  }
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(5.5, 0); fin.lineTo(7.5, 6.5); fin.lineTo(5.2, 6.5); fin.lineTo(0, 0);
  const f = add(new THREE.ExtrudeGeometry(fin, { depth: 0.35, bevelEnabled: false }), tail, -0.17, 4.6, 14); f.rotation.y = -Math.PI / 2;
  const strobe = add(new THREE.SphereGeometry(0.25, 8, 6), planeMats.strobe, 0, 11.2, 21.4);
  const gear = new THREE.Group();
  for (const [x, z] of [[0, -12], [-2.4, 1.5], [2.4, 1.5]]) { add(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 6), planeMats.engine, x, 1.3, z, gear); const t = add(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 12), planeMats.dark, x, 0.55, z, gear); t.rotation.z = Math.PI / 2; }
  body.add(gear);
  root.add(body);
  scene.add(root);
  return { root, body, gear, strobe };
}
