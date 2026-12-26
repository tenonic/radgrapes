// Ion Overdrive: a very simple car you drive with WASD or the arrow keys.
//  - W / Up: gas.  S / Down: brake, then reverse.  A D / Left Right: steer.
//  - On the grass the car is slower.
//  - The camera follows behind the car.
//  - Space while steering: drift (slide through the corner), then a speed burst.
//  - A 3, 2, 1, GO! countdown at the start.
// Uses the track from src/map.js (scene, camera, along, N, TRACK_W, sp, st, sl).

// ---- Making a car: a body, a cabin, a spoiler and four wheels (the AI racers use this too) ----
const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 16);
wheelGeo.rotateZ(Math.PI / 2);                            // (the wheel's axle points sideways)
const tire = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
const glass = new THREE.MeshStandardMaterial({ color: 0x0b1a2a, roughness: 0.2, metalness: 0.5 });
function makeCar(color) {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 4.2), paint);
  body.position.y = 0.65;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.9), glass);
  cabin.position.set(0, 1.22, -0.3);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.5), paint);  // a little spoiler at the back
  wing.position.set(0, 1.2, -1.95);
  for (const m of [body, cabin, wing]) { m.castShadow = true; group.add(m); }
  const wheels = [], frontPivots = [];
  for (const [x, z, front] of [[-1.05, 1.4, true], [1.05, 1.4, true], [-1.05, -1.4, false], [1.05, -1.4, false]]) {
    const pivot = new THREE.Group();                      // (front pivots turn when steering)
    pivot.position.set(x, 0.42, z);
    const wheel = new THREE.Mesh(wheelGeo, tire);
    wheel.castShadow = true;
    pivot.add(wheel);
    group.add(pivot);
    wheels.push(wheel);
    if (front) frontPivots.push(pivot);
  }
  scene.add(group);
  return { group, wheels, frontPivots };
}
// Spin the wheels and turn the front ones.
function animateWheels(c, speed, steer, dt) {
  for (const w of c.wheels) w.rotation.x += (speed * dt) / 0.42;
  for (const p of c.frontPivots) p.rotation.y = steer * 0.45;
}

// ---- Your car (light blue) ----
const player = makeCar(0x18b8e8);
const car = player.group;

// Start on the grid behind the start/finish line, facing along the track (on the left side of the front row).
let heading = Math.atan2(st.x, st.z);                     // which way the car points
let speed = 0;                                            // meters per second (minus = backwards)
let steer = 0;                                            // -1 (right) .. 1 (left), eased in
// gridSpot(row, side): a place on the starting grid. side +1 / -1 is the left or right half of the road.
function gridSpot(row, side) {
  const back = 10 + row * 9, across = -side * 3.2;       // (map.js's `sl` points to the right of the car)
  return new THREE.Vector3(sp.x - st.x * back + sl.x * across, 0, sp.z - st.z * back + sl.z * across);
}
car.position.copy(gridSpot(0, 1));

// ---- The countdown: 3, 2, 1, GO! Nobody moves before GO. ----
let countdown = 3.5;                                      // seconds until GO
const countEl = document.getElementById("countdown");
function updateCountdown(dt) {
  countdown -= dt;
  if (!countEl) return;
  if (countdown > 0.5) countEl.textContent = Math.ceil(countdown - 0.5);
  else if (countdown > -1) countEl.textContent = "GO!";
  else countEl.textContent = "";
}

// ---- Keys ----
const keys = {};
const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
window.addEventListener("keydown", (e) => { if (GAME_KEYS.includes(e.code)) { keys[e.code] = true; e.preventDefault(); } });
window.addEventListener("keyup", (e) => { keys[e.code] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

// ---- How the car drives ----
const MAX_SPEED = 45, MAX_REVERSE = 10, GRASS_MAX = 16;  // m/s (45 m/s is about 160 km/h)
const ACCEL = 14, BRAKE = 30, ROLL = 4;                    // m/s each second
const TURN = 1.6;                                          // how fast it turns (radians per second)

// ---- Drifting: hold Space while steering at speed. The car turns sharper and slides sideways.
// The longer the drift, the bigger the speed burst when you let go of Space (or stop steering). ----
const DRIFT_MIN_SPEED = 15;                                // you need at least this speed (m/s) to start a drift
const DRIFT_TURN = 1.4;                                    // turning is this many times sharper while drifting
const MAX_SLIDE = 0.6;                                     // the most the car can slide sideways (radians, about 35 degrees)
const BOOST_TOP = 54;                                      // top speed during a speed burst (about 195 km/h)
let moveDir = heading;                                         // the way the car is really moving (it slides behind `heading`)
let drifting = false, driftTime = 0, boostTime = 0;
const driftEl = document.getElementById("drift");

// Tire smoke: little gray puffs behind the rear wheels while drifting.
const puffs = [], puffGeo = new THREE.SphereGeometry(0.5, 8, 6);
for (let i = 0; i < 40; i++) {
  const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0, depthWrite: false }));
  m.visible = false; scene.add(m); puffs.push({ m, age: 9 });
}
let nextPuff = 0, puffTimer = 0;
function updateSmoke(dt) {
  puffTimer -= dt;
  if (drifting && puffTimer <= 0) {
    puffTimer = 0.04;
    for (const side of [-1, 1]) {                          // one puff behind each rear wheel
      const p = puffs[nextPuff = (nextPuff + 1) % puffs.length];
      const fx = Math.sin(heading), fz = Math.cos(heading);
      p.m.position.set(car.position.x - fx * 1.6 + fz * side * 1, 0.4, car.position.z - fz * 1.6 - fx * side * 1);
      p.age = 0; p.m.visible = true;
    }
  }
  for (const p of puffs) {
    if (p.age > 0.8) { p.m.visible = false; continue; }
    p.age += dt;
    p.m.scale.setScalar(1 + p.age * 2);
    p.m.position.y += dt * 0.8;
    p.m.material.opacity = 0.4 * (1 - p.age / 0.8);
  }
}

