// All the numbers that decide how the game plays. Change them here.
// Distances are in squares, times in seconds.

const ROWS = 4;
const COLS = 8;

const START_ENERGY = 150;
const ENERGY_VALUE = 25;          // how much one piece of energy gives
const SKY_ENERGY_EVERY = 8.5;     // energy rains from the sky this often
const ENERGY_LIFETIME = 14;       // a landed piece disappears after this long
const ENERGY_FALL_SPEED = 1.1;    // squares per second

const SHOT_DAMAGE = 20;           // the basic shooter's damage; others compare to it
const SHOT_SPEED = 5;

// The shooters, in the order they appear at the top of the screen.
//   health   how much punching it can take
//   every    seconds between attacks (or between making energy)
const SHOOTERS = {
  lid:    { name: "Lid",    cost: 50,  health: 300, every: 9 },
  basic:  { name: "Basic",  cost: 100, health: 300, every: 1.5, damage: SHOT_DAMAGE },
  boxer:  { name: "Boxer",  cost: 150, health: 450, every: 1.0, damage: SHOT_DAMAGE * 2, reach: 2, knockback: 0.3 },
  double: { name: "Double", cost: 200, health: 300, every: 1.5, damage: SHOT_DAMAGE },
  laser:  { name: "Laser",  cost: 300, health: 300, every: 1.5, damage: SHOT_DAMAGE * 2 },
  big:    { name: "Big",    cost: 350, health: 400, every: 0.5, damage: SHOT_DAMAGE },
  shield: { name: "Shield", cost: 75,  health: 1600, every: 1 },
  freezer:{ name: "Freezer", cost: 175, health: 300, every: 1.5, damage: SHOT_DAMAGE, slowFor: 4 },
  rocket: { name: "Rocket", cost: 275, health: 300, every: 3, damage: 40, blast: 1.1 },
  // Unlocked with the secret code. It charges up first, then explodes when a robot touches it.
  nova:   { name: "Nova",   cost: 25,  health: 300, every: 5, damage: 200, blast: 1.2 },
  // Unlocked with the invisible button in the main menu. The player can aim it by hand.
  minigun: { name: "Minigun", cost: 350, health: 400, every: 1.5, aimedEvery: 0.5, damage: SHOT_DAMAGE * 2 },
  // Won by beating the bosses, one each (see BOSS_PRIZES).
  web:      { name: "Web",      cost: 125, health: 300, every: 3,   damage: 10, stickFor: 2.5 },   // the robot it hits is stuck: can't walk or punch
  snow:     { name: "Snow",     cost: 225, health: 300, every: 5,   damage: 20, slowFor: 5, wholeRow: true },   // freezes every robot in its row
  bubble:   { name: "Bubble",   cost: 200, health: 300, every: 4,   damage: 20, pushBack: 2 },     // floats the robot 2 squares back
  glitch:   { name: "Glitch",   cost: 250, health: 300, every: 6,   damage: 60, zapBack: 3 },      // zaps the robot 3 squares back (full damage only on bosses)
  catapult: { name: "Catapult", cost: 225, health: 300, every: 3,   damage: 60, lobTime: 0.8 },    // lobs a coconut over everything
  flame:    { name: "Flame",    cost: 300, health: 350, every: 0.3, damage: 8, reach: 2.5 },      // burns every robot close in front of it
  royal:    { name: "Royal",    cost: 500, health: 600, every: 1.5, damage: SHOT_DAMAGE * 2 },     // fires in its row and the rows next to it
  hopper:   { name: "Hopper",   cost: 250, health: 300, every: 1.5, damage: 30, hops: 2.5 },   // jumps over attacks, then can jump again 2.5 seconds later
  choco:    { name: "Choco",    cost: 200, health: 300, every: 1.5, damage: 30, puddingFor: 5 }, // its pudding slows the robot down (like the freezer's ice)
  biter:    { name: "Biter",    cost: 175, health: 500, every: 1,   damage: 80, reach: 0.1 },    // no nozzle: it bites whatever touches it
  // A small Gaster Blaster: a laser down its whole row for `lasts` seconds, hitting every robot in it each LASER_TICK.
  gblaster: { name: "Blaster",  cost: 375, health: 300, every: 5,   damage: 30, lasts: 1.5 }
};
const HOP_TIME = 0.5;             // how long the Hopper is in the air
// Which shooter each boss gives when it's beaten. Not saved: they're gone when the game is closed.
const BOSS_PRIZES = { spider: "web", yeti: "snow", kraken: "bubble", glitch: "glitch", gorilla: "catapult", dragon: "flame", king: "royal", mega: "hopper", choco: "choco", croc: "biter", gaster: "gblaster" };
const TEAM_SIZE = 11;             // how many shooters fit at the top. With more, the player picks a team.
const KNOCKBACK_SPEED = 2.5;      // how fast a punched robot slides backward
const SLOWED = 0.5;               // a frozen robot walks and punches at half speed
const SHOOTER_ORDER = ["lid", "shield", "basic", "boxer", "freezer", "double", "rocket", "laser", "big"];     // the team: the cards at the top
const STARTING_TEAM = [...SHOOTER_ORDER];      // what the player starts with (and gets back after a reset)
const OWNED = [...SHOOTER_ORDER];      // every shooter the player has; "nova", "minigun" and the prizes are added when won
// Gives the player a new shooter. It goes straight into the team if there's room.
function own(kind) {
  if (OWNED.includes(kind)) return false;
  OWNED.push(kind);
  if (SHOOTER_ORDER.length < TEAM_SIZE) SHOOTER_ORDER.push(kind);
  return true;
}
const BULLET_SPEED = 9;

