// Ion Overdrive: power-ups.
//  - Glowing item boxes sit across the road in three places on each track. Drive through one to get an item
//    (if you aren't holding one already). A box comes back 4 seconds after it's taken.
//  - Items (press E or Shift to use yours):
//      Turbo:  2 seconds of extra speed.
//      Shield: a bubble for 6 seconds. Oil slicks can't spin you, and you push other cars away harder.
//      Oil:    drops an oil slick behind you. A car that drives over it spins round and slows down.
//  - The AI cars pick up items and use them too.
//  - Power-ups can be turned off in the menu (P). Online races have no power-ups.
// Uses the track from src/map.js, car, speed, playerFx from src/car.js and racers from src/racers.js.

const POWERUPS = powerupsOn && !ONLINE;
const ITEMS = {
  turbo:  { name: "Turbo",  color: "#ff8a1c" },
  shield: { name: "Shield", color: "#6ae8ff" },
  oil:    { name: "Oil slick", color: "#c080ff" },
};
const ITEM_KEYS = Object.keys(ITEMS);
const BOX_BACK = 4, PICK_R = 2.4, OIL_R = 3.2, OIL_LIFE = 20;
const boxes = [], oils = [];
let myItem = null;
const itemEl = document.getElementById("item");

// ---- The item boxes: a row of three across the road, a quarter, half and three quarters of the way round ----
const boxGeo = new THREE.BoxGeometry(1.6, 1.6, 1.6);
const boxMat = new THREE.MeshStandardMaterial({ color: 0xffd23a, emissive: 0xff8a1c, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.3 });
const markTex = (() => {                                   // a "?" on each side
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.font = "bold 52px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", 32, 36);
  return new THREE.CanvasTexture(c);
})();
const markMat = new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false });
if (POWERUPS) {
  for (const k of [0.25, 0.5, 0.75]) {
    const i = Math.floor((FIN || N) * k), p = along[i], t = curve.getTangentAt(i / N);
    for (const d of [-4, 0, 4]) {
      const m = new THREE.Mesh(boxGeo, boxMat);
      m.add(new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.64, 1.64), markMat));
      m.position.set(p.x - t.z * d, 1.4, p.z + t.x * d);
      m.castShadow = true;
      scene.add(m);
      boxes.push({ m, back: 0 });
    }
  }
}

// ---- Shields: a see-through bubble around a car ----
const bubbleGeo = new THREE.SphereGeometry(3, 20, 14);
function makeBubble() {
  const b = new THREE.Mesh(bubbleGeo, new THREE.MeshBasicMaterial({ color: 0x6ae8ff, transparent: true, opacity: 0.22, depthWrite: false }));
  b.scale.set(0.85, 0.6, 1.1); b.position.y = 0.9; b.visible = false; b.userData.keep = true;
  return b;
}
const myBubble = makeBubble(); car.add(myBubble);
for (const r of racers) { r.bubble = makeBubble(); r.group.add(r.bubble); r.item = null; r.useAt = 0; }

// ---- Oil slicks ----
const oilGeo = new THREE.CircleGeometry(OIL_R, 20); oilGeo.rotateX(-Math.PI / 2);
const oilMat = new THREE.MeshStandardMaterial({ color: 0x140a20, emissive: 0x3a1a60, emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.8 });
function dropOil(pos, h, owner) {
  const m = new THREE.Mesh(oilGeo, oilMat);
  m.position.set(pos.x - Math.sin(h) * 4.5, 0.11, pos.z - Math.cos(h) * 4.5);   // (behind the car)
  scene.add(m);
  oils.push({ m, life: OIL_LIFE, owner, safe: 1 });
}

// Use an item. `who` is your car's effects or an AI car's.
function useItem(item, fx, pos, h, owner) {
  if (item === "turbo") fx.turbo = 2;
  else if (item === "shield") fx.shield = 6;
  else if (item === "oil") dropOil(pos, h, owner);
}
function showItem() {
  if (!itemEl) return;
  itemEl.innerHTML = POWERUPS && myItem ? `<span style="color:${ITEMS[myItem].color}">${ITEMS[myItem].name}</span><small>E: use</small>` : "";
}

