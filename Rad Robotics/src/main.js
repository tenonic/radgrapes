// Connects everything: the mouse and keyboard, the levels, and the game loop.

const canvas = document.getElementById("game");
const renderer = createRenderer(canvas);

const ui = {
  time: 0,
  selected: null,        // the kind of shooter picked from the cards, or "hammer"
  swing: null,           // the hammer hitting a square: { row, col, left }
  hoverHammer: false,
  cell: null,            // the square under the mouse: { row, col }
  hoverCard: -1,
  poor: 0,               // the energy number turns red for this long
  banner: 0, bannerText: "",
  flying: [],            // collected energy on its way to the counter
  overlay: null,         // the menu, pause, win and lose screens
  whiteout: 0,           // the screen flashes white for this long
  inkout: 0,             // the screen goes dark with ink for this long
  credits: -1,           // seconds into the credits, or -1 when they're not rolling
  hoverButton: null      // the menu button under the mouse
};
const SECRET_CODE = "SUPERNOVA";
const HINT_GLITCH_AT = 6;      // seconds on the Robot Factory win screen before "SUPERNOVA" glitches into "GASTER"
const HINT_GLITCH_FOR = 1;     // how long the glitch lasts
let unlocked = false;    // not saved: locked again every time the game opens
let allOpen = false;     // the code RADGRAPES opens every level and boss. Not saved either: gone when the page reloads
const mouse = { x: 0, y: 0 };
let screen = "menu";     // "menu", "playing", "paused", "won", "lost" or "finished"
let levelIndex = 0;
let game = null;
let musicWasOn = false;
let practice = false;    // straight to the boss, without the rest of the level
let bestWave = 0;        // the best endless run (saved)
let newPrize = null;     // a shooter just won from a boss, to show on the win screen
let endDelay = 0;        // a short wait before the win or lose screen
// ---- Saved in the browser: the campaign (stars on beaten levels), shooters won, the team, the best
// Endless wave, achievements, the Robot Book and the daily challenge. (The secret code is not saved.)
const SAVE_KEY = "radRobotics";
const saved = (() => {
  const empty = { stars: {}, badges: [], met: [], daily: "", owned: [], team: [], bestWave: 0 };
  try { return { ...empty, ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") }; } catch (e) { return empty; }
})();
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e) { /* the browser won't save: play on anyway */ }
}
// Shooters won and the team are saved, but not the Nova (it comes with the secret code, which isn't saved).
// The shooters from the RADGRAPES code aren't saved either: they're gone when the page reloads.
const cheatShooters = new Set();
function saveShooters() {
  if (daily) return;                       // the daily challenge's team is only for today's level
  const keep = (k) => k !== "nova" && !cheatShooters.has(k);
  saved.owned = OWNED.filter(keep);
  saved.team = SHOOTER_ORDER.filter(keep);
  save();
}
// Back from last time.
for (const k of saved.owned) if (SHOOTERS[k] && !OWNED.includes(k)) OWNED.push(k);
if (saved.team.length) SHOOTER_ORDER.splice(0, SHOOTER_ORDER.length, ...saved.team.filter((k) => OWNED.includes(k)));
// Empty spots in the team (like after the RADGRAPES shooters are gone) fill up again with shooters the player has.
for (const k of OWNED) if (SHOOTER_ORDER.length < TEAM_SIZE && !SHOOTER_ORDER.includes(k)) SHOOTER_ORDER.push(k);
bestWave = saved.bestWave || 0;

// ---- The campaign: levels open one by one ----
// A level is open when the one before it in its arena is beaten. An arena's first level opens when
// the boss of the arena before it is beaten. Supernova is a side arena: it opens with the secret code.
const beaten = (i) => !!saved.stars[i];
const campaignArenas = () => ARENAS.map((a, i) => i).filter((i) => !ARENAS[i].locked && !ARENAS[i].hidden);
function levelOpen(i) {
  const a = Math.floor(i / ARENA_SIZE), k = i % ARENA_SIZE;
  if (allOpen) return true;
  if (ARENAS[a].locked && !unlocked) return false;
  if (k > 0) return beaten(i - 1);
  if (ARENAS[a].locked) return true;
  const list = campaignArenas(), n = list.indexOf(a);
  return n === 0 || beaten(bossLevel(list[n - 1]));
}
// The arena after this one, if it's open.
function nextArena(a) {
  const list = campaignArenas(), next = ARENAS[a].locked ? list[1] : list[list.indexOf(a) + 1];
  return next !== undefined && levelOpen(firstLevel(next)) ? next : -1;
}
const bossBeaten = (a) => beaten(bossLevel(a));
// A new achievement: a gold box slides down at the top.
function award(id) {
  if (saved.badges.includes(id)) return;
  saved.badges.push(id);
  save();
  toasts.push(ACHIEVEMENTS.find((a) => a.id === id).name);      // shown one after another
}
const toasts = [];
function nextToast(dt) {
  ui.toast = Math.max(0, (ui.toast || 0) - dt);
  if (ui.toast > 0 || !toasts.length) return;
  ui.toastText = toasts.shift();
  ui.toast = 3;
  playSound("unlock");
}