// The robots.
//   armor   part of the health that is armor; it falls off when that much is gone
//   base    which robot it's drawn as (in each arena's look);  size  how big it's drawn
const ROBOTS = {
  basic: { health: 160, armor: 0,   speed: 0.15, punchEvery: 1.6, punchDamage: 40 },
  tough: { health: 400, armor: 240, speed: 0.15, punchEvery: 1.6, punchDamage: 40 },
  // The newer robots. They show up bit by bit in the later levels (see SPECIALS).
  zoomer: { base: "basic", size: 0.78, health: 90, armor: 0, speed: 0.38, punchEvery: 1.2, punchDamage: 25 },     // small and fast
  jumper: { base: "basic", health: 160, armor: 0, speed: 0.15, punchEvery: 1.6, punchDamage: 40, jumps: true },     // hops over the first shooter in its way
  bigbot: { base: "tough", size: 1.4, health: 1400, armor: 500, speed: 0.08, punchEvery: 2.4, punchDamage: 160, heavy: true }   // can't be pushed back
};
const JUMP_TIME = 0.6;            // seconds a jump takes
// When the newer robots start to show up (levels counted from 0, so 2 is level 3). From the
// 3rd wave of a level on, one basic robot of each wave becomes one of them; in the big wave,
// one tough robot becomes a Big Bot.
const SPECIALS = { zoomer: 2, jumper: 3, bigbot: 4 };
// The BONUS arena's enemies: red basic shooters with legs, which fire at your shooters in their row.
const WALKER = { every: 5, damage: 10 };

// The boss. It hovers on the right and covers two rows at a time.
//   angryAt   below this part of its health it gets faster and drops more robots
const BOSS = {
  kind: "factory",
  health: 2800, armor: 0, angryAt: 0.5,
  warning: 10,                    // seconds between the warning and the boss flying in
  moveSpeed: 0.9,
  shootEvery: 3.8, angryShootEvery: 2.8, boltDamage: 25, boltSpeed: 4,
  hatchAfter: 6, angryHatchAfter: 5,      // seconds of hovering before the hatch opens
  robots: ["basic"], angryRobots: ["basic", "basic"]      // what comes out each time
};

// The Supernova boss: a big star with cool glasses. It fires a row of stars at one shooter,
// dodges out of the way of shots, and robots keep coming out of the portals. It has 4 more
// attacks, which it takes turns with.
const STAR_BOSS = {
  // Its health: 2.5 times the Robot Factory's, then 1.3 times less.
  kind: "star", health: Math.round(BOSS.health * 2.5 / 1.3), armor: 0, angryAt: 0.5,
  warning: 10, moveSpeed: 0.9, dodgeSpeed: 4.5,
  moveEvery: 5,                                      // seconds before it floats to other rows
  shootEvery: 5, angryShootEvery: 3.5,              // seconds between attacks
  attacks: ["row", "rain", "dash", "flash", "blast"],
  rainStars: 3, rainDamage: 60,                      // stars falling from the sky on 3 shooters
  dashDamage: 80, dashSpeed: 8, dashTo: 2,           // rams along a row, to column 2
  stunFor: 3, angryStunFor: 4,                       // its flash: shooters in its rows can't shoot
  blastReach: 3, blastDamage: 50,                    // a ring that hits every shooter this close
  stars: 5, starDamage: 20, starSpeed: 4.5,          // one row of stars: 5 of them, one after another
  dodgeEvery: 5, angryDodgeEvery: 3.5,               // how soon it can dodge again
  robotEvery: 8, angryRobotEvery: 5.5                // a robot from a portal
};

