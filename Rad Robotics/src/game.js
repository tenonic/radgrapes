// The rules of the game. Nothing here draws or plays sounds: it only keeps track of
// what is where, and calls emit(name, data) when something happens.
//
// Positions: x goes from 0 (left edge of the platform) to COLS (right edge), and
// row 0 is the top row. Things in a square sit at column + 0.5.

function createGame(levelIndex, emit = () => {}) {
  const g = {
    level: levelIndex,
    state: "playing",          // "playing", "won" or "lost"
    time: 0,
    energy: START_ENERGY,
    shooters: [], robots: [], shots: [], beams: [], blasts: [], drops: [],
    spawns: [], totalRobots: 0, beaten: 0,
    loser: null                // the robot that got through
  };
  let skyTimer = SKY_ENERGY_EVERY;

  // Work out when and where every robot of the level arrives.
  const waves = LEVELS[levelIndex];
  let lastRow = -1;
  waves.forEach(([at, basics, toughs], w) => {
    const kinds = [...Array(basics).fill("basic"), ...Array(toughs).fill("tough")];
    kinds.forEach((kind, i) => {
      let row;
      do row = Math.floor(Math.random() * ROWS); while (row === lastRow);
      lastRow = row;
      g.spawns.push({ at: at + i * 1.4, kind, row, big: w === waves.length - 1 && i === 0 });
    });
  });
  g.spawns.sort((a, b) => a.at - b.at);
  g.totalRobots = g.spawns.length;

  const middle = (s) => s.col + 0.5;
  const onPlatform = (r) => r.x < COLS + 0.2;
  g.shooterAt = (row, col) => g.shooters.find((s) => s.row === row && s.col === col);

  // The closest robot in front of a shooter, up to `reach` squares ahead.
  function target(s, reach = COLS) {
    let best = null;
    for (const r of g.robots) {
      const d = r.x - middle(s);
      if (r.row === s.row && onPlatform(r) && d > -0.4 && d < reach + 0.5 && (!best || r.x < best.x)) best = r;
    }
    return best;
  }

  // ---- What the player does ----

  g.canPlace = (kind, row, col) =>
    g.state === "playing" && g.energy >= SHOOTERS[kind].cost &&
    row >= 0 && row < ROWS && col >= 0 && col < COLS && !g.shooterAt(row, col);

  g.place = (kind, row, col) => {
    if (!g.canPlace(kind, row, col)) return false;
    const def = SHOOTERS[kind];
    g.energy -= def.cost;
    g.shooters.push({
      kind, row, col, health: def.health,
      timer: kind === "lid" ? def.every / 2 : 0.4,
      action: 0,          // seconds since the last attack started, for drawing
      reachTo: 0, second: 0, hurt: 0, age: 0
    });
    emit("place", { row, col });
    return true;
  };

  // The hammer: takes a shooter away. The energy it cost is not given back.
  g.remove = (row, col) => {
    const s = g.shooterAt(row, col);
    if (!s || g.state !== "playing") return false;
    g.shooters.splice(g.shooters.indexOf(s), 1);
    emit("hammer", s);
    return true;
  };

  g.collect = (drop) => {
    const i = g.drops.indexOf(drop);
    if (i < 0) return;
    g.drops.splice(i, 1);
    g.energy += ENERGY_VALUE;
    emit("collect", drop);
  };

  // ---- Damage ----

  function hitRobot(r, damage) {
    if (r.health <= 0) return;
    const hadArmor = r.health > r.def.health - r.def.armor;
    r.health -= damage;
    r.hurt = 0.12;
    emit("hit", r);
    if (hadArmor && r.def.armor && r.health <= r.def.health - r.def.armor) emit("armorOff", r);
    if (r.health <= 0) {
      g.beaten++;
      emit("fallApart", r);
    }
  }

  function shoot(s) {
    // Start behind a robot that is right in front, so close shots don't miss it.
    const t = target(s);
    const x = Math.min(middle(s) + 0.4, t ? t.x - 0.2 : COLS);
    g.shots.push({ kind: s.kind, row: s.row, x, damage: SHOOTERS[s.kind].damage, age: 0 });
    emit("shoot", s);
  }

  // A shot reaches a robot.
  function land(shot, r) {
    const def = SHOOTERS[shot.kind];
    if (def.blast) {                  // rockets hit everything close by, also in the rows next to it
      g.blasts.push({ x: r.x, row: shot.row, size: def.blast, age: 0 });
      emit("explode", shot);
      for (const o of g.robots) {
        if (Math.abs(o.row - shot.row) <= 1 && Math.abs(o.x - r.x) <= def.blast && onPlatform(o)) hitRobot(o, shot.damage);
      }
      return;
    }
    hitRobot(r, shot.damage);
    if (def.slowFor) {
      if (r.slow <= 0) emit("freeze", r);
      r.slow = def.slowFor;
    }
  }

  // ---- One step of time ----

  function updateShooter(s, dt) {
    const def = SHOOTERS[s.kind];
    s.timer -= dt;
    s.action += dt;
    s.age += dt;
    s.hurt = Math.max(0, s.hurt - dt);

    // The double shooter's second shot, just after the first.
    if (s.second > 0) {
      s.second -= dt;
      if (s.second <= 0) shoot(s);
    }
    // The boxer's glove lands a moment after the punch starts.
    if (s.punching && s.action >= 0.12) {
      s.punching = false;
      const r = target(s, def.reach);
      if (r) {
        hitRobot(r, def.damage);
        r.push += def.knockback;        // knocks it backward, toward where it came from
        emit("punch", r);
      }
    }
    if (s.timer > 0 || s.kind === "shield") return;

    if (s.kind === "lid") {
      s.timer = def.every;
      s.action = 0;
      g.drops.push({ x: middle(s) + 0.25, y: s.row + 0.25, landY: s.row + 0.75, fromLid: true, age: 0, landed: 0 });
      emit("makeEnergy", s);
      return;
    }
    const t = target(s, def.reach);
    if (!t) { s.timer = 0; return; }
    s.timer = def.every;
    s.action = 0;
    if (s.kind === "boxer") {
      s.punching = true;
      s.reachTo = Math.max(0.5, t.x - middle(s));
    } else if (s.kind === "laser") {
      g.beams.push({ row: s.row, x: middle(s), age: 0 });
      for (const r of g.robots) {
        if (r.row === s.row && onPlatform(r) && r.x > middle(s) - 0.4) hitRobot(r, def.damage);
      }
      emit("laser", s);
    } else {
      shoot(s);
      if (s.kind === "double") s.second = 0.16;
    }
  }

  function updateRobot(r, dt) {
    r.hurt = Math.max(0, r.hurt - dt);
    if (r.push > 0) {                   // sliding backward from a boxer's punch
      const slide = Math.min(r.push, KNOCKBACK_SPEED * dt);
      r.push -= slide;
      r.x = Math.min(COLS + 0.8, r.x + slide);
      r.punching = false;
      return;
    }
    if (r.slow > 0) {
      r.slow -= dt;
      dt *= SLOWED;
    }
    const s = g.shooters.find((o) => o.row === r.row && o.health > 0 && Math.abs(r.x - middle(o)) < 0.55);
    r.punching = !!s;
    if (!s) {
      r.x -= r.def.speed * dt;
      r.walk += dt;
      r.punchTimer = r.def.punchEvery / 2;
      if (r.x < -0.05 && g.state === "playing") {
        g.state = "lost";
        g.loser = r;
        emit("lost", r);
      }
      return;
    }
    r.punchTimer -= dt;
    if (r.punchTimer <= 0) {
      r.punchTimer = r.def.punchEvery;
      s.health -= r.def.punchDamage;
      s.hurt = 0.15;
      emit(s.health <= 0 ? "shooterBroken" : "shooterHit", s);
    }
  }

  g.update = (dt) => {
    if (g.state !== "playing") return;
    g.time += dt;

    while (g.spawns.length && g.spawns[0].at <= g.time) {
      const { kind, row, big } = g.spawns.shift();
      const def = ROBOTS[kind];
      g.robots.push({ kind, def, row, x: COLS + 0.8, health: def.health, walk: Math.random() * 5, hurt: 0, punching: false, punchTimer: 0, slow: 0, push: 0 });
      if (big) emit("bigWave");
    }

    skyTimer -= dt;
    if (skyTimer <= 0) {
      skyTimer += SKY_ENERGY_EVERY;
      g.drops.push({ x: 0.5 + Math.random() * (COLS - 1), y: -0.6, landY: 0.5 + Math.random() * (ROWS - 1), age: 0, landed: 0 });
    }
    for (const d of g.drops) {
      d.age += dt;
      if (d.y < d.landY) d.y = Math.min(d.landY, d.y + ENERGY_FALL_SPEED * dt);
      else d.landed += dt;
    }
    g.drops = g.drops.filter((d) => d.landed < ENERGY_LIFETIME);

    for (const s of g.shooters) updateShooter(s, dt);

    for (const shot of g.shots) {
      shot.age += dt;
      shot.x += SHOT_SPEED * dt;
      const r = g.robots.find((o) => o.row === shot.row && o.health > 0 && shot.x > o.x - 0.28 && shot.x < o.x + 0.45);
      if (r) {
        land(shot, r);
        shot.done = true;
      }
    }
    g.shots = g.shots.filter((s) => !s.done && s.x < COLS + 0.6);
    for (const b of g.beams) b.age += dt;
    g.beams = g.beams.filter((b) => b.age < 0.25);

    for (const b of g.blasts) b.age += dt;
    g.blasts = g.blasts.filter((b) => b.age < 0.35);

    g.robots = g.robots.filter((r) => r.health > 0);
    for (const r of g.robots) updateRobot(r, dt);
    g.shooters = g.shooters.filter((s) => s.health > 0);

    if (g.state === "playing" && !g.spawns.length && !g.robots.length) {
      g.state = "won";
      emit("won");
    }
  };

  return g;
}