// The Robot Book's pages. Robots are met when they first come; bosses when they arrive.
const BOOK_ROBOTS = [
  { look: "workshop", kind: "basic", name: "Robot", help: "Walks in and punches." },
  { look: "lair", kind: "basic", name: "Spider", help: "A robot spider from Violence." },
  { look: "ice", kind: "basic", name: "Snowbot", help: "A robot snowman on treads." },
  { look: "sea", kind: "basic", name: "Crab", help: "A robot crab from the Abyss." },
  { look: "glitch", kind: "basic", name: "Gl1TcH Bot", help: "A broken neon robot." },
  { look: "jungle", kind: "basic", name: "Monkey", help: "A robot monkey from the Jungle." },
  { look: "volcano", kind: "basic", name: "Lava Bot", help: "Made of hot glowing rock." },
  { look: "choco", kind: "basic", name: "Choco Bar", help: "Angry chocolate on legs." },
  { look: "bonus", kind: "basic", name: "Walker", help: "A Basic on legs. It fires back!" },
  { look: "swamp", kind: "basic", name: "Croc", help: "Snaps its way out of the Swamp." },
  { look: "workshop", kind: "zoomer", name: "Zoomer", help: "Small and very fast." },
  { look: "workshop", kind: "jumper", name: "Jumper", help: "Jumps over the first shooter." },
  { look: "workshop", kind: "bigbot", name: "Big Bot", help: "Huge, slow and very strong." }
].map((e) => ({ ...e, key: "robot:" + (e.kind === "basic" ? e.look : e.kind) }));
const BOSS_HELP = { factory: "Drops robots from its hatch.", star: "Throws stars and dashes.", spider: "Webs, eggs and stomps.", yeti: "Snowballs, ice and icicles.",
  kraken: "Tentacles, ink and bubbles.", glitch: "Pixel rain and LAG.", gorilla: "Coconuts and vine whips.", dragon: "Fireballs and fire breath.",
  choco: "Throws chocolate pudding.", mega: "A giant Basic with legs.", croc: "Tail smacks and big bites.", king: "The final boss.",
  gaster: "Secret. 9 attacks, and he vanishes." };
const BOOK_BOSSES = ARENAS.map((a) => ({ boss: true, kind: a.boss.kind, name: a.bossName, help: BOSS_HELP[a.boss.kind], key: "boss:" + a.boss.kind }));
function meet(key) {
  if (saved.met.includes(key)) return;
  saved.met.push(key);
  save();
  if ([...BOOK_ROBOTS, ...BOOK_BOSSES].every((e) => e.kind === "gaster" || saved.met.includes(e.key))) award("book");   // the secret boss isn't needed
}

const ROBOT_NAMES = { zoomer: "ZOOMER", jumper: "JUMPER", bigbot: "BIG BOT" };
const seenKinds = new Set();   // the newer robots already shown with a banner (not saved)

