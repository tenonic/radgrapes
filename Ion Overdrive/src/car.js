// Ion Overdrive: a very simple car you drive with WASD or the arrow keys.
//  - W / Up: gas.  S / Down: brake, then reverse.  A D / Left Right: steer.
//  - On the grass the car is slower.
//  - The camera follows behind the car.
//  - Space while steering: drift (slide through the corner and turn sharper).
//  - A 3, 2, 1, GO! countdown at the start.
//  - Your car's shape, color and how it drives come from the garage (src/garage.js).
// Uses the track from src/map.js (scene, camera, along, N, TRACK_W, sp, st, sl).

// ---- Making a car: a body, a cabin, a spoiler and four wheels (the AI racers use this too) ----
const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 16);
wheelGeo.rotateZ(Math.PI / 2);                            // (the wheel's axle points sideways)
const tire = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
const glass = new THREE.MeshStandardMaterial({ color: 0x0b1a2a, roughness: 0.2, metalness: 0.5 });
// The model changes the shape: "rocket" is long and low, "gecko" is wide, "slider" has a tall wing. The AI cars use "basic".
function makeCar(color, model = "basic") {
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 });
  const box = (w, h, d, x, y, z, mat = paint) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; group.add(m);
  };
  let wx = 1.05, wz = 1.4;                                 // where the wheels go (sideways, front/back)
  if (model === "rocket") {                                // long and low, with a pointy front
    box(1.9, 0.5, 4.8, 0, 0.6, 0);
    box(1.6, 0.25, 0.9, 0, 0.5, 2.7);                     //   the front splitter
    box(1.4, 0.45, 1.6, 0, 1.08, -0.6, glass);
    box(1.9, 0.08, 0.45, 0, 0.98, -2.25);                 //   a low spoiler
    wz = 1.65;
  } else if (model === "gecko") {                          // wide and boxy, sits low on wide wheels
    box(2.3, 0.7, 4.0, 0, 0.7, 0);
    box(1.9, 0.6, 2.0, 0, 1.35, -0.2, glass);
    box(2.3, 0.12, 0.35, 0, 1.12, -1.85);                 //   a short, flat spoiler
    wx = 1.2;
  } else if (model === "slider") {                         // a big wing on two posts at the back
    box(2, 0.6, 4.2, 0, 0.65, 0);
    box(1.6, 0.55, 1.9, 0, 1.22, -0.3, glass);
    box(0.12, 0.5, 0.12, -0.7, 1.2, -1.95); box(0.12, 0.5, 0.12, 0.7, 1.2, -1.95);
    box(2.4, 0.1, 0.65, 0, 1.5, -1.95);
  } else {                                                 // the basic car
    box(2, 0.6, 4.2, 0, 0.65, 0);
    box(1.6, 0.55, 1.9, 0, 1.22, -0.3, glass);
    box(2.1, 0.1, 0.5, 0, 1.2, -1.95);                    //   a little spoiler at the back
  }
  const wheels = [], frontPivots = [];
  for (const [x, z, front] of [[-wx, wz, true], [wx, wz, true], [-wx, -wz, false], [wx, -wz, false]]) {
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

// Change a car's shape and color (keeps its place in the world).
function restyleCar(c, model, color) {
  const fresh = makeCar(color, model);
  scene.remove(fresh.group);
  while (c.group.children.length) c.group.remove(c.group.children[0]);
  while (fresh.group.children.length) c.group.add(fresh.group.children[0]);
  c.wheels = fresh.wheels; c.frontPivots = fresh.frontPivots;
}

// ---- Your car: the one you picked in the garage (src/garage.js) ----
let ride = CARS[myCar];                                    // how your car drives
const player = makeCar(PAINTS[myPaint].color, myCar);
const car = player.group;
function applyRide() {                                     // (after a change in the garage)
  ride = CARS[myCar];
  restyleCar(player, myCar, PAINTS[myPaint].color);
}

// Start on the grid behind the start/finish line, facing along the track (on the left side of the front row).
let heading = Math.atan2(st.x, st.z);                     // which way the car points
let speed = 0;                                            // meters per second (minus = backwards)
let steer = 0;                                            // -1 (right) .. 1 (left), eased in
// gridSpot(row, side): a place on the starting grid. side +1 / -1 is the left or right half of the road.
function gridSpot(row, side) {
  const back = 10 + row * 9, across = -side * 3.2;       // (map.js's `sl` points to the right of the car)
  return new THREE.Vector3(sp.x - st.x * back + sl.x * across, 0, sp.z - st.z * back + sl.z * across);
}
car.position.copy(gridSpot(0, ONLINE === "join" ? -1 : 1));   // (online, the friend who joined starts on the right)

// ---- The countdown: 3, 2, 1, GO! Nobody moves before GO. ----
let countdown = 3.5;                                      // seconds until GO
const countEl = document.getElementById("countdown");
function updateCountdown(dt) {
  if (menuOpen || onlineWaiting) return;                  // (waits while you pick a track, or for your online friend)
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
// Each car in the garage has its own top speed, speeding up, turning and drifting (`ride`, from src/garage.js).
// These are the basic values (the AI cars use them too).
const MAX_SPEED = 45, MAX_REVERSE = 10;                    // m/s (45 m/s is about 160 km/h)
const ACCEL = 14, BRAKE = 30, ROLL = 4;                    // m/s each second
const TURN = 1.6;                                          // how fast it turns (radians per second)

// ---- Drifting: hold Space while steering at speed. The car turns sharper and slides sideways.
// It's for style and for getting around tight corners (no speed burst). ----
// How far it slides, how much sharper it turns and the speed you need all depend on the car (`ride`).
let moveDir = heading;                                         // the way the car is really moving (it slides behind `heading`)
let drifting = false, driftTime = 0;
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
  const top = road ? ride.top : ride.grass;

  if (gas) speed += (speed < 0 ? BRAKE : ride.accel) * dt;
  else if (back) speed -= (speed > 0 ? BRAKE : ride.accel) * dt;
  else speed -= Math.sign(speed) * Math.min(Math.abs(speed), ROLL * dt);          // rolls to a stop

  const want = (left ? 1 : 0) - (right ? 1 : 0);
  steer += (want - steer) * Math.min(1, dt * 8);
  const grip = Math.min(1, Math.abs(speed) / 8);                                   // (can't turn while standing still)

  // Drifting starts with Space + steering at speed, and ends when you let go of Space, stop steering or slow down.
  const space = go && keys.Space;
  if (!drifting && space && want !== 0 && speed > ride.driftMin) { drifting = true; driftTime = 0; }
  else if (drifting && (!space || want === 0 || speed < 10)) drifting = false;
  if (drifting) { driftTime += dt; speed -= ride.driftLoss * dt; }                               // (a drift costs a little speed)
  if (speed > top) speed = Math.max(top, speed - 25 * dt);                          // slows down on the grass
  speed = Math.max(-MAX_REVERSE, speed);

  heading += steer * ride.turn * (drifting ? ride.driftTurn : 1) * grip * Math.sign(speed) * dt;
  // The car moves along moveDir. It follows the way the car points: quickly normally, slowly while drifting (the slide).
  let slip = Math.atan2(Math.sin(heading - moveDir), Math.cos(heading - moveDir));
  moveDir += slip * Math.min(1, dt * (drifting ? ride.slideFollow : 12));
  slip = Math.atan2(Math.sin(heading - moveDir), Math.cos(heading - moveDir));
  if (Math.abs(slip) > ride.slide) moveDir = heading - Math.sign(slip) * ride.slide;  // (never slides too far: no spinning out)

  car.position.x += Math.sin(moveDir) * speed * dt;
  car.position.z += Math.cos(moveDir) * speed * dt;
  car.position.x = Math.max(-650, Math.min(650, car.position.x));                  // stay on the field
  car.position.z = Math.max(-650, Math.min(650, car.position.z));
  car.rotation.y = heading;
  car.rotation.z = drifting ? -steer * 0.06 : 0;                                    // leans a little in a drift

  animateWheels(player, speed, steer, dt);
  updateSmoke(dt);
  if (driftEl) {
    driftEl.textContent = drifting ? "DRIFT " + "|".repeat(Math.min(10, Math.floor(driftTime * 4))) : "";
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
