// The 10 levels. Every 5th level is a boss level: one big room with a boss (level 5: the
// UFO, level 10: the fire-breathing giant). The other levels have 3 stages each: 3 rooms
// of the space station in a row, joined by double doors. The doors open when every robot
// in the room is down.
//
//   accent      color of the glowing strips and robot chest lights
//   song        which song plays: "main" (if left out), "ufo" or "boss"
//   robot       how tough the robots are: health, walking speed, and aim wobble
//               (accuracy: bigger = misses more)
//   stages      the rooms, in order. Each has:
//     size        [width, depth] of the room in meters
//     obstacles   crates and pillars: [x, z, width, depth, height]  (height 4+ = pillar)
//     robots      [x, z, gun]
//     boss        [x, z, kind] for the boss: "ufo" or "fire"
//
// Positions are measured from the middle of the room. The player starts near the +z wall
// of the first room, looking toward -z. Each room's door is in the middle of its -z wall,
// so keep the space around x = 0 near the +z and -z walls free.

export const LEVELS = [
  { // 1
    accent: 0x33ddff,
    robot: { health: 80, speed: 1.8, accuracy: 0.07 },
    stages: [
      { size: [18, 20],
        obstacles: [[-4, 0, 2, 2, 1.2], [4, -3, 2, 2, 1.2]],
        robots: [[0, -6, "scrapper"]] },
      { size: [20, 24],
        obstacles: [[-5, 3, 2, 2, 1.2], [5, 0, 2, 2, 1.2], [0, -4, 4, 1.2, 1.4]],
        robots: [[-4, -8, "velvet"], [5, -7, "scrapper"]] },
      { size: [24, 30],
        obstacles: [[-5, 2, 2, 2, 1.2], [5, -2, 2, 2, 1.2], [0, -6, 4, 1.2, 1.4]],
        robots: [[-4, -9, "scrapper"], [5, -10, "velvet"]] }
    ]
  },
  { // 2
    accent: 0x55ff99,
    robot: { health: 90, speed: 2.0, accuracy: 0.065 },
    stages: [
      { size: [20, 22],
        obstacles: [[-5, 2, 2, 2, 1.2], [5, -1, 2, 2, 1.2], [0, -4, 3, 1.2, 1.4]],
        robots: [[-4, -7, "pulse"], [4, -7, "scrapper"]] },
      { size: [22, 26],
        obstacles: [[-6, 4, 2, 2, 1.2], [0, 0, 1.5, 1.5, 6], [6, -3, 2, 2, 1.2], [-5, -6, 3, 1.2, 1.4]],
        robots: [[-6, -9, "velvet"], [5, -9, "pulse"]] },
      { size: [26, 32],
        obstacles: [[-6, 3, 2, 2, 1.2], [6, 3, 2, 2, 1.2], [0, -2, 1.5, 1.5, 6], [-4, -8, 3, 1.2, 1.4], [5, -7, 2, 2, 1.2]],
        robots: [[-6, -11, "scrapper"], [0, -12, "pulse"], [7, -11, "velvet"]] }
    ]
  },
  { // 3
    accent: 0xffaa33,
    robot: { health: 100, speed: 2.1, accuracy: 0.06 },
    stages: [
      { size: [22, 24],
        obstacles: [[-6, 3, 2, 2, 1.2], [6, 3, 2, 2, 1.2], [0, -3, 4, 1.2, 1.4]],
        robots: [[-5, -8, "burner"], [5, -8, "scrapper"]] },
      { size: [24, 28],
        obstacles: [[-4, 2, 1.5, 1.5, 6], [4, 2, 1.5, 1.5, 6], [-7, -6, 2, 2, 1.2], [7, -6, 2, 2, 1.2], [0, -8, 4, 1.2, 1.4]],
        robots: [[-7, -10, "trench"], [0, -11, "pulse"], [7, -10, "velvet"]] },
      { size: [28, 34],
        obstacles: [[-7, 4, 2, 2, 1.2], [7, 4, 2, 2, 1.2], [-4, -3, 1.5, 1.5, 6], [4, -3, 1.5, 1.5, 6],
          [0, -9, 5, 1.2, 1.4], [-9, -9, 2, 2, 1.2]],
        robots: [[-8, -13, "trench"], [-2, -14, "scrapper"], [4, -13, "pulse"], [9, -11, "burner"]] }
    ]
  },
  { // 4
    accent: 0xff55aa,
    robot: { health: 100, speed: 2.2, accuracy: 0.055 },
    stages: [
      { size: [22, 26],
        obstacles: [[-6, 4, 2, 2, 1.2], [6, 0, 2, 2, 1.2], [-3, -5, 3, 1.2, 1.4], [5, -8, 2, 2, 1.2]],
        robots: [[-6, -9, "velvet"], [3, -10, "widow"]] },
      { size: [26, 30],
        obstacles: [[0, 3, 6, 1.2, 1.4], [-7, -2, 1.5, 1.5, 6], [7, -2, 1.5, 1.5, 6], [-4, -9, 2, 2, 1.2], [4, -9, 2, 2, 1.2]],
        robots: [[-8, -11, "trench"], [0, -12, "pulse"], [8, -11, "scrapper"]] },
      { size: [30, 36],
        obstacles: [[-8, 5, 2, 2, 1.2], [8, 5, 2, 2, 1.2], [0, 1, 6, 1.2, 1.4], [-6, -6, 1.5, 1.5, 6],
          [6, -6, 1.5, 1.5, 6], [-10, -11, 2, 3, 1.4], [10, -11, 2, 3, 1.4]],
        robots: [[-9, -15, "widow"], [-3, -14, "velvet"], [3, -15, "trench"], [9, -14, "pulse"]] }
    ]
  },
  { // 5: the UFO boss (one stage)
    accent: 0x9f7bff, song: "ufo",
    robot: { health: 110, speed: 2.3, accuracy: 0.05 },
    stages: [
      { size: [36, 44],
        obstacles: [[-9, 9, 2, 2, 1.2], [9, 9, 2, 2, 1.2], [-11, 0, 1.5, 1.5, 6], [11, 0, 1.5, 1.5, 6],
          [-5, 3, 3, 1.2, 1.4], [5, 3, 3, 1.2, 1.4], [-11, -11, 1.5, 1.5, 6], [11, -11, 1.5, 1.5, 6], [0, -6, 4, 1.2, 1.4]],
        robots: [[-13, -16, "burner"], [13, -16, "widow"]],
        boss: [0, -12, "ufo"] }
    ]
  },
  { // 6
    accent: 0x33ffee,
    robot: { health: 120, speed: 2.4, accuracy: 0.045 },
    stages: [
      { size: [24, 28],
        obstacles: [[-7, 4, 2, 2, 1.2], [7, 4, 2, 2, 1.2], [0, 0, 4, 1.2, 1.4], [-5, -6, 1.5, 1.5, 6], [5, -6, 1.5, 1.5, 6]],
        robots: [[-7, -10, "trench"], [0, -10, "pulse"], [7, -10, "velvet"]] },
      { size: [30, 34],
        obstacles: [[-9, 6, 2, 2, 1.2], [9, 6, 2, 2, 1.2], [-4, 2, 1.5, 1.5, 6], [4, 2, 1.5, 1.5, 6],
          [-9, -5, 3, 1.2, 1.4], [9, -5, 3, 1.2, 1.4], [0, -8, 5, 1.2, 1.4]],
        robots: [[-10, -14, "widow"], [-4, -13, "despair"], [4, -13, "scrapper"], [10, -14, "flux"]] },
      { size: [34, 40],
        obstacles: [[-10, 7, 2, 2, 1.2], [10, 7, 2, 2, 1.2], [-4, 3, 1.5, 1.5, 6], [4, 3, 1.5, 1.5, 6],
          [-10, -4, 3, 1.2, 1.4], [10, -4, 3, 1.2, 1.4], [0, -7, 6, 1.2, 1.4], [-6, -13, 1.5, 1.5, 6], [6, -13, 1.5, 1.5, 6]],
        robots: [[-12, -17, "pulse"], [-6, -17, "trench"], [0, -16, "despair"], [6, -17, "velvet"], [12, -17, "widow"]] }
    ]
  },
  { // 7
    accent: 0xff7733,
    robot: { health: 110, speed: 2.3, accuracy: 0.06 },
    stages: [
      { size: [26, 28],
        obstacles: [[-6, 4, 2, 2, 1.2], [6, 4, 2, 2, 1.2], [0, -1, 2, 2, 6], [-8, -6, 3, 1.2, 1.4], [8, -6, 3, 1.2, 1.4]],
        robots: [[-8, -10, "sky"], [0, -9, "burner"], [8, -10, "velvet"]] },
      { size: [32, 36],
        obstacles: [[-10, 6, 2, 3, 1.4], [10, 6, 2, 3, 1.4], [-5, 1, 1.5, 1.5, 6], [5, 1, 1.5, 1.5, 6],
          [0, -5, 6, 1.2, 1.4], [-10, -10, 2, 2, 1.2], [10, -10, 2, 2, 1.2]],
        robots: [[-12, -15, "obsidian"], [-5, -14, "trench"], [5, -14, "flux"], [12, -15, "widow"]] },
      { size: [36, 42],
        obstacles: [[-6, 8, 2, 2, 1.2], [6, 8, 2, 2, 1.2], [-12, 2, 2, 4, 1.4], [12, 2, 2, 4, 1.4],
          [0, 0, 2, 2, 6], [-6, -7, 1.5, 1.5, 6], [6, -7, 1.5, 1.5, 6], [-12, -12, 3, 1.2, 1.4],
          [12, -12, 3, 1.2, 1.4], [0, -13, 4, 1.2, 1.4]],
        robots: [[-14, -18, "burner"], [-6, -16, "velvet"], [0, -18, "obsidian"], [6, -16, "trench"],
          [14, -18, "flux"]] }
    ]
  },
  { // 8
    accent: 0xffee44,
    robot: { health: 115, speed: 2.35, accuracy: 0.055 },
    stages: [
      { size: [26, 30],
        obstacles: [[-7, 5, 2, 2, 1.2], [7, 5, 2, 2, 1.2], [0, 0, 6, 1.2, 1.4], [-8, -6, 1.5, 1.5, 6],
          [8, -6, 1.5, 1.5, 6], [0, -9, 2, 2, 1.2]],
        robots: [[-9, -11, "despair"], [-2, -12, "pulse"], [6, -12, "widow"]] },
      { size: [34, 38],
        obstacles: [[-10, 7, 2, 2, 1.2], [10, 7, 2, 2, 1.2], [-5, 2, 1.5, 1.5, 6], [5, 2, 1.5, 1.5, 6],
          [-12, -4, 3, 1.2, 1.4], [12, -4, 3, 1.2, 1.4], [0, -6, 6, 1.2, 1.4], [-7, -12, 2, 2, 1.2], [7, -12, 2, 2, 1.2]],
        robots: [[-13, -16, "flux"], [-5, -15, "obsidian"], [5, -15, "trench"], [13, -16, "velvet"]] },
      { size: [38, 44],
        obstacles: [[-8, 9, 2, 2, 1.2], [8, 9, 2, 2, 1.2], [0, 4, 8, 1.2, 1.4], [-13, 0, 1.5, 1.5, 6],
          [13, 0, 1.5, 1.5, 6], [-5, -5, 1.5, 1.5, 6], [5, -5, 1.5, 1.5, 6], [-12, -13, 2, 3, 1.4],
          [12, -13, 2, 3, 1.4], [0, -12, 2, 2, 6]],
        robots: [[-15, -19, "widow"], [-7, -18, "scrapper"], [0, -19, "pulse"], [7, -18, "trench"],
          [15, -19, "obsidian"]] }
    ]
  },
  { // 9
    accent: 0xff4466,
    robot: { health: 120, speed: 2.4, accuracy: 0.05 },
    stages: [
      { size: [28, 30],
        obstacles: [[-8, 5, 2, 2, 1.2], [8, 5, 2, 2, 1.2], [-3, 0, 1.5, 1.5, 6], [3, 0, 1.5, 1.5, 6],
          [-9, -7, 3, 1.2, 1.4], [9, -7, 3, 1.2, 1.4]],
        robots: [[-9, -11, "burner"], [0, -12, "widow"], [9, -11, "trench"]] },
      { size: [34, 38],
        obstacles: [[-10, 7, 2, 2, 1.2], [10, 7, 2, 2, 1.2], [0, 3, 6, 1.2, 1.4], [-12, -3, 1.5, 1.5, 6],
          [12, -3, 1.5, 1.5, 6], [-5, -8, 1.5, 1.5, 6], [5, -8, 1.5, 1.5, 6], [0, -12, 4, 1.2, 1.4]],
        robots: [[-13, -16, "pulse"], [-5, -15, "scrapper"], [5, -15, "flux"], [13, -16, "despair"]] },
      { size: [40, 46],
        obstacles: [[-10, 10, 2, 2, 1.2], [10, 10, 2, 2, 1.2], [-4, 5, 1.5, 1.5, 6], [4, 5, 1.5, 1.5, 6],
          [-14, -2, 3, 1.2, 1.4], [14, -2, 3, 1.2, 1.4], [0, -3, 6, 1.2, 1.4], [-8, -10, 1.5, 1.5, 6],
          [8, -10, 1.5, 1.5, 6], [-15, -15, 2, 2, 1.2], [15, -15, 2, 2, 1.2], [0, -15, 4, 1.2, 1.4]],
        robots: [[-16, -20, "sky"], [-8, -19, "burner"], [0, -18, "obsidian"], [8, -19, "widow"],
          [16, -20, "trench"]] }
    ]
  },
  { // 10: the fire-breathing boss (one stage)
    accent: 0xff3311, song: "boss",
    robot: { health: 150, speed: 2.6, accuracy: 0.035 },
    stages: [
      { size: [40, 48],
        obstacles: [[-10, 10, 2, 2, 1.2], [10, 10, 2, 2, 1.2], [-12, 0, 1.5, 1.5, 6], [12, 0, 1.5, 1.5, 6],
          [-6, 4, 3, 1.2, 1.4], [6, 4, 3, 1.2, 1.4], [-12, -12, 1.5, 1.5, 6], [12, -12, 1.5, 1.5, 6]],
        robots: [[-14, -18, "despair"], [14, -18, "sky"]],
        boss: [0, -16, "fire"] }
    ]
  }
];