window.addEventListener("keydown", (e) => {
  if (!POWERUPS || menuOpen || countdown > 0.5 || !myItem) return;
  if (e.code === "KeyE" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
    useItem(myItem, playerFx, car.position, heading, "you");
    myItem = null; showItem();
  }
});

let puTime = 0;
function updatePowerups(dt) {
  if (!POWERUPS) return;
  puTime += dt;
  const cars = [{ pos: car.position, fx: playerFx, h: heading, me: true, owner: "you" },
    ...racers.map((r, i) => ({ pos: r.group.position, fx: r.fx, h: r.heading, r, owner: i }))];

  // Boxes spin and bob; a car that touches one gets an item.
  for (const b of boxes) {
    if (b.back > 0) { b.back -= dt; b.m.visible = b.back <= 0; continue; }
    b.m.rotation.y += dt * 1.5; b.m.rotation.x += dt * 0.7;
    b.m.position.y = 1.4 + Math.sin(puTime * 3 + b.m.position.x) * 0.2;
    for (const c of cars) {
      if (Math.hypot(c.pos.x - b.m.position.x, c.pos.z - b.m.position.z) > PICK_R) continue;
      b.back = BOX_BACK; b.m.visible = false;
      const pick = ITEM_KEYS[Math.floor(Math.random() * ITEM_KEYS.length)];
      if (c.me) { if (!myItem) { myItem = pick; showItem(); } }
      else if (!c.r.item) { c.r.item = pick; c.r.useAt = puTime + 1 + Math.random() * 3; }
      break;
    }
  }

  // The AI cars use their items after a moment: a turbo only on a fairly straight bit,
  // an oil slick when another car is close behind (or after 8 seconds anyway).
  for (const r of racers) {
    if (!r.item || puTime < r.useAt) continue;
    if (r.item === "turbo" && bendAhead(r.idx) > 0.6) continue;
    if (r.item === "oil" && puTime < r.useAt + 8) {
      const fx = Math.sin(r.heading), fz = Math.cos(r.heading), p = r.group.position;
      const behind = cars.some((c) => c.r !== r && (() => { const dx = c.pos.x - p.x, dz = c.pos.z - p.z, d = Math.hypot(dx, dz);
        return d > 4 && d < 30 && dx * fx + dz * fz < 0; })());
      if (!behind) continue;
    }
    useItem(r.item, r.fx, r.group.position, r.heading, racers.indexOf(r));
    r.item = null;
  }

  // Oil slicks: a car without a shield that drives over one spins round.
  for (let k = oils.length - 1; k >= 0; k--) {
    const o = oils[k];
    o.life -= dt; o.safe -= dt;
    if (o.life <= 0) { scene.remove(o.m); oils.splice(k, 1); continue; }
    for (const c of cars) {
      if (c.fx.spin > 0 || (o.safe > 0 && c.owner === o.owner)) continue;
      if (Math.hypot(c.pos.x - o.m.position.x, c.pos.z - o.m.position.z) > OIL_R + 0.6) continue;
      if (c.fx.shield > 0) continue;
      c.fx.spin = 1;
      if (c.me) speed *= 0.45; else { c.r.speed *= 0.45; if (o.owner === "you") badgeOil(); }   // (your oil spun a car: a badge)
      scene.remove(o.m); oils.splice(k, 1);
      break;
    }
  }

  // Effects wear off. A spinning car turns round once; a shield shows a bubble.
  for (const c of cars) {
    const fx = c.fx;
    fx.turbo = Math.max(0, fx.turbo - dt);
    fx.shield = Math.max(0, fx.shield - dt);
    fx.spin = Math.max(0, fx.spin - dt);
    fx.spinAngle = fx.spin > 0 ? (1 - fx.spin) * Math.PI * 2 : 0;
    (c.me ? myBubble : c.r.bubble).visible = fx.shield > 0;
  }
  // With a shield, you push other cars away harder.
  if (playerFx.shield > 0) for (const r of racers) {
    const p = r.group.position, dx = p.x - car.position.x, dz = p.z - car.position.z, d = Math.hypot(dx, dz);
    if (d < 4.2 && d > 0.01) { p.x += dx / d * (4.2 - d) * 0.5; p.z += dz / d * (4.2 - d) * 0.5; r.speed *= 0.98; }
  }
}
