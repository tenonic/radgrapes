// Every gun in the game: how it shoots and how its model looks.
//
// Shooting:
//   damage    damage per shot (per pellet for shotguns)
//   interval  seconds between shots while the mouse is held
//   mag       shots per magazine
//   reload    seconds to reload
//   speed     how fast the shot flies (meters per second)
//   range     how far the shot flies before fading
//   spread    how inaccurate it is (0 = perfectly straight)
//   pellets   shots fired at once
//   kind      "bolt" (glowing bullet), "flame", "orb" (exploding energy ball), "rocket"
//             or "laser" (long glowing beam, only the UFO boss uses it)
//   splash    explosion radius for orbs and rockets
//   sound     which shot sound to play (see sounds.js)
//   keepAway  how far robots holding this gun like to stay from the player
// Model (see gunModels.js): sizes in meters, colors, and one extra part.

export const GUNS = {
  pistol: {
    name: "Classic Pistol",
    damage: 20, interval: 0.28, mag: 12, reload: 1.0,
    speed: 70, range: 80, spread: 0.008, pellets: 1, kind: "bolt", color: 0xffe066,
    sound: "pistol", keepAway: 9,
    model: { len: 0.26, h: 0.09, w: 0.05, color: 0x5a6270, accent: 0xffe066, barrelLen: 0.06, barrelR: 0.015, extra: "none" }
  },
  burner: {
    name: "Badlands Burner",
    damage: 6, interval: 0.06, mag: 60, reload: 2.0,
    speed: 16, range: 9, spread: 0.1, pellets: 1, kind: "flame", color: 0xff8a1a,
    sound: "flame", keepAway: 4,
    model: { len: 0.55, h: 0.13, w: 0.1, color: 0x8a5a2b, accent: 0xff7a1a, barrelLen: 0.2, barrelR: 0.04, extra: "tank" }
  },
  obsidian: {
    name: "Obsidian Sniper",
    damage: 90, interval: 1.2, mag: 5, reload: 2.2,
    speed: 160, range: 150, spread: 0, pellets: 1, kind: "bolt", color: 0xb388ff,
    sound: "sniper", keepAway: 15,
    model: { len: 0.9, h: 0.09, w: 0.06, color: 0x1b1b24, accent: 0xb388ff, barrelLen: 0.45, barrelR: 0.015, extra: "scope" }
  },
  pulse: {
    name: "Pulse Eraser",
    damage: 14, interval: 0.1, mag: 30, reload: 1.6,
    speed: 80, range: 80, spread: 0.02, pellets: 1, kind: "bolt", color: 0x33e1ff,
    sound: "laser", keepAway: 10,
    model: { len: 0.6, h: 0.12, w: 0.08, color: 0xe8eef5, accent: 0x33e1ff, barrelLen: 0.15, barrelR: 0.03, extra: "fins" }
  },
  trench: {
    name: "Trench Sweeper",
    damage: 12, interval: 0.8, mag: 6, reload: 2.0,
    speed: 60, range: 30, spread: 0.09, pellets: 8, kind: "bolt", color: 0xffcc66,
    sound: "shotgun", keepAway: 6,
    model: { len: 0.65, h: 0.11, w: 0.07, color: 0x6b4a2f, accent: 0xffcc66, barrelLen: 0.3, barrelR: 0.03, extra: "pump" }
  },
  despair: {
    name: "Bringer of Despair",
    damage: 12, interval: 0.06, mag: 100, reload: 3.5,
    speed: 75, range: 80, spread: 0.05, pellets: 1, kind: "bolt", color: 0xff3366,
    sound: "heavy", keepAway: 11,
    model: { len: 0.8, h: 0.18, w: 0.14, color: 0x2a1a33, accent: 0xff3366, barrelLen: 0.35, barrelR: 0.06, extra: "drum" }
  },
  scrapper: {
    name: "Scrapper",
    damage: 16, interval: 0.22, mag: 15, reload: 1.3,
    speed: 65, range: 70, spread: 0.04, pellets: 1, kind: "bolt", color: 0x99cc33,
    sound: "pistol", keepAway: 8,
    model: { len: 0.4, h: 0.1, w: 0.07, color: 0x7a6a55, accent: 0x99cc33, barrelLen: 0.15, barrelR: 0.02, extra: "scrap" }
  },
  flux: {
    name: "Flux Cannon",
    damage: 70, interval: 1.0, mag: 4, reload: 2.5,
    speed: 25, range: 60, spread: 0, pellets: 1, kind: "orb", splash: 3, color: 0x66ff99,
    sound: "cannon", keepAway: 12,
    model: { len: 0.7, h: 0.16, w: 0.13, color: 0x2f4f4f, accent: 0x66ff99, barrelLen: 0.2, barrelR: 0.07, extra: "core" }
  },
  widow: {
    name: "Widowmaker",
    damage: 35, interval: 0.25, mag: 20, reload: 1.8,
    speed: 120, range: 100, spread: 0.01, pellets: 1, kind: "bolt", color: 0xff4040,
    sound: "rifle", keepAway: 12,
    model: { len: 0.75, h: 0.1, w: 0.06, color: 0x3a3a3a, accent: 0xff4040, barrelLen: 0.3, barrelR: 0.018, extra: "stock" }
  },
  velvet: {
    name: "Velvet Mercy",
    damage: 9, interval: 0.05, mag: 40, reload: 1.4,
    speed: 75, range: 60, spread: 0.03, pellets: 1, kind: "bolt", color: 0xff77cc,
    sound: "smg", keepAway: 7,
    model: { len: 0.38, h: 0.1, w: 0.06, color: 0x4a2340, accent: 0xff77cc, barrelLen: 0.12, barrelR: 0.02, extra: "mag" }
  },
  sky: {
    name: "Skybreaker",
    damage: 100, interval: 1.4, mag: 3, reload: 2.8,
    speed: 30, range: 70, spread: 0, pellets: 1, kind: "rocket", splash: 4, color: 0xffffff,
    sound: "cannon", keepAway: 13,
    model: { len: 0.9, h: 0.16, w: 0.16, color: 0x5c6b4a, accent: 0xffffff, barrelLen: 0.02, barrelR: 0.08, extra: "tube" }
  }
};

// The boss doesn't carry a gun: it breathes fire. Its flames work like shots.
export const BOSS_FLAME = {
  damage: 2, speed: 15, range: 13, spread: 0.14, pellets: 1, kind: "flame", color: 0xff6a00
};

// The UFO boss (level 5) shoots quick volleys of laser beams from under its saucer.
export const UFO_LASER = {
  damage: 6, speed: 26, range: 60, spread: 0.035, pellets: 1, kind: "laser", color: 0x39ff6a
};
