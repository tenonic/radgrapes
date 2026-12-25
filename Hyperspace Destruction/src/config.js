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
    },
    // Optional extras a planet can have: lakeType ("ice", "water", "acid" or "lava": lava burns you),
    // particles (ash, pollen, fireflies... speed > 0 falls, < 0 rises), gravity (1 = normal), plants, plantSize, giant.size.
    pyros: {
      name: "Pyros-3", about: "Black volcanic rock, lava lakes and falling ash",
      seed: 33, offset: 140, hills: 60, ridges: 16, lake: -3, lakeType: "lava",
      sky: { horizon: [0.55, 0.22, 0.12], mid: [0.25, 0.10, 0.10], top: [0.05, 0.03, 0.05], glow: [1.0, 0.5, 0.25] },
      sunDir: [0.3, 0.35, -0.85], sun: 0xffb080, sunPower: 2.2, hemiSky: 0xff9a70, hemiGround: 0x401810, fog: 0x5a2a1e, fogDensity: 0.0035,
      sand: 0x3a3330, dust: 0x5a4a44, rock: 0x1e1a1a, grain: [1, 0.95, 0.92], rockColor: 0x6a5a58, rockTint: [0.7, 0.62, 0.6],
      crystals: [0xff6a1a, 0xffb02a, 0xff3a2a], crystalCount: 70, crystalSize: 1.3, stalk: 0x2a1a14, bulbs: [0xff7a2a, 0xffd04a, 0xff4a2a], plants: 50,
      giant: { bands: [190, 90, 50], shade: [60, 40, 30], ring: false }, moons: [[-800, 350, -900, 30, 0x8a6a60]],
      particles: { color: 0x9a8a84, size: 0.1, speed: 1.0, count: 2000 },          // falling ash
      enemies: { walker: "magma", drone: "ember" }, enemyWord: "ROBOTS", bosses: { normal: "titan", tens: "leviathan" }
    },
    verdania: {
      name: "Verdania", about: "Jungle hills, giant glowing plants and warm lakes",
      seed: 45, offset: 210, hills: 40, ridges: 6, lake: -3, lakeType: "water",
      sky: { horizon: [0.70, 0.85, 0.80], mid: [0.38, 0.62, 0.78], top: [0.10, 0.25, 0.50], glow: [1.0, 0.95, 0.8] },
      sunDir: [-0.3, 0.6, -0.7], sun: 0xfff4d8, sunPower: 2.6, hemiSky: 0xcfeedd, hemiGround: 0x2a3a1a, fog: 0x9ec8b0, fogDensity: 0.004,
      sand: 0x4f7a32, dust: 0x6e8f3a, rock: 0x4a4a3a, grain: [0.95, 1, 0.9], rockColor: 0x8a9478, rockTint: [0.85, 0.95, 0.8],
      crystals: [0x7dffb0, 0xd0ff6a, 0x6affea], crystalCount: 30, crystalSize: 1, stalk: 0x2f5a22, bulbs: [0xff6ad5, 0xffe04a, 0x6affd2], plants: 520, plantSize: 2.2,
      giant: { bands: [120, 170, 210], shade: [50, 40, 40], ring: true }, moons: [[900, 420, -800, 22, 0xe8e0d0]],
      particles: { color: 0xd8ff7a, size: 0.09, speed: -0.3, count: 600, glow: true },   // floating pollen
      enemies: { walker: "vinebot", drone: "beetle" }, enemyWord: "ROBOTS", bosses: { normal: "hive", tens: "bloom" }
    },
    nyx: {
      name: "Nyx-4", about: "Endless night, glowing crystals and fireflies",
      seed: 58, offset: 300, hills: 50, ridges: 10, lake: null,
      sky: { horizon: [0.12, 0.10, 0.26], mid: [0.05, 0.04, 0.14], top: [0.01, 0.01, 0.04], glow: [0.6, 0.7, 1.0] },
      sunDir: [-0.5, 0.45, -0.7], sun: 0xa8b8ff, sunPower: 1.3, hemiSky: 0x8080c8, hemiGround: 0x1a1428, fog: 0x1a1830, fogDensity: 0.004,
      sand: 0x4a4466, dust: 0x5a5478, rock: 0x24202e, grain: [0.95, 0.95, 1], rockColor: 0x7a74a0, rockTint: [0.8, 0.8, 1],
      crystals: [0xb46bff, 0x4ff2e6, 0xff6ad5], crystalCount: 200, crystalSize: 1.6, stalk: 0x2a2a4a, bulbs: [0x6affd2, 0xb46bff, 0x4ff2e6], plants: 300,
      giant: { bands: [110, 100, 170], shade: [40, 40, 60], ring: true }, moons: [[-600, 500, -900, 45, 0xe8e8ff], [500, 300, -1000, 18, 0xd8c8ff]],
      particles: { color: 0xd8ff6a, size: 0.16, speed: -0.15, count: 700, glow: true },  // fireflies
      enemies: { walker: "shade", drone: "moth" }, enemyWord: "ALIENS", bosses: { normal: "wraith", tens: "eclipse" }
    },
    toxica: {
      name: "Toxica", about: "Poison swamps, green fog and acid pools",
      seed: 64, offset: 380, hills: 34, ridges: 5, lake: -2.5, lakeType: "acid",
      sky: { horizon: [0.62, 0.70, 0.35], mid: [0.35, 0.45, 0.25], top: [0.10, 0.14, 0.10], glow: [0.9, 1.0, 0.6] },
      sunDir: [0.4, 0.5, -0.75], sun: 0xe8ffb0, sunPower: 2.0, hemiSky: 0xc8e0a0, hemiGround: 0x2a3018, fog: 0x8a9a50, fogDensity: 0.0055,
      sand: 0x55503a, dust: 0x6a6a40, rock: 0x2e2c22, grain: [1, 1, 0.9], rockColor: 0x8a8a6a, rockTint: [0.9, 0.95, 0.75],
      crystals: [0x9aff3a, 0xd8ff4a, 0x4aff8a], crystalCount: 60, crystalSize: 1.2, stalk: 0x3a4a1a, bulbs: [0xb0ff3a, 0xffe04a, 0x6affa0], plants: 260, plantSize: 1.4,
      giant: { bands: [200, 190, 120], shade: [50, 50, 30], ring: false }, moons: [[700, 380, -1000, 26, 0xc8d0a8]],
      particles: { color: 0xb8ff5a, size: 0.1, speed: -0.4, count: 900, glow: true },    // drifting spores
      enemies: { walker: "toxic", drone: "spore" }, enemyWord: "ALIENS", bosses: { normal: "hydra", tens: "blight" }
    },
    luminar: {
      name: "Luminar-5", about: "A gray moon with low gravity under a huge blue planet",
      seed: 81, offset: 460, hills: 30, ridges: 4, lake: null, gravity: 0.4,
      sky: { horizon: [0.08, 0.08, 0.12], mid: [0.03, 0.03, 0.06], top: [0.0, 0.0, 0.02], glow: [1.0, 1.0, 0.95] },
      sunDir: [0.6, 0.5, -0.6], sun: 0xffffff, sunPower: 3.0, hemiSky: 0x6a7090, hemiGround: 0x202020, fog: 0x0a0c14, fogDensity: 0.0012,
      sand: 0x8a8a88, dust: 0xa8a8a4, rock: 0x4a4a4a, grain: [1, 1, 1], rockColor: 0xb0b0ac, rockTint: [0.95, 0.95, 0.95],
      crystals: [0x8ad8ff, 0xffffff, 0x6aa8ff], crystalCount: 25, crystalSize: 1, stalk: 0x404040, bulbs: [0x8ad8ff], plants: 0,
      giant: { bands: [70, 130, 210], shade: [40, 50, 50], ring: false, size: 2.2 }, moons: [],
      enemies: { walker: "moonbot", drone: "satellite" }, enemyWord: "ROBOTS", bosses: { normal: "warden", tens: "starbreaker" }
    },
    // ---- The newest planets ----
    ferrox: {
      name: "Ferrox-2", about: "Rusty scrap plains, smog and pools of glowing slag",
      seed: 103, offset: 600, hills: 44, ridges: 14, lake: -5, lakeType: "lava",
      sky: { horizon: [0.62, 0.42, 0.26], mid: [0.36, 0.26, 0.20], top: [0.10, 0.08, 0.08], glow: [1.0, 0.7, 0.4] },
      sunDir: [-0.5, 0.4, -0.75], sun: 0xffd0a0, sunPower: 2.3, hemiSky: 0xd8a880, hemiGround: 0x3a2418, fog: 0x7a5a40, fogDensity: 0.005,
      sand: 0x6a4430, dust: 0x8a5a3a, rock: 0x2a2220, grain: [1, 0.92, 0.86], rockColor: 0x7a6a60, rockTint: [0.8, 0.7, 0.65],
      crystals: [0xff8a2a, 0xffb04a, 0xff5a2a], crystalCount: 50, crystalSize: 1, stalk: 0x3a3634, bulbs: [0xff8a2a], plants: 40,
      giant: { bands: [200, 120, 70], shade: [50, 40, 30], ring: false }, moons: [[700, 350, -1000, 24, 0xa89080]],
      particles: { color: 0x5a4a44, size: 0.12, speed: 0.5, count: 1500 },               // soot
      enemies: { walker: "scrapbot", drone: "sawdrone" }, enemyWord: "ROBOTS", bosses: { normal: "tyrant", tens: "ark" }
    },
    crystallis: {
      name: "Crystallis", about: "Giant glowing crystals under a sparkling pink sky",
      seed: 117, offset: 680, hills: 52, ridges: 14, lake: null,
      sky: { horizon: [0.92, 0.74, 0.90], mid: [0.62, 0.48, 0.82], top: [0.18, 0.12, 0.38], glow: [1.0, 0.9, 1.0] },
      sunDir: [0.35, 0.5, -0.8], sun: 0xfff0ff, sunPower: 2.5, hemiSky: 0xf0d8ff, hemiGround: 0x4a3a6a, fog: 0xd8c0e8, fogDensity: 0.003,
      sand: 0xc8c0dc, dust: 0xe0d8f0, rock: 0x6a6090, grain: [0.98, 0.96, 1], rockColor: 0xc8c0e8, rockTint: [0.92, 0.88, 1.05],
      crystals: [0x8af0ff, 0xff8af0, 0xffffff, 0xb08aff], crystalCount: 320, crystalSize: 2.8, stalk: 0x6a5a8a, bulbs: [0xff8af0, 0x8af0ff], plants: 60,
      giant: { bands: [220, 180, 230], shade: [40, 40, 40], ring: true }, moons: [[-700, 450, -1000, 34, 0xfff0ff], [600, 300, -1100, 16, 0xd8f0ff]],
      particles: { color: 0xffffff, size: 0.1, speed: -0.2, count: 800, glow: true },      // sparkles
      enemies: { walker: "prismling", drone: "prism" }, enemyWord: "ALIENS", bosses: { normal: "sentinel", tens: "crystaldragon" }
    },
    tempestia: {
      name: "Tempestia", about: "Endless storms, pouring rain and lightning",
      seed: 131, offset: 760, hills: 48, ridges: 10, lake: -3, lakeType: "water", lightning: true,
      sky: { horizon: [0.42, 0.46, 0.52], mid: [0.26, 0.30, 0.36], top: [0.10, 0.12, 0.16], glow: [0.7, 0.75, 0.8] },
      sunDir: [0.2, 0.7, -0.6], sun: 0xc8d4e0, sunPower: 1.4, hemiSky: 0x9aa8b8, hemiGround: 0x2a3028, fog: 0x5a6470, fogDensity: 0.006,
      sand: 0x4a5a3a, dust: 0x5a6a48, rock: 0x2e3236, grain: [0.95, 1, 0.95], rockColor: 0x7a8088, rockTint: [0.85, 0.9, 0.95],
      crystals: [0x8ad8ff, 0xfff06a], crystalCount: 40, crystalSize: 1.2, stalk: 0x2a3a2a, bulbs: [0x8ad8ff, 0xfff06a], plants: 200,
      giant: { bands: [100, 110, 130], shade: [30, 30, 30], ring: false }, moons: [],
      particles: { color: 0xb8d0e8, size: 0.07, speed: 22, count: 3000 },                 // rain
      enemies: { walker: "stormbot", drone: "thundercloud" }, enemyWord: "ROBOTS", bosses: { normal: "stormhawk", tens: "thunder" }
    },
    fungara: {
      name: "Fungara", about: "A forest of giant glowing mushrooms and drifting spores",
      seed: 149, offset: 840, hills: 36, ridges: 6, lake: null,
      sky: { horizon: [0.42, 0.62, 0.62], mid: [0.30, 0.30, 0.50], top: [0.08, 0.06, 0.18], glow: [1.0, 0.8, 0.9] },
      sunDir: [-0.4, 0.35, -0.8], sun: 0xffd8e8, sunPower: 1.9, hemiSky: 0xc8a8e0, hemiGround: 0x2a1a2a, fog: 0x6a5a7a, fogDensity: 0.0045,
      sand: 0x5a3a5a, dust: 0x6a4a5a, rock: 0x2a1e2a, grain: [1, 0.95, 1], rockColor: 0x8a7088, rockTint: [0.9, 0.8, 0.95],
      crystals: [0xd86aff, 0x6affd2], crystalCount: 40, crystalSize: 1, stalk: 0xe8d8c8, bulbs: [0xc8302a, 0xd86aff, 0xffa84a, 0x6affd2], plants: 260, plantType: "mushroom",
      giant: { bands: [170, 120, 200], shade: [40, 30, 40], ring: true }, moons: [[-600, 380, -1000, 28, 0xf0d8f0]],
      particles: { color: 0xd86aff, size: 0.1, speed: -0.25, count: 900, glow: true },     // spores
      enemies: { walker: "sporeling", drone: "puffball" }, enemyWord: "ALIENS", bosses: { normal: "sporemother", tens: "mycelium" }
    },
    ocr: {
      name: "Ocr-685", about: "Very deep seas, small islands and blazing sunshine",
      seed: 685, offset: 920, hills: 62, ridges: 8, lake: -160, lakeType: "deep", water: 0, deepen: 10,     // the seabed is very far below; you swim at the top
      sky: { horizon: [0.80, 0.92, 1.0], mid: [0.42, 0.70, 0.98], top: [0.10, 0.36, 0.80], glow: [1.0, 0.97, 0.85] },
      sunDir: [0.15, 0.85, -0.5], sun: 0xfffaf0, sunPower: 3.6, hemiSky: 0xd8f0ff, hemiGround: 0x3a6a8a, fog: 0xb8e4ff, fogDensity: 0.0022,
      sand: 0xf0e0b0, dust: 0xfff0c8, rock: 0x7a7060, grain: [1, 0.98, 0.92], rockColor: 0xd8ccb0, rockTint: [1, 0.96, 0.88],
      crystals: [0x3ad8ff, 0x6affea], crystalCount: 40, crystalSize: 1.2, stalk: 0x3a8a3a, bulbs: [0xffe06a, 0xff8a4a], plants: 160, plantSize: 1.3,
      giant: { bands: [230, 200, 150], shade: [30, 30, 30], ring: false }, moons: [[-700, 500, -1000, 26, 0xffffff]],
      enemies: { walker: "redjaw", drone: "fangdrone" }, enemyWord: "ROBOTS", bosses: { normal: "redmaw", tens: "dreadmaw" }
    },
    // The countries you can fly to from the airport (see country.js). Earth-like lands, peaceful, each with its own airport.
    // country.flat: the flat land around the airport [x0, x1, z0, z1] at height y. country.map: where it is on the flight map.
    sunvale: {
      name: "Sunvale", about: "A sunny desert land of golden dunes, rock towers and a great sun temple",
      hidden: true, peaceful: true, dayNight: true, country: { kind: "desert", y: 4, flat: [-480, 480, -120, 470], map: [3, -2], houses: [0xe8c890, 0xd8a868, 0xf0dcb0] },
      world: { size: 3000, edge: 1400, segments: 420 },
      seed: 301, offset: 905, hills: 34, ridges: 20, lake: null,
      sky: { horizon: [0.95, 0.86, 0.70], mid: [0.55, 0.72, 0.92], top: [0.18, 0.40, 0.78], glow: [1.0, 0.92, 0.75] },
      sunDir: [0.4, 0.65, -0.55], sun: 0xfff0d8, sunPower: 3.4, hemiSky: 0xf8e4c4, hemiGround: 0x8a6a40, fog: 0xead8b8, fogDensity: 0.0011,
      sand: 0xdcb070, dust: 0xecc890, rock: 0xa8743e, grain: [1.02, 0.98, 0.92], rockColor: 0xc8925a, rockTint: [1.05, 0.9, 0.75],
      crystals: [0xffffff], crystalCount: 0, crystalSize: 1, stalk: 0x6a7a3a, bulbs: [0xffffff], plants: 0, rocks: 160, cloudCover: 0.15,
      giant: null, moons: [[-700, 500, -1000, 20, 0xf4f0e8]],
      particles: { color: 0xe8c890, size: 0.09, speed: 0.3, count: 700 }, enemyWord: "ROBOTS", bosses: { normal: "boss" }
    },
    frostmark: {
      name: "Frostmark", about: "A snowy northern land of pine forests, frozen lakes and an ice palace",
      hidden: true, peaceful: true, dayNight: true, country: { kind: "snow", y: 6, flat: [-480, 480, -120, 470], map: [-1, 5], houses: [0xb83a2a, 0x2a5a9a, 0xe8e0d0] },
      world: { size: 3000, edge: 1400, segments: 420 },
      seed: 302, offset: 955, hills: 70, ridges: 14, lake: -4,
      sky: { horizon: [0.80, 0.88, 0.96], mid: [0.50, 0.66, 0.88], top: [0.12, 0.26, 0.58], glow: [0.92, 0.95, 1.0] },
      sunDir: [0.5, 0.35, -0.75], sun: 0xf0f4ff, sunPower: 2.6, hemiSky: 0xdceaff, hemiGround: 0x5a6a80, fog: 0xc8d8e8, fogDensity: 0.0016,
      sand: 0xeef2f8, dust: 0xffffff, rock: 0x5a6474, grain: [0.97, 0.99, 1.02], rockColor: 0xa8b4c4, rockTint: [0.85, 0.92, 1.05],
      crystals: [0xffffff], crystalCount: 0, crystalSize: 1, stalk: 0x2a4a3a, bulbs: [0xffffff], plants: 0, rocks: 120, cloudCover: 0.5,
      giant: null, moons: [[800, 420, -900, 24, 0xf0f4ff]], snow: true, aurora: true, enemyWord: "ROBOTS", bosses: { normal: "boss" }
    },
    coralia: {
      name: "Coralia", about: "Tropical islands with white beaches, palm trees and a lighthouse",
      hidden: true, peaceful: true, dayNight: true, country: { kind: "tropic", y: 3, flat: [-480, 480, -120, 470], map: [6, 3], houses: [0xf8f0e0, 0x4ab8c8, 0xf8a8a0] },
      world: { size: 3000, edge: 1400, segments: 420 },
      seed: 303, offset: 1010, hills: 46, ridges: 6, lake: -30, lakeType: "deep", water: 0, deepen: 1.4,
      sky: { horizon: [0.80, 0.92, 0.98], mid: [0.40, 0.70, 0.96], top: [0.08, 0.36, 0.80], glow: [1.0, 0.96, 0.86] },
      sunDir: [0.3, 0.75, -0.5], sun: 0xfff8e8, sunPower: 3.4, hemiSky: 0xd8f0ff, hemiGround: 0x4a7a5a, fog: 0xc8e4f4, fogDensity: 0.0012,
      sand: 0xf0e2c0, dust: 0xf8ecd0, rock: 0x6a7a5a, grain: [1.0, 1.0, 0.96], rockColor: 0xa89a80, rockTint: [1.0, 0.96, 0.9],
      crystals: [0xffffff], crystalCount: 0, crystalSize: 1, stalk: 0x3a6a2a, bulbs: [0xffffff], plants: 0, rocks: 60, cloudCover: 0.3,
      giant: null, moons: [[-600, 480, -1000, 22, 0xffffff]], enemyWord: "ROBOTS", bosses: { normal: "boss" }
    },
    greenhollow: {
      name: "Greenhollow", about: "Green rolling hills, forests, blue lakes, windmills and an old stone castle",
      hidden: true, peaceful: true, dayNight: true, country: { kind: "forest", y: 5, flat: [-480, 480, -120, 470], map: [-4, -2], houses: [0xf0e8d8, 0xd8c8a8, 0xc8d8b8] },
      world: { size: 3000, edge: 1400, segments: 420 },
      seed: 304, offset: 1066, hills: 52, ridges: 8, lake: -3, lakeType: "water",
      sky: { horizon: [0.78, 0.88, 0.96], mid: [0.44, 0.66, 0.92], top: [0.12, 0.32, 0.70], glow: [1.0, 0.96, 0.88] },
      sunDir: [0.4, 0.6, -0.6], sun: 0xfff4e0, sunPower: 3.0, hemiSky: 0xd8ecff, hemiGround: 0x3a5a2a, fog: 0xc0d8e8, fogDensity: 0.0014,
      sand: 0x5a8a3a, dust: 0x78a048, rock: 0x5a5a50, grain: [0.96, 1.02, 0.94], rockColor: 0x8a8a80, rockTint: [0.95, 0.97, 0.92],
      crystals: [0xffffff], crystalCount: 0, crystalSize: 1, stalk: 0x2a5a1a, bulbs: [0xffffff], plants: 0, rocks: 140, cloudCover: 0.45,
      giant: null, moons: [[700, 450, -1000, 22, 0xffffff]], enemyWord: "ROBOTS", bosses: { normal: "boss" }
    },
    // BASE: your home. A huge metal city on the sea, with metal roads, canals, towers and space cars to drive.
    // Peaceful (no robots). It has its own BASE button, so it is not one of the planet cards.
    base: {
      name: "Base", about: "A huge metal city on the sea, with roads and space cars",
      metal: true, peaceful: true, hidden: true, dayNight: true, invasions: true,       // day and night; robot invasions now and then
      world: { size: 8000, edge: 3300 },                // a much bigger world: the city is about 3.3 km across, the bridge and island go east of it, the airport west
      seed: 2100, offset: 0, hills: 0, ridges: 0, lake: -40, lakeType: "deep", water: 0, deepen: 1,
      sky: { horizon: [0.82, 0.90, 0.98], mid: [0.45, 0.68, 0.95], top: [0.12, 0.34, 0.78], glow: [1.0, 0.96, 0.86] },
      sunDir: [0.35, 0.75, -0.45], sun: 0xfff6e8, sunPower: 3.4, hemiSky: 0xd8ecff, hemiGround: 0x4a5866, fog: 0xbcd8f0, fogDensity: 0.0011,
      sand: 0x8a9098, dust: 0x9aa2aa, rock: 0x3a4048, grain: [0.96, 0.98, 1.02], rockColor: 0x7a8088, rockTint: [0.95, 0.97, 1.0],
      crystals: [0x3ad8ff], crystalCount: 0, crystalSize: 1, stalk: 0x6a7078, bulbs: [0x3ad8ff], plants: 0, rocks: 0, cloudCover: 0.42,
      giant: { bands: [200, 210, 230], shade: [30, 30, 30], ring: true }, moons: [[-700, 500, -1000, 26, 0xffffff]],
      enemies: { walker: "redjaw", drone: "fangdrone" }, enemyWord: "ROBOTS", bosses: { normal: "redmaw", tens: "dreadmaw" }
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
  coins: { walker: 20, drone: 15, alien: 20, ufo: 15, boss: 400, level: 1000 },   // level: a bonus for finishing a level (beating wave 10)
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
  // Spaceships you can buy in the shop. Their stats are times the normal ship's (speed, health, laser damage, time between shots).
  // look: colors and shape. span = wing size, body = body size, guns = lasers, ring / plates / delta = extra parts.
  ships: {
    hopper:  { name: "Star Hopper",  price: 0,    about: "Balanced, with two wing lasers",           speed: 1,   health: 1,   damage: 1,   every: 1,
               look: { hull: 0xc9ccd1, panel: 0x4a4f58, stripe: 0xe2621b, glow: 0x6fe8ff, laser: 0xffb13a, span: 1, body: [1, 1, 1], guns: 2 } },
    viper:   { name: "Red Viper",    price: 600,  about: "Very fast and quick to fire, but fragile",  speed: 1.3, health: 0.75, damage: 0.9, every: 0.75,
               look: { hull: 0xb3241c, panel: 0x1e1e22, stripe: 0xf2f2f2, glow: 0xff6a3a, laser: 0xff3a2a, span: 0.8, body: [0.8, 0.85, 1.25], guns: 2, sweep: 1.5 } },
    bulwark: { name: "Iron Bulwark", price: 1000, about: "Slow, but very tough, with four lasers",   speed: 0.8, health: 2,   damage: 1,   every: 1,
               look: { hull: 0x6a7250, panel: 0x34382c, stripe: 0xf2c230, glow: 0xffd040, laser: 0xffe04a, span: 0.85, body: [1.45, 1.35, 1.1], guns: 4, plates: true } },
    nova:    { name: "Nova Wing",    price: 1500, about: "Strong lasers and a glowing power ring",    speed: 1.1, health: 1.15, damage: 1.3, every: 0.85,
               look: { hull: 0xf2f0fa, panel: 0x5a3a9a, stripe: 0xb04aff, glow: 0xd08aff, laser: 0xc86aff, span: 1.1, body: [1, 1, 1.05], guns: 2, ring: true } },
    phantom: { name: "Phantom",      price: 2200, about: "The best: fast, tough and deadly",          speed: 1.35, health: 1.4, damage: 1.5, every: 0.7,
               look: { hull: 0x1c1e24, panel: 0x0c0d10, stripe: 0x3affff, glow: 0x3affff, laser: 0x3affff, span: 1.15, body: [1, 0.8, 1.15], guns: 4, delta: true } }
  },
  // Space Mode (space.html): a space battle with alien UFOs, and alien freighters you can board to take their resources.
  space: {
    ufo:       { health: 90, speed: 30, shootEvery: 1.8, damage: 9, boltSpeed: 120, range: 280, score: 100, coins: 25 },
    freighter: { turrets: 3, turretHealth: 260, turretEvery: 2.4, damage: 13, boltSpeed: 100, range: 360, score: 150, coins: 40,
                 hullHealth: 5000, hullScore: 1000, hullCoins: 300 },   // you can blow up the whole freighter too
    guard:     { health: 130, speed: 3.4, shootEvery: 1.6, damage: 8, boltSpeed: 38, score: 100, coins: 20 },
    waves: { first: 3, more: 1, most: 10 },
    // What you can take from an alien freighter. They are sold for coins when you get back to your ship.
    resources: {
      crystal: { name: "Star Crystals", coins: 30, color: 0x5affff },
      fuel:    { name: "Fuel Cells",    coins: 20, color: 0xffa83a },
      alloy:   { name: "Alien Alloy",   coins: 12, color: 0xd8dce8 }
    }
  },
  // The Upgrade Zone: each upgrade has 5 levels. cost = the price of each level.
  upgrades: {
    cost: [150, 300, 500, 800, 1200],
    player: {
      health: { name: "Tough Suit",   about: "+20 max health",      add: 20 },
      shield: { name: "Shield Pack",  about: "+20 max shield",      add: 20 },
      speed:  { name: "Jet Boots",    about: "+7% running speed",   times: 0.07 },
      power:  { name: "Power Cells",  about: "+10% gun damage",     times: 0.1 },
      jump:   { name: "Spring Legs",  about: "+10% jump height",    times: 0.1 }
    },
    ship: {
      armor:  { name: "Hull Armor",   about: "+25% ship health",    times: 0.25 },
      engine: { name: "Engines",      about: "+10% ship speed",     times: 0.1 },
      lasers: { name: "Laser Power",  about: "+15% laser damage",   times: 0.15 },
      cooler: { name: "Laser Cooler", about: "+10% faster firing",  times: 0.1 }
    }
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
    drone:  { health: 60,  speed: 6.5, range: 28, sight: 90, shootEvery: 1.1, boltDamage: 5, boltSpeed: 40, radius: 0.7, score: 75, hover: 3.2 },

    // ---- The newer planets' bosses (on wave 5, 15, 25...) ----
    // Pyros-3: a flying giant of lava rock. Lava rain, big fireballs from its fists, and fire breath. Its magma core is its weak spot.
    titan:  { name: "THE INFERNO TITAN", boss: true, health: 3600, more: 1200, speed: 9, hover: 18, orbit: 32, sight: 9999, range: 9999,
              shootEvery: 2.4, angryEvery: 1.5, boltDamage: 9, boltSpeed: 30, radius: 6, centerY: 0, score: 3000, shot: 0xff7a1a },
    // Verdania: a giant robot wasp. Swarms of homing stingers, fast stinger shots, and it sends out beetle drones. Its eyes are its weak spot.
    hive:   { name: "THE HIVE QUEEN", boss: true, health: 3400, more: 1200, speed: 12, hover: 16, orbit: 30, sight: 9999, range: 9999,
              shootEvery: 2.3, angryEvery: 1.4, boltDamage: 8, boltSpeed: 38, radius: 5, centerY: 0, score: 3000, shot: 0xb8ff4a, maxBugs: 5 },
    // Nyx-4: a giant space jellyfish. Spirals of purple orbs, teleporting, and a laser from its eye (its weak spot).
    wraith: { name: "THE VOID WRAITH", boss: true, alien: true, health: 3500, more: 1200, speed: 8, hover: 20, orbit: 32, sight: 9999, range: 9999,
              shootEvery: 2.5, angryEvery: 1.6, boltDamage: 8, boltSpeed: 30, radius: 5, centerY: 0, score: 3000, shot: 0xd06aff,
              beam: { damage: 26, width: 1.1, charge: 1.2, lasts: 1.8, sweep: 7, color: 0xc04aff } },
    // Toxica: a three-headed flying serpent. Acid globs that splash, acid streams, and clouds of homing spores. Its eyes are its weak spot.
    hydra:  { name: "THE PLAGUE HYDRA", boss: true, alien: true, health: 3600, more: 1200, speed: 10, hover: 18, orbit: 32, sight: 9999, range: 9999,
              shootEvery: 2.4, angryEvery: 1.5, boltDamage: 9, boltSpeed: 30, radius: 6, centerY: 0, score: 3000, shot: 0x9aff3a },
    // Luminar-5: a giant flying robot. Homing missiles, arm cannons, and a laser from its chest. Its visor is its weak spot.
    warden: { name: "THE LUNAR WARDEN", boss: true, health: 3600, more: 1200, speed: 9, hover: 20, orbit: 32, sight: 9999, range: 9999,
              shootEvery: 2.4, angryEvery: 1.5, boltDamage: 9, boltSpeed: 40, radius: 6, centerY: 0, score: 3000, shot: 0x8ae8ff,
              beam: { damage: 26, width: 1.2, charge: 1.2, lasts: 1.8, sweep: 6, color: 0x6ad8ff } }
  },
  // ---- Final bosses (every 10th wave) and the newest planets' bosses ----
  // They attack with `moves` (one after another): rain, fan, stream, swarm, beam, minions, spiral, teleport, ring.
  // Their bodies are in more-bosses.js. Final bosses are much tougher and give 3x coins.
  bossDefs: {
    leviathan:   { name: "THE MAGMA LEVIATHAN", final: true, shot: 0xff7a1a, shot2: 0xffc04a, voice: "fireball", moves: ["rain", "stream", "spiral", "minions"] },
    bloom:       { name: "THE GREAT BLOOM", final: true, shot: 0xd8ff4a, shot2: 0xff6ab8, voice: "spit", moves: ["swarm", "rain", "fan", "minions"], minionBanner: "BUGS INCOMING!" },
    eclipse:     { name: "THE ECLIPSE", final: true, alien: true, shot: 0xb04aff, shot2: 0xff4ad5, moves: ["spiral", "beam", "teleport", "ring"], beam: { color: 0xb04aff } },
    blight:      { name: "THE BLIGHT TITAN", final: true, alien: true, shot: 0x9aff3a, shot2: 0xeaff6a, voice: "spit", moves: ["rain", "swarm", "stream", "minions"] },
    starbreaker: { name: "THE STARBREAKER", final: true, huge: false, shot: 0x8ae8ff, shot2: 0xffa04a, voice: "bossShot", swarmSound: "missile", moves: ["beam", "swarm", "fan", "minions"], beam: { color: 0x6ad8ff }, radius: 14, hover: 30, orbit: 50 },
    tyrant:      { name: "THE SCRAP TYRANT", shot: 0xff8a2a, shot2: 0xffd04a, voice: "bossShot", swarmSound: "missile", moves: ["swarm", "fan", "beam"], beam: { color: 0xff8a2a } },
    ark:         { name: "THE FOUNDRY ARK", final: true, shot: 0xff8a2a, shot2: 0xffd04a, voice: "fireball", moves: ["beam", "rain", "fan", "minions"], beam: { color: 0xff7a2a }, radius: 14, hover: 30, orbit: 50 },
    sentinel:    { name: "THE PRISM SENTINEL", alien: true, shot: 0xff8af0, shot2: 0x8af0ff, moves: ["spiral", "beam", "ring"], beam: { color: 0xff8af0 } },
    crystaldragon: { name: "THE CRYSTAL DRAGON", final: true, alien: true, shot: 0x8af0ff, shot2: 0xff8af0, voice: "iceShot", moves: ["stream", "rain", "spiral", "beam"], beam: { color: 0x8af0ff } },
    stormhawk:   { name: "THE STORM HAWK", shot: 0xfff06a, shot2: 0x8ad8ff, voice: "bossShot", moves: ["fan", "stream", "swarm"] },
    thunder:     { name: "THE THUNDER TITAN", final: true, shot: 0x8ad8ff, shot2: 0xfff06a, voice: "bossShot", moves: ["ring", "rain", "beam", "minions"], beam: { color: 0x8ad8ff } },
    sporemother: { name: "THE SPORE MOTHER", alien: true, shot: 0xd86aff, shot2: 0x6affd2, voice: "spit", moves: ["swarm", "rain", "fan"] },
    redmaw:      { name: "THE CRIMSON JAWS", shot: 0xff3a2a, shot2: 0xffb08a, voice: "bossShot", moves: ["stream", "fan", "rain"] },
    dreadmaw:    { name: "THE DREAD MAW", final: true, shot: 0xff3a2a, shot2: 0xffd04a, voice: "bossShot", swarmSound: "missile", moves: ["beam", "rain", "swarm", "minions"], beam: { color: 0xff2a1a }, radius: 14, hover: 30, orbit: 50 },
    mycelium:    { name: "THE MYCELIUM KING", final: true, alien: true, shot: 0xd86aff, shot2: 0xffa84a, voice: "spit", moves: ["rain", "swarm", "ring", "minions"] }
  },
  // The newer planets' enemies: the same as the robot, drone, alien and UFO (speed, aim, health), with their own look and shot color.
  enemyLooks: {
    magma: { like: "walker", shot: 0xff7a1a }, ember: { like: "drone", shot: 0xff9a2a },
    vinebot: { like: "walker", shot: 0xb8ff4a }, beetle: { like: "drone", shot: 0xd8ff6a },
    shade: { like: "alien", shot: 0xd06aff }, moth: { like: "ufo", shot: 0xff6ad5 },
    toxic: { like: "alien", shot: 0x9aff3a }, spore: { like: "ufo", shot: 0xcaff5a },
    moonbot: { like: "walker", shot: 0x8ae8ff }, satellite: { like: "drone", shot: 0xbff4ff },
    scrapbot: { like: "walker", shot: 0xff8a2a }, sawdrone: { like: "drone", shot: 0xffb04a },
    prismling: { like: "alien", shot: 0xff8af0 }, prism: { like: "ufo", shot: 0x8af0ff },
    stormbot: { like: "walker", shot: 0x8ad8ff }, thundercloud: { like: "drone", shot: 0xfff06a },
    sporeling: { like: "alien", shot: 0xd86aff }, puffball: { like: "ufo", shot: 0xffa84a },
    redjaw: { like: "walker", shot: 0xff3a2a }, fangdrone: { like: "drone", shot: 0xff5a3a }
  },
  waves: {
    first: 3, more: 1, most: 10,       // wave 1 has 3 robots, then 1 more each wave, but never more than 10
    dronesFrom: 2,                     // drones come from wave 2
    levelEnd: 10,                      // beat wave 10 (the final boss) and the level is finished
    bossEvery: 5,                      // the boss ship comes every 5th wave
                                       // (which boss it is depends on the planet: see `bosses` in maps)
    gap: 5,                            // seconds between waves
    near: 55, far: 85                  // how far from the player robots appear
  },
  drops: { chance: 0.35, amount: 25, lasts: 25,     // robots sometimes drop health or shield
           gunChance: 0.3, gunLasts: 45, pickupRange: 2.6 }   // and sometimes a gun
};
for (const [kind, L] of Object.entries(CFG.enemyLooks)) {
  CFG.robots[kind] = Object.assign({}, CFG.robots[L.like], { shot: L.shot });
  CFG.coins[kind] = CFG.coins[L.like];
}
// Fills in the boss numbers: normal bosses (wave 5, 15...) are like the Frost Behemoth,
// final bosses (wave 10, 20...) are much tougher and give 3x coins.
for (const [kind, B] of Object.entries(CFG.bossDefs)) {
  const base = B.final
    ? { boss: true, health: 10000, more: 3000, speed: 8, hover: 26, orbit: 42, sight: 9999, range: 9999, shootEvery: 2.6, angryEvery: 1.7,
        boltDamage: 10, boltSpeed: 34, radius: 9, centerY: 0, score: 6000, coinBonus: 3, maxMinions: 5 }
    : { boss: true, health: 3600, more: 1200, speed: 10, hover: 18, orbit: 32, sight: 9999, range: 9999, shootEvery: 2.4, angryEvery: 1.5,
        boltDamage: 9, boltSpeed: 34, radius: 6, centerY: 0, score: 3000, maxMinions: 4 };
  CFG.robots[kind] = Object.assign(base, B, B.beam ? { beam: Object.assign({ damage: 26, width: B.final ? 1.6 : 1.2, charge: 1.2, lasts: 1.9, sweep: 6.5 }, B.beam) } : {});
}
