// The levels. Each is a list of waves: [seconds from the start, basic robots, tough robots].
// The last wave of a level is the big one.

const LEVELS = [
  [[25, 1, 0], [45, 1, 0], [65, 1, 0], [85, 2, 0], [105, 3, 0]],
  [[25, 1, 0], [45, 1, 0], [63, 2, 0], [81, 2, 0], [99, 1, 1], [119, 3, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [135, 4, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [133, 3, 1], [153, 5, 2]],
  [[25, 1, 0], [43, 1, 0], [60, 2, 0], [77, 2, 1], [94, 3, 0], [111, 2, 2], [128, 4, 1], [145, 3, 2], [165, 6, 3]],
  // The Supernova arena, unlocked with the secret code: 5 more levels, getting harder.
  [[22, 1, 0], [40, 1, 0], [58, 2, 0], [76, 2, 0], [94, 2, 1], [114, 4, 1]],
  [[22, 1, 0], [38, 2, 0], [54, 2, 0], [70, 2, 1], [88, 3, 1], [106, 3, 1], [126, 5, 2]],
  [[22, 1, 0], [38, 2, 0], [54, 2, 0], [70, 2, 1], [86, 3, 1], [102, 4, 0], [118, 3, 2], [134, 4, 2], [154, 7, 3]],
  [[20, 1, 0], [35, 2, 0], [50, 2, 1], [65, 3, 0], [80, 3, 1], [95, 3, 2], [110, 4, 1], [125, 4, 2], [140, 4, 2], [158, 6, 3]],
  [[20, 1, 0], [35, 2, 0], [50, 2, 1], [65, 3, 0], [80, 3, 1], [95, 4, 1], [110, 3, 2], [125, 4, 2], [142, 4, 2], [160, 7, 3]]
];

// Levels are counted from 0, so 4 is level 5.
const BOSS_LEVEL = 4;                             // the boss comes when every robot is beaten
const NOVA_LEVEL = 5;                             // the first Supernova level
const BOSS_LEVELS = [BOSS_LEVEL, LEVELS.length - 1];        // the last Supernova level has the boss too
const inSpace = (i) => i >= NOVA_LEVEL;
const levelName = (i) => inSpace(i) ? "SUPERNOVA " + (i - NOVA_LEVEL + 1) : "LEVEL " + (i + 1);