// What happens on screen when something happens in the game.
function onEvent(name, data) {
  if (!(name === "bossGone" && data.def.kind === "gaster")) playSound(name);     // Gaster vanishes quietly, with his own sound
  if (name === "fallApart") {
    const look = data.look || game.arena.look, tough = (data.def.base || data.kind) === "tough";
    const colors = {
      lair: tough ? ["#3a2347", "#241430", "#9b5cd6"] : ["#93a0ab", "#626e7a", "#ff4040"],
      ice: tough ? ["#d6e6f5", "#3d6fd1", "#93a0ab"] : ["#f4f8ff", "#e0474c", "#93a0ab"],
      sea: tough ? ["#3b5a8a", "#263c5e", "#c9b48a"] : ["#e2734f", "#a94b33", "#ffe27a"],
      glitch: tough ? ["#4b2f66", "#39ff6a", "#ff2bd6"] : ["#2f3550", "#39ff6a", "#ff2bd6"],
      jungle: tough ? ["#6b5a3a", "#5a6b3a", "#f0d2a8"] : ["#a8754a", "#7a5233", "#f0d2a8"],
      volcano: tough ? ["#2e2438", "#1a1424", "#ff7a2e"] : ["#3d302c", "#2a201e", "#ff7a2e"],
      swamp: tough ? ["#4a5a30", "#b8c0cc", "#2e381c"] : ["#5b6b34", "#3a4622", "#c9c18a"],
      choco: tough ? ["#d23a3a", "#ffcf3f", "#6b3a1e"] : ["#6b3a1e", "#8b5a2b", "#4a2612"],
      bonus: tough ? ["#c93a3a", "#c3ccd9", "#5d6c8c"] : ["#ff6b5e", "#5d6c8c", "#ffe27a"],
      void: tough ? ["#4a4a4a", "#262626", "#ffffff"] : ["#d8d8d8", "#8a8a8a", "#111111"]
    }[look] || (tough ? ["#8a6f63", "#5e4a42", "#d9534f"] : ["#93a0ab", "#626e7a", "#d9534f"]);
    renderer.scatter(data.x, data.row, colors, 11, 26);
  }
  if (name === "puddingHit") renderer.scatter(data.x, data.row, ["#5a2e14", "#8b5a2b"], 5, 10);
  if (name === "hatch") renderer.scatter(data.x, data.row, ["#e8e0f0", "#b49cc8"], 7, 14);
  if (name === "gooSplat") renderer.scatter(data.col + 0.5, data.row, ({ snow: ["#f4f8ff", "#c8dcf0"], coconut: ["#7a4a2a", "#f4ecd8"], fire: ["#ff7a2e", "#ffe27a"], pudding: ["#5a2e14", "#8b5a2b"], void: ["#000000", "#ffffff"] }[data.look] || ["#7ee04a", "#c8ff9a"]), 10, 12);
  if (name === "bossInk") { ui.inkout = 0.7; ui.inkBlack = false; }
  if (name === "bossBlackout") { ui.inkout = 3; ui.inkBlack = true; }           // Gaster turns off the lights
  if (name === "bossDrain") { ui.poor = 1; showBanner("-75 ENERGY!", 1.2); }
  if (name === "armorOff") renderer.scatter(data.x, data.row, ["#c3ccd9", "#e0b83c"], 6, 30);
  if (name === "hit") renderer.scatter(data.x - 0.15, data.row, ["#fff3b0", "#8ff3ff"], 2, 6);
  if (name === "shooterBroken") renderer.scatter(data.col + 0.5, data.row, ["#5d6c8c", "#39455f", "#8ff3ff"], 9, 20);
  if (name === "hammer") {
    ui.swing = { row: data.row, col: data.col, left: 0.25 };
    renderer.scatter(data.col + 0.5, data.row, ["#5d6c8c", "#39455f", "#8ff3ff"], 9, 20);
  }
  if (name === "nova") renderer.scatter(data.col + 0.5, data.row, ["#ffb23f", "#ffe89a", "#ff5fa8"], 14, 18);
  if (name === "bigWave") showBanner("BIG WAVE!", 2.4);
  if (name === "newLook") meet("robot:" + (data === "space" || data === "final" ? "workshop" : data));
  if (name === "newKind" && ROBOT_NAMES[data]) meet("robot:" + data);
  if (name === "bossArrives") meet("boss:" + data.def.kind);
  if (name === "fallApart" && data.kind === "bigbot") award("bigbot");
  if (name === "bossDying") { award("boss"); if (data.def.kind === "king") award("king"); }
  if (name === "wave" && data >= 10) award("wave10");
  if (name === "wave" && data >= 30) award("wave30");
  if (name === "weatherStart") showBanner(data === "rain" ? "IT'S RAINING!" : "SNOWSTORM!", 2);
  if (name === "newKind" && ROBOT_NAMES[data] && !seenKinds.has(data)) {     // the first time you meet a newer robot
    seenKinds.add(data);
    setTimeout(() => showBanner("NEW ROBOT: " + ROBOT_NAMES[data] + "!", 2.6), data === "bigbot" ? 2600 : 0);    // after BIG WAVE!
  }
  if (name === "bigWave") music.wild = true;
  if (name === "bossWarning") {
    music.stop();                      // a tense silence, then the boss's song
    showBanner("WARNING! BOSS!", 3);
  }
  if (name === "bossArrives") music.play({ king: FINAL_SONG, gaster: GASTER_SONG }[data.def.kind] || BOSS_SONG);     // the Robot King and Gaster have their own songs
  if (name === "bossAngry") {
    music.wild = true;
    showBanner("IT'S ANGRY!", 1.6);
  }
  if (name === "bossFlash") ui.whiteout = 0.3;
  if (name === "bossDying") {
    music.stop();
    const prize = BOSS_PRIZES[data.def.kind];      // beating a boss gives its shooter
    if (prize && (own(prize) || cheatShooters.delete(prize))) {     // (a shooter from the code becomes really won)
      newPrize = prize;
      saveShooters();
      award("prize");
      if (game.endless) setTimeout(() => showBanner("NEW SHOOTER: " + SHOOTERS[prize].name.toUpperCase() + "!", 3), 1500);
    }
  }
  if (name === "wave" && data % ENDLESS.bossEvery) showBanner("WAVE " + data, 2);
  if (name === "bossGone" && game.endless) music.play(SONG);
  if (name === "bossGone" && data.def.kind !== "dragon" && data.def.kind !== "gaster") {      // the dragon doesn't fall apart: it's knocked out
    const colors = { star: ["#ffcf3f", "#fff09a", "#ff7a3d", "#1b1430", "#ff5fa8"], spider: ["#93a0ab", "#626e7a", "#ff4040", "#c3ccd9", "#39455f"],
      yeti: ["#f4f8ff", "#c8d6e8", "#5d6c8c", "#a8e0ff", "#5fd0ff"], kraken: ["#8a4fc4", "#5a2f8a", "#5d6c8c", "#f0c8e8", "#e8f6ff"],
      glitch: ["#3a3f5c", "#39ff6a", "#ff2bd6", "#2be8ff", "#06180c"], gorilla: ["#3d3a40", "#8e9bb0", "#5d6c8c", "#ff4040", "#241325"],
      dragon: ["#c43a2e", "#e8b06a", "#8a2a20", "#ff7a2e", "#f4f0e0"], king: ["#5d6c8c", "#ffcf3f", "#a01e3a", "#1b1430", "#39e86a"],
      choco: ["#6b3a1e", "#8b5a2b", "#d23a3a", "#ffcf3f", "#5a2e14"],
      croc: ["#4a5a2a", "#2e3a1a", "#bfb27a", "#f4f0e0", "#d8c84a"],
      mega: ["#ff6b5e", "#b8392f", "#5d6c8c", "#ffcf3f", "#ffe27a"], gaster: ["#ffffff", "#000000", "#ffffff", "#000000", "#9a9a9a"] }[data.def.kind] || ["#a8434c", "#6b2531", "#e8b92f", "#39455f", "#ffd23f"];
    for (const x of [0, 0.7, 1.4]) renderer.scatter(data.x + x, data.y - 0.6, colors, 16, 40);
  }
  if (name === "won" || name === "lost") {
    endDelay = 1.4;
    music.stop();
  }
}

function showBanner(message, seconds) {
  ui.bannerText = message;
  ui.banner = seconds;
}

// Plays this level again, or starts a new endless run.
const restart = () => startLevel(levelIndex, practice, game.endless, false);