// The Violence boss: a giant robot spider. It scuttles between rows and takes turns with 4 attacks.
const SPIDER_BOSS = {
  kind: "spider", health: 3500, armor: 0, angryAt: 0.5,
  warning: 10, moveSpeed: 1, moveEvery: 5,
  shootEvery: 4.5, angryShootEvery: 3.2,             // seconds between attacks
  attacks: ["web", "eggs", "stomp", "goo"],
  webFor: 4, angryWebFor: 5, webSpeed: 4,            // a web ball: the shooter it hits can't shoot for a while
  eggs: 2, hatchAfter: 3,                            // eggs that hatch into spiders
  stompReach: 2.5, stompDamage: 70,                  // stomps on shooters close to it, in its rows
  gooDamage: 40, gooTime: 1,                         // a goo blob that splashes a shooter and the ones next to it
  robotEvery: 9, angryRobotEvery: 6                  // a spider from the tunnels
};

// Endless mode. Times in seconds.
const ENDLESS = {
  firstWave: 20,                 // time to get ready before the first wave
  waveEvery: 16,                 // seconds between waves (plus the time the wave takes to come out)
  breather: 8,                   // when every robot is beaten, the next wave comes this soon
  gap: 1.5,                      // seconds between the robots of one wave
  basics: 1, basicsPerWave: 0.7, // basic robots: 1, plus 0.7 more each wave
  toughsFrom: 3, toughsPerWave: 0.4,     // tough robots: from wave 3 on, 0.4 more each wave
  bossEvery: 5,                  // every 5th wave is a boss
  bossWarning: 8, afterBoss: 6,
  bossWait: 25,                  // the boss waits for the robots to be beaten, but not longer than this
  healthGrow: 0.1,               // robots get 10% more health each wave
  bossGrow: 0.5                  // after all the bosses, they come back with 50% more health each time
};
const DRAGON_FALL = 3.5;         // how long the beaten lava dragon lies on the ground

// The attacks the bosses of the newer arenas can have. Each one does one of these things,
// and looks its own way:
//   lob    flies in an arc and splashes a shooter and the ones next to it
//   rain   falls from the sky on a few shooters, with glowing marks first
//   eggs   new robots appear next to the boss after a moment
//   stun   after a warning, shooters in the boss's rows can't shoot for a while
//   ring   after a warning, hits every shooter close to the boss (look: its color)
//   slam   after a row flashes red, hits every shooter in that row
//   bubble traps one shooter;  lag  a few shooters anywhere freeze up;  beam  a row of pixels at one shooter
//   swap   two shooters trade places;  warp  one shooter is sent to an empty square
//   drain  takes energy away;  blackout  the screen goes dark;  rush  robots jump closer
// (An attack can be in a boss's list more than once, to come more often. Never twice in a row.)
// Some have extras: count (how many fall), copy (copies robots), spread (shots at different shooters),
// reach and damage (for a ring), rows (a slam on 2 rows), lasts and share (a laser down the whole row for
// `lasts` seconds, that takes away `share` of the full health of each shooter in it).
const ATTACKS = {
  snowball: { does: "lob", look: "snow" },      icicles: { does: "rain", look: "icicle" },
  snowmen: { does: "eggs", look: "snow" },      freeze: { does: "stun", look: "ice" },
  slam: { does: "slam", look: "tentacle" },     ink: { does: "stun", look: "ink" },
  bubble: { does: "bubble" },                   whirlpool: { does: "ring", look: "#5fe0d0" },
  pixels: { does: "rain", look: "pixel" },      lag: { does: "lag" },
  copy: { does: "eggs", look: "copy" },         beam: { does: "beam", look: "pixel" },
  coconut: { does: "lob", look: "coconut" },    vine: { does: "slam", look: "vine" },
  pound: { does: "ring", look: "#c9a26b" },     monkeys: { does: "eggs", look: "vine" },
  fireball: { does: "lob", look: "fire" },      breath: { does: "slam", look: "fire" },
  meteors: { does: "rain", look: "rock" },      eruption: { does: "ring", look: "#ff7a2e" },
  blaster: { does: "beam", look: "spark" },     sparks: { does: "rain", look: "spark" },
  shockwave: { does: "ring", look: "#8ff3ff" }, minis: { does: "eggs", look: "pad" },
  pudding: { does: "lob", look: "pudding" },    puddingRain: { does: "rain", look: "pudding" },
  sticky: { does: "stun", look: "pudding" },    minibars: { does: "eggs", look: "wrapper" },
  tail: { does: "slam", look: "tail" },         tailSpin: { does: "ring", look: "#6fbf4a" },
  chomp: { does: "bite" },                      crocEggs: { does: "eggs", look: "crocEgg" },
  blasters: { does: "beam", look: "gaster" },   hands: { does: "rain", look: "hand" },
  darkness: { does: "stun", look: "void" },     voidRing: { does: "ring", look: "#ffffff" },
  bigBlaster: { does: "slam", look: "skull", lasts: 3, share: 0.8 }, voidOrb: { does: "lob", look: "void" },
  followers: { does: "eggs", look: "voidHole" }, static: { does: "lag", look: "void" },
  swap: { does: "swap" },
  eyeRain: { does: "rain", look: "eye", count: 6 },
  mirror: { does: "eggs", look: "voidHole", copy: true }, scatter: { does: "beam", look: "gaster", spread: true },
  bigRing: { does: "ring", look: "#9a9a9a", reach: 4.5, damage: 35 }, drain: { does: "drain", amount: 75 },
  blackout: { does: "blackout" },               warp: { does: "warp" },
  rush: { does: "rush" },                       doubleBlaster: { does: "slam", look: "skull", rows: 2, lasts: 3, share: 0.8 }   // fired by 2 Gaster Blasters
};

