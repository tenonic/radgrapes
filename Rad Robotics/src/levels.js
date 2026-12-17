// The levels. Each is a list of waves: [seconds from the start, basic robots, tough robots].
// The last wave of a level is the big one.

// The 5 levels of every arena after the first one, getting harder.
const ARENA_WAVES = [
  [[22, 1, 0], [40, 1, 0], [58, 2, 0], [76, 2, 0], [94, 2, 1], [114, 4, 1]],
  [[22, 1, 0], [38, 2, 0], [54, 2, 0], [70, 2, 1], [88, 3, 1], [106, 3, 1], [126, 5, 2]],
  [[22, 1, 0], [38, 2, 0], [54, 2, 0], [70, 2, 1], [86, 3, 1], [102, 4, 0], [118, 3, 2], [134, 4, 2], [154, 7, 3]],
  [[20, 1, 0], [35, 2, 0], [50, 2, 1], [65, 3, 0], [80, 3, 1], [95, 3, 2], [110, 4, 1], [125, 4, 2], [140, 4, 2], [158, 6, 3]],
  [[20, 1, 0], [35, 2, 0], [50, 2, 1], [65, 3, 0], [80, 3, 1], [95, 4, 1], [110, 3, 2], [125, 4, 2], [142, 4, 2], [160, 7, 3]]
];

// Every arena has 5 levels, and the last one has a boss.
//   look     the background, the enemies and the boss
//   enemy    for "A ... GOT IN!"
//   colors   its buttons in the menu: normal and under the mouse
const ARENAS = [
  { name: "LEVEL", look: "workshop", enemy: "ROBOT", boss: BOSS, bossName: "ROBOT FACTORY" },
  { name: "SUPERNOVA", look: "space", enemy: "ROBOT", boss: STAR_BOSS, bossName: "SUPERNOVA STAR", colors: ["#ff5fa8", "#ff8fc4"], locked: true },   // unlocked with the secret code
  { name: "VIOLENCE", look: "lair", enemy: "SPIDER", boss: SPIDER_BOSS, bossName: "GIANT SPIDER", colors: ["#9b5cd6", "#b47ff0"] },
  { name: "FROSTBITE", look: "ice", enemy: "SNOWBOT", boss: YETI_BOSS, bossName: "ICE YETI", colors: ["#7fd4ff", "#b5e8ff"] },
  { name: "ABYSS", look: "sea", enemy: "CRAB", boss: KRAKEN_BOSS, bossName: "ROBO KRAKEN", colors: ["#25b8a8", "#4fd8c8"] },
  { name: "Gl1TcH", look: "glitch", enemy: "GL1TCH", boss: GLITCH_BOSS, bossName: "THE Gl1TcH", colors: ["#39e86a", "#7dff9e"] },
  { name: "JUNGLE", look: "jungle", enemy: "MONKEY", boss: GORILLA_BOSS, bossName: "MECHA GORILLA", colors: ["#5cb85c", "#8ad88a"] },
  { name: "VOLCANO", look: "volcano", enemy: "LAVA BOT", boss: DRAGON_BOSS, bossName: "LAVA DRAGON", colors: ["#ff7a2e", "#ffa060"] },
  { name: "CHOCOLATE LAND", look: "choco", enemy: "CHOCO BAR", boss: CHOCO_BOSS, bossName: "GIANT CHOCO BAR", colors: ["#8b5a2b", "#b07a45"] },
  { name: "BONUS", look: "bonus", enemy: "WALKER", boss: MEGA_BOSS, bossName: "MEGA BASIC", colors: ["#ff6b5e", "#ff9a90"], shoots: true },   // its enemies fire back
  { name: "SWAMP", look: "swamp", enemy: "CROC", boss: CROC_BOSS, bossName: "GIANT CROC", colors: ["#3f7a3a", "#5fa05a"] },
  { name: "FINAL BOSS", look: "final", enemy: "ROBOT", boss: KING_BOSS, bossName: "THE ROBOT KING", colors: ["#e0404a", "#ff7078"], mixed: true },
  // Hidden: only the secret code GASTER goes here, straight to the boss.
  { name: "GASTER", look: "void", enemy: "ROBOT", boss: GASTER_BOSS, bossName: "W. D. GASTER", colors: ["#d8d8d8", "#ffffff"], hidden: true }
];
// Endless mode: robots from every arena. It starts in the throne room, then changes after each boss.
const ENDLESS_ARENA = { name: "ENDLESS", look: "final", enemy: "ROBOT", mixed: true };
// In the FINAL BOSS arena, the robots come from every arena.
const MIXED_LOOKS = ["workshop", "lair", "ice", "sea", "glitch", "jungle", "volcano", "choco", "swamp"];
const ARENA_SIZE = 5;

const LEVELS = [
  [[25, 1, 0], [45, 1, 0], [65, 1, 0], [85, 2, 0], [105, 3, 0]],
  [[25, 1, 0], [45, 1, 0], [63, 2, 0], [81, 2, 0], [99, 1, 1], [119, 3, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [135, 4, 1]],
  [[25, 1, 0], [43, 1, 0], [61, 2, 0], [79, 1, 1], [97, 3, 0], [115, 2, 1], [133, 3, 1], [153, 5, 2]],
  [[25, 1, 0], [43, 1, 0], [60, 2, 0], [77, 2, 1], [94, 3, 0], [111, 2, 2], [128, 4, 1], [145, 3, 2], [165, 6, 3]],
  ...ARENAS.slice(1).flatMap(() => ARENA_WAVES)
];

// Levels are counted from 0, so 4 is level 5.
const arenaOf = (i) => ARENAS[Math.floor(i / ARENA_SIZE)];
const firstLevel = (a) => a * ARENA_SIZE;                 // the first level of arena number a
const bossLevel = (a) => a * ARENA_SIZE + ARENA_SIZE - 1; // and its boss level
const BOSS_LEVELS = ARENAS.map((_, a) => bossLevel(a));
const NOVA_LEVEL = firstLevel(1);                         // the first Supernova level
const GASTER_LEVEL = bossLevel(ARENAS.findIndex((a) => a.hidden));
const levelName = (i) => arenaOf(i).name + " " + (i % ARENA_SIZE + 1);