function startLevel(index, bossOnly = false, endless = false, pickTeam = true) {
  // With more shooters than fit at the top, the player picks a team first.
  if (pickTeam && OWNED.length > TEAM_SIZE) return showTeam(() => startLevel(index, bossOnly, endless, false));
  newPrize = null;
  levelIndex = index;
  practice = bossOnly;
  game = createGame(index, onEvent, endless ? { endless, bosses: ARENAS.filter((a, i) => (bossBeaten(i) || allOpen) && !a.hidden) } : { rules: daily && daily.rule });
  if (practice) game.skipToBoss();
  renderer.clearPieces();
  ui.selected = null;
  ui.flying = [];
  ui.swing = null;
  ui.overlay = null;
  endDelay = 0;
  screen = "playing";
  showBanner(endless ? "ENDLESS" : daily ? daily.rule.name : levelName(index), 2);
  music.play(SONG);
}
// Endless opens when the first boss is beaten, and only bosses already beaten come in it.
function startEndless() {
  if (!bossBeaten(0) && !allOpen) return showLocked("ENDLESS", "Beat the " + ARENAS[0].bossName + " (Main 5) to open Endless.");
  startLevel(0, false, true);
}
function showLocked(what, why) {
  playSound("no");
  showOverlay({ title: what + " IS LOCKED", color: "#ff7b6b", titleY: 220, linesY: 330, lines: [why], buttons: column(420, ["OK", showMenu]) });
  ui.overlay.buttons[0].back = true;
}

// ---- Menu screens ----

// Buttons under each other, in the middle of the screen: [label, what it does].
function column(y, ...items) {
  return items.map(([label, action], i) => ({ label, action, x: WIDTH / 2 - 150, y: y + i * 62, w: 300, h: 52, main: i === 0 }));
}
function showOverlay(overlay) {
  overlay.shownAt = ui.time;           // for things that change after a while
  ui.overlay = overlay;
  ui.hoverButton = null;
}

function showMenu() {
  screen = "menu";
  music.stop();
  game = createGame(0);                // an empty platform behind the menu
  renderer.clearPieces();
  Object.assign(ui, { selected: null, flying: [], swing: null, banner: 0 });
  endDelay = 0;
  endDaily();
  // Two columns of buttons.
  const left = column(280, ["PLAY", showLevels], ["ENDLESS", startEndless], ["BOSS FIGHT", showBosses], ["DAILY CHALLENGE", showDaily], ["ROBOT BOOK", () => showBook("robots")]);
  const right = column(280, ["ACHIEVEMENTS", showBadges], ["SECRET CODE", showCode], ["HOW TO PLAY", showHelp], ["CREDITS", () => rollCredits(true)], [soundLabel(), switchSound]);
  left.forEach((b) => b.x -= 160);
  right.forEach((b) => b.x += 160);
  right[0].main = false;
  if (saved.daily === dailyToday().key) left[3].label = "DAILY: DONE TODAY";
  const reset = { ...column(592, ["RESET", askReset])[0], main: false, colors: ["#b8343f", "#d94a55"] };
  showOverlay({ title: "RAD ROBOTICS", titleY: 90, castY: 208, buttons: [...left, ...right, reset] });
  // The invisible button: the upper left corner, also outside the picture when the window has another shape.
  if (!OWNED.includes("minigun")) ui.overlay.buttons.push({ secret: true, label: "", action: unlockMinigun, x: -5000, y: -5000, w: 5110, h: 5110 });
}
const soundLabel = () => muted ? "SOUND: OFF" : "SOUND: ON";
function switchSound() {
  toggleMute();
  music.setVolume();
  const button = ui.overlay && ui.overlay.buttons.find((b) => b.action === switchSound);
  if (button) button.label = soundLabel();
}

// The levels: 5 buttons for each arena, in three columns. Supernova only shows up after the secret code.
function showLevels() {
  const arenas = ARENAS.map((arena, a) => ({ arena, a })).filter(({ arena }) => (!arena.locked || unlocked || allOpen) && !arena.hidden);
  const size = 64, gap = 8, wide = ARENA_SIZE * (size + gap) - gap, buttons = [], labels = [];
  arenas.forEach(({ arena, a }, n) => {
    const left = WIDTH * (n % 3 * 2 + 1) / 6 - wide / 2, y = 150 + Math.floor(n / 3) * 132;
    labels.push({ text: arena.name === "LEVEL" ? "MAIN" : arena.name, x: left + wide / 2, y: y - 20 });
    for (let k = 0; k < ARENA_SIZE; k++) {
      const i = firstLevel(a) + k;
      const open = levelOpen(i);
      buttons.push({ label: String(k + 1), note: BOSS_LEVELS.includes(i) ? "BOSS" : "", stars: saved.stars[i] || 0, locked: !open, action: open ? () => startLevel(i) : () => playSound("no"),
        x: left + k * (size + gap), y, w: size, h: size, main: true, colors: open ? arena.colors : ["#39415a", "#39415a"] });
    }
  });
  showOverlay({
    title: "PICK A LEVEL", titleY: 72, labels,
    buttons: [...buttons, { ...column(660, ["BACK", showMenu])[0], main: false, back: true }]
  });
}

// Straight to a boss, in two columns. The Supernova boss can be picked once the code is unlocked.
function showBosses() {
  const bosses = ARENAS.map((arena, a) => ({ arena, a })).filter(({ arena }) => (!arena.locked || unlocked || allOpen) && !arena.hidden);
  const open = (a) => bossBeaten(a) || allOpen;
  const half = Math.ceil(bosses.length / 2);
  showOverlay({
    title: "PICK A BOSS", titleY: 90,
    buttons: [
      // Only bosses already beaten in the campaign can be picked.
      ...bosses.map(({ arena, a }, n) => ({ ...column(180 + n % half * 66, [open(a) ? arena.bossName : "???", open(a) ? () => startLevel(bossLevel(a), true) : () => playSound("no")])[0],
        x: WIDTH / 2 + (n < half ? -330 : 30), main: true, locked: !open(a), colors: open(a) ? arena.colors : ["#39415a", "#39415a"] })),
      { ...column(200 + half * 66, ["BACK", showMenu])[0], main: false, back: true }
    ]
  });
}