// The bosses of the newer arenas. Each moves between rows, robots keep coming while it fights,
// and it takes turns with its attacks, never the same one twice in a row.
const MONSTER = {
  armor: 0, angryAt: 0.5, warning: 10, moveSpeed: 1, moveEvery: 5,
  shootEvery: 4.5, angryShootEvery: 3.2,             // seconds between attacks
  lobDamage: 45, lobTime: 1.1,
  rainCount: 3, rainDamage: 60,
  eggs: 2, hatchAfter: 3,
  stunFor: 3, angryStunFor: 4,
  blastReach: 3, blastDamage: 50,
  slamDamage: 70, slamTo: 2,                         // the slam reaches to column 2
  bubbleFor: 4, angryBubbleFor: 5, bubbleSpeed: 3.5,
  lagCount: 3,
  beamCount: 6, beamDamage: 18, beamSpeed: 5,
  robotEvery: 9, angryRobotEvery: 6                  // a robot from the right side
};

// Frostbite: a giant robot yeti.
const YETI_BOSS = { ...MONSTER, kind: "yeti", health: 3500, attacks: ["snowball", "freeze", "icicles", "snowmen"] };

// Abyss: a robot kraken.
const KRAKEN_BOSS = { ...MONSTER, kind: "kraken", health: 3700, attacks: ["slam", "ink", "bubble", "whirlpool"] };

// Gl1TcH: a broken giant computer screen. It doesn't move between rows: it jumps.
const GLITCH_BOSS = {
  ...MONSTER, kind: "glitch", health: 4000, teleport: true, moveEvery: 4,
  attacks: ["pixels", "lag", "copy", "beam"],
  rainCount: 4, rainDamage: 50, hatchAfter: 2
};

// Jungle: a giant robot gorilla.
const GORILLA_BOSS = { ...MONSTER, kind: "gorilla", health: 3800, attacks: ["coconut", "vine", "pound", "monkeys"] };

// Volcano: a robot dragon.
const DRAGON_BOSS = { ...MONSTER, kind: "dragon", health: 4000, attacks: ["fireball", "breath", "meteors", "eruption"] };

// Chocolate Land: a giant chocolate bar that throws chocolate pudding.
const CHOCO_BOSS = { ...MONSTER, kind: "choco", health: 4100, attacks: ["pudding", "puddingRain", "sticky", "minibars"] };

// Swamp: a giant robot crocodile. Its bite breaks the shooter closest to it.
const CROC_BOSS = { ...MONSTER, kind: "croc", health: 4300, attacks: ["tail", "tailSpin", "chomp", "crocEggs"] };

// BONUS: the Mega Basic, a giant red basic shooter with legs.
const MEGA_BOSS = { ...MONSTER, kind: "mega", health: 4200, attacks: ["blaster", "sparks", "shockwave", "minis"], beamDamage: 20 };

