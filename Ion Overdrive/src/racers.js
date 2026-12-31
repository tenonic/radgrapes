// Ion Overdrive: simple AI racers.
//  - Three computer cars (red, yellow, green) start on the grid with you.
//  - Each one follows the track: it looks a bit ahead along the middle line and steers toward that point,
//    keeping to its own side of the road.
//  - They slow down before sharp curves. Each has its own top speed, so some are easier to beat than others.
//  - The difficulty (Easy, Medium, Hard, Insane, Extreme or Ultra, picked in the menu) makes all of them slower or faster.
//  - Cars bump each other apart instead of driving through each other.
// Uses the track from src/map.js and makeCar, gridSpot, countdown, car, speed from src/car.js.

const LOOK_AHEAD = 10;                                     // how many track pieces ahead a racer aims (fewer when slow, so it does not cut hairpins)
const racers = CHASE ? [policeAt(gridSpot(3, 1), Math.atan2(st.x, st.z), 1), policeAt(gridSpot(3, -1), Math.atan2(st.x, st.z), -1)]   // (a police chase: the police, src/chase.js)
  : (BOSS_RACE ? [                              // (a boss race: just the boss, beside you, src/boss.js)
  { color: CARS[BOSS_RACE.car].color, look: BOSS_RACE.car, level: BOSS_RACE.level, row: 0, side: -1, top: BOSS_RACE.top, pace: BOSS_RACE.pace || 1 },
] : [
  { color: 0xe83a2a, row: ONLINE ? 1 : 0, side: ONLINE ? 1 : -1, top: 44 },   // red: the fastest (online it starts behind the two players)
  { color: 0xf2c014, row: 1, side: ONLINE ? -1 : 1, top: 41 },  // yellow
  { color: 0x3ac85a, row: ONLINE ? 2 : 1, side: ONLINE ? 1 : -1, top: 38 },   // green: the slowest
]).map((r) => {
  const c = makeCar(r.color, r.look);
  const start = gridSpot(r.row, r.side);
  c.group.position.copy(start);
  return { ...c, ...r, lane: -r.side * 3.2, heading: Math.atan2(st.x, st.z), speed: 0, steer: 0, idx: nearestPiece(start, 0, N),
    fx: { turbo: 0, spin: 0, shield: 0, spinAngle: 0 } };   // (power-up effects, src/powerups.js)
});

// The track piece closest to point p, searching `range` pieces on each side of piece `from`.
function nearestPiece(p, from, range) {
  let best = Infinity, bestI = from;
  for (let k = -range; k <= range; k++) {
    const i = (from + k + N) % N, d = (along[i].x - p.x) ** 2 + (along[i].z - p.z) ** 2;
    if (d < best) { best = d; bestI = i; }
  }
  return bestI;
}

// How much the track bends between piece i and a little further on (0 = straight).
function bendAhead(i) {
  const a = curve.getTangentAt(i / N), b = curve.getTangentAt(((i + 25) % N) / N);
  return Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z)));
}

function updateRacers(dt) {
  if (ONLINE === "join") {                                // (online, the host drives the AI racers and sends where they are)
    for (const r of racers) animateWheels(r, r.speed, r.steer, dt);
    bumpCars();
    return;
  }
  const go = countdown <= 0.5;
  for (const r of racers) {
    if (r.police) { policeDrive(r, dt, go); continue; }
    const L = LEVELS[r.level || difficulty];               // (the difficulty, from src/tracks.js; a boss has its own)
    const pos = r.group.position;
    r.idx = nearestPiece(pos, r.idx, 20);

    // Aim at a point a little ahead on the track, on this racer's side of the road.
    const ti = (r.idx + Math.round(LOOK_AHEAD * Math.min(1, 0.3 + r.speed / (50 * L.top)))) % N, t = curve.getTangentAt(ti / N);
    const aimX = along[ti].x - t.z * r.lane, aimZ = along[ti].z + t.x * r.lane;
    let turn = Math.atan2(aimX - pos.x, aimZ - pos.z) - r.heading;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));    // (between -180 and 180 degrees)
    r.steer += (Math.max(-1, Math.min(1, turn * 3)) - r.steer) * Math.min(1, dt * 8);

    // Speed: full speed on straights, slower before curves.
    // (hairpins, which bend more than 1.2 radians, need extra braking)
    const bend = Math.max(bendAhead(r.idx), bendAhead((r.idx + 10) % N));
    // The difficulty changes their top speed, speeding up, braking for curves and turning.
    const slow = Math.min(0.8, L.slow * WX.brake * (0.22 * Math.min(1, bend / 1.2) + 0.35 * Math.max(0, Math.min(1, (bend - 1.2) / 0.6))));
    // Power-ups: a turbo makes it faster; spinning on an oil slick slows it right down.
    const done = FIN && runners[1 + racers.indexOf(r)] && runners[1 + racers.indexOf(r)].finished;   // (past the finish of a one-way level: stop)
    const want = !go || done ? 0 : r.fx.spin > 0 ? 8 : (r.top * L.top * WX.top * (1 - slow) + (r.fx.turbo > 0 ? 10 : 0)) * (r.pace || 1);   // (pace: a boss's own speed, src/boss.js)
    if (r.speed < want) r.speed = Math.min(want, r.speed + ACCEL * L.accel * (r.pace || 1) * (r.fx.turbo > 0 ? 2 : 1) * dt);
    else r.speed = Math.max(want, r.speed - BRAKE * dt);

    const grip = Math.min(1, r.speed / 8);
    r.heading += r.steer * TURN * L.turn * grip * WX.turn * dt;
    pos.x += Math.sin(r.heading) * r.speed * dt;
    pos.z += Math.cos(r.heading) * r.speed * dt;
    r.group.rotation.y = r.heading + r.fx.spinAngle;
    animateWheels(r, r.speed, r.steer, dt);
  }
  bumpCars();
}

// Cars that touch get pushed apart, and the one behind loses a little speed.
const CAR_GAP = 3.4;
function bumpCars() {
  const all = [{ pos: car.position, h: () => heading, slow: (f) => (speed *= f) },
    ...racers.map((r) => ({ pos: r.group.position, h: () => r.heading, slow: (f) => (r.speed *= f) }))];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (d >= CAR_GAP || d < 0.001 || a.pos.y > 0.5 || b.pos.y > 0.5) continue;   // (not while one is in the air or in a loop)
    const push = (CAR_GAP - d) / 2, nx = dx / d, nz = dz / d;
    if (push > 0.08 && sparkCooldown <= 0) { sparks(a.pos.x + dx / 2, 0.5, a.pos.z + dz / 2, 10); sparkCooldown = 0.08; }   // (sparks where they touch, in src/effects.js)
    a.pos.x -= nx * push; a.pos.z -= nz * push;
    b.pos.x += nx * push; b.pos.z += nz * push;
    // Whoever is behind (the other car is in front of it) slows down a bit.
    if (Math.sin(a.h()) * nx + Math.cos(a.h()) * nz > 0) a.slow(0.97); else b.slow(0.97);
  }
}