// ---- The secret code ----

function showCode() {
  showOverlay({
    title: "SECRET CODE", titleY: 170, code: "", wrong: 0,
    linesY: 420, lines: ["Type the code, then press Enter"],
    buttons: column(480, ["UNLOCK", tryCode], ["BACK", showMenu])
  });
  ui.overlay.buttons[1].back = true;
}
function typeCode(key) {
  const o = ui.overlay;
  if (key === "Backspace") o.code = o.code.slice(0, -1);
  else if (/^[a-z0-9]$/i.test(key) && o.code.length < 14) o.code += key.toUpperCase();
  else return false;
  return true;
}
function tryCode() {
  const o = ui.overlay;
  if (o.code === "GASTER") {           // the second code: straight into a fight with Gaster
    music.load(GASTER_SONG);           // his song starts loading now, so it's ready when he comes
    return startLevel(GASTER_LEVEL, true);
  }
  if (o.code === "RADGRAPES") {        // opens every level and boss (until the page is reloaded), and gives every shooter
    allOpen = true;
    for (const kind of Object.keys(SHOOTERS)) if (own(kind)) cheatShooters.add(kind);    // not saved: gone when the page reloads
    playSound("unlock");
    return showOverlay({
      title: "EVERYTHING OPEN!", color: "#ffcf5a", titleY: 170, linesY: 290,
      lines: ["Every level and every boss is open, and you have every shooter.", "It isn't saved: when the game reloads, it's all gone again."],
      buttons: column(420, ["PLAY", showLevels], ["MAIN MENU", showMenu])
    });
  }
  if (o.code !== SECRET_CODE) {
    o.code = "";
    o.wrong = 0.4;                     // the box shakes
    o.lines = ["That's not it. Try again!"];
    playSound("no");
    return;
  }
  unlockSupernova();
  playSound("unlock");
  showOverlay({
    title: "UNLOCKED!", color: "#ffcf5a", titleY: 120, show: "nova", showY: 275,
    linesY: 400, lines: ["New shooter: Nova, for 25 energy", "It charges up for 5 seconds, then explodes when a robot touches it.", "New arena: Supernova, with 5 more levels"],
    buttons: column(540, ["PLAY SUPERNOVA", () => startLevel(NOVA_LEVEL)], ["MAIN MENU", showMenu])
  });
}
function unlockMinigun() {
  own("minigun");
  saveShooters();
  playSound("unlock");
  showOverlay({
    title: "SECRET FOUND!", color: "#ffcf5a", titleY: 120, show: "minigun", showY: 275,
    linesY: 400, lines: ["New shooter: Minigun, for 350 energy", "Click it to aim. Then hold the mouse on a square to fire.", "Click it again to get back to normal."],
    buttons: column(540, ["PLAY", showLevels], ["MAIN MENU", showMenu])
  });
}
function unlockSupernova() {
  if (unlocked) return;
  unlocked = true;
  own("nova");
}

// What each prize shooter does, for the win screen.
const PRIZE_HELP = {
  web: "Its web sticks a robot in place for a moment.",
  snow: "Its big snowball freezes every robot in its row.",
  bubble: "Its bubble floats a robot 2 squares back.",
  glitch: "It zaps a robot 3 squares back. Strong against bosses.",
  catapult: "It throws coconuts over everything. Big damage.",
  flame: "It burns every robot close in front of it.",
  royal: "It fires in its own row and the rows next to it.",
  hopper: "It jumps over attacks, then can jump again soon.",
  choco: "Its chocolate pudding slows a robot down.",
  biter: "Its razor-sharp teeth bite any robot that touches it.",
  gblaster: "A Gaster Blaster! It fires a big laser down its whole row."
};

// Pick which shooters go on the cards at the top (up to TEAM_SIZE), then go.
function showTeam(go) {
  const chosen = SHOOTER_ORDER.slice(0, TEAM_SIZE), size = 104, gap = 10, perRow = Math.min(OWNED.length, 9);
  const left = WIDTH / 2 - (perRow * (size + gap) - gap) / 2;
  const cards = OWNED.map((kind, i) => ({ card: kind, label: "", x: left + i % perRow * (size + gap), y: 150 + Math.floor(i / perRow) * (size + 22), w: size, h: size + 12,
    action() {
      const n = chosen.indexOf(kind);
      if (n >= 0) chosen.splice(n, 1);
      else if (chosen.length < TEAM_SIZE) chosen.push(kind);
      else playSound("no");
      ui.overlay.lines = teamLines(chosen);
    } }));
  showOverlay({
    title: "PICK YOUR TEAM", titleY: 75, chosen, linesY: 480, lines: teamLines(chosen),
    buttons: [{ ...column(540, ["GO!", () => {
      if (!chosen.length) return playSound("no");
      SHOOTER_ORDER.splice(0, SHOOTER_ORDER.length, ...chosen);
      saveShooters();
      go();
    }])[0] }, { ...column(602, ["BACK", showMenu])[0], main: false, back: true }, ...cards]
  });
}
const teamLines = (chosen) => [`${chosen.length} / ${TEAM_SIZE} picked`, "Click shooters to add them to your team or take them out."];

