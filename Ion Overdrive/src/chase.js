// Ion Overdrive: the police chase.
//  - A mode of its own (menu button "Police chase", key H), on Green Valley: no race, no laps.
//  - Police cars (white, with flashing red and blue lights) chase you. Two start behind you,
//    and one more joins every 20 seconds (up to 6): every other one comes at you from up the road ahead.
//    They are as fast as your car, and get a little faster the longer you last.
//  - Far away they follow the road; close up they drive straight at you, even across the grass.
//  - The BUSTED bar fills while a police car is right next to you (fast if you're slow or stopped),
//    and empties again when you get away. When it's full, you're busted.
//  - You earn 2 coins for every second you stay free. Your longest escape is saved.
//  - A soft siren gets louder as the police get closer.
//  - Power-ups work as usual: an oil slick spins a police car out, and police cars can pick up items too.
// Saved in localStorage (per account): ionOverdriveChaseBest (your longest escape, in seconds).
// Uses params, menuEl, showMenu, levelsOpen, hosting, inGarage, inTrackMaker, ONLINE from src/tracks.js.
// racers.js makes the police cars (they are the `racers`, with police: true) and drives them with policeDrive;
// race.js leaves the laps to this file; updateChase(dt) is called every frame (src/map.js).

const CHASE_TRACK = 1, CHASE_COINS = 2, CHASE_MAX = 6, CHASE_EVERY = 20;
const CHASE = params.has("chase") && !ONLINE && TRACK_NUM === CHASE_TRACK;
let chaseBest = (() => { try { return +localStorage.getItem(acctKey("ionOverdriveChaseBest")) || 0; } catch (e) { return 0; } })();
let chaseOpen = false;
function goChase() { location.search = "?track=" + CHASE_TRACK + "&chase&go"; }

// ---- The menu button ----
function chaseButton() {
  return `<button class="cup-btn chase-btn" data-act="chase"><b>Police chase</b><span>Get away from the police: ${CHASE_COINS} coins a second` +
    (chaseBest ? ` · your best ${Math.floor(chaseBest / 60)}:${String(Math.floor(chaseBest % 60)).padStart(2, "0")}` : "") + " (H)</span></button>";
}
if (menuEl) {
  const plain = showMenu;
  showMenu = function () {                                 // (the chase button goes under the bosses)
    plain();
    const after = menuEl.querySelector(".boss-btn") || menuEl.querySelector(".cup-btn");
    if (after && !menuEl.querySelector(".chase-btn") && !menuEl.querySelector(".boss-grid") && !menuEl.querySelector("[data-cup]")) {
      after.insertAdjacentHTML("afterend", chaseButton());
      const row = document.createElement("div"); row.className = "modes-row";   // (Championship, Bosses and Police chase side by side)
      const btns = menuEl.querySelectorAll(".cup-btn"); btns[0].before(row); btns.forEach((b) => row.appendChild(b));
    }
  };
  menuEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && b.dataset.act === "chase") goChase(); });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || inGarage || inTrackMaker || e.target.tagName === "INPUT" || levelsOpen || hosting) return;
    if (e.code === "KeyH" && !(typeof cupsOpen !== "undefined" && cupsOpen) && !(typeof bossesOpen !== "undefined" && bossesOpen)) goChase();
  });
  showMenu();
}

// ---- A police car: white with a black stripe, and a light bar on the roof ----
const sirenRed = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 1 });
const sirenBlue = new THREE.MeshStandardMaterial({ color: 0x2050ff, emissive: 0x1040ff, emissiveIntensity: 1 });
const POLICE_LOOK = { body: "classic", wing: "none", stripe: "black", wheels: "chrome" };
function addSirens(c) {
  const bar = new THREE.Group();
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.32), sirenRed), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.32), sirenBlue);
  r.position.x = 0.28; b.position.x = -0.28; bar.add(r, b);
  bar.position.set(0, 1.62, -0.35); c.group.add(bar);
}
// Make a police car at piece i of the track (a little to one side), for racers.js and for the ones that join later.
function policeAt(pos, h, side) {
  const c = makeCar(0xf4f6fa, POLICE_LOOK); addSirens(c);
  c.group.position.copy(pos);
  return { ...c, police: true, color: 0x3a6aff, row: 0, side, top: 44, lane: 0, heading: h, speed: 0, steer: 0, idx: nearestPiece(pos, 0, N),
    fx: { turbo: 0, spin: 0, shield: 0, spinAngle: 0 } };
}

