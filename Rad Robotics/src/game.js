// The rules of the game. Nothing here draws or plays sounds: it only keeps track of
// what is where, and calls emit(name, data) when something happens.
//
// Positions: x goes from 0 (left edge of the platform) to COLS (right edge), and
// row 0 is the top row. Things in a square sit at column + 0.5.

const BOSS_X = COLS - 0.25;       // where the front of the boss hovers
const ROBOT_FALL = 0.4;           // seconds a robot takes to drop out of the boss

// Endless mode: createGame(0, emit, { endless: true, bosses: [...] }). The bosses come in that order.
function createGame(levelIndex, emit = () => {}, options = {}) {
  const endless = !!options.endless, rules = options.rules || {};     // rules: the daily challenge's
  const g = {
    level: levelIndex,
    arena: endless ? { ...ENDLESS_ARENA } : arenaOf(levelIndex),     // its look changes in endless mode
    endless, wave: 0,          // endless mode: the wave it's on
    state: "playing",          // "playing", "won" or "lost"
    time: 0,
    energy: rules.start || START_ENERGY,
    broken: 0,                 // shooters broken by enemies, for the stars
    weather: { on: false, level: 0, timer: WEATHER_TIME.first },     // level: 0 to 1, fading in and out
    seenLooks: [],             // which arenas' robots have come so far (for the Robot Book)
    shooters: [], robots: [], shots: [], beams: [], blasts: [], drops: [],
    spawns: [], totalRobots: 0, beaten: 0,
    loser: null,               // the robot that got through
    bullets: [],               // from miniguns; they can fly in any direction
    aiming: null,              // the minigun the player is aiming by hand
    aimCell: null,             // the square it's aimed at: { row, col }
    aimBoss: false,            // is it aimed at the boss instead?
    firing: false,             // is the mouse held down?
    clicked: false,            // a quick click: fires once, as soon as the minigun is ready
    eggs: [],                  // the spider boss's eggs
    globs: [],                 // its goo blobs, flying
    marks: [],                 // where the star boss's falling stars will land
    rings: [],                 // the star boss's blast
    slams: [],                 // the kraken's tentacle hitting a row
    zaps: [],                  // the glitch shooter's zaps, for drawing
    lobs: [],                  // catapult coconuts in the air
    chomps: [],                // the giant croc's bites, for drawing
    bolts: [],                 // the boss's laser shots (and the BONUS walkers' shots)
    seen: [],                  // the kinds of robots that have come so far
    boss: null,
    bossIn: !endless && BOSS_LEVELS.includes(levelIndex) ? BOSS.warning : 0,     // seconds until the boss flies in
    bossWarned: false
  };
  let skyTimer = SKY_ENERGY_EVERY;

  // Work out when and where every robot of the level arrives.
  const waves = endless ? [] : LEVELS[levelIndex];
  let lastRow = -1;
  // The newer robots this level has (see SPECIALS).
  const unlocked = ["zoomer", "jumper"].filter((k) => levelIndex >= SPECIALS[k]);
  waves.forEach(([at, basics, toughs], w) => {
    const kinds = [...Array(basics).fill(rules.allTough ? "tough" : "basic"), ...Array(toughs).fill("tough")];
    // From the 3rd wave on, one basic robot becomes a newer one, and in the big wave one tough robot becomes a Big Bot.
    if (w >= 2 && unlocked.length && basics && !rules.allTough) kinds[0] = unlocked[(w + levelIndex) % unlocked.length];
    if (w === waves.length - 1 && levelIndex >= SPECIALS.bigbot && toughs) kinds[basics] = "bigbot";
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

  // Does the boss fill this row right now? Its y is the line between the two rows it covers.
  const bossCovers = (row) => g.boss && !g.boss.dying && onPlatform(g.boss) && Math.abs(row + 0.5 - g.boss.y) < 0.8;

  // The closest enemy in front of a shooter, up to `reach` squares ahead (in its row, or in another one).
  function target(s, reach = COLS, row = s.row) {
    let best = null;
    for (const r of g.robots) {
      const d = r.x - middle(s);
      if (r.row === row && onPlatform(r) && d > -0.4 && d < reach + 0.5 && (!best || r.x < best.x)) best = r;
    }
    if (bossCovers(row) && g.boss.x - middle(s) < reach + 0.5 && (!best || g.boss.x < best.x)) best = g.boss;
    return best;
  }

  // ---- What the player does ----

  g.costOf = (kind) => Math.round(SHOOTERS[kind].cost * (rules.cheap || 1));
  g.canPlace = (kind, row, col) =>
    g.state === "playing" && g.energy >= g.costOf(kind) &&
    row >= 0 && row < ROWS && col >= 0 && col < COLS && !g.shooterAt(row, col);

  g.place = (kind, row, col) => {
    if (!g.canPlace(kind, row, col)) return false;
    const def = SHOOTERS[kind];
    g.energy -= g.costOf(kind);
    g.shooters.push({
      kind, row, col, health: def.health,
      timer: kind === "lid" ? def.every / 2 : kind === "nova" ? def.every : 0.4,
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

  function hitRobot(r, damage, row) {
    if (r.health <= 0) return;
    if (r === g.boss) return hitBoss(damage, row);
    const hadArmor = r.health > r.def.health - r.def.armor;
    r.health -= damage;
    r.hurt = 0.12;
    emit("hit", r);
    if (hadArmor && r.def.armor && r.health <= r.def.health - r.def.armor) emit("armorOff", r);
    if (r.health <= 0) {
      if (!r.fromBoss) g.beaten++;
      emit("fallApart", r);
    }
  }

  function hitBoss(damage, row) {
    const b = g.boss;
    b.health -= damage;
    b.hurt = 0.1;
    emit("hit", { x: b.x, row });
    if (!b.angry && b.health > 0 && b.health <= b.def.health * b.def.angryAt) {
      b.angry = true;
      emit("bossAngry", b);
    }
    if (b.health > 0) return;
    b.health = 0;
    b.attack = null;
    // It blows up for 2 seconds (the dragon falls over instead, and Gaster vanishes), and its robots fall apart with it.
    b.dying = b.def.kind === "dragon" ? DRAGON_FALL : b.def.kind === "gaster" ? GASTER_VANISH : 2;
    g.bolts = [];
    g.marks = [];
    g.eggs = [];
    g.globs = [];
    for (const r of g.robots) hitRobot(r, Infinity);
    emit("bossDying", b);
    if (b.def.kind === "gaster") emit("gasterDies", b);       // his vanish sound, from a file
  }

  function shoot(s, row = s.row) {
    // Start behind a robot that is right in front, so close shots don't miss it.
    const t = target(s, COLS, row);
    const x = Math.min(middle(s) + 0.4, t ? t.x - 0.2 : COLS);
    g.shots.push({ kind: s.kind, row, x, damage: SHOOTERS[s.kind].damage, age: 0 });
    emit("shoot", s);
  }

  // The middle of the boss's body, and whether a point is on it.
  g.bossCenter = () => g.boss.def.kind !== "factory" ? { x: g.boss.x + (g.boss.def.kind === "spider" ? 0.25 : 0.45), y: g.boss.y } : { x: g.boss.x + 0.65, y: g.boss.y - 0.15 };
  g.onBoss = (x, y) => {
    if (!g.boss || g.boss.dying || !onPlatform(g.boss)) return false;
    const m = g.bossCenter();
    if (g.boss.def.kind !== "factory") return Math.hypot(x - m.x, y - m.y) < 0.9;
    return x > m.x - 1.05 && x < m.x + 0.95 && y > m.y - 0.85 && y < m.y + 0.5;
  };

  // Click a minigun to aim it by hand, and click it again to stop.
  g.toggleAim = (s) => {
    g.aiming = g.aiming === s ? null : s;
    g.firing = g.clicked = false;
    emit("aim", s);
  };

  function fireBullet(s, x, y) {
    const dx = x - middle(s), dy = y - (s.row + 0.4), long = Math.hypot(dx, dy);
    if (long < 0.3) return false;
    g.bullets.push({ x: middle(s) + dx / long * 0.4, y: s.row + 0.4 + dy / long * 0.4, vx: dx / long * BULLET_SPEED, vy: dy / long * BULLET_SPEED, damage: SHOOTERS.minigun.damage });
    s.action = 0;
    emit("minigun", s);
    return true;
  }

  function updateMinigun(s, def) {
    if (g.aiming !== s) {               // normal mode: shoots by itself, straight ahead
      const t = target(s);
      s.angle = 0;
      if (s.timer <= 0) s.timer = t && fireBullet(s, COLS, s.row + 0.4) ? def.every : 0;
      return;
    }
    const cell = g.aimCell, fire = (x, y) => {
      s.angle = Math.atan2(y - (s.row + 0.4), x - middle(s));
      if (!(g.firing || g.clicked) || s.timer > 0 || !fireBullet(s, x, y)) return;
      s.timer = def.aimedEvery;
      g.clicked = false;
    };
    if (g.aimBoss && g.boss) {
      const m = g.bossCenter();
      fire(m.x, m.y);
    } else if (cell && !(cell.row === s.row && cell.col === s.col)) {
      // Aim at the robot in that square, or else at the middle of it.
      const r = g.robots.find((o) => o.row === cell.row && o.health > 0 && Math.floor(o.x) === cell.col);
      fire(r ? r.x : cell.col + 0.5, cell.row + 0.4);
    }
    s.timer = Math.max(0, s.timer);
  }

  function updateBullets(dt) {
    for (const b of g.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const row = Math.floor(b.y);
      const r = g.robots.find((o) => o.row === row && o.health > 0 && onPlatform(o) && Math.abs(b.x - o.x) < 0.35);
      if (r) hitRobot(r, b.damage, row);
      else if (bossCovers(row) && b.x > g.boss.x - 0.2) hitRobot(g.boss, b.damage, row);
      else continue;
      b.done = true;
    }
    g.bullets = g.bullets.filter((b) => !b.done && b.x > -0.3 && b.x < COLS + 0.6 && b.y > -0.3 && b.y < ROWS + 0.1);
  }

  // Hits everything close by, also in the rows next to it.
  function explode(x, row, def, size = 1) {
    g.blasts.push({ x, row, size, age: 0 });
    const reachesBoss = [-1, 0, 1].some((d) => bossCovers(row + d));
    for (const o of g.robots) {
      if (Math.abs(o.row - row) <= 1 && Math.abs(o.x - x) <= def.blast && onPlatform(o)) hitRobot(o, def.damage);
    }
    if (reachesBoss && Math.abs(g.boss.x - x) <= def.blast) hitRobot(g.boss, def.damage, row);
  }

  // A shot reaches a robot.
  function land(shot, r) {
    const def = SHOOTERS[shot.kind];
    if (def.blast) {                  // rockets explode
      explode(r.x, shot.row, def);
      emit("explode", shot);
      return;
    }
    // The snow cannon hits every robot in its row from there on.
    const hits = def.wholeRow ? g.robots.filter((o) => o.row === shot.row && o.health > 0 && onPlatform(o) && o.x > r.x - 0.3) : [r];
    if (def.wholeRow && r === g.boss) hits.push(r);
    for (const o of hits) {
      hitRobot(o, shot.damage, shot.row);
      if (o === g.boss) continue;               // the boss is too big to freeze, stick or push
      if (def.slowFor) {
        if (o.slow <= 0) emit("freeze", o);
        o.slow = def.slowFor;
      }
      if (def.stickFor) { o.stuck = def.stickFor; emit("stuck", o); }
      if (def.puddingFor) { o.pudding = def.puddingFor; emit("puddingHit", o); }
      if (def.pushBack) { if (!o.def.heavy) o.push += def.pushBack; emit("bubblePop", o); }
    }
  }

  // ---- One step of time ----

  function updateShooter(s, dt) {
    const def = SHOOTERS[s.kind];
    s.timer -= dt;
    s.action += dt;
    s.age += dt;
    s.hurt = Math.max(0, s.hurt - dt);
    if (s.hop > 0) s.hop -= dt;
    if (s.hopRest > 0) s.hopRest -= dt;
    if (s.stun > 0) {                   // blinded by the star boss's flash (or glitched, frozen, webbed...)
      s.stun -= dt;
      s.firing = 0;                     // the Blaster's laser stops right away
      return;
    }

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
        hitRobot(r, def.damage, s.row);
        if (r !== g.boss && !r.def.heavy) r.push += def.knockback;     // (Big Bots are too heavy)     // knocks it backward, toward where it came from
        emit("punch", r);
      }
    }
    if (s.kind === "minigun") return updateMinigun(s, def);
    if (s.firing > 0) {                 // the Blaster's laser, while it lasts
      s.firing -= dt;
      if ((s.tick -= dt) <= 0) {
        s.tick += LASER_TICK;
        for (const r of g.robots) if (r.row === s.row && onPlatform(r) && r.health > 0 && r.x > middle(s) - 0.4) hitRobot(r, def.damage, s.row);
        if (bossCovers(s.row)) hitRobot(g.boss, def.damage, s.row);
      }
    }
    if (s.timer > 0 || s.kind === "shield") return;

    if (s.kind === "nova") {            // charged up: explodes when a robot touches it, and is used up
      s.timer = 0;
      if (!g.robots.some((r) => r.row === s.row && r.health > 0 && !r.fall && Math.abs(r.x - middle(s)) < 0.7)) return;
      s.health = 0;
      explode(middle(s), s.row, def, 1.4);
      emit("nova", s);
      return;
    }
    if (s.kind === "lid") {
      s.timer = def.every;
      s.action = 0;
      g.drops.push({ x: middle(s) + 0.25, y: s.row + 0.25, landY: s.row + 0.75, fromLid: true, age: 0, landed: 0 });
      emit("makeEnergy", s);
      return;
    }
    // The royal shooter fires in its row and the rows next to it.
    const rows = s.kind === "royal" ? [s.row - 1, s.row, s.row + 1].filter((r) => r >= 0 && r < ROWS && target(s, COLS, r)) : [];
    const t = s.kind === "royal" ? rows.length > 0 : target(s, def.reach);
    if (!t) { s.timer = 0; return; }
    s.timer = def.every;
    s.action = 0;
    if (s.kind === "royal") {
      for (const row of rows) shoot(s, row);
    } else if (s.kind === "glitch") {           // zaps the robot back toward where it came from
      g.zaps.push({ row: s.row, from: middle(s) + 0.3, to: t.x, age: 0 });
      if (t === g.boss) hitRobot(t, def.damage, s.row);
      else {
        t.x = Math.min(COLS + 0.6, t.x + def.zapBack);
        hitRobot(t, def.damage / 3, s.row);
      }
      emit("zap", s);
    } else if (s.kind === "catapult") {         // a coconut flies over everything and lands on it
      g.lobs.push({ target: t, row: s.row, fromX: middle(s), age: 0, time: def.lobTime, damage: def.damage });
      emit("lob", s);
    } else if (s.kind === "flame") {            // burns every robot close in front of it
      for (const r of g.robots) if (r.row === s.row && onPlatform(r) && r.x > middle(s) - 0.4 && r.x < middle(s) + def.reach + 0.5) hitRobot(r, def.damage);
      if (bossCovers(s.row) && g.boss.x - middle(s) < def.reach + 0.5) hitRobot(g.boss, def.damage, s.row);
      emit("flame", s);
    } else if (s.kind === "gblaster") {         // a laser down its whole row, for a while
      s.firing = def.lasts;
      s.tick = 0;
      emit("gblaster", s);
    } else if (s.kind === "biter") {            // bites the enemy touching it
      hitRobot(t, def.damage, s.row);
      emit("biterBite", s);
    } else if (s.kind === "boxer") {
      s.punching = true;
      s.reachTo = Math.max(0.5, t.x - middle(s));
    } else if (s.kind === "laser") {
      g.beams.push({ row: s.row, x: middle(s), age: 0 });
      for (const r of g.robots) {
        if (r.row === s.row && onPlatform(r) && r.x > middle(s) - 0.4) hitRobot(r, def.damage);
      }
      if (bossCovers(s.row)) hitRobot(g.boss, def.damage, s.row);
      emit("laser", s);
    } else {
      shoot(s);
      if (s.kind === "double") s.second = 0.16;
    }
  }

  function updateRobot(r, dt) {
    r.hurt = Math.max(0, r.hurt - dt);
    if (r.fall > 0) {                   // dropping out of the boss
      r.fall = Math.max(0, r.fall - dt);
      return;
    }
    if (r.stuck > 0) {                  // stuck in a web: can't walk or punch
      r.stuck -= dt;
      r.punching = false;
      return;
    }
    if (r.push > 0) {                   // sliding backward from a boxer's punch
      const slide = Math.min(r.push, KNOCKBACK_SPEED * dt);
      r.push -= slide;
      r.x = Math.min(COLS + 0.8, r.x + slide);
      r.punching = false;
      return;
    }
    // Frozen or covered in pudding: it walks and punches at half speed (both together aren't slower).
    if (r.pudding > 0) r.pudding -= dt;
    if (r.slow > 0) r.slow -= dt;
    if (r.slow > 0 || r.pudding > 0) dt *= SLOWED;
    if (r.jump) {                       // in the air, hopping over a shooter
      r.jump.t += dt;
      const k = Math.min(1, r.jump.t / JUMP_TIME);
      r.x = r.jump.from + (r.jump.to - r.jump.from) * k;
      if (k >= 1) r.jump = null;
      r.punching = false;
      return;
    }
    if (r.fires && onPlatform(r) && (r.fireTimer -= dt) <= 0) {     // a walker fires at the shooters in its row
      r.fireTimer = WALKER.every;
      if (g.shooters.some((o) => o.row === r.row && o.health > 0 && middle(o) < r.x)) {
        g.bolts.push({ row: r.row, x: r.x - 0.4, age: 0, damage: WALKER.damage, look: "spark" });
        r.firing = 0.2;
        emit("walkerShoot", r);
      }
    }
    if (r.firing > 0) r.firing -= dt;
    const s = g.shooters.find((o) => o.row === r.row && o.health > 0 && Math.abs(r.x - middle(o)) < 0.55);
    if (s && r.def.jumps && !r.jumped) {          // the first shooter in its way: it jumps over it
      r.jumped = true;
      r.jump = { t: 0, from: r.x, to: middle(s) - 0.75 };
      emit("jump", r);
      return;
    }
    r.punching = !!s;
    if (!s) {
      r.x -= r.def.speed * dt * (raining() ? RAIN_SLOW : 1);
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
      hurtShooter(s, r.def.punchDamage, false);       // too close to jump over
    }
  }

  // A shooter that can't shoot for a while. look: how it shows (web, ice, ink, bubble, lag or dizzy).
  // Both say whether it worked: the Hopper can jump over it.
  function stun(s, seconds, look) {
    if (dodges(s)) return false;
    s.stun = seconds;
    s.stunLook = look;
    return true;
  }

  function hurtShooter(s, damage, canDodge = true) {
    if (canDodge && dodges(s)) return false;
    s.health -= damage;
    s.hurt = 0.15;
    if (s.health <= 0) g.broken++;
    emit(s.health <= 0 ? "shooterBroken" : "shooterHit", s);
    return true;
  }

  // The Hopper jumps over an attack if it's ready to jump (and anything else while it's in the air).
  function dodges(s) {
    const hops = SHOOTERS[s.kind].hops;
    if (!hops) return false;
    if (s.hop > 0) return true;
    if (s.hopRest > 0) return false;
    s.hop = HOP_TIME;
    s.hopRest = hops;
    emit("hop", s);
    return true;
  }

  // ---- The boss ----

  function addRobot(kind, row, x, more) {
    let def = ROBOTS[kind];
    if (rules.speed || rules.health) def = { ...def, speed: def.speed * (rules.speed || 1), health: def.health * (rules.health || 1), armor: def.armor * (rules.health || 1) };
    if (endless && g.wave > 1) {                  // in endless mode, robots get tougher every wave
      const more = 1 + ENDLESS.healthGrow * (g.wave - 1);
      def = { ...def, health: def.health * more, armor: def.armor * more };
    }
    const look = g.arena.mixed ? MIXED_LOOKS[Math.floor(Math.random() * MIXED_LOOKS.length)] : undefined;
    if (!g.seen.includes(kind)) { g.seen.push(kind); emit("newKind", kind); }
    const seenAs = look || g.arena.look;
    if (!g.seenLooks.includes(seenAs)) { g.seenLooks.push(seenAs); emit("newLook", seenAs); }
    g.robots.push({ kind, def, row, x, look, health: def.health, walk: Math.random() * 5, hurt: 0, punching: false, punchTimer: 0, slow: 0, pudding: 0, push: 0, stuck: 0, fall: 0,
      fires: !!g.arena.shoots, fireTimer: 1 + Math.random() * WALKER.every, firing: 0, ...more });
  }

  // It flies in, then repeats: move to other rows, hover, open the hatch and drop robots.
  function updateBoss(dt) {
    const b = g.boss, def = b.def;
    b.age += dt;
    b.hurt = Math.max(0, b.hurt - dt);
    b.sinceShot += dt;
    if (b.dying) {
      b.dying -= dt;
      b.popTimer -= dt;
      if (b.popTimer <= 0 && b.dying > 0.4 && def.kind !== "dragon" && def.kind !== "gaster") {
        b.popTimer = 0.22;
        g.blasts.push({ x: b.x + Math.random() * 1.3, row: b.y - 1 + Math.random(), age: 0 });
        emit("explode", b);
      }
      if (b.dying <= 0) {
        g.boss = null;
        emit("bossGone", b);
      }
      return;
    }
    if (b.x > BOSS_X) {
      b.x = Math.max(BOSS_X, b.x - 1.3 * dt);
      return;
    }

    if (def.kind === "star") return updateStarBoss(b, def, dt);
    if (def.kind === "spider") return updateSpiderBoss(b, def, dt);
    if (def.kind !== "factory") return updateMonsterBoss(b, def, dt);

    if (b.phase === "move") {
      const step = def.moveSpeed * dt, d = b.lane - b.y;
      b.y = Math.abs(d) <= step ? b.lane : b.y + Math.sign(d) * step;
      if (b.y !== b.lane) return;
      b.phase = "hover";
      b.timer = b.angry ? def.angryHatchAfter : def.hatchAfter;
    }
    b.timer -= dt;
    if (b.phase === "hover" && b.timer <= 0) {
      b.phase = "hatch";
      b.timer = 2.6;
      b.load = [...(b.angry ? def.angryRobots : def.robots)];
      emit("bossHatch", b);
    }
    if (b.phase === "hatch") {
      b.open = Math.min(1, (2.6 - b.timer) / 0.5, Math.max(0, b.timer / 0.4));
      if (b.load.length && b.timer < 2 - (2 - b.load.length) * 1) {
        addRobot(b.load.shift(), b.lane, b.x + 0.4, { fall: ROBOT_FALL, fromBoss: true });
        emit("bossDrop", b);
      }
      if (b.timer <= 0) {
        b.open = 0;
        b.phase = "move";
        const others = [1, 2, 3].filter((lane) => lane !== b.lane);
        b.lane = others[Math.floor(Math.random() * others.length)];
      }
    }

    // Lasers: one for each row it covers that has a shooter in it.
    b.shootTimer -= dt;
    if (b.shootTimer <= 0) {
      const rows = [b.y - 1, b.y].filter((row) => g.shooters.some((s) => s.row === row));
      if (!rows.length) { b.shootTimer = 0; return; }
      b.shootTimer = b.angry ? def.angryShootEvery : def.shootEvery;
      b.sinceShot = 0;
      for (const row of rows) g.bolts.push({ row, x: b.x - 0.3, age: 0 });
      emit("bossShoot", b);
    }
  }

  // The star boss: floats between rows, fires rows of stars, and dodges.
  function updateStarBoss(b, def, dt) {
    // Robots from the portals.
    if ((b.robotTimer -= dt) <= 0) {
      b.robotTimer = b.angry ? def.angryRobotEvery : def.robotEvery;
      b.robots++;
      addRobot(b.angry && b.robots % 2 ? "tough" : "basic", Math.floor(Math.random() * ROWS), COLS + 0.8, { fromBoss: true });
    }
    if (b.attack) return starAttack(b, def, dt);
    if (b.x < BOSS_X) b.x = Math.min(BOSS_X, b.x + 5 * dt);         // back from a dash

    b.dodgeTimer -= dt;
    // Dodge: when a shot or bullet is about to hit it, it zips to other rows.
    const danger = g.shots.some((s) => bossCovers(s.row) && s.x > b.x - 1.6) ||
      g.bullets.some((s) => Math.hypot(s.x - (b.x + 0.45), s.y - b.y) < 1.7);
    if (danger && b.dodgeTimer <= 0 && b.phase !== "dodge") {
      b.dodgeTimer = b.angry ? def.angryDodgeEvery : def.dodgeEvery;
      b.phase = "dodge";
      b.lane = b.lane === 1 ? 3 : b.lane === 3 ? 1 : Math.random() < 0.5 ? 1 : 3;
      emit("bossDodge", b);
    }
    const speed = b.phase === "dodge" ? def.dodgeSpeed : def.moveSpeed, step = speed * dt, d = b.lane - b.y;
    b.y = Math.abs(d) <= step ? b.lane : b.y + Math.sign(d) * step;
    if (b.y === b.lane && b.phase !== "hover") {
      b.phase = "hover";
      b.timer = def.moveEvery;
    }
    if (b.phase === "hover" && (b.timer -= dt) <= 0) {
      b.phase = "move";
      const others = [1, 2, 3].filter((lane) => lane !== b.lane);
      b.lane = others[Math.floor(Math.random() * others.length)];
    }

    // A row of stars at one shooter, one star after another.
    if (b.volley.length) {
      if ((b.volleyTimer -= dt) <= 0) {
        b.volleyTimer = 0.14;
        const s = b.volley.shift(), from = g.bossCenter(), dx = middle(s) - from.x, dy = s.row + 0.45 - from.y, long = Math.hypot(dx, dy);
        g.bolts.push({ star: true, target: s, x: from.x - 0.5, y: from.y, vx: dx / long * def.starSpeed, vy: dy / long * def.starSpeed, age: 0 });
        b.sinceShot = 0;
        emit("bossStar", b);
      }
      return;
    }
    // The next attack: never the same one twice in a row. It waits until it's still and back in place.
    if ((b.shootTimer -= dt) > 0) return;
    if (!g.shooters.length || b.phase !== "hover" || b.x < BOSS_X) { b.shootTimer = 0; return; }
    b.shootTimer = b.angry ? def.angryShootEvery : def.shootEvery;
    const choices = def.attacks.filter((a) => a !== b.last);
    const kind = b.last = choices[Math.floor(Math.random() * choices.length)];
    const pickShooter = () => g.shooters[Math.floor(Math.random() * g.shooters.length)];
    if (kind === "row") {
      b.volley = Array(def.stars).fill(pickShooter());
      b.volleyTimer = 0;
    } else if (kind === "rain") {
      const picked = [...g.shooters].sort(() => Math.random() - 0.5).slice(0, def.rainStars);
      for (const s of picked) g.marks.push({ row: s.row, col: s.col, t: 1.3 });
      emit("bossRain", b);
    } else {
      // These three warn first, and the boss stays still while it gets ready.
      const rows = [b.lane - 1, b.lane], busy = rows.filter((r) => g.shooters.some((s) => s.row === r));
      const row = (busy.length ? busy : rows)[Math.floor(Math.random() * (busy.length || 2))];
      b.attack = { kind, t: kind === "flash" ? 0.9 : 1.1, ready: kind === "flash" ? 0.9 : 1.1, row, stage: "warn", hit: [] };
      emit("bossCharge", b);
    }
  }

  // The giant spider: scuttles between rows, and takes turns with its 4 attacks.
  function updateSpiderBoss(b, def, dt) {
    if ((b.robotTimer -= dt) <= 0) {                // spiders from the tunnels
      b.robotTimer = b.angry ? def.angryRobotEvery : def.robotEvery;
      b.robots++;
      addRobot(b.angry && b.robots % 2 ? "tough" : "basic", Math.floor(Math.random() * ROWS), COLS + 0.8, { fromBoss: true });
    }
    const a = b.attack;
    if (a) {                                        // the stomp: legs up, then down
      if ((a.t -= dt) > 0) return;
      for (const s of g.shooters) if (bossCovers(s.row) && middle(s) > b.x - def.stompReach) hurtShooter(s, def.stompDamage);
      const m = g.bossCenter();
      g.rings.push({ x: m.x - 0.4, y: m.y + 0.3, size: def.stompReach, age: 0 });
      emit("bossStomp", b);
      b.attack = null;
      return;
    }
    const step = def.moveSpeed * dt, d = b.lane - b.y;
    b.y = Math.abs(d) <= step ? b.lane : b.y + Math.sign(d) * step;
    b.walk += dt * (b.y === b.lane ? 0.3 : 1);
    if (b.y === b.lane && b.phase !== "hover") {
      b.phase = "hover";
      b.timer = def.moveEvery;
    }
    if (b.phase === "hover" && (b.timer -= dt) <= 0) {
      b.phase = "move";
      const others = [1, 2, 3].filter((lane) => lane !== b.lane);
      b.lane = others[Math.floor(Math.random() * others.length)];
    }

    if ((b.shootTimer -= dt) > 0) return;
    if (!g.shooters.length || b.phase !== "hover") { b.shootTimer = 0; return; }
    b.shootTimer = b.angry ? def.angryShootEvery : def.shootEvery;
    b.sinceShot = 0;
    const choices = def.attacks.filter((k) => k !== b.last);
    const kind = b.last = choices[Math.floor(Math.random() * choices.length)];
    const pick = () => g.shooters[Math.floor(Math.random() * g.shooters.length)], m = g.bossCenter();
    if (kind === "web") {
      const s = pick(), dx = middle(s) - m.x, dy = s.row + 0.45 - m.y, long = Math.hypot(dx, dy);
      g.bolts.push({ star: true, stun: b.angry ? def.angryWebFor : def.webFor, look: "web", target: s, x: m.x - 0.6, y: m.y + 0.1, vx: dx / long * def.webSpeed, vy: dy / long * def.webSpeed, age: 0 });
      emit("bossWeb", b);
    } else if (kind === "eggs") {
      for (let i = 0; i < def.eggs; i++) {
        g.eggs.push({ row: b.lane - i, x: b.x - 0.3 - i * 0.4, t: def.hatchAfter, kind: b.angry && i ? "tough" : "basic" });
      }
      emit("bossEggs", b);
    } else if (kind === "stomp") {
      b.attack = { kind, t: 1, ready: 1 };
      emit("bossCharge", b);
    } else {
      const s = pick();
      g.globs.push({ row: s.row, col: s.col, fromX: m.x - 0.5, fromY: m.y, age: 0, time: def.gooTime });
      emit("bossGoo", b);
    }
  }

  // The bosses of Frostbite, Abyss and Gl1TcH. They move between rows (the Gl1TcH jumps instead),
  // robots keep coming, and they take turns with their 4 attacks.
  function updateMonsterBoss(b, def, dt) {
    if ((b.robotTimer -= dt) <= 0) {
      b.robotTimer = b.angry ? def.angryRobotEvery : def.robotEvery;
      b.robots++;
      addRobot(b.angry && b.robots % 2 ? "tough" : "basic", Math.floor(Math.random() * ROWS), COLS + 0.8, { fromBoss: true });
    }
    b.blink = Math.max(0, b.blink - dt);
    if (b.attack) {                                 // getting ready, then it hits
      if ((b.attack.t -= dt) > 0) return;
      monsterAttack(b, def, b.attack);
      b.attack = null;
      return;
    }
    if (def.teleport && b.y !== b.lane) {
      b.y = b.lane;
      b.blink = 0.4;
      emit(def.kind === "gaster" ? "gasterVanish" : "bossTeleport", b);
    }
    const step = def.moveSpeed * dt, d = b.lane - b.y;
    b.y = Math.abs(d) <= step ? b.lane : b.y + Math.sign(d) * step;
    b.walk += dt * (b.y === b.lane ? 0.3 : 1);
    if (b.y === b.lane && b.phase !== "hover") {
      b.phase = "hover";
      b.timer = def.moveEvery;
    }
    if (b.phase === "hover" && (b.timer -= dt) <= 0) {
      b.phase = "move";
      const others = [1, 2, 3].filter((lane) => lane !== b.lane);
      b.lane = others[Math.floor(Math.random() * others.length)];
    }

    // A row of pixels at one shooter, one after another.
    const m = g.bossCenter();
    if (b.volley.length) {
      if ((b.volleyTimer -= dt) <= 0) {
        b.volleyTimer = 0.12;
        const s = b.volley.shift(), dx = middle(s) - m.x, dy = s.row + 0.45 - m.y, long = Math.hypot(dx, dy);
        g.bolts.push({ star: true, look: b.volleyLook, damage: def.beamDamage, target: s, x: m.x - 0.5, y: m.y, vx: dx / long * def.beamSpeed, vy: dy / long * def.beamSpeed, age: 0 });
        b.sinceShot = 0;
        emit("bossPixel", b);
      }
      return;
    }

    if ((b.shootTimer -= dt) > 0) return;
    if (!g.shooters.length || b.phase !== "hover") { b.shootTimer = 0; return; }
    b.shootTimer = b.angry ? def.angryShootEvery : def.shootEvery;
    b.sinceShot = 0;
    const choices = def.attacks.length > 1 ? def.attacks.filter((k) => k !== b.last) : def.attacks;
    const kind = b.last = choices[Math.floor(Math.random() * choices.length)], how = ATTACKS[kind];
    // Shooters Gaster glitched get most of his attacks while they're glitched, and the others a bit.
    // (Not his glitching attacks themselves.)
    const any = (list) => list[Math.floor(Math.random() * list.length)], mix = (list) => [...list].sort(() => Math.random() - 0.5);
    const glitched = how.look === "void" ? [] : g.shooters.filter((s) => s.stun > 0 && s.stunLook === "void");
    const others = g.shooters.filter((s) => !glitched.includes(s));
    const pick = () => glitched.length && Math.random() < 0.75 ? any(glitched) : any(g.shooters);
    const some = (n) => [...mix(glitched), ...mix(others)].slice(0, n);
    if (how.does === "lob") {                       // flies in an arc and splashes
      const s = pick();
      g.globs.push({ row: s.row, col: s.col, fromX: m.x - 0.5, fromY: m.y - 0.3, age: 0, time: def.lobTime, damage: def.lobDamage, look: how.look });
      emit("bossLob", b);
    } else if (how.does === "rain") {               // things fall from the sky, with glowing marks first
      for (const s of some(how.count || def.rainCount)) g.marks.push({ row: s.row, col: s.col, t: 1.3, damage: def.rainDamage, look: how.look });
      emit("bossRain", b);
    } else if (how.does === "eggs") {               // new robots appear after a moment
      const copies = g.robots.filter((r) => onPlatform(r)).map((r) => r.kind);
      for (let i = 0; i < def.eggs; i++) {
        const robot = (kind === "copy" || how.copy) && copies.length ? copies[Math.floor(Math.random() * copies.length)] : b.angry && i ? "tough" : "basic";
        g.eggs.push({ row: b.lane - i, x: b.x - 0.3 - i * 0.4, t: def.hatchAfter, kind: robot, look: how.look });
      }
      emit(kind === "copy" || how.copy ? "bossCopy" : "bossBuild", b);
    } else if (how.does === "bubble") {             // traps one shooter
      const s = pick(), x = m.x - 0.6, y = m.y + 0.2, dx = middle(s) - x, dy = s.row + 0.45 - y, long = Math.hypot(dx, dy);
      g.bolts.push({ star: true, stun: b.angry ? def.angryBubbleFor : def.bubbleFor, look: how.look || "bubble", target: s, x, y, vx: dx / long * def.bubbleSpeed, vy: dy / long * def.bubbleSpeed, age: 0 });
      emit("bossBubble", b);
    } else if (how.does === "lag") {                // shooters anywhere freeze up
      for (const s of some(def.lagCount)) stun(s, b.angry ? def.angryStunFor : def.stunFor, how.look || "lag");
      if (how.look === "void") b.shootTimer = Math.min(b.shootTimer, GLITCH_FOLLOW_UP);    // attacks them quickly
      emit("bossLag", b);
    } else if (how.does === "swap") {               // two shooters trade places
      const [s1, s2] = some(2);
      if (s2) {
        [s1.row, s1.col, s2.row, s2.col] = [s2.row, s2.col, s1.row, s1.col];
        for (const s of [s1, s2]) g.rings.push({ x: s.col + 0.5, y: s.row + 0.5, size: 0.6, age: 0, color: "#ffffff" });
      }
      emit("bossSwap", b);
    } else if (how.does === "warp") {               // one shooter is sent to an empty square
      const s = pick(), empty = [];
      for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) if (!g.shooterAt(row, col)) empty.push([row, col]);
      if (empty.length) {
        g.rings.push({ x: s.col + 0.5, y: s.row + 0.5, size: 0.6, age: 0, color: "#ffffff" });
        [s.row, s.col] = empty[Math.floor(Math.random() * empty.length)];
        g.rings.push({ x: s.col + 0.5, y: s.row + 0.5, size: 0.6, age: 0, color: "#ffffff" });
      }
      emit("bossWarp", b);
    } else if (how.does === "drain") {              // takes energy away
      g.energy = Math.max(0, g.energy - how.amount);
      emit("bossDrain", b);
    } else if (how.does === "blackout") {           // the screen goes dark for a while
      emit("bossBlackout", b);
    } else if (how.does === "rush") {               // robots on the platform jump closer, but not past a shooter
      for (const r of g.robots) {
        if (!onPlatform(r) || r.x < 1) continue;
        let x = Math.max(0.6, r.x - 0.7);
        for (const s of g.shooters) if (s.row === r.row && s.col + 1 <= r.x && s.col + 1 > x) x = s.col + 1;
        if (x < r.x) { r.x = x; g.rings.push({ x: r.x, y: r.row + 0.5, size: 0.4, age: 0, color: "#ffffff" }); }
      }
      emit("bossRush", b);
    } else if (how.does === "beam") {
      b.volley = how.spread ? Array.from({ length: def.beamCount }, pick) : Array(def.beamCount).fill(pick());
      b.volleyLook = how.look;
      b.volleyTimer = 0;
    } else {
      // These warn first, and the boss stays still while it gets ready. The slam picks a row with shooters,
      // and the bite picks the shooter closest to the boss.
      const busy = [...new Set((glitched.length ? glitched : g.shooters).map((s) => s.row))];
      const closest = g.shooters.reduce((a, s) => !a || s.col > a.col ? s : a, null);
      const row = busy[Math.floor(Math.random() * busy.length)], others = [...Array(ROWS).keys()].filter((r) => r !== row);
      b.attack = { kind, t: 1.1, ready: 1.1, stage: "warn", row, target: closest, row2: how.rows === 2 ? others[Math.floor(Math.random() * others.length)] : undefined };
      emit("bossCharge", b);
      if (how.look === "skull") emit("gasterBlaster", b);     // the Gaster Blasters' sound starts as they show up
    }
  }

  function monsterAttack(b, def, a) {
    const m = g.bossCenter(), how = ATTACKS[a.kind];
    if (how.does === "stun") {                      // shooters in its rows can't shoot for a while
      for (const s of g.shooters) if (bossCovers(s.row)) stun(s, b.angry ? def.angryStunFor : def.stunFor, how.look);
      if (how.look === "void") b.shootTimer = Math.min(b.shootTimer, GLITCH_FOLLOW_UP);
      emit(how.look === "ink" ? "bossInk" : "bossFreeze", b);
    } else if (how.does === "ring") {               // hits every shooter close by
      const reach = how.reach || def.blastReach;
      g.rings.push({ x: m.x, y: m.y, size: reach, age: 0, color: how.look });
      for (const s of g.shooters) if (Math.hypot(middle(s) - m.x, s.row + 0.5 - m.y) < reach) hurtShooter(s, how.damage || def.blastDamage);
      emit("bossWhirl", b);
    } else if (how.does === "bite") {               // a huge bite that breaks a shooter (the Hopper can jump over it)
      const s = a.target;
      if (s && s.health > 0) {
        g.chomps.push({ row: s.row, col: s.col, age: 0 });
        hurtShooter(s, s.health);
      }
      emit("bossBite", b);
    } else if (how.does === "slam") {               // something long slams down a whole row
      for (const row of a.row2 === undefined ? [a.row] : [a.row, a.row2]) {
        if (how.lasts) { g.slams.push({ row, age: 0, to: 0, look: how.look, lasts: how.lasts, share: how.share, tick: 0 }); continue; }   // hurts over time
        g.slams.push({ row, age: 0, to: def.slamTo, look: how.look });
        for (const s of g.shooters) if (s.row === row && s.col >= def.slamTo) hurtShooter(s, def.slamDamage);
      }
      emit(how.look === "skull" ? "blasterFire" : "bossSlam", b);     // (the Gaster Blasters' sound is already playing)
    }
  }

  function starAttack(b, def, dt) {
    const a = b.attack, from = () => g.bossCenter();
    if (a.stage === "warn" && (a.t -= dt) > 0) return;
    if (a.kind === "flash") {                 // shooters in its rows can't shoot for a while
      for (const s of g.shooters) if (bossCovers(s.row)) stun(s, b.angry ? def.angryStunFor : def.stunFor, "dizzy");
      emit("bossFlash", b);
    } else if (a.kind === "blast") {          // a ring that hits every shooter close by
      const m = from();
      g.rings.push({ x: m.x, y: m.y, size: def.blastReach, age: 0 });
      for (const s of g.shooters) if (Math.hypot(middle(s) - m.x, s.row + 0.5 - m.y) < def.blastReach) hurtShooter(s, def.blastDamage);
      emit("bossBlast", b);
    } else if (a.kind === "dash") {           // rams along one row, then flies back
      if (a.stage === "warn") {
        a.stage = "go";
        b.y = a.row + 0.5;
        emit("bossDash", b);
      }
      b.x -= def.dashSpeed * dt;
      for (const s of g.shooters) {
        if (s.row === a.row && !a.hit.includes(s) && Math.abs(middle(s) - (b.x + 0.45)) < 0.55) {
          a.hit.push(s);
          hurtShooter(s, def.dashDamage);
        }
      }
      if (b.x + 0.45 > def.dashTo) return;
      b.phase = "move";                       // floats back to its rows
    }
    b.attack = null;
  }

  function updateBolts(dt) {
    for (const bolt of g.bolts) {
      bolt.age += dt;
      if (bolt.star) {                    // stars fly at their shooter, even if it's gone already
        bolt.x += bolt.vx * dt;
        bolt.y += bolt.vy * dt;
        const s = bolt.target;
        if (s.health > 0 && Math.hypot(bolt.x - middle(s), bolt.y - (s.row + 0.45)) < 0.3) {
          if (bolt.stun) {                // stuck in a web or a bubble: can't shoot for a while
            if (stun(s, bolt.stun, bolt.look)) emit(bolt.look === "web" ? "webbed" : "trapped", s);
          } else hurtShooter(s, bolt.damage || STAR_BOSS.starDamage);
          bolt.done = true;
        }
        if (bolt.y < -0.5 || bolt.y > ROWS + 0.5) bolt.done = true;
        continue;
      }
      bolt.x -= BOSS.boltSpeed * dt;
      const s = g.shooters.find((o) => o.row === bolt.row && o.health > 0 && Math.abs(bolt.x - middle(o)) < 0.3 && !(bolt.over || []).includes(o));
      if (s) {
        if (hurtShooter(s, bolt.damage || BOSS.boltDamage)) bolt.done = true;
        else (bolt.over ||= []).push(s);             // jumped over: it flies on
      }
    }
    g.bolts = g.bolts.filter((b) => !b.done && b.x > -0.2);
  }

  // Skips the robots and goes straight to the boss, with time and energy to get ready.
  g.skipToBoss = () => {
    g.spawns = [];
    g.beaten = g.totalRobots;
    g.energy = 2500;
    g.bossIn = 25;
  };

  g.update = (dt) => {
    if (g.state !== "playing") return;
    g.time += dt;

    while (g.spawns.length && g.spawns[0].at <= g.time) {
      const { kind, row, big } = g.spawns.shift();
      addRobot(kind, row, COLS + 0.8);
      if (big) emit("bigWave");
    }

    updateWeather(dt);
    if (!rules.noSky) skyTimer -= dt;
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
      shot.x += SHOT_SPEED * dt * (raining() ? RAIN_SLOW : 1);
      const r = g.robots.find((o) => o.row === shot.row && o.health > 0 && shot.x > o.x - 0.28 && shot.x < o.x + 0.45);
      if (r) {
        land(shot, r);
        shot.done = true;
      } else if (bossCovers(shot.row) && shot.x > g.boss.x - 0.2) {
        land(shot, g.boss);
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
    if (g.boss) updateBoss(dt);
    updateBolts(dt);
    updateBullets(dt);
    for (const m of g.marks) {
      if ((m.t -= dt) > 0) continue;
      const s = g.shooterAt(m.row, m.col);
      if (s) hurtShooter(s, m.damage || STAR_BOSS.rainDamage);
      g.blasts.push({ x: m.col + 0.5, row: m.row, size: 0.5, age: 0 });
      emit("starLand", m);
    }
    g.marks = g.marks.filter((m) => m.t > 0);
    for (const e of g.eggs) {
      if ((e.t -= dt) > 0) continue;
      addRobot(e.kind, e.row, e.x, { fromBoss: true });
      emit("hatch", e);
    }
    g.eggs = g.eggs.filter((e) => e.t > 0);
    for (const goo of g.globs) {
      if ((goo.age += dt) < goo.time) continue;
      for (const s of g.shooters) {
        if (Math.abs(s.row - goo.row) + Math.abs(s.col - goo.col) <= 1) hurtShooter(s, goo.damage || SPIDER_BOSS.gooDamage);
      }
      emit("gooSplat", goo);
    }
    g.globs = g.globs.filter((goo) => goo.age < goo.time);
    for (const r of g.rings) r.age += dt;
    g.rings = g.rings.filter((r) => r.age < 0.45);
    for (const s of g.slams) {
      s.age += dt;
      // A laser that lasts: every quarter second, every shooter in its row loses a bit, adding up to `share` of its full health.
      if (s.lasts && s.age <= s.lasts && (s.tick -= dt) <= 0) {
        s.tick += LASER_TICK;
        for (const sh of g.shooters) if (sh.row === s.row && sh.health > 0) hurtShooter(sh, SHOOTERS[sh.kind].health * s.share * LASER_TICK / s.lasts, false);
      }
    }
    g.slams = g.slams.filter((s) => s.age < (s.lasts || 0.3) + 0.2);
    for (const ch of g.chomps) ch.age += dt;
    g.chomps = g.chomps.filter((ch) => ch.age < 0.5);
    for (const z of g.zaps) z.age += dt;
    g.zaps = g.zaps.filter((z) => z.age < 0.3);
    for (const lob of g.lobs) {
      if ((lob.age += dt) < lob.time) continue;
      const t = lob.target;
      if (t.health > 0 && (t !== g.boss || !t.dying)) hitRobot(t, lob.damage, lob.row);
      g.blasts.push({ x: t.x, row: t.row ?? lob.row, size: 0.4, age: 0 });
      emit("coconutHit", lob);
    }
    g.lobs = g.lobs.filter((lob) => lob.age < lob.time);
    g.shooters = g.shooters.filter((s) => s.health > 0);
    if (g.aiming && !g.shooters.includes(g.aiming)) g.aiming = null;

    if (g.state !== "playing") return;
    if (endless) return updateEndless(dt);
    if (g.spawns.length || g.robots.length || g.boss) return;
    if (g.bossIn > 0) {
      if (!g.bossWarned) { g.bossWarned = true; emit("bossWarning"); }
      g.bossIn -= dt;
      if (g.bossIn <= 0) {
        bringBoss(g.arena.boss);
      }
    } else {
      g.state = "won";
      emit("won");
    }
  };

  // Weather comes and goes in some arenas (see WEATHER). It fades in and out over a second.
  const raining = () => g.weather.on && g.weather.kind === "rain";
  function updateWeather(dt) {
    const w = g.weather, kind = WEATHER[g.arena.look];
    if (kind !== w.kind) { w.kind = kind; w.on = false; w.timer = WEATHER_TIME.first; }
    if (kind && (w.timer -= dt) <= 0) {
      w.on = !w.on;
      w.timer = w.on ? WEATHER_TIME.lasts : WEATHER_TIME.gap;
      emit(w.on ? "weatherStart" : "weatherStop", kind);
    }
    w.level = Math.max(0, Math.min(1, w.level + (w.on ? dt : -dt)));
  }

  function bringBoss(def) {
        g.boss = {
          def, health: def.health, x: COLS + 3, y: 2, lane: 2, phase: "move", timer: 0, shootTimer: 2, sinceShot: 9,
          open: 0, load: [], angry: false, walk: 0, volley: [], volleyTimer: 0, dodgeTimer: 0, robotTimer: 4, robots: 0, blink: 0, dying: 0, popTimer: 0, hurt: 0, age: 0
        };
        emit("bossArrives", g.boss);
  }

  // Endless mode: waves keep coming and get bigger. Every 5th wave is a boss instead, from the
  // next arena, and after each boss the place changes to that arena's look.
  let waveTimer = ENDLESS.firstWave, bossNumber = 0, bossOn = false;
  function updateEndless(dt) {
    if (g.boss) return;
    if (bossOn) {                                 // the boss is beaten
      bossOn = false;
      g.arena = { ...g.arena, look: g.bossLook };
      waveTimer = ENDLESS.afterBoss;
    }
    if (g.bossIn > 0) {
      // The warning, then the boss comes when the robots are beaten (or after a while anyway).
      g.bossWait -= dt;
      if ((g.bossIn -= dt) > 0 || (g.robots.length && g.bossWait > 0)) { g.bossIn = Math.max(g.bossIn, 0.01); return; }
      g.bossIn = 0;
      const arena = options.bosses[bossNumber % options.bosses.length], round = Math.floor(bossNumber / options.bosses.length);
      bossNumber++;
      bossOn = true;
      g.bossLook = arena.look;
      // Each time all the bosses have come, they come back stronger.
      bringBoss({ ...arena.boss, health: Math.round(arena.boss.health * (1 + ENDLESS.bossGrow * round)) });
      return;
    }
    const clear = !g.spawns.length && !g.robots.length;
    if (clear && g.wave > 0) waveTimer = Math.min(waveTimer, ENDLESS.breather);      // no robots left: the next wave comes soon
    if ((waveTimer -= dt) > 0) return;
    g.wave++;
    emit("wave", g.wave);
    if (g.wave % ENDLESS.bossEvery === 0) {
      g.bossIn = ENDLESS.bossWarning;
      g.bossWait = ENDLESS.bossWait;
      emit("bossWarning");
      return;
    }
    const n = g.wave - Math.floor(g.wave / ENDLESS.bossEvery);         // how many robot waves there have been
    const toughs = Math.max(0, Math.floor((n - ENDLESS.toughsFrom + 1) * ENDLESS.toughsPerWave)), basics = ENDLESS.basics + Math.floor(n * ENDLESS.basicsPerWave);
    // The newer robots come in too: a third of the basics from wave 3, and 1 in 4 toughs is a Big Bot from wave 8.
    const unlocked = ["zoomer", "jumper"].filter((k) => g.wave > SPECIALS[k]);
    const kinds = [...Array(basics).fill("basic").map((k, i) => unlocked.length && i % 3 === 2 ? unlocked[(i + g.wave) % unlocked.length] : k),
      ...Array(toughs).fill("tough").map((k, i) => g.wave >= 8 && i % 4 === 3 ? "bigbot" : k)].sort(() => Math.random() - 0.5);
    let lastRow = -1;
    kinds.forEach((kind, i) => {
      let row;
      do row = Math.floor(Math.random() * ROWS); while (row === lastRow);
      lastRow = row;
      g.spawns.push({ at: g.time + i * ENDLESS.gap, kind, row });
    });
    g.totalRobots += kinds.length;
    waveTimer = ENDLESS.waveEvery + kinds.length * ENDLESS.gap;
  }

  return g;
}