function showHelp() {
  showOverlay({
    title: "HOW TO PLAY", titleY: 130, linesY: 230,
    lines: [
      "Don't let any robot reach the left side!",
      "Click the falling energy to collect it.",
      "Click a shooter at the top, then click a square to put it there.",
      "The lid shooter can't shoot, but it makes energy.",
      "Wrong place? Use the hammer to get rid of a shooter.",
      "1–9: pick a shooter     H: hammer     Esc: cancel or pause     M: sound on/off"
    ],
    buttons: [{ ...column(530, ["BACK", showMenu])[0], back: true }]
  });
}

// After the Robot King is beaten in a normal game (not from Boss Fight): "YOU WIN!", then the credits roll.
const CREDITS_TIME = 3 + 16;
// From the main menu, they start right away (without "YOU WIN!") and go back to the menu after.
let creditsFromMenu = false;
function rollCredits(fromMenu = false) {
  creditsFromMenu = fromMenu;
  screen = "credits";
  ui.overlay = null;
  ui.credits = fromMenu ? 3 : 0;
  music.play(SONG);
}
function endCredits() {
  ui.credits = -1;
  music.stop();
  if (creditsFromMenu) showMenu();
  else showEndScreen(true);
}

function showEndScreen(creditsDone = false) {
  ui.selected = null;
  const again = restart, menu = ["MAIN MENU", showMenu];
  const stars = game.state === "won" ? recordWin() : 0;
  if (game.state === "won" && daily) {
    screen = "finished";
    return showOverlay({ title: "CHALLENGE DONE!", color: "#ffe27a", titleY: 200, linesY: 310,
      lines: ["You beat today's challenge: " + daily.rule.name, "Come back tomorrow for a new one!"], buttons: column(420, menu, ["PLAY AGAIN", again]) });
  }
  if (game.state === "won" && BOSS_LEVELS.includes(levelIndex) && arenaOf(levelIndex).boss === KING_BOSS && !practice && !creditsDone) return rollCredits();
  if (game.state === "lost" && game.endless) {
    screen = "lost";
    const lasted = Math.max(0, game.wave - 1), record = lasted > bestWave;
    bestWave = Math.max(bestWave, lasted);
    saved.bestWave = bestWave;
    save();
    showOverlay({ title: "GAME OVER", color: "#ff7b6b", titleY: 200, linesY: 310,
      lines: [`You lasted ${lasted} ${lasted === 1 ? "wave" : "waves"}!`, record && lasted ? "That's your best!" : `Your best: ${bestWave} waves`],
      buttons: column(420, ["TRY AGAIN", again], menu) });
  } else if (game.state === "lost") {
    screen = "lost";
    showOverlay({ title: "A " + game.arena.enemy + " GOT IN!", color: "#ff7b6b", buttons: column(370, ["TRY AGAIN", again], menu) });
  } else if (BOSS_LEVELS.includes(levelIndex)) {
    screen = "finished";
    const line = levelIndex < ARENA_SIZE ? "You beat the boss!" : levelIndex === GASTER_LEVEL ? "You beat W. D. Gaster!" : arenaOf(levelIndex).boss === KING_BOSS ? "You beat the Robot King, and the whole game!" : "You beat the " + arenaName(arenaOf(levelIndex)) + " arena!";
    // Secret hints: the Main boss gives the secret code, and the Jungle boss tells where the hidden button is.
    const hint = levelIndex === bossLevel(0) ? "CODE: SUPERNOVA" : arenaOf(levelIndex).look === "jungle" ? "TOP LEFT" : "", more = hint ? 40 : 0;
    // In the campaign, the next arena is open now: go straight to it (instead of playing the boss again).
    const next = practice ? -1 : nextArena(ARENAS.indexOf(arenaOf(levelIndex)));
    const after = next >= 0 ? [["NEXT ARENA", () => startLevel(firstLevel(next))], menu] : [menu, ["PLAY AGAIN", again]];
    if (newPrize) showOverlay({ title: "YOU WIN!", color: "#ffe27a", titleY: 110, show: newPrize, showY: 265, linesY: 395, stars, starsY: 265, starsX: 330, hint, hintY: 532,
      lines: [line, "New shooter: " + SHOOTERS[newPrize].name + ", for " + SHOOTERS[newPrize].cost + " energy", PRIZE_HELP[newPrize]], buttons: column(530 + more, ...after) });
    else showOverlay({ title: "YOU WIN!", color: "#ffe27a", titleY: 120, stars, starsY: 205, castY: 310, linesY: 420, hint, hintY: 466, lines: [line], buttons: column(480 + more, ...after) });
  } else {
    screen = "won";
    showOverlay({ title: levelName(levelIndex) + " CLEAR!", color: "#7ee081", titleY: 220, stars, starsY: 318, buttons: column(390, ["NEXT LEVEL", () => startLevel(levelIndex + 1)], menu) });
  }
}

// After a win: saves the stars and gives achievements. Returns the stars (0 when there are none:
// Boss Fight, Endless and the daily challenge don't give stars).
function recordWin() {
  award("win");
  if (BOSS_LEVELS.includes(levelIndex) && !game.endless && game.broken === 0) award("flawless");
  if (daily) {
    saved.daily = daily.key;
    save();
    award("daily");
    return 0;
  }
  if (practice || game.endless) return 0;
  const n = STARS_FOR(game.broken);
  saved.stars[levelIndex] = Math.max(saved.stars[levelIndex] || 0, n);
  save();
  const threes = Object.values(saved.stars).filter((s) => s === 3).length;
  if (threes >= 10) award("stars10");
  if (threes >= 30) award("stars30");
  return n;
}

// ---- The daily challenge ----

