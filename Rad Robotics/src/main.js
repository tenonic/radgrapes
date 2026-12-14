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
  overlay: null          // title, pause, win and lose screens
};
const mouse = { x: 0, y: 0 };
let screen = "title";    // "title", "playing", "paused", "won", "lost" or "finished"
let levelIndex = 0;
let game = null;
let endDelay = 0;        // a short wait before the win or lose screen

// What happens on screen when something happens in the game.
function onEvent(name, data) {
  playSound(name);
  if (name === "fallApart") renderer.scatter(data.x, data.row, data.kind === "tough" ? ["#8a6f63", "#5e4a42", "#d9534f"] : ["#93a0ab", "#626e7a", "#d9534f"], 11, 26);
  if (name === "armorOff") renderer.scatter(data.x, data.row, ["#c3ccd9", "#e0b83c"], 6, 30);
  if (name === "hit") renderer.scatter(data.x - 0.15, data.row, ["#fff3b0", "#8ff3ff"], 2, 6);
  if (name === "shooterBroken") renderer.scatter(data.col + 0.5, data.row, ["#5d6c8c", "#39455f", "#8ff3ff"], 9, 20);
  if (name === "hammer") {
    ui.swing = { row: data.row, col: data.col, left: 0.25 };
    renderer.scatter(data.col + 0.5, data.row, ["#5d6c8c", "#39455f", "#8ff3ff"], 9, 20);
  }
  if (name === "bigWave") showBanner("BIG WAVE!", 2.4);
  if (name === "bigWave") music.wild = true;
  if (name === "won" || name === "lost") {
    endDelay = 1.4;
    music.stop();
  }
}

function showBanner(message, seconds) {
  ui.bannerText = message;
  ui.banner = seconds;
}

function startLevel(index) {
  levelIndex = index;
  game = createGame(index, onEvent);
  renderer.clearPieces();
  ui.selected = null;
  ui.flying = [];
  ui.swing = null;
  ui.overlay = null;
  endDelay = 0;
  screen = "playing";
  showBanner("LEVEL " + (index + 1), 2);
  music.start(true);
}

function showEndScreen() {
  ui.selected = null;
  if (game.state === "lost") {
    screen = "lost";
    ui.overlay = { title: "A ROBOT GOT IN!", color: "#ff7b6b", lines: ["Click to try level " + (levelIndex + 1) + " again"] };
  } else if (levelIndex === LEVELS.length - 1) {
    screen = "finished";
    ui.overlay = { title: "YOU WIN!", color: "#ffe27a", cast: true, lines: ["You stopped every robot!", "Click to play again"] };
  } else {
    screen = "won";
    ui.overlay = { title: "LEVEL " + (levelIndex + 1) + " CLEAR!", color: "#7ee081", lines: ["Click for level " + (levelIndex + 2)] };
  }
}

function setPaused(on) {
  if (on && screen === "playing") {
    screen = "paused";
    music.stop();
    ui.overlay = { title: "PAUSED", lines: ["Click to keep playing"] };
  } else if (!on && screen === "paused") {
    screen = "playing";
    ui.overlay = null;
    if (game.state === "playing") music.start();
  }
}

function pick(i) {
  const kind = SHOOTER_ORDER[i];
  if (ui.selected === kind) ui.selected = null;         // picking it again puts it back
  else if (game.energy < SHOOTERS[kind].cost) tooPoor();
  else ui.selected = kind;
}
function pickHammer() {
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
}
function energyUnderMouse() {
  return game.drops.findLast((d) => {
    const [x, y] = toScreen(d.x, d.y);
    return Math.hypot(mouse.x - x, mouse.y - y) < 40;
  });
}

canvas.addEventListener("pointermove", readMouse);
canvas.addEventListener("pointerdown", (e) => {
  readMouse(e);
  unlockSound();
  if (e.button === 2) { ui.selected = null; return; }
  if (screen === "title" || screen === "finished") return startLevel(0);
  if (screen === "lost") return startLevel(levelIndex);
  if (screen === "won") return startLevel(levelIndex + 1);
  if (screen === "paused") return setPaused(false);
  if (game.state !== "playing") return;

  if (ui.hoverCard >= 0) return pick(ui.hoverCard);
  if (ui.hoverHammer) return pickHammer();
  const drop = energyUnderMouse();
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
  }
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// ---- Keyboard ----

window.addEventListener("keydown", (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey) return;
  const number = Number(e.key);
  if (screen === "playing" && number >= 1 && number <= SHOOTER_ORDER.length) pick(number - 1);
  if (screen === "playing" && game.state === "playing" && e.code === "KeyH") pickHammer();
  if (e.code === "KeyM") toggleMute();
  if (e.code === "KeyP") setPaused(screen === "playing");
  if (e.key === "Escape") {
    if (ui.selected) ui.selected = null;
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
  if (screen === "playing") {
    game.update(dt);
    ui.poor = Math.max(0, ui.poor - dt);
    ui.banner = Math.max(0, ui.banner - dt);
    for (const f of ui.flying) f.t += dt;
    ui.flying = ui.flying.filter((f) => f.t < 0.4);
    if (ui.swing && (ui.swing.left -= dt) <= 0) ui.swing = null;
    if (endDelay > 0 && (endDelay -= dt) <= 0) showEndScreen();
  }
  const clickable = ui.overlay || ui.hoverCard >= 0 || ui.hoverHammer || energyUnderMouse();
  canvas.style.cursor = clickable ? "pointer" : "default";
  renderer.draw(game, ui, dt);
}

game = createGame(0);
ui.overlay = {
  title: "RAD ROBOTICS", cast: true,
  lines: ["Click to play", "Click the falling energy, then pick a shooter and put it on a square.", "Don't let any robot reach the left side!", "1–9: pick a shooter     H: hammer     Esc: cancel or pause     M: sound and music on/off"]
};
requestAnimationFrame(frame);