// ---- How a police car drives (called by updateRacers in src/racers.js) ----
let chaseTime = 0, busted = 0, chaseOver = false, nextPolice = CHASE_EVERY;
function policeDrive(r, dt, go) {
  const pos = r.group.position;
  r.idx = nearestPiece(pos, r.idx, 20);
  const dx = car.position.x - pos.x, dz = car.position.z - pos.z, far = Math.hypot(dx, dz) > 60;
  let aimX, aimZ;
  if (far) {                                               // far away: follow the road (like the racers)
    const ti = (r.idx + 12) % N; aimX = along[ti].x; aimZ = along[ti].z;
  } else {                                                 // close: straight at you, aiming a little ahead of where you're going
    aimX = car.position.x + Math.sin(heading) * speed * 0.35; aimZ = car.position.z + Math.cos(heading) * speed * 0.35;
  }
  let turn = Math.atan2(aimX - pos.x, aimZ - pos.z) - r.heading;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  r.steer += (Math.max(-1, Math.min(1, turn * 3)) - r.steer) * Math.min(1, dt * 8);
  const grass = !onRoad(pos.x, pos.z), bend = far ? bendAhead(r.idx) : 0;
  const top = (grass ? ride.grass * 1.15 : ride.top * (1 + Math.min(0.12, chaseTime / 300))) * (1 - Math.min(0.35, 0.2 * bend));
  const want = !go || chaseOver ? 0 : r.fx.spin > 0 ? 6 : top + (r.fx.turbo > 0 ? 10 : 0);
  if (r.speed < want) r.speed = Math.min(want, r.speed + ACCEL * 1.4 * dt);
  else r.speed = Math.max(want, r.speed - BRAKE * dt);
  r.heading += r.steer * TURN * 1.9 * Math.min(1, r.speed / 8) * dt;
  pos.x += Math.sin(r.heading) * r.speed * dt;
  pos.z += Math.cos(r.heading) * r.speed * dt;
  r.group.rotation.y = r.heading + r.fx.spinAngle;
  animateWheels(r, r.speed, r.steer, dt);
}

// ---- Every frame: the clock, more police, the BUSTED bar, the flashing lights ----
let sirenT = 0;
if (CHASE) { const h = document.getElementById("help"); if (h) h.innerHTML = h.innerHTML.replace("3 laps", "get away from the police!"); }
function updateChase(dt) {
  if (!CHASE || menuOpen) return;
  sirenT += dt;
  const flash = Math.floor(sirenT * 5) % 2;
  sirenRed.emissiveIntensity = flash ? 1.6 : 0.15; sirenBlue.emissiveIntensity = flash ? 0.15 : 1.6;
  if (countdown > 0.5 || chaseOver) return;
  chaseTime += dt;
  if (chaseTime >= nextPolice && racers.length < CHASE_MAX) {   // (one more police car, on the road behind you)
    nextPolice += CHASE_EVERY;
    const ahead = racers.length % 2 === 1;                   // (every other one comes the other way, from up the road ahead of you)
    const i = (you.idx + (ahead ? 70 : -50) + N) % N, t = curve.getTangentAt(i / N);
    const r = policeAt(along[i].clone(), Math.atan2(t.x, t.z) + (ahead ? Math.PI : 0), 1);
    if (typeof makeBubble === "function") { r.bubble = makeBubble(); r.group.add(r.bubble); r.item = null; r.useAt = 0; }
    scene.add(r.group); racers.push(r);
  }
  const near = racers.reduce((m, r) => Math.min(m, r.group.position.distanceTo(car.position)), Infinity);
  siren(near);
  if (near < 6.5) busted += dt * (Math.abs(speed) < 15 ? 1 : 0.4);
  else busted = Math.max(0, busted - dt * 0.6);
  lapEl.textContent = "Police: " + racers.length;
  placeEl.innerHTML = `Busted <span class="bust-bar"><i style="width:${Math.min(100, busted * 100)}%"></i></span>`;
  timeEl.textContent = clock(chaseTime);
  if (busted >= 1) endChase();
}
// A soft siren, going up and down, louder the closer the nearest police car is (with the sound effects, N turns it off).
let sirenOsc = null, sirenVol = null;
function siren(near) {
  if (typeof sfx === "undefined") return;
  if (!sirenOsc) {
    sirenOsc = audio.createOscillator(); sirenOsc.type = "triangle"; sirenVol = audio.createGain(); sirenVol.gain.value = 0;
    const wob = audio.createOscillator(), depth = audio.createGain(); wob.frequency.value = 0.6; depth.gain.value = 170;
    wob.connect(depth); depth.connect(sirenOsc.frequency); sirenOsc.frequency.value = 780;
    sirenOsc.connect(sirenVol); sirenVol.connect(sfx); sirenOsc.start(); wob.start();
  }
  sirenVol.gain.setTargetAtTime(chaseOver ? 0 : 0.09 * Math.max(0, 1 - near / 140), audio.currentTime, 0.1);
}
function endChase() {
  chaseOver = true;
  if (sirenVol) sirenVol.gain.setTargetAtTime(0, audio.currentTime, 0.2);
  const secs = Math.floor(chaseTime), won = secs * CHASE_COINS, best = secs > chaseBest;
  if (best) { chaseBest = secs; try { localStorage.setItem(acctKey("ionOverdriveChaseBest"), String(secs)); } catch (e) {} }
  addCoins(won);
  resultEl.innerHTML = "BUSTED!" + `<small>You got away for ${clock(chaseTime)}${best ? " &nbsp;·&nbsp; a new best!" : chaseBest ? ` &nbsp;·&nbsp; best ${clock(chaseBest)}` : ""}` +
    " &nbsp;·&nbsp; R: try again &nbsp;·&nbsp; T: menu</small>" + `<small class="won">${coinPic(26)} +${won} coins &nbsp;·&nbsp; you have ${coins}</small>`;
  resultEl.style.display = "block";
}
window.addEventListener("keydown", (e) => {
  if (!CHASE || !chaseOver) return;
  if (e.code === "KeyR") goChase();
  if (e.code === "KeyT") location.search = "?track=" + CHASE_TRACK;
});