let daily = null, teamBefore = null;      // today's challenge while it's being played, and the team from before it
// The date picks the level (levels 1 to 4 of an arena) and the rule, so it's the same all day.
function dailyToday() {
  const now = new Date(), day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);
  const opened = campaignArenas().filter((i) => levelOpen(firstLevel(i)));     // only arenas opened in the campaign
  const arenas = opened.length ? opened : [0];
  const level = firstLevel(arenas[(day * 7) % arenas.length]) + (day * 3) % (ARENA_SIZE - 1);
  return { key: `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`, level, rule: DAILY_RULES[(day * 5) % DAILY_RULES.length] };
}
function showDaily() {
  const d = dailyToday(), done = saved.daily === d.key;
  showOverlay({
    title: "DAILY CHALLENGE", titleY: 140, linesY: 260,
    lines: [d.rule.name, d.rule.help, "Level: " + levelName(d.level), done ? "You did today's challenge! A new one comes tomorrow." : "A new challenge every day."],
    buttons: column(470, ["PLAY", () => startDaily(d)], ["BACK", showMenu])
  });
  ui.overlay.buttons[1].back = true;
}
function startDaily(d) {
  daily = d;
  if (d.rule.team) {                       // only these shooters today
    teamBefore = SHOOTER_ORDER.slice();
    SHOOTER_ORDER.splice(0, SHOOTER_ORDER.length, ...d.rule.team);
  }
  startLevel(d.level, false, false, !d.rule.team);
}
function endDaily() {
  if (teamBefore) SHOOTER_ORDER.splice(0, SHOOTER_ORDER.length, ...teamBefore);
  daily = teamBefore = null;
}

// ---- Reset: starts everything over ----

function askReset() {
  showOverlay({
    title: "RESET EVERYTHING?", color: "#ff7b6b", titleY: 170, linesY: 290,
    lines: ["This takes away all your stars, achievements and the Robot Book,", "the shooters won from bosses, the secret code and your best Endless wave.", "It can't be undone!"],
    buttons: column(450, ["NO, KEEP IT", showMenu], ["YES, RESET", resetEverything])
  });
  ui.overlay.buttons[0].back = true;
  Object.assign(ui.overlay.buttons[1], { main: false, colors: ["#b8343f", "#d94a55"] });
}
function resetEverything() {
  Object.assign(saved, { stars: {}, badges: [], met: [], daily: "", owned: [], team: [], bestWave: 0 });
  save();
  OWNED.splice(0, OWNED.length, ...STARTING_TEAM);
  SHOOTER_ORDER.splice(0, SHOOTER_ORDER.length, ...STARTING_TEAM);
  unlocked = false;
  allOpen = false;
  cheatShooters.clear();
  bestWave = 0;
  seenKinds.clear();
  toasts.length = 0;
  ui.toast = 0;
  playSound("lost");
  showOverlay({ title: "ALL RESET!", color: "#8ff3ff", titleY: 220, linesY: 330, lines: ["Everything starts over. Good luck!"], buttons: column(420, ["MAIN MENU", showMenu]) });
}

// ---- The Robot Book and the achievements ----

function showBook(page) {
  const entries = (page === "bosses" ? BOOK_BOSSES.filter((e) => !["star", "gaster"].includes(e.kind) || e.kind === "star" && (unlocked || allOpen) || saved.met.includes(e.key)) : BOOK_ROBOTS)
    .map((e) => ({ ...e, met: saved.met.includes(e.key) }));
  const tab = (label, to, x) => ({ ...column(612, [label, () => showBook(to)])[0], x: WIDTH / 2 + x - 120, w: 240, main: page === to });
  showOverlay({
    title: "ROBOT BOOK", titleY: 62, book: { page, entries },
    buttons: [tab("ROBOTS", "robots", -270), tab("BOSSES", "bosses", 0), { ...column(612, ["BACK", showMenu])[0], x: WIDTH / 2 + 150, w: 240, main: false, back: true }]
  });
}
function showBadges() {
  showOverlay({
    title: "ACHIEVEMENTS", titleY: 62, badges: ACHIEVEMENTS.map((a) => ({ ...a, got: saved.badges.includes(a.id) })),
    buttons: [{ ...column(612, ["BACK", showMenu])[0], main: false, back: true }]
  });
}

// "VIOLENCE" becomes "Violence". Gl1TcH keeps its own way of writing.
const arenaName = (arena) => arena.name === arena.name.toUpperCase() ? arena.name.split(" ").map((w) => w[0] + w.slice(1).toLowerCase()).join(" ") : arena.name;

function setPaused(on) {
  if (on && screen === "playing") {
    screen = "paused";
    game.firing = game.clicked = false;
    musicWasOn = !!music.timer;        // it's silent during the boss warning
    music.stop();
    showOverlay({ title: "PAUSED", buttons: column(370, ["KEEP PLAYING", () => setPaused(false)], ["START OVER", restart], [soundLabel(), switchSound], ["MAIN MENU", showMenu]) });
  } else if (!on && screen === "paused") {
    screen = "playing";
    ui.overlay = null;
    if (game.state === "playing" && musicWasOn) music.start();
  }
}

function pick(i) {
  game.aiming = null;
  const kind = SHOOTER_ORDER[i];
  if (ui.selected === kind) ui.selected = null;         // picking it again puts it back
  else if (game.energy < game.costOf(kind)) tooPoor();
  else ui.selected = kind;
}
function pickHammer() {
  game.aiming = null;
  ui.selected = ui.selected === "hammer" ? null : "hammer";
}
function tooPoor() {
  ui.poor = 0.5;
  playSound("no");
}

// ---- Mouse ----

