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
  blaster: {
    damage: 22, critical: 2,           // hitting a robot's head does double damage
    every: 0.11, magazine: 30, reload: 1.5,
    range: 260, spread: 0.012, aimSpread: 0.002
  },
  robots: {
    // A walking robot with a blaster arm.
    walker: { health: 130, speed: 3.6, range: 24, sight: 80, shootEvery: 1.5, boltDamage: 8, boltSpeed: 34, radius: 0.9, score: 100 },
    // A flying drone: weaker, but faster.
    drone:  { health: 60,  speed: 6.5, range: 28, sight: 90, shootEvery: 1.1, boltDamage: 5, boltSpeed: 40, radius: 0.7, score: 75, hover: 3.2 }
  },
  waves: {
    first: 3, more: 2,                 // wave 1 has 3 robots, then 2 more each wave
    dronesFrom: 2,                     // drones come from wave 2
    gap: 5,                            // seconds between waves
    near: 55, far: 85                  // how far from the player robots appear
  },
  drops: { chance: 0.35, amount: 25, lasts: 25 }   // robots sometimes drop health or shield
};
