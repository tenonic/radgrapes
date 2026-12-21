// All the numbers that decide how the game plays. Change them here.
// Distances are in meters, times in seconds.

const CFG = {
  world: {
    size: 900,          // the planet's ground is this wide
    segments: 220,      // how detailed the ground is
    edge: 360,          // the player can't go further than this from the middle
    rocks: 260, crystals: 60, plants: 170
  },
  // The planets you can explore (pick one in the main menu). Colors are normal screen colors.
  maps: {
    kessara: {
      name: "Kessara-9", about: "Red desert, dust and a ringed giant planet",
      seed: 7, offset: 10, hills: 46, ridges: 7, lake: null,
      sky: { horizon: [0.86, 0.52, 0.34], mid: [0.42, 0.30, 0.42], top: [0.07, 0.07, 0.20], glow: [1.0, 0.75, 0.5] },
      sunDir: [-0.45, 0.42, -0.78], sun: 0xffe2c0, sunPower: 2.6, hemiSky: 0xf0c8a8, hemiGround: 0x4a2c22, fog: 0xc98f6a, fogDensity: 0.0026,
      sand: 0xc07a4e, dust: 0xd9a074, rock: 0x5e4036, grain: [1, 0.97, 0.94], rockColor: 0xd8b8a8, rockTint: [1.05, 0.86, 0.76],
      crystals: [0x4ff2e6, 0xb46bff, 0x7dffb0], crystalCount: 60, crystalSize: 1, stalk: 0x3d5a3a, bulbs: [0xff6ad5, 0xffb347, 0x6affd2],
      giant: { bands: [150, 110, 90], shade: [90, 70, 60], ring: true }, moons: [[-900, 300, -700, 28, 0xcfc8c0], [-300, 650, -1200, 16, 0xb8c8d8]],
      snow: false, aurora: false, enemyWord: "ROBOTS",
      bosses: { normal: "boss", 10: "tree", 20: "tree" }       // which boss comes on boss waves (the Elder Tree on waves 10 and 20)
    },
    glacius: {
      name: "Glacius-7", about: "Frozen hills, ice spires, snow and an aurora",
      seed: 21, offset: 77, hills: 58, ridges: 12, lake: -4,
      sky: { horizon: [0.74, 0.84, 0.93], mid: [0.42, 0.58, 0.82], top: [0.05, 0.10, 0.28], glow: [0.85, 0.92, 1.0] },
      sunDir: [0.55, 0.3, -0.75], sun: 0xe8f2ff, sunPower: 2.2, hemiSky: 0xd8ecff, hemiGround: 0x3a4a62, fog: 0xb4c8dc, fogDensity: 0.003,
      sand: 0xdfe8f2, dust: 0xf4f8ff, rock: 0x4a586c, grain: [0.96, 0.98, 1], rockColor: 0xb8c8dc, rockTint: [0.8, 0.9, 1.05],
      crystals: [0x7fe0ff, 0xa8f0ff, 0x6aa8ff], crystalCount: 110, crystalSize: 2.2, stalk: 0x2c4a5a, bulbs: [0x8affff, 0xc8a8ff, 0x6affd2],
      giant: { bands: [120, 150, 190], shade: [70, 80, 60], ring: false }, moons: [[900, 380, -900, 40, 0xe6eef8], [-700, 520, -1100, 20, 0xc8d4e8]],
      snow: true, aurora: true,
      enemies: { walker: "alien", drone: "ufo" }, enemyWord: "ALIENS",    // aliens instead of robots here
      bosses: { normal: "behemoth", tens: "station" }         // the Frost Behemoth on wave 5, 15...; the Mega Station on wave 10, 20...
    }
  },
  player: {
    walk: 7, sprint: 11, jump: 8.5, gravity: 24,
    health: 100, shield: 100, startShield: 50,
    radius: 0.45
  },
  camera: {
    distance: 4.4, height: 1.65, side: 0.9, fov: 72,
    aimDistance: 2.4, aimFov: 48,      // aiming (right mouse button) zooms in
    sensitivity: 0.0022
  },
  // The guns. You start with the Pulse Rifle; robots sometimes drop the others (press P to pick up).
  // damage is per shot (per pellet for the Scatter Blaster). Head hits do `critical` times the damage.
  guns: {
    pulse:   { name: "Pulse Rifle",     color: 0x5ff2ff, damage: 22,  critical: 2,   every: 0.11,  magazine: 30, reload: 1.5, range: 260, spread: 0.012, aimSpread: 0.002, auto: true },
    storm:   { name: "Storm SMG",       color: 0xb56bff, damage: 13,  critical: 1.8, every: 0.06,  magazine: 40, reload: 1.3, range: 140, spread: 0.028, aimSpread: 0.014, auto: true },
    scatter: { name: "Scatter Blaster", color: 0xff9a3a, damage: 12,  critical: 1.5, every: 0.85,  magazine: 6,  reload: 2.0, range: 55,  spread: 0.075, aimSpread: 0.055, auto: false, pellets: 9 },
    rail:    { name: "Rail Lance",      color: 0x7dff6a, damage: 105, critical: 2.5, every: 1.2,   magazine: 4,  reload: 2.2, range: 400, spread: 0.03,  aimSpread: 0,     auto: false, aimFov: 22 },
    // Shop-only guns (robots never drop these).
    ion:     { name: "Ion Repeater",    color: 0x4dffd2, damage: 9,   critical: 1.8, every: 0.05,  magazine: 90, reload: 3.0, range: 180, spread: 0.03,  aimSpread: 0.016, auto: true },
    arc:     { name: "Arc Chainer",     color: 0x9ec8ff, damage: 34,  critical: 1.6, every: 0.32,  magazine: 12, reload: 2.0, range: 90,  spread: 0.01,  aimSpread: 0.004, auto: true, chain: { jumps: 3, reach: 14, keep: 0.75 } },
    nova:    { name: "Nova Launcher",   color: 0xff4a6a, damage: 120, critical: 1,   every: 1.1,   magazine: 3,  reload: 2.6, range: 300, spread: 0.004, aimSpread: 0.001, auto: false, rocket: { speed: 45, radius: 5.5 } }
  },
  slots: 3,

  // The shop. Coins come from breaking robots (and are saved). Prices are in coins.
  coins: { walker: 20, drone: 15, alien: 20, ufo: 15, boss: 400 },
  shopGuns: { storm: 150, scatter: 250, rail: 400, ion: 550, nova: 650, arc: 900 },   // bought guns can go in your starting 3
  // Skins: colors for the suit cloth, armor plates, trim, visor and lights.
  skins: {
    classic:  { name: "Classic Ranger",  price: 0,    cloth: 0xffffff, armor: 0xdedbd3, trim: 0x1d78aa, visor: 0xc8963a, glow: 0x5ff2ff, rubber: 0x24262b },
    crimson:  { name: "Crimson Comet",   price: 200,  cloth: 0xe0d4d0, armor: 0xb3241c, trim: 0x2a2a2e, visor: 0xd9d9d9, glow: 0xff5a3a, rubber: 0x1c1c1f },
    arctic:   { name: "Arctic Scout",    price: 300,  cloth: 0xf4f8ff, armor: 0xffffff, trim: 0x7fc8ff, visor: 0x8fd8ff, glow: 0xbff0ff, rubber: 0x8a96a8 },
    jungle:   { name: "Jungle Stalker",  price: 450,  cloth: 0xffffff, armor: 0x4f5e34, trim: 0x2c3320, visor: 0x9a7a3a, glow: 0x9dff5a, rubber: 0x2a2418, camo: true },
    midnight: { name: "Midnight Shade",  price: 600,  cloth: 0x50535c, armor: 0x23262d, trim: 0x6a3cff, visor: 0x101014, glow: 0x9a6aff, rubber: 0x141418 },
    neon:     { name: "Neon Ghost",      price: 900,  cloth: 0x3a3d44, armor: 0x15171c, trim: 0x00ffd0, visor: 0x00ffd0, glow: 0x00ffd0, rubber: 0x0d0e10, shine: true },
    gold:     { name: "Golden Legend",   price: 1500, cloth: 0xf2e2b8, armor: 0xe0b040, trim: 0xffffff, visor: 0x202020, glow: 0xffe27a, rubber: 0x3a2a10, metal: true }
  },
                            // how many guns you can carry (keys 1, 2, 3 or the mouse wheel)
  // The spaceship. Press E near it to get in or out.
  ship: {
    speed: 34, boost: 62, climb: 16,   // flying speed, with Shift, and going up/down (Space / C)
    health: 400, respawn: 25,          // when it breaks, a new one is ready at the landing pad after this many seconds
    damage: 30, critical: 1.5, every: 0.1, range: 320, spread: 0.008, color: 0xffb13a,   // its two lasers
    minHeight: 2.5, maxHeight: 150, enterRange: 6, radius: 3, landHeight: 1.45,
    camDistance: 13, aimDistance: 8.5, aimFov: 50
  },
  robots: {
    // A walking robot with a blaster arm.
    walker: { health: 130, speed: 3.6, range: 24, sight: 80, shootEvery: 1.5, boltDamage: 8, boltSpeed: 34, radius: 0.9, score: 100 },
    // A flying drone: weaker, but faster.
    // The boss ship: comes every 5th wave, flies around you and fires many lasers at once.
    boss:   { name: "ROBOT DREADNOUGHT", boss: true, health: 3000, more: 1500, speed: 11, hover: 24, orbit: 36, sight: 9999, range: 9999,
              shootEvery: 2.6, angryEvery: 1.6, boltDamage: 9, boltSpeed: 36, radius: 5.5, centerY: 0, score: 2500 },
    // The wave 20 boss is a giant flying tree that shoots mini trees.
    tree:   { name: "THE ELDER TREE", boss: true, coinBonus: 3, health: 16000, more: 0, speed: 8, hover: 20, orbit: 34, sight: 9999, range: 9999,
              shootEvery: 2.4, angryEvery: 1.5, boltDamage: 14, boltSpeed: 26, radius: 8, centerY: 6, score: 6000 },
    // Glacius-7's bosses.
    // A giant alien creature with wings and ice spikes. It shoots ice shards. Its glowing eyes are its weak spot.
    behemoth: { name: "THE FROST BEHEMOTH", boss: true, alien: true, health: 3500, more: 1200, speed: 10, hover: 18, orbit: 32, sight: 9999, range: 9999,
                shootEvery: 2.4, angryEvery: 1.5, boltDamage: 9, boltSpeed: 34, radius: 6, centerY: 0, score: 3000 },
    // A moon-sized battle station: giant sweeping laser beams from its dish, turrets, and aliens in UFOs from its hangar. Its reactor underneath is its weak spot.
    station:  { name: "THE MEGA STATION", boss: true, huge: true, health: 9000, more: 3000, speed: 8, hover: 72, orbit: 78, sight: 9999, range: 9999,
                shootEvery: 3.2, angryEvery: 2.2, boltDamage: 8, boltSpeed: 50, radius: 28, centerY: 0, score: 5000,
                beam: { damage: 30, width: 2.4, charge: 1.4, lasts: 2.2, sweep: 7 }, ufos: 3, maxUfos: 6, coinBonus: 2 },
    // Glacius-7's aliens: the same speed and aim as the robots, just a different look (and blue shots).
    alien:  { health: 130, speed: 3.6, range: 24, sight: 80, shootEvery: 1.5, boltDamage: 8, boltSpeed: 34, radius: 0.9, score: 100, alien: true, centerY: 1.4 },
    // An alien flying a UFO (like the drone).
    ufo:    { health: 60, speed: 6.5, range: 28, sight: 90, shootEvery: 1.1, boltDamage: 5, boltSpeed: 40, radius: 1.2, score: 75, hover: 3.2, alien: true, centerY: 0 },
    drone:  { health: 60,  speed: 6.5, range: 28, sight: 90, shootEvery: 1.1, boltDamage: 5, boltSpeed: 40, radius: 0.7, score: 75, hover: 3.2 }
  },
  waves: {
    first: 3, more: 1, most: 10,       // wave 1 has 3 robots, then 1 more each wave, but never more than 10
    dronesFrom: 2,                     // drones come from wave 2
    bossEvery: 5,                      // the boss ship comes every 5th wave
                                       // (which boss it is depends on the planet: see `bosses` in maps)
    gap: 5,                            // seconds between waves
    near: 55, far: 85                  // how far from the player robots appear
  },
  drops: { chance: 0.35, amount: 25, lasts: 25,     // robots sometimes drop health or shield
           gunChance: 0.3, gunLasts: 45, pickupRange: 2.6 }   // and sometimes a gun
};
