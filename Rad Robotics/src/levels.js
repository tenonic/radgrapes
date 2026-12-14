// The levels. Each is a list of waves: [seconds from the start, basic robots, tough robots].
// The last wave of a level is the big one.

const LEVELS = [
  [[25, 1, 0], [45, 1, 0], [65, 1, 0], [85, 2, 0], [105, 3, 0]],
  [[25, 1, 0], [45, 1, 0], [63, 2, 0], [81, 2, 0], [99, 1, 1], [119, 3, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [135, 4, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [133, 3, 1], [153, 5, 2]],
  [[25, 1, 0], [43, 1, 0], [60, 2, 0], [77, 2, 1], [94, 3, 0], [111, 2, 2], [128, 4, 1], [145, 3, 2], [165, 6, 3]],
  // The Supernova arena, unlocked with the secret code.
  [[22, 1, 0], [38, 2, 0], [54, 2, 0], [70, 2, 1], [86, 3, 1], [102, 4, 0], [118, 3, 2], [134, 4, 2], [154, 7, 3]]
];

// The level that ends with the boss (0 is level 1). It comes when every robot is beaten.
const BOSS_LEVEL = 4;
const NOVA_LEVEL = 5;
const levelName = (i) => i === NOVA_LEVEL ? "SUPERNOVA" : "LEVEL " + (i + 1);
