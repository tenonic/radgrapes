// Ion Overdrive: the crowd of fans in the grandstand by the start (the grandstand is made in src/map.js).
//  - Most seats have a fan: a shirt in a random color, a head and two arms. Some fans hold a waving flag.
//  - Fans bounce a little all the time, jump and wave their arms during the countdown,
//    and cheer hard when a car goes past the stand.
// Uses stand (and its seat spots), car, racers and countdown. updateCrowd(dt) is called every frame.
const crowd = (() => {
  const spots = stand.userData.seatSpots.filter((_, i) => (i * 7919) % 10 < 7);   // (about 7 of every 10 seats are taken)
  const n = spots.length;
  const shirtColors = [0xe83a2a, 0x2a6ad8, 0xffd23a, 0x3ac85a, 0xff6ad5, 0xffffff, 0x4ad8ff, 0xff8a1c, 0x8a4ad8, 0x222428];
  const skinColors = [0xf3d2b3, 0xe0ac7e, 0xc68642, 0x8d5524, 0x5c3a1e, 0xffe0c4];
  const bodyGeo = new THREE.BoxGeometry(0.5, 0.75, 0.32); bodyGeo.translate(0, 0.38, 0);
  const headGeo = new THREE.SphereGeometry(0.2, 8, 6); headGeo.translate(0, 0.98, 0);
  const armGeo = new THREE.BoxGeometry(0.13, 0.55, 0.13); armGeo.translate(0, 0.27, 0);     // (it turns at the shoulder)
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const bodies = new THREE.InstancedMesh(bodyGeo, mat, n), heads = new THREE.InstancedMesh(headGeo, mat, n), arms = new THREE.InstancedMesh(armGeo, mat, n * 2);
  const fans = spots.map(([x, y, z], i) => {
    const shirt = new THREE.Color(shirtColors[(i * 31 + Math.floor(x * 3)) % shirtColors.length]);
    bodies.setColorAt(i, shirt); arms.setColorAt(i * 2, shirt); arms.setColorAt(i * 2 + 1, shirt);
    heads.setColorAt(i, new THREE.Color(skinColors[(i * 13) % skinColors.length]));
    return { x, y: y + 0.12, z: z - 0.1, phase: (i * 2.399) % (Math.PI * 2), speed: 7 + ((i * 17) % 10) / 3, flag: i % 9 === 4 };
  });
  for (const m of [bodies, heads, arms]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stand.add(m); }
  // Flags: a stick and a cloth in a bright color, held up by some of the fans.
  const flagFans = fans.filter((f) => f.flag);
  const stickGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.6, 4); stickGeo.translate(0, 0.8, 0);
  const clothGeo = new THREE.PlaneGeometry(0.9, 0.55, 4, 1); clothGeo.translate(0.45, 1.3, 0);
  const sticks = new THREE.InstancedMesh(stickGeo, new THREE.MeshLambertMaterial({ color: 0x5a3a1e }), flagFans.length);
  const cloths = new THREE.InstancedMesh(clothGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), flagFans.length);
  const flagColors = [0x4ad8ff, 0xffd23a, 0xff6ad5, 0xe83a2a, 0x3ac85a];
  flagFans.forEach((f, k) => cloths.setColorAt(k, new THREE.Color(flagColors[k % flagColors.length])));
  for (const m of [sticks, cloths]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stand.add(m); }
  return { fans, flagFans, bodies, heads, arms, sticks, cloths, time: 0, cheer: 0 };
})();

function updateCrowd(dt) {
  const C = crowd, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  C.time += dt;
  // How excited are they? A car near the stand: very. The countdown: quite. Otherwise: a little.
  const near = [car.position, ...racers.map((r) => r.group.position)].some((c) => c.distanceTo(standSpot) < 45);
  const want = near ? 1 : countdown > 0.5 ? 0.6 : 0.15;
  C.cheer += (want - C.cheer) * Math.min(1, dt * (want > C.cheer ? 6 : 1.5));
  const t = C.time, ch = C.cheer;
  C.fans.forEach((f, i) => {
    const s = Math.sin(t * f.speed + f.phase);
    const hop = Math.max(0, s) * 0.35 * ch;                       // (jumping up and down)
    p.set(f.x, f.y + hop, f.z); q.setFromEuler(e.set(0, Math.PI + s * 0.1 * ch, 0));   // (they face the track)
    m.compose(p, q, one); C.bodies.setMatrixAt(i, m); C.heads.setMatrixAt(i, m);
    // Arms: down by the sides when calm, up in the air and waving when cheering.
    const up = Math.min(1, ch * 1.4) * (0.5 + 0.5 * Math.sin(f.phase * 3)) + ch * 0.4;
    for (const side of [-1, 1]) {
      const wave = Math.sin(t * f.speed * 1.3 + f.phase + side) * 0.4 * ch;
      p.set(f.x + side * 0.31, f.y + hop + 0.68, f.z);
      q.setFromEuler(e.set(0, Math.PI, Math.PI + side * (0.15 + Math.min(1, up) * 2.6 + wave) * -1));
      m.compose(p, q, one); C.arms.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), m);
    }
  });
  C.flagFans.forEach((f, k) => {
    const s = Math.sin(t * f.speed + f.phase), hop = Math.max(0, s) * 0.35 * ch;
    p.set(f.x + 0.32, f.y + hop + 0.4, f.z - 0.05);
    q.setFromEuler(e.set(0, Math.PI + Math.sin(t * 3 + f.phase) * 0.8, Math.sin(t * (2 + ch * 3) + f.phase) * (0.15 + ch * 0.45)));   // (waving side to side)
    m.compose(p, q, one); C.sticks.setMatrixAt(k, m); C.cloths.setMatrixAt(k, m);
  });
  for (const x of [C.bodies, C.heads, C.arms, C.sticks, C.cloths]) x.instanceMatrix.needsUpdate = true;
}