// The secret boss: W. D. Gaster, a black and white pixel man. The secret code GASTER brings him.
// He doesn't walk between rows: he vanishes and shows up in another one.
const GASTER_BOSS = {
  ...MONSTER, kind: "gaster", health: 6666, teleport: true, moveEvery: 4,
  angryAt: 0,                                        // he never gets angry
  attacks: ["blasters", "hands", "darkness", "voidRing", "bigBlaster", "voidOrb", "followers", "static", "swap",
    "eyeRain", "mirror", "scatter", "bigRing", "drain", "blackout", "warp", "rush", "doubleBlaster",
    "bigBlaster", "doubleBlaster", "bigBlaster", "doubleBlaster", "bigBlaster", "doubleBlaster", "bigBlaster", "doubleBlaster"],   // the Gaster Blasters are in 5 times: he uses them a lot
  shootEvery: 4, angryShootEvery: 2.8, beamCount: 8, beamDamage: 18, rainCount: 4, rainDamage: 55,
  robotEvery: 10, angryRobotEvery: 7
};

const GLITCH_FOLLOW_UP = 1.2;    // after Gaster glitches shooters, his next attack comes this soon
const LASER_TICK = 0.25;         // a lasting laser hurts this often
const GASTER_VANISH = 2.2;       // when he's beaten, he doesn't blow up: he vanishes, in this many seconds (as long as his sound)

// FINAL BOSS: the Robot King. It has an attack from every arena, and robots from every arena fight for it.
const KING_BOSS = {
  ...MONSTER, kind: "king", health: 5025,
  attacks: ["snowball", "icicles", "slam", "bubble", "lag", "copy", "fireball", "pound"],
  shootEvery: 4, angryShootEvery: 3, hatchAfter: 2.5,
  robotEvery: 8, angryRobotEvery: 5.5
};

// ---- Weather ----
// Some arenas have weather that comes and goes: it starts after `first` seconds, lasts `lasts`
// seconds, then stops for `gap` seconds, and so on.
//   rain: robots walk and shots fly slower;  snow: a snowstorm hides the right part of the platform
const WEATHER = { ice: "snow", swamp: "rain", jungle: "rain" };
const WEATHER_TIME = { first: 20, lasts: 15, gap: 25 };
const RAIN_SLOW = 0.75;           // in the rain, robots and shots move at 75% speed

// ---- Daily challenge ----
// One level a day with a special rule. The day picks the level and the rule.
//   speed / health: robots are this many times as fast / as strong;  noSky: no energy from the sky
//   cheap: shooters cost this part of their price;  allTough: every robot is armored
//   team: only these shooters;  start: energy at the start
const DAILY_RULES = [
  { name: "SPEEDY ROBOTS", help: "Robots walk 1.5 times as fast.", speed: 1.5 },
  { name: "TOUGH CROWD", help: "Every robot has double health.", health: 2 },
  { name: "NO SKY ENERGY", help: "No energy falls from the sky. Use your lids!", noSky: true },
  { name: "HALF PRICE", help: "Shooters cost half, but robots have 1.5 times the health.", cheap: 0.5, health: 1.5 },
  { name: "ALL ARMORED", help: "Every robot is armored.", allTough: true },
  { name: "SMALL TEAM", help: "Only Lids, Shields, Basics and Boxers.", team: ["lid", "shield", "basic", "boxer"] },
  { name: "RICH START", help: "Start with 1000 energy, but no lids.", start: 1000, team: ["shield", "basic", "boxer", "freezer", "double", "rocket", "laser", "big"] }
];

// ---- Stars and achievements (saved in the browser) ----
// Stars for beating a level: 3 if no shooter was broken, 2 if 1 or 2 were, otherwise 1.
const STARS_FOR = (broken) => broken === 0 ? 3 : broken <= 2 ? 2 : 1;
const ACHIEVEMENTS = [
  { id: "win", name: "First Win", help: "Beat any level." },
  { id: "boss", name: "Boss Beater", help: "Beat any boss." },
  { id: "prize", name: "Prize Winner", help: "Win a shooter from a boss." },
  { id: "flawless", name: "Flawless", help: "Beat a boss level without losing a shooter." },
  { id: "stars10", name: "Star Student", help: "Get 3 stars on 10 levels." },
  { id: "stars30", name: "Superstar", help: "Get 3 stars on 30 levels." },
  { id: "wave10", name: "Survivor", help: "Reach wave 10 in Endless." },
  { id: "wave30", name: "Endless Legend", help: "Reach wave 30 in Endless." },
  { id: "daily", name: "Daily Hero", help: "Finish a daily challenge." },
  { id: "bigbot", name: "Big Game Hunter", help: "Break a Big Bot." },
  { id: "king", name: "King Slayer", help: "Beat the Robot King." },
  { id: "book", name: "Robot Expert", help: "Meet every robot and boss in the Robot Book." }
];