function readMouse(e) {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * WIDTH;
  mouse.y = (e.clientY - r.top) / r.height * HEIGHT;
  const col = Math.floor((mouse.x - BOARD_X) / CELL), row = Math.floor((mouse.y - BOARD_Y) / CELL);
  ui.cell = row >= 0 && row < ROWS && col >= 0 && col < COLS ? { row, col } : null;
  const over = (b) => mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
  ui.hoverCard = SHOOTER_ORDER.findIndex((_, i) => over(cardBox(i)));
  ui.hoverHammer = over(HAMMER_BOX);
  ui.hoverButton = ui.overlay ? ui.overlay.buttons.find(over) || null : null;
}
function bossUnderMouse() {
  if (ui.cell && game.aiming && game.shooterAt(ui.cell.row, ui.cell.col) === game.aiming) return false;
  return game.onBoss((mouse.x - BOARD_X) / CELL, (mouse.y - BOARD_Y) / CELL);
}
function energyUnderMouse() {
  return game.drops.findLast((d) => {
    const [x, y] = toScreen(d.x, d.y);
    return Math.hypot(mouse.x - x, mouse.y - y) < 40;
  });
}

function press(button) {
  unlockSound();
  button.action();
  playSound("click");
}

window.addEventListener("pointermove", readMouse);
for (const name of ["pointerup", "pointercancel"]) window.addEventListener(name, () => { game.firing = false; });
window.addEventListener("pointerdown", (e) => {
  readMouse(e);
  unlockSound();
  if (e.button === 2) { ui.selected = null; game.aiming = null; return; }
  if (ui.overlay) {
    if (ui.hoverButton) press(ui.hoverButton);
    return;
  }
  if (screen === "credits") return endCredits();      // a click skips the credits
  if (game.state !== "playing") return;

  if (ui.hoverCard >= 0) return pick(ui.hoverCard);
  if (ui.hoverHammer) return pickHammer();
  const drop = energyUnderMouse();
  const there = ui.cell && game.shooterAt(ui.cell.row, ui.cell.col);
  if (game.aiming && there !== game.aiming) game.firing = game.clicked = true;      // also while collecting energy
  if (drop) {
    const [x, y] = toScreen(drop.x, drop.y);
    ui.flying.push({ x, y, t: 0 });
    game.collect(drop);
  } else if (ui.selected === "hammer" && ui.cell) {
    if (game.remove(ui.cell.row, ui.cell.col)) ui.selected = null;
    else playSound("no");
  } else if (ui.selected && ui.cell) {
    if (game.place(ui.selected, ui.cell.row, ui.cell.col)) ui.selected = null;
    else playSound("no");
  } else if (there && there.kind === "minigun" && !(game.aiming && bossUnderMouse())) {
    game.toggleAim(there);             // aim by hand, or back to normal
  }
});
window.addEventListener("contextmenu", (e) => e.preventDefault());

// ---- Keyboard ----

window.addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey) return;
  const number = e.key === "0" ? 10 : e.key === "-" ? 11 : Number(e.key);
  if (ui.overlay && ui.overlay.code !== undefined && typeCode(e.key)) return e.preventDefault();
  if (screen === "playing" && number >= 1 && number <= SHOOTER_ORDER.length) pick(number - 1);
  if (screen === "playing" && game.state === "playing" && e.code === "KeyH") pickHammer();
  if (e.code === "KeyM") switchSound();
  if (ui.overlay && e.key === "Enter") return press(ui.overlay.buttons[0]);
  if (e.code === "KeyP") setPaused(screen === "playing");
  if (e.key === "Escape" && screen === "credits") return endCredits();
  if (e.key === "Escape") {
    const back = ui.overlay && ui.overlay.buttons.find((b) => b.back);
    if (back) press(back);
    else if (ui.selected) ui.selected = null;
    else if (game.aiming) game.aiming = null;
    else setPaused(screen === "playing");
  }
});
window.addEventListener("blur", () => setPaused(true));

// ---- Game loop ----

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  ui.time += dt;
  // After 6 seconds, the SUPERNOVA hint glitches into GASTER (with a glitchy sound).
  const o = ui.overlay;
  if (o && o.hint === "CODE: SUPERNOVA" && !o.glitched && ui.time - o.shownAt > HINT_GLITCH_AT) { o.glitched = true; playSound("bossLag"); }
  nextToast(dt);
  if (ui.overlay && ui.overlay.wrong > 0) ui.overlay.wrong -= dt;
  if (screen === "playing") {
    game.aimCell = ui.cell;
    game.aimBoss = !!game.aiming && bossUnderMouse();
    game.update(dt);
    ui.poor = Math.max(0, ui.poor - dt);
    ui.whiteout = Math.max(0, ui.whiteout - dt);
    ui.inkout = Math.max(0, ui.inkout - dt);
    ui.banner = Math.max(0, ui.banner - dt);
    for (const f of ui.flying) f.t += dt;
    ui.flying = ui.flying.filter((f) => f.t < 0.4);
    if (ui.swing && (ui.swing.left -= dt) <= 0) ui.swing = null;
    if (endDelay > 0 && (endDelay -= dt) <= 0) showEndScreen();
  }
  if (screen === "credits" && (ui.credits += dt) >= CREDITS_TIME) endCredits();
  const clickable = ui.overlay ? ui.hoverButton && !ui.hoverButton.secret : ui.hoverCard >= 0 || ui.hoverHammer || energyUnderMouse();
  canvas.style.cursor = clickable ? "pointer" : game.aiming && (ui.cell || game.aimBoss) ? "crosshair" : "default";
  renderer.draw(game, ui, dt);
}

showMenu();
requestAnimationFrame(frame);