// Is the car on the road (or the curbs)? Find the closest point of the track's middle line.
function onRoad(x, z) {
  let best = Infinity;
  for (let i = 0; i < N; i++) { const d = (along[i].x - x) ** 2 + (along[i].z - z) ** 2; if (d < best) best = d; }
  return Math.sqrt(best) < TRACK_W / 2 + 1.6;
}

const speedEl = document.getElementById("speed");
const camTarget = new THREE.Vector3(), lookAt = new THREE.Vector3();
let camReady = false;

function updateCar(dt) {
  updateCountdown(dt);
  const go = countdown <= 0.5;
  const gas = go && (keys.KeyW || keys.ArrowUp), back = go && (keys.KeyS || keys.ArrowDown);
  const left = keys.KeyA || keys.ArrowLeft, right = keys.KeyD || keys.ArrowRight;
  const road = onRoad(car.position.x, car.position.z);
  const top = road ? MAX_SPEED : GRASS_MAX;

  if (gas) speed += (speed < 0 ? BRAKE : ACCEL) * dt;
  else if (back) speed -= (speed > 0 ? BRAKE : ACCEL) * dt;
  else speed -= Math.sign(speed) * Math.min(Math.abs(speed), ROLL * dt);          // rolls to a stop

  const want = (left ? 1 : 0) - (right ? 1 : 0);
  steer += (want - steer) * Math.min(1, dt * 8);
  const grip = Math.min(1, Math.abs(speed) / 8);                                   // (can't turn while standing still)

  // Drifting starts with Space + steering at speed, and ends when you let go of Space, stop steering or slow down.
  const space = go && keys.Space;
  if (!drifting && space && want !== 0 && speed > DRIFT_MIN_SPEED) { drifting = true; driftTime = 0; }
  else if (drifting && (!space || want === 0 || speed < 10)) {
    drifting = false;
    if (driftTime > 0.4) {                                                          // speed burst: longer drift, bigger burst
      const charge = Math.min(driftTime, 2.5);
      speed += charge * 4;
      boostTime = 0.6 + charge * 0.4;
    }
  }
  if (drifting) { driftTime += dt; speed -= 3 * dt; }                               // (a drift costs a little speed)
  boostTime = Math.max(0, boostTime - dt);
  const cap = boostTime > 0 && road ? BOOST_TOP : top;
  if (speed > cap) speed = Math.max(cap, speed - 25 * dt);                          // slows back to normal
  speed = Math.max(-MAX_REVERSE, speed);

  heading += steer * TURN * (drifting ? DRIFT_TURN : 1) * grip * Math.sign(speed) * dt;
  // The car moves along moveDir. It follows the way the car points: quickly normally, slowly while drifting (the slide).
  let slip = Math.atan2(Math.sin(heading - moveDir), Math.cos(heading - moveDir));
  moveDir += slip * Math.min(1, dt * (drifting ? 2.5 : 12));
  slip = Math.atan2(Math.sin(heading - moveDir), Math.cos(heading - moveDir));
  if (Math.abs(slip) > MAX_SLIDE) moveDir = heading - Math.sign(slip) * MAX_SLIDE;  // (never slides too far: no spinning out)

  car.position.x += Math.sin(moveDir) * speed * dt;
  car.position.z += Math.cos(moveDir) * speed * dt;
  car.position.x = Math.max(-650, Math.min(650, car.position.x));                  // stay on the field
  car.position.z = Math.max(-650, Math.min(650, car.position.z));
  car.rotation.y = heading;
  car.rotation.z = drifting ? -steer * 0.06 : 0;                                    // leans a little in a drift

  animateWheels(player, speed, steer, dt);
  updateSmoke(dt);
  if (driftEl) {
    if (drifting) driftEl.textContent = "DRIFT " + "|".repeat(Math.min(10, Math.floor(driftTime * 4)));
    else driftEl.textContent = boostTime > 0 ? "BOOST!" : "";
  }

  // The camera: behind and above the car, catching up smoothly.
  const fx = Math.sin(moveDir), fz = Math.cos(moveDir);    // (follows the way the car moves, so you see it slide)
  camTarget.set(car.position.x - fx * 11, 4.5, car.position.z - fz * 11);
  if (!camReady) { camera.position.copy(camTarget); camReady = true; }
  camera.position.lerp(camTarget, 1 - Math.exp(-dt * 8));
  lookAt.set(car.position.x + fx * 4, 1.2, car.position.z + fz * 4);
  camera.lookAt(lookAt);

  if (speedEl) speedEl.textContent = Math.round(Math.abs(speed) * 3.6) + " km/h";
}
