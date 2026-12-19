// All the numbers that decide how the game plays. Change them here.
// Distances are in meters, times in seconds.

const CFG = {
  world: {
    size: 900,          // the planet's ground is this wide
    segments: 220,      // how detailed the ground is
    edge: 360,          // the player can't go further than this from the middle
    rocks: 260, crystals: 60, plants: 170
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
    nova:    { name: "Nova Launcher",   color: 0xff4a6a, damage: 120, critical: 1,   every: 1.1,   magazine: 3,  reload: 2.6, range: 300, spread: 0.004, aimSpread: 0.001, auto: false, rocket: { speed: 45, radius: 5.5 } }
  },
  slots: 3,                            // how many guns you can carry (keys 1, 2, 3 or the mouse wheel)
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
    boss:   { name: "ROBOT DREADNOUGHT", health: 3000, more: 1500, speed: 11, hover: 24, orbit: 36, sight: 9999, range: 9999,
              shootEvery: 2.6, angryEvery: 1.6, boltDamage: 9, boltSpeed: 36, radius: 5.5, centerY: 0, score: 2500 },
    drone:  { health: 60,  speed: 6.5, range: 28, sight: 90, shootEvery: 1.1, boltDamage: 5, boltSpeed: 40, radius: 0.7, score: 75, hover: 3.2 }
  },
  waves: {
    first: 3, more: 2,                 // wave 1 has 3 robots, then 2 more each wave
    dronesFrom: 2,                     // drones come from wave 2
    bossEvery: 5,                      // the boss ship comes every 5th wave
    gap: 5,                            // seconds between waves
    near: 55, far: 85                  // how far from the player robots appear
  },
  drops: { chance: 0.35, amount: 25, lasts: 25,     // robots sometimes drop health or shield
           gunChance: 0.3, gunLasts: 45, pickupRange: 2.6 }   // and sometimes a gun
};
