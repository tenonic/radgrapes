// The 10 levels. Each is one room of the space station.
//
//   size        [width, depth] of the room in meters
//   accent      color of the glowing strips and robot chest lights
//   robot       how tough the robots are: health, walking speed, and aim wobble
//               (accuracy: bigger = misses more)
//   obstacles   crates and pillars: [x, z, width, depth, height]  (height 4+ = pillar)
//   robots      [x, z, gun]
//   boss        [x, z] for the boss bot (level 10)
//
// The player starts near the +z wall, looking toward -z, where the robots are.

export const LEVELS = [
  { // 1
    size: [24, 30], accent: 0x33ddff,
    robot: { health: 80, speed: 1.8, accuracy: 0.07 },
    obstacles: [[-5, 2, 2, 2, 1.2], [5, -2, 2, 2, 1.2], [0, -6, 4, 1.2, 1.4]],
    robots: [[-4, -9, "scrapper"], [5, -10, "velvet"]]
  },
  { // 2
    size: [26, 32], accent: 0x55ff99,
    robot: { health: 90, speed: 2.0, accuracy: 0.065 },
    obstacles: [[-6, 3, 2, 2, 1.2], [6, 3, 2, 2, 1.2], [0, -2, 1.5, 1.5, 6], [-4, -8, 3, 1.2, 1.4], [5, -7, 2, 2, 1.2]],
    robots: [[-6, -11, "scrapper"], [0, -12, "pulse"], [7, -11, "velvet"]]
  },
  { // 3
    size: [28, 34], accent: 0xffaa33,
    robot: { health: 100, speed: 2.1, accuracy: 0.06 },
    obstacles: [[-7, 4, 2, 2, 1.2], [7, 4, 2, 2, 1.2], [-4, -3, 1.5, 1.5, 6], [4, -3, 1.5, 1.5, 6],
      [0, -9, 5, 1.2, 1.4], [-9, -9, 2, 2, 1.2]],
    robots: [[-8, -13, "trench"], [-2, -14, "scrapper"], [4, -13, "pulse"], [9, -11, "burner"]]
  },
  { // 4
    size: [30, 36], accent: 0xff55aa,
    robot: { health: 100, speed: 2.2, accuracy: 0.055 },
    obstacles: [[-8, 5, 2, 2, 1.2], [8, 5, 2, 2, 1.2], [0, 1, 6, 1.2, 1.4], [-6, -6, 1.5, 1.5, 6],
      [6, -6, 1.5, 1.5, 6], [-10, -11, 2, 3, 1.4], [10, -11, 2, 3, 1.4]],
    robots: [[-9, -15, "widow"], [-3, -14, "velvet"], [3, -15, "trench"], [9, -14, "pulse"]]
  },
  { // 5
    size: [32, 38], accent: 0x9f7bff,
    robot: { health: 110, speed: 2.3, accuracy: 0.05 },
    obstacles: [[-5, 6, 2, 2, 1.2], [5, 6, 2, 2, 1.2], [-9, 0, 1.5, 1.5, 6], [9, 0, 1.5, 1.5, 6],
      [0, -4, 2, 2, 6], [-5, -10, 4, 1.2, 1.4], [5, -10, 4, 1.2, 1.4], [0, -15, 2, 2, 1.2]],
    robots: [[-11, -16, "obsidian"], [-6, -14, "burner"], [0, -12, "flux"], [6, -14, "widow"], [11, -16, "scrapper"]]
  },
  { // 6
    size: [34, 40], accent: 0x33ffee,
    robot: { health: 120, speed: 2.4, accuracy: 0.045 },
    obstacles: [[-10, 7, 2, 2, 1.2], [10, 7, 2, 2, 1.2], [-4, 3, 1.5, 1.5, 6], [4, 3, 1.5, 1.5, 6],
      [-10, -4, 3, 1.2, 1.4], [10, -4, 3, 1.2, 1.4], [0, -7, 6, 1.2, 1.4], [-6, -13, 1.5, 1.5, 6], [6, -13, 1.5, 1.5, 6]],
    robots: [[-12, -17, "pulse"], [-6, -17, "trench"], [0, -16, "despair"], [6, -17, "velvet"], [12, -17, "widow"]]
  },
  { // 7
    size: [36, 42], accent: 0xff7733,
    robot: { health: 130, speed: 2.5, accuracy: 0.04 },
    obstacles: [[-6, 8, 2, 2, 1.2], [6, 8, 2, 2, 1.2], [-12, 2, 2, 4, 1.4], [12, 2, 2, 4, 1.4],
      [0, 0, 2, 2, 6], [-6, -7, 1.5, 1.5, 6], [6, -7, 1.5, 1.5, 6], [-12, -12, 3, 1.2, 1.4],
      [12, -12, 3, 1.2, 1.4], [0, -13, 4, 1.2, 1.4]],
    robots: [[-14, -18, "burner"], [-8, -16, "sky"], [-2, -18, "obsidian"], [3, -17, "trench"],
      [9, -16, "flux"], [14, -18, "velvet"]]
  },
  { // 8
    size: [38, 44], accent: 0xffee44,
    robot: { health: 140, speed: 2.6, accuracy: 0.035 },
    obstacles: [[-8, 9, 2, 2, 1.2], [8, 9, 2, 2, 1.2], [0, 4, 8, 1.2, 1.4], [-13, 0, 1.5, 1.5, 6],
      [13, 0, 1.5, 1.5, 6], [-5, -5, 1.5, 1.5, 6], [5, -5, 1.5, 1.5, 6], [-12, -13, 2, 3, 1.4],
      [12, -13, 2, 3, 1.4], [0, -12, 2, 2, 6]],
    robots: [[-15, -19, "widow"], [-9, -18, "despair"], [-3, -19, "pulse"], [3, -19, "flux"],
      [9, -18, "trench"], [15, -19, "obsidian"]]
  },
  { // 9
    size: [40, 46], accent: 0xff4466,
    robot: { health: 150, speed: 2.7, accuracy: 0.03 },
    obstacles: [[-10, 10, 2, 2, 1.2], [10, 10, 2, 2, 1.2], [-4, 5, 1.5, 1.5, 6], [4, 5, 1.5, 1.5, 6],
      [-14, -2, 3, 1.2, 1.4], [14, -2, 3, 1.2, 1.4], [0, -3, 6, 1.2, 1.4], [-8, -10, 1.5, 1.5, 6],
      [8, -10, 1.5, 1.5, 6], [-15, -15, 2, 2, 1.2], [15, -15, 2, 2, 1.2], [0, -15, 4, 1.2, 1.4]],
    robots: [[-16, -20, "sky"], [-10, -19, "burner"], [-4, -20, "despair"], [4, -20, "widow"],
      [10, -19, "trench"], [16, -20, "flux"], [0, -18, "obsidian"]]
  },
  { // 10: the boss
    size: [40, 48], accent: 0xff3311,
    robot: { health: 150, speed: 2.6, accuracy: 0.035 },
    obstacles: [[-10, 10, 2, 2, 1.2], [10, 10, 2, 2, 1.2], [-12, 0, 1.5, 1.5, 6], [12, 0, 1.5, 1.5, 6],
      [-6, 4, 3, 1.2, 1.4], [6, 4, 3, 1.2, 1.4], [-12, -12, 1.5, 1.5, 6], [12, -12, 1.5, 1.5, 6]],
    robots: [[-14, -18, "despair"], [14, -18, "sky"]],
    boss: [0, -16]
  }
];
