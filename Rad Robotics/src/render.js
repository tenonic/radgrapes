// Draws the whole screen. The picture is always 1280 x 720 and gets stretched to fit.

const WIDTH = 1280, HEIGHT = 720;
const CELL = 122;                                     // size of a square
const BOARD_X = 152, BOARD_Y = 168;                   // top left corner of the platform
const BOARD_W = COLS * CELL, BOARD_H = ROWS * CELL;
const CARD_X = 176, CARD_Y = 14, CARD_H = 110, CARD_GAP = 6, CARDS_W = 938;
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

const ENERGY_X = 64;                                  // middle of the energy counter
const HAMMER_BOX = { x: 118, y: CARD_Y, w: 52, h: CARD_H };

// The cards share the space at the top, so they get narrower when there are more of them.
const cardBox = (i) => {
  const w = Math.min(98, (CARDS_W + CARD_GAP) / SHOOTER_ORDER.length - CARD_GAP);
  return { x: CARD_X + i * (w + CARD_GAP), y: CARD_Y, w, h: CARD_H };
};
// The credits at the end of the game, the same as in Robot Rampage.
const CREDITS = [
  ["Game idea", "radgrapes"],
  ["Code", "Claude"],
  ["Graphics", "Claude"],
  ["Sound effects", "Claude"],
  ["Music", "Claude"],
  ["Level design", "Claude"],
  ["Gaster", "Toby Fox"]                               // Gaster, the Gaster Blasters and Gaster's song come from his game Undertale
];

// How the robots of each arena look.
const BOSS_ART = { star: drawStarBoss, spider: drawSpiderBoss, factory: drawBoss, yeti: drawYetiBoss, kraken: drawKrakenBoss, glitch: drawGlitchBoss, gorilla: drawGorillaBoss,
  dragon: drawDragonBoss, king: drawKingBoss, mega: drawMegaBoss, choco: drawChocoBoss, croc: drawCrocBoss, gaster: drawGasterBoss };
const ROBOT_ART = { lair: drawSpiderRobot, ice: drawSnowRobot, sea: drawCrabRobot, glitch: drawGlitchRobot, jungle: drawMonkeyRobot, volcano: drawLavaRobot, bonus: drawWalkerRobot, choco: drawChocoRobot, swamp: drawCrocRobot, void: drawVoidRobot };
const toScreen = (x, y) => [BOARD_X + x * CELL, BOARD_Y + y * CELL];

function createRenderer(canvas) {
  const c = canvas.getContext("2d");
  const pieces = [];                                  // robot parts and sparks flying around
  let background = null, look = "workshop", scale = 1;

  function resize() {
    const fit = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
    canvas.style.width = WIDTH * fit + "px";
    canvas.style.height = HEIGHT * fit + "px";
    scale = fit * Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(WIDTH * scale);
    canvas.height = Math.round(HEIGHT * scale);
    background = null;
  }
  window.addEventListener("resize", resize);
  resize();

  // The hint on a boss's win screen. The Robot Factory's "CODE: SUPERNOVA" glitches into "CODE: GASTER" after a while.
  function drawHint(o) {
    const t = ui.time - o.shownAt - HINT_GLITCH_AT;
    if (o.hint !== "CODE: SUPERNOVA" || t < 0) return text(o.hint, WIDTH / 2, o.hintY, 34, "#ffcf5a", "center", 8);
    if (t >= HINT_GLITCH_FOR) return text("CODE: GASTER", WIDTH / 2, o.hintY, 34, "#ffcf5a", "center", 8);
    // Glitching: the letters scramble, the word shrinks from 9 letters to 6, and it splits into colors and jumps around.
    const from = "SUPERNOVA", to = "GASTER", junk = "#@%&$?!0123456789", n = Math.round(9 - 3 * t / HINT_GLITCH_FOR);
    let word = "";
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      word += r < t ? (to[i] || "") : r < 0.75 ? (from[i] || "") : junk[Math.floor(Math.random() * junk.length)];
    }
    const jump = () => (Math.random() - 0.5) * 14;
    c.globalAlpha = 0.7;
    text("CODE: " + word, WIDTH / 2 - 5 + jump(), o.hintY + jump() / 2, 34, "#ff2bd6", "center");
    text("CODE: " + word, WIDTH / 2 + 5 + jump(), o.hintY + jump() / 2, 34, "#2be8ff", "center");
    c.globalAlpha = 1;
    text("CODE: " + word, WIDTH / 2 + jump() / 2, o.hintY, 34, Math.random() < 0.5 ? "#ffffff" : "#ffcf5a", "center", 8);
  }
  function text(str, x, y, size, color, align = "center", outline = 0) {
    c.font = `bold ${size}px ${FONT}`;
    c.textAlign = align;
    c.textBaseline = "middle";
    if (outline) { c.strokeStyle = INK; c.lineWidth = outline; c.lineJoin = "round"; c.strokeText(str, x, y); }
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  // The Supernova arena: a glass platform in space, in front of an exploding star.
  function drawSpace(b) {
    b.fillStyle = "#0b0620"; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (const [x, y, size, color] of [[700, 420, 620, "255,110,60"], [300, 640, 420, "120,60,220"], [1150, 250, 380, "230,60,150"]]) {
      const cloud = b.createRadialGradient(x, y, 0, x, y, size);
      cloud.addColorStop(0, `rgba(${color},0.55)`); cloud.addColorStop(1, `rgba(${color},0)`);
      b.fillStyle = cloud; b.fillRect(0, 0, WIDTH, HEIGHT);
    }
    for (let i = 0; i < 260; i++) {                   // stars
      b.globalAlpha = 0.3 + Math.random() * 0.7;
      b.fillStyle = ["#ffffff", "#ffe2b0", "#bcd8ff"][i % 3];
      b.beginPath(); b.arc(Math.random() * WIDTH, 140 + Math.random() * 580, 0.6 + Math.random() * 1.7, 0, 7); b.fill();
    }
    b.globalAlpha = 1;
    b.save(); b.translate(700, 420);                  // the exploding star: rays, rings and a bright middle
    for (let i = 0; i < 28; i++) {
      const a = i * Math.PI / 14, long = i % 2 ? 300 : 430;
      b.fillStyle = "rgba(255,200,110,0.13)";
      b.beginPath(); b.moveTo(Math.cos(a - 0.05) * 40, Math.sin(a - 0.05) * 40); b.lineTo(Math.cos(a) * long, Math.sin(a) * long); b.lineTo(Math.cos(a + 0.05) * 40, Math.sin(a + 0.05) * 40); b.fill();
    }
    for (const [size, color] of [[250, "rgba(255,120,90,0.35)"], [170, "rgba(255,180,90,0.4)"]]) { b.strokeStyle = color; b.lineWidth = 16; b.beginPath(); b.arc(0, 0, size, 0, 7); b.stroke(); }
    const core = b.createRadialGradient(0, 0, 0, 0, 0, 130);
    core.addColorStop(0, "#fff8e0"); core.addColorStop(0.35, "rgba(255,200,100,0.8)"); core.addColorStop(1, "rgba(255,110,60,0)");
    b.fillStyle = core; b.fillRect(-130, -130, 260, 260);
    b.restore();

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {          // glass squares
        const [x, y] = toScreen(col, row), light = (row + col) % 2;
        b.fillStyle = light ? "rgba(74,52,130,0.72)" : "rgba(48,32,98,0.78)";
        b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 12); b.fill();
        b.strokeStyle = light ? "rgba(255,190,120,0.55)" : "rgba(190,140,255,0.45)"; b.lineWidth = 2; b.stroke();
      }
      const y = BOARD_Y + (row + 0.5) * CELL;
      b.fillStyle = "#2a1a55"; b.beginPath(); b.roundRect(46, y - 47, 92, CELL - 26, 20); b.fill();      // doors
      b.fillStyle = "#ff9a5a"; b.beginPath(); b.roundRect(54, y - 39, 76, CELL - 42, 14); b.fill();
      b.fillStyle = "#c95b4a"; b.fillRect(90, y - 39, 4, CELL - 42);
      for (const [size, color] of [[1, "#ff5fa8"], [0.78, "#7a2fd0"], [0.5, "#1a0838"]]) {               // portals
        b.fillStyle = color; b.beginPath(); b.ellipse(1210, y, 46 * size, 54 * size, 0, 0, 7); b.fill();
      }
    }
    b.fillStyle = "#120a2a"; b.fillRect(0, 0, WIDTH, 138);
    b.fillStyle = "#6a3f9e"; b.fillRect(0, 136, WIDTH, 3);
  }

  // The Violence arena: a dark cave with stone squares, cobwebs, and tunnels full of red eyes.
  function drawLair(b) {
    b.fillStyle = "#120d16"; b.fillRect(0, 0, WIDTH, HEIGHT);
    const glow = b.createRadialGradient(640, 430, 50, 640, 430, 700);
    glow.addColorStop(0, "rgba(120,40,90,0.35)"); glow.addColorStop(1, "rgba(0,0,0,0)");
    b.fillStyle = glow; b.fillRect(0, 0, WIDTH, HEIGHT);
    const web = (x, y, size, from, to) => {             // a cobweb in a corner
      b.strokeStyle = "rgba(220,215,235,0.35)"; b.lineWidth = 1.5;
      for (let i = 0; i <= 5; i++) { const a = from + (to - from) * i / 5; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size); b.stroke(); }
      for (const r of [0.3, 0.55, 0.8]) { b.beginPath(); b.arc(x, y, size * r, from, to); b.stroke(); }
    };
    b.fillStyle = "#0a070c";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const [x, y] = toScreen(col, row), light = (row + col) % 2;
      b.fillStyle = light ? "#4a4250" : "#3e3745";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 10); b.fill();
      b.strokeStyle = "#2a242f"; b.lineWidth = 2;                         // cracks
      b.beginPath(); b.moveTo(x + 20 + (col * 37 % 50), y + 10); b.lineTo(x + 40 + (row * 23 % 30), y + 50); b.lineTo(x + 30 + (col * 13 % 40), y + 100); b.stroke();
    }
    for (const [x, y, from] of [[BOARD_X - 4, BOARD_Y - 4, 0], [BOARD_X + BOARD_W + 4, BOARD_Y - 4, Math.PI / 2], [BOARD_X - 4, BOARD_Y + BOARD_H + 10, -Math.PI / 2], [BOARD_X + 4 * CELL, BOARD_Y + 2 * CELL, 0.4]])
      web(x, y, from === 0.4 ? 40 : 90, from, from + Math.PI / 2);
    for (let row = 0; row < ROWS; row++) {
      const y = BOARD_Y + (row + 0.5) * CELL;
      b.fillStyle = "#231c2a"; b.beginPath(); b.roundRect(46, y - 47, 92, CELL - 26, 8); b.fill();      // doors
      b.fillStyle = "#8fd16a"; b.beginPath(); b.roundRect(54, y - 39, 76, CELL - 42, 5); b.fill();
      b.fillStyle = "#5c9a45"; b.fillRect(90, y - 39, 4, CELL - 42);
      b.fillStyle = "#2c2532"; b.beginPath(); b.ellipse(1212, y, 54, 58, 0, 0, 7); b.fill();          // tunnels
      b.fillStyle = "#050306"; b.beginPath(); b.ellipse(1212, y + 4, 42, 46, 0, 0, 7); b.fill();
      b.fillStyle = "#ff3b3b";
      for (const [dx, dy] of [[-12, -6], [-2, -8], [8, -6], [-6, 4]]) { b.beginPath(); b.arc(1212 + dx + (row % 2) * 6, y + dy + (row * 7) % 14, 2.6, 0, 7); b.fill(); }
    }
    web(0, 138, 120, 0, Math.PI / 2);
    web(WIDTH, HEIGHT, 140, Math.PI, Math.PI * 1.5);
    b.fillStyle = "#140e18"; b.fillRect(0, 0, WIDTH, 138);
    b.fillStyle = "#5a3a6e"; b.fillRect(0, 136, WIDTH, 3);
  }

  // The doors on the left (what you protect) and where the robots come from on the right.
  function sides(b, door, glass, line, hole) {
    for (let row = 0; row < ROWS; row++) {
      const y = BOARD_Y + (row + 0.5) * CELL;
      b.fillStyle = door; b.beginPath(); b.roundRect(46, y - 47, 92, CELL - 26, 8); b.fill();
      b.fillStyle = glass; b.beginPath(); b.roundRect(54, y - 39, 76, CELL - 42, 5); b.fill();
      b.fillStyle = line; b.fillRect(90, y - 39, 4, CELL - 42);
      hole(y, row);
    }
  }
  function squares(b, paint) {
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const [x, y] = toScreen(col, row);
      paint(x, y, (row + col) % 2, row, col);
    }
  }
  function topBar(b, fill, line) {
    b.fillStyle = fill; b.fillRect(0, 0, WIDTH, 138);
    b.fillStyle = line; b.fillRect(0, 136, WIDTH, 3);
  }

  // Frostbite: an ice platform in a snowy night, with igloo doors and ice caves.
  function drawIce(b) {
    const sky = b.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#1b2f5a"); sky.addColorStop(1, "#5a86b8");
    b.fillStyle = sky; b.fillRect(0, 0, WIDTH, HEIGHT);
    b.fillStyle = "#dceaf7";                          // snowy hills behind the platform
    b.beginPath(); b.moveTo(0, 700);
    for (let x = 0; x <= WIDTH; x += 80) b.lineTo(x, 610 - Math.sin(x / 140) * 40 - (x % 160 ? 0 : 20));
    b.lineTo(WIDTH, HEIGHT); b.lineTo(0, HEIGHT); b.fill();
    b.fillStyle = "#9cc0e0";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 12); b.fill();
    squares(b, (x, y, light) => {
      b.fillStyle = light ? "#cfe8fa" : "#b5d8f2";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 9); b.fill();
      b.strokeStyle = "rgba(255,255,255,0.7)"; b.lineWidth = 3;
      b.beginPath(); b.moveTo(x + 18, y + 22); b.lineTo(x + 40, y + 14); b.stroke();
      b.strokeStyle = "rgba(120,170,215,0.6)"; b.lineWidth = 2;
      b.beginPath(); b.moveTo(x + CELL - 30, y + CELL - 16); b.lineTo(x + CELL - 50, y + CELL - 40); b.lineTo(x + CELL - 34, y + CELL - 56); b.stroke();
    });
    sides(b, "#e8f2fc", "#7fd4ff", "#4aa8d8", (y, row) => {
      b.fillStyle = "#e8f2fc"; b.beginPath(); b.ellipse(1212, y + 6, 58, 54, 0, Math.PI, 0); b.lineTo(1270, y + 60); b.lineTo(1154, y + 60); b.fill();
      b.fillStyle = "#1b2f5a"; b.beginPath(); b.ellipse(1212, y + 14, 38, 40, 0, Math.PI, 0); b.lineTo(1250, y + 54); b.lineTo(1174, y + 54); b.fill();
      for (const dx of [-30, -12, 8, 26]) { b.fillStyle = "#bfeaff"; b.beginPath(); b.moveTo(1212 + dx - 6, y - 30 + Math.abs(dx) * 0.4); b.lineTo(1212 + dx, y - 6 + (row * 5 + dx) % 9); b.lineTo(1212 + dx + 6, y - 30 + Math.abs(dx) * 0.4); b.fill(); }
    });
    b.fillStyle = "#ffffff";                          // snowflakes
    for (let i = 0; i < 120; i++) { b.globalAlpha = 0.3 + Math.random() * 0.6; b.beginPath(); b.arc(Math.random() * WIDTH, 140 + Math.random() * 580, 1 + Math.random() * 2.5, 0, 7); b.fill(); }
    b.globalAlpha = 1;
    topBar(b, "#12203f", "#7fb8e8");
  }

  // Abyss: deep under the sea, with light coming down, seaweed, bubbles and dark caves.
  function drawSea(b) {
    const water = b.createLinearGradient(0, 0, 0, HEIGHT);
    water.addColorStop(0, "#0f5a7a"); water.addColorStop(1, "#04182e");
    b.fillStyle = water; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 6; i++) {                     // light from above
      b.fillStyle = "rgba(160,230,255,0.07)";
      b.beginPath(); b.moveTo(80 + i * 230, 138); b.lineTo(160 + i * 230, 138); b.lineTo(30 + i * 230, HEIGHT); b.lineTo(-60 + i * 230, HEIGHT); b.fill();
    }
    for (let i = 0; i < 9; i++) {                     // seaweed
      const x = 20 + i * 150 + (i % 2) * 40;
      b.strokeStyle = i % 2 ? "#1f7a4a" : "#2a9a5a"; b.lineWidth = 9; b.lineCap = "round";
      b.beginPath(); b.moveTo(x, HEIGHT); for (let k = 1; k <= 6; k++) b.lineTo(x + Math.sin(k * 1.4 + i) * 12, HEIGHT - k * 18); b.stroke();
    }
    b.fillStyle = "#1a2a3a";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light, row, col) => {
      b.fillStyle = light ? "#c9b48a" : "#b49e74";    // sandy tiles
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 8); b.fill();
      b.fillStyle = "rgba(255,255,255,0.18)";
      for (let i = 0; i < 3; i++) { b.beginPath(); b.arc(x + 20 + (col * 31 + i * 37) % 80, y + 24 + (row * 19 + i * 29) % 70, 3, 0, 7); b.fill(); }
      if ((row * 3 + col) % 5 === 0) { b.fillStyle = "#e87a9a"; b.beginPath(); b.arc(x + CELL - 22, y + CELL - 18, 6, 0, 7); b.fill(); }
    });
    sides(b, "#2b3a4a", "#ffcf5a", "#e09a35", (y, row) => {
      b.fillStyle = "#16222e"; b.beginPath(); b.ellipse(1212, y, 56, 58, 0, 0, 7); b.fill();
      b.fillStyle = "#03080e"; b.beginPath(); b.ellipse(1212, y + 4, 42, 46, 0, 0, 7); b.fill();
      b.fillStyle = "#ffe27a";
      for (const dx of [-10, 6]) { b.beginPath(); b.arc(1212 + dx + (row % 2) * 8, y - 4 + row * 3, 3.5, 0, 7); b.fill(); }
    });
    b.strokeStyle = "rgba(200,240,255,0.5)"; b.lineWidth = 2;  // bubbles
    for (let i = 0; i < 40; i++) { b.beginPath(); b.arc(Math.random() * WIDTH, 150 + Math.random() * 560, 2 + Math.random() * 6, 0, 7); b.stroke(); }
    topBar(b, "#062236", "#2aa8b8");
  }

  // Gl1TcH: a broken computer world. Neon lines, broken squares and windows full of errors.
  function drawGlitch(b) {
    b.fillStyle = "#07070f"; b.fillRect(0, 0, WIDTH, HEIGHT);
    b.strokeStyle = "rgba(57,255,106,0.12)"; b.lineWidth = 1;
    for (let x = 0; x < WIDTH; x += 32) { b.beginPath(); b.moveTo(x, 138); b.lineTo(x, HEIGHT); b.stroke(); }
    for (let y = 138; y < HEIGHT; y += 32) { b.beginPath(); b.moveTo(0, y); b.lineTo(WIDTH, y); b.stroke(); }
    for (let i = 0; i < 18; i++) {                    // glitch bars
      b.fillStyle = ["rgba(255,43,214,0.35)", "rgba(43,232,255,0.35)", "rgba(57,255,106,0.3)"][i % 3];
      b.fillRect(Math.random() * WIDTH, 140 + Math.random() * 580, 40 + Math.random() * 200, 2 + Math.random() * 6);
    }
    b.fillStyle = "#000000";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 4); b.fill();
    squares(b, (x, y, light, row, col) => {
      b.fillStyle = light ? "#1a1d33" : "#141628";
      b.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      b.strokeStyle = light ? "rgba(57,255,106,0.55)" : "rgba(43,232,255,0.45)"; b.lineWidth = 2;
      b.strokeRect(x + 5, y + 5, CELL - 10, CELL - 10);
      if ((row * 5 + col * 3) % 7 === 2) for (let i = 0; i < 6; i++) {     // broken squares: loose pixels
        b.fillStyle = ["#ff2bd6", "#39ff6a", "#2be8ff"][i % 3];
        b.fillRect(x + 10 + (i * 37 + col * 11) % 90, y + 10 + (i * 23 + row * 17) % 90, 8, 8);
      }
    });
    sides(b, "#1a1d33", "#39ff6a", "#1c8a3e", (y, row) => {
      b.fillStyle = "#1a1d33"; b.fillRect(1160, y - 52, 104, 104);              // error windows
      b.fillStyle = "#2b2bd6"; b.fillRect(1166, y - 46, 92, 16);
      b.fillStyle = "#ffffff"; b.font = "bold 12px monospace"; b.textAlign = "center"; b.textBaseline = "middle";
      b.fillText("ERROR", 1212, y - 38);
      for (let i = 0; i < 70; i++) {                  // static
        b.fillStyle = Math.random() < 0.5 ? "#555a70" : "#c8ccd8";
        b.fillRect(1166 + Math.random() * 88, y - 26 + Math.random() * 70, 4, 4);
      }
    });
    topBar(b, "#0b0b18", "#39ff6a");
  }

  // Gaster's void: black and white, with dark doorways and a few white pixels floating in the dark.
  function drawVoid(b) {
    b.fillStyle = "#000000"; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 90; i++) {
      b.fillStyle = `rgba(255,255,255,${0.15 + (i % 5) * 0.08})`;
      const s = 3 + (i % 3) * 2;
      b.fillRect((i * 397) % WIDTH, 140 + (i * 211) % 580, s, s);
    }
    b.fillStyle = "#ffffff";
    b.fillRect(BOARD_X - 12, BOARD_Y - 12, BOARD_W + 24, BOARD_H + 24);
    b.fillStyle = "#000000";
    b.fillRect(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12);
    squares(b, (x, y, light) => {
      b.fillStyle = light ? "#1c1c1c" : "#121212";
      b.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
      b.fillStyle = "rgba(255,255,255,0.22)";
      for (const [dx, dy] of [[8, 8], [CELL - 14, 8], [8, CELL - 14], [CELL - 14, CELL - 14]]) b.fillRect(x + dx, y + dy, 6, 6);
    });
    sides(b, "#2a2a2a", "#0a0a0a", "#ffffff", (y) => {
      b.fillStyle = "#ffffff"; b.fillRect(1160, y - 54, 100, 108);
      b.fillStyle = "#000000"; b.fillRect(1166, y - 48, 88, 102);
    });
    topBar(b, "#000000", "#ffffff");
  }

  // Jungle: mossy stone tiles among big leaves and vines, with temple doors and a dark cave.
  function drawJungle(b) {
    b.fillStyle = "#0f2a18"; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 40; i++) {                    // big leaves
      const x = Math.random() * WIDTH, y = 140 + Math.random() * 580, a = Math.random() * 6;
      b.fillStyle = ["#1f5a2a", "#2a7a36", "#17421f"][i % 3];
      b.save(); b.translate(x, y); b.rotate(a); b.beginPath(); b.ellipse(0, 0, 50, 18, 0, 0, 7); b.fill(); b.restore();
    }
    b.fillStyle = "#1a2a14";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light, row, col) => {
      b.fillStyle = light ? "#7a8a64" : "#6a7a56";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 8); b.fill();
      b.fillStyle = "rgba(90,170,70,0.55)";             // moss
      b.beginPath(); b.ellipse(x + 20 + (col * 29) % 70, y + CELL - 16, 22, 9, 0, 0, 7); b.fill();
      b.strokeStyle = "rgba(40,50,30,0.6)"; b.lineWidth = 2; b.strokeRect(x + 10, y + 10, CELL - 20, CELL - 20);
    });
    sides(b, "#5a5040", "#ffcf5a", "#e09a35", (y, row) => {
      b.fillStyle = "#3a3428"; b.beginPath(); b.ellipse(1212, y, 56, 58, 0, 0, 7); b.fill();
      b.fillStyle = "#060a04"; b.beginPath(); b.ellipse(1212, y + 4, 42, 46, 0, 0, 7); b.fill();
      b.fillStyle = "#ffe27a"; for (const dx of [-10, 4]) { b.beginPath(); b.arc(1212 + dx + (row % 2) * 6, y - 6 + row * 3, 3, 0, 7); b.fill(); }
    });
    b.strokeStyle = "#2f6a2a"; b.lineWidth = 6; b.lineCap = "round";      // hanging vines
    for (const x of [150, 420, 760, 1060, 1250]) { b.beginPath(); b.moveTo(x, 138); b.quadraticCurveTo(x + 20, 190, x - 6, 230 + (x % 70)); b.stroke(); }
    topBar(b, "#10240f", "#5cb85c");
  }

  // Volcano: dark rock tiles with glowing cracks, rivers of lava, and a volcano behind.
  function drawVolcano(b) {
    const sky = b.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#2a0a0a"); sky.addColorStop(1, "#5a1a0a");
    b.fillStyle = sky; b.fillRect(0, 0, WIDTH, HEIGHT);
    b.fillStyle = "#1a0d0d";                          // the volcano
    b.beginPath(); b.moveTo(360, HEIGHT); b.lineTo(580, 200); b.lineTo(700, 200); b.lineTo(920, HEIGHT); b.fill();
    b.fillStyle = "#ff7a2e"; b.beginPath(); b.ellipse(640, 202, 62, 10, 0, 0, 7); b.fill();
    b.fillStyle = "#ff5a1e";                          // lava rivers
    for (const y of [150, 700]) { b.beginPath(); b.moveTo(0, y); for (let x = 0; x <= WIDTH; x += 40) b.lineTo(x, y + Math.sin(x / 60) * 6); b.lineTo(WIDTH, y + 16); b.lineTo(0, y + 16); b.fill(); }
    b.fillStyle = "#120808";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light, row, col) => {
      b.fillStyle = light ? "#3d302c" : "#33282a";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 8); b.fill();
      b.strokeStyle = "rgba(255,122,46,0.65)"; b.lineWidth = 2.5;           // glowing cracks
      b.beginPath(); b.moveTo(x + 14 + (col * 23) % 40, y + 8); b.lineTo(x + 50 + (row * 17) % 30, y + 60); b.lineTo(x + 30 + (col * 11) % 60, y + CELL - 8); b.stroke();
    });
    sides(b, "#3a2420", "#ffcf5a", "#e09a35", (y, row) => {
      b.fillStyle = "#2a1410"; b.beginPath(); b.ellipse(1212, y, 56, 58, 0, 0, 7); b.fill();
      const lava = b.createRadialGradient(1212, y + 4, 4, 1212, y + 4, 46);
      lava.addColorStop(0, "#ffe27a"); lava.addColorStop(0.5, "#ff7a2e"); lava.addColorStop(1, "#5a1a0a");
      b.fillStyle = lava; b.beginPath(); b.ellipse(1212, y + 4, 42, 46, 0, 0, 7); b.fill();
    });
    b.fillStyle = "#ffb03b";                          // sparks
    for (let i = 0; i < 60; i++) { b.globalAlpha = 0.4 + Math.random() * 0.6; b.fillRect(Math.random() * WIDTH, 140 + Math.random() * 580, 3, 3); }
    b.globalAlpha = 1;
    topBar(b, "#1a0808", "#ff7a2e");
  }

  // Swamp: a wooden dock over murky green water, with lily pads, cattails and fog.
  // Wooden hut doors on the left, and dark water on the right with croc eyes peeking out.
  function drawSwamp(b) {
    const sky = b.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#1e2e22"); sky.addColorStop(1, "#2f4a2c");
    b.fillStyle = sky; b.fillRect(0, 0, WIDTH, HEIGHT);
    b.fillStyle = "#2a4a30";                           // murky water
    b.fillRect(0, 140, WIDTH, HEIGHT - 140);
    b.strokeStyle = "rgba(140,190,120,0.18)"; b.lineWidth = 2;
    for (let i = 0; i < 30; i++) { b.beginPath(); b.ellipse((i * 211) % WIDTH, 150 + (i * 89) % 560, 30, 6, 0, 0, 7); b.stroke(); }
    for (let i = 0; i < 14; i++) {                     // lily pads
      const x = (i * 337 + 40) % WIDTH, y = i % 2 ? 150 + (i * 7) % 12 : 690 + (i * 5) % 18;
      b.fillStyle = "#4f8a3a"; b.beginPath(); b.moveTo(x, y); b.arc(x, y, 16, 0.4, Math.PI * 2 - 0.1); b.fill();
      if (i % 4 === 0) { b.fillStyle = "#ff9ac0"; b.beginPath(); b.arc(x + 4, y - 4, 5, 0, 7); b.fill(); }
    }
    for (const x of [20, 110, 1170, 1260]) for (let k = 0; k < 3; k++) {     // cattails
      b.strokeStyle = "#5a7a3a"; b.lineWidth = 3; b.beginPath(); b.moveTo(x + k * 8, 720); b.lineTo(x + k * 8 + 4, 640 - k * 10); b.stroke();
      b.fillStyle = "#6b4a2a"; b.beginPath(); b.roundRect(x + k * 8, 630 - k * 10, 8, 22, 4); b.fill();
    }
    b.fillStyle = "#2a1c10";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light, row, col) => {            // wooden planks
      b.fillStyle = light ? "#8a6a44" : "#7a5c3a";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 6); b.fill();
      b.strokeStyle = "rgba(40,25,10,0.45)"; b.lineWidth = 2;
      for (let i = 1; i < 4; i++) { b.beginPath(); b.moveTo(x + 4, y + i * CELL / 4); b.lineTo(x + CELL - 4, y + i * CELL / 4); b.stroke(); }
      b.fillStyle = "rgba(90,140,60,0.5)";             // moss
      b.beginPath(); b.ellipse(x + 20 + (col * 31) % 70, y + CELL - 14, 14, 6, 0, 0, 7); b.fill();
    });
    sides(b, "#5a3e22", "#3a2a18", "#2a1c10", (y, row) => {
      b.fillStyle = "#14241a"; b.beginPath(); b.ellipse(1212, y, 56, 58, 0, 0, 7); b.fill();
      if (row % 2 === 0) for (const dx of [-12, 12]) {     // croc eyes peeking out
        b.fillStyle = "#5b6b34"; b.beginPath(); b.arc(1212 + dx, y - 4, 9, Math.PI, 0); b.fill();
        b.fillStyle = "#ffd23f"; b.beginPath(); b.arc(1212 + dx, y - 6, 4, 0, 7); b.fill();
      }
    });
    b.fillStyle = "rgba(200,230,200,0.08)";            // fog
    for (let i = 0; i < 6; i++) { b.beginPath(); b.ellipse((i * 260) % WIDTH, 160 + (i * 113) % 520, 200, 30, 0, 0, 7); b.fill(); }
    topBar(b, "#14241a", "#6fbf4a");
  }

  // Chocolate Land: waffle squares by a chocolate river, with lollipops and candy canes,
  // chocolate doors on the left and chocolate fountains on the right.
  function drawChocoLand(b) {
    const sky = b.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, "#f7b6cf"); sky.addColorStop(1, "#ffd9a8");
    b.fillStyle = sky; b.fillRect(0, 0, WIDTH, HEIGHT);
    b.fillStyle = "#6b3a1e";                           // chocolate hills
    b.beginPath(); b.moveTo(0, 700);
    for (let x = 0; x <= WIDTH; x += 80) b.lineTo(x, 620 - Math.sin(x / 130) * 30);
    b.lineTo(WIDTH, HEIGHT); b.lineTo(0, HEIGHT); b.fill();
    b.fillStyle = "#5a2e14";                           // the chocolate river
    b.beginPath(); b.moveTo(0, 690); for (let x = 0; x <= WIDTH; x += 40) b.lineTo(x, 690 + Math.sin(x / 50) * 5); b.lineTo(WIDTH, HEIGHT); b.lineTo(0, HEIGHT); b.fill();
    for (const [x, color] of [[30, "#ff5fa8"], [1250, "#7fd4ff"], [610, "#ffcf3f"]]) {      // lollipops
      b.fillStyle = "#ffffff"; b.fillRect(x - 3, 150, 6, 40);
      b.fillStyle = color; b.beginPath(); b.arc(x, 150, 18, 0, 7); b.fill();
      b.strokeStyle = "#ffffff"; b.lineWidth = 4; b.beginPath(); b.arc(x, 150, 9, 0, 5); b.stroke();
    }
    b.fillStyle = "#3a1c0c";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light) => {                      // waffle squares
      b.fillStyle = light ? "#e0a860" : "#d39a52";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 8); b.fill();
      b.strokeStyle = light ? "#c08440" : "#b5793a"; b.lineWidth = 4;
      for (let i = 1; i < 4; i++) {
        b.beginPath(); b.moveTo(x + i * CELL / 4, y + 6); b.lineTo(x + i * CELL / 4, y + CELL - 6); b.stroke();
        b.beginPath(); b.moveTo(x + 6, y + i * CELL / 4); b.lineTo(x + CELL - 6, y + i * CELL / 4); b.stroke();
      }
    });
    sides(b, "#4a2612", "#8b5a2b", "#6b3a1e", (y) => {
      b.fillStyle = "#4a2612"; b.beginPath(); b.ellipse(1212, y, 56, 58, 0, 0, 7); b.fill();
      const pool = b.createRadialGradient(1212, y + 4, 4, 1212, y + 4, 46);
      pool.addColorStop(0, "#a0623a"); pool.addColorStop(1, "#3a1c0c");
      b.fillStyle = pool; b.beginPath(); b.ellipse(1212, y + 4, 42, 46, 0, 0, 7); b.fill();
    });
    for (let i = 0; i < 50; i++) {                     // sprinkles
      b.fillStyle = ["#ff5fa8", "#7fd4ff", "#ffcf3f", "#7ee081", "#ffffff"][i % 5];
      b.save(); b.translate((i * 263) % WIDTH, 140 + (i * 97) % 560); b.rotate(i); b.fillRect(-5, -1.5, 10, 3); b.restore();
    }
    topBar(b, "#5a2e14", "#ff9ac0");
  }

  // BONUS: a red and teal shooting range, with targets on the wall and walker doors.
  function drawBonus(b) {
    b.fillStyle = "#2a1420"; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (let y = 150; y < HEIGHT; y += 46) {                // stripes on the wall
      b.fillStyle = (y / 46) % 2 < 1 ? "#33182a" : "#2a1420"; b.fillRect(0, y, WIDTH, 23);
    }
    for (const [x, y] of [[70, 700], [1210, 150], [640, 152], [330, 702], [950, 702]]) {   // targets
      for (const [r, color] of [[26, "#ff6b5e"], [18, "#ffffff"], [10, "#ff6b5e"], [4, "#ffffff"]]) {
        b.fillStyle = color; b.beginPath(); b.arc(x, y, r, 0, 7); b.fill();
      }
    }
    b.fillStyle = "#140a12";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light) => {
      b.fillStyle = light ? "#3b4a5e" : "#334154";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 7); b.fill();
      b.strokeStyle = "rgba(143,243,255,0.35)"; b.lineWidth = 2;          // teal lane lines
      b.beginPath(); b.moveTo(x + 8, y + CELL - 10); b.lineTo(x + CELL - 8, y + CELL - 10); b.stroke();
    });
    sides(b, "#4a2030", "#8ff3ff", "#2fb8c8", (y) => {
      b.fillStyle = "#1a0c14"; b.beginPath(); b.roundRect(1162, y - 52, 100, 104, 12); b.fill();
      b.fillStyle = "#ff6b5e"; b.beginPath(); b.roundRect(1172, y - 42, 80, 84, 8); b.fill();
      b.fillStyle = "#ffe27a"; for (let i = 0; i < 4; i++) b.fillRect(1176 + i * 20, y - 4, 12, 8);    // warning stripes
    });
    topBar(b, "#1e0c16", "#ff6b5e");
  }

  // FINAL BOSS: the Robot King's throne room. Gold and black floor, banners in every arena's color,
  // and on the right, a portal from each arena.
  function drawThrone(b) {
    b.fillStyle = "#1a0f24"; b.fillRect(0, 0, WIDTH, HEIGHT);
    for (let y = 140; y < HEIGHT; y += 40) for (let x = (y / 40 % 2) * 40; x < WIDTH; x += 80) {     // stone wall
      b.fillStyle = "#22142e"; b.fillRect(x + 2, y + 2, 76, 36);
    }
    const colors = ["#ffcf5a", "#ff5fa8", "#9b5cd6", "#7fd4ff", "#25b8a8", "#39e86a", "#5cb85c", "#ff7a2e", "#e0404a"];
    b.fillStyle = "#0a0610";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    squares(b, (x, y, light) => {
      b.fillStyle = light ? "#2a2030" : "#141018";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 6); b.fill();
      b.strokeStyle = "rgba(232,185,47,0.7)"; b.lineWidth = 2;
      b.beginPath(); b.roundRect(x + 8, y + 8, CELL - 16, CELL - 16, 4); b.stroke();
    });
    sides(b, "#3a2a10", "#ffcf5a", "#e09a35", (y, row) => {
      for (const [size, i] of [[1, 0], [0.75, 1], [0.5, 2]]) {
        b.fillStyle = i === 2 ? "#0a0610" : colors[(row * 2 + i + 1) % colors.length];
        b.beginPath(); b.ellipse(1212, y, 48 * size, 56 * size, 0, 0, 7); b.fill();
      }
    });
    topBar(b, "#140a1c", "#e8b92f");
    colors.forEach((col, i) => {                      // banners, hanging under the top bar
      const x = 170 + i * 115;
      b.fillStyle = col; b.beginPath(); b.moveTo(x - 14, 139); b.lineTo(x + 14, 139); b.lineTo(x + 14, 160); b.lineTo(x, 152); b.lineTo(x - 14, 160); b.fill();
    });
  }

  // Everything that never moves is drawn once and kept.
  function drawBackground() {
    background = document.createElement("canvas");
    background.width = canvas.width;
    background.height = canvas.height;
    const b = background.getContext("2d");
    b.scale(scale, scale);
    paintBackground(b);
    // Depth: each square of the platform looks raised (lit on top, shaded underneath), and the
    // corners of the screen are a bit darker.
    squares(b, (x, y) => {
      const g = b.createLinearGradient(x, y, x, y + CELL);
      g.addColorStop(0, "rgba(255,255,255,0.13)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,0.2)");
      b.fillStyle = g; b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 7); b.fill();
      b.strokeStyle = "rgba(255,255,255,0.12)"; b.lineWidth = 2;
      b.beginPath(); b.moveTo(x + 8, y + 4); b.lineTo(x + CELL - 8, y + 4); b.stroke();
    });
    const dark = b.createRadialGradient(WIDTH / 2, HEIGHT * 0.55, HEIGHT * 0.45, WIDTH / 2, HEIGHT * 0.55, WIDTH * 0.75);
    dark.addColorStop(0, "rgba(0,0,0,0)"); dark.addColorStop(1, "rgba(0,0,0,0.45)");
    b.fillStyle = dark; b.fillRect(0, 0, WIDTH, HEIGHT);
  }
  function paintBackground(b) {
    if (look === "space") return drawSpace(b);
    if (look === "lair") return drawLair(b);
    if (look === "ice") return drawIce(b);
    if (look === "sea") return drawSea(b);
    if (look === "glitch") return drawGlitch(b);
    if (look === "jungle") return drawJungle(b);
    if (look === "volcano") return drawVolcano(b);
    if (look === "final") return drawThrone(b);
    if (look === "bonus") return drawBonus(b);
    if (look === "choco") return drawChocoLand(b);
    if (look === "swamp") return drawSwamp(b);
    if (look === "void") return drawVoid(b);
    b.fillStyle = "#18233d";
    b.fillRect(0, 0, WIDTH, HEIGHT);
    // Circuit lines on the floor around the platform.
    b.strokeStyle = "#24345a"; b.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      const x = i * 52, up = i % 2 ? 1 : -1;
      b.beginPath(); b.moveTo(x, 140); b.lineTo(x, 152 + (i % 3) * 4); b.lineTo(x + 24 * up, 168); b.stroke();
      b.beginPath(); b.moveTo(x, HEIGHT); b.lineTo(x, 694 - (i % 3) * 5); b.lineTo(x + 24 * up, 672); b.stroke();
    }
    // The platform: metal squares.
    b.fillStyle = "#0c1326";
    b.beginPath(); b.roundRect(BOARD_X - 10, BOARD_Y - 10, BOARD_W + 20, BOARD_H + 26, 10); b.fill();
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const [x, y] = toScreen(col, row), light = (row + col) % 2;
      b.fillStyle = light ? "#4a6a86" : "#3f5b77";
      b.beginPath(); b.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 7); b.fill();
      b.strokeStyle = light ? "#5d80a0" : "#517191"; b.lineWidth = 2;
      b.beginPath(); b.roundRect(x + 9, y + 9, CELL - 18, CELL - 18, 5); b.stroke();
      b.fillStyle = "#2c425b";
      for (const [dx, dy] of [[16, 16], [CELL - 16, 16], [16, CELL - 16], [CELL - 16, CELL - 16]]) {
        b.beginPath(); b.arc(x + dx, y + dy, 3, 0, 7); b.fill();
      }
    }
    // Left: the workshop you are protecting. Right: the gates the robots come out of.
    b.fillStyle = "#2a3350"; b.fillRect(0, BOARD_Y - 10, BOARD_X - 14, BOARD_H + 26);
    b.fillStyle = "#11182c"; b.fillRect(BOARD_X + BOARD_W + 14, BOARD_Y - 10, WIDTH, BOARD_H + 26);
    for (let row = 0; row < ROWS; row++) {
      const y = BOARD_Y + row * CELL;
      b.fillStyle = "#1b2238"; b.beginPath(); b.roundRect(46, y + 14, 92, CELL - 26, 8); b.fill();
      b.fillStyle = "#ffcf5a"; b.beginPath(); b.roundRect(54, y + 22, 76, CELL - 42, 5); b.fill();
      b.fillStyle = "#e09a35"; b.fillRect(90, y + 22, 4, CELL - 42);
      b.fillStyle = "#7de0ff"; b.beginPath(); b.arc(24, y + CELL / 2, 7, 0, 7); b.fill();
      for (let i = 0; i < 8; i++) {                   // hazard stripes
        b.fillStyle = i % 2 ? "#1a1f2e" : "#e8b92f";
        b.fillRect(BOARD_X + BOARD_W + 14, y + 4 + i * (CELL - 8) / 8, 12, (CELL - 8) / 8);
      }
    }
    b.fillStyle = "#0e1528"; b.fillRect(0, 0, WIDTH, 138);
    b.fillStyle = "#2b3d66"; b.fillRect(0, 136, WIDTH, 3);
  }

  function drawTop(game, ui) {
    c.fillStyle = "#1d2945";
    c.beginPath(); c.roundRect(16, CARD_Y, 96, CARD_H, 10); c.fill();
    c.save(); c.translate(ENERGY_X, 50); drawEnergy(c, 25, ui.time); c.restore();
    text(String(game.energy), ENERGY_X, 101, 30, ui.poor > 0 ? "#ff7b7b" : "#ffffff");

    const h = HAMMER_BOX, holding = ui.selected === "hammer";
    c.fillStyle = holding ? "#96483d" : "#4a2f45";
    c.beginPath(); c.roundRect(h.x, h.y, h.w, h.h, 10); c.fill();
    c.strokeStyle = holding ? "#ffe27a" : ui.hoverHammer ? "#e0a0b0" : "#7a4a63";
    c.lineWidth = holding ? 4 : 2; c.stroke();
    c.save(); c.translate(h.x + h.w / 2, h.y + 54); c.rotate(0.25); c.scale(0.68, 0.68); drawHammer(c); c.restore();
    text("H", h.x + 11, h.y + 13, 12, "#e0b5c5");
    text("Hammer", h.x + h.w / 2, h.y + 97, 11, "#ffffff");

    SHOOTER_ORDER.forEach((kind, i) => {
      const b = cardBox(i), def = SHOOTERS[kind], cost = game.costOf(kind);
      const ready = game.energy >= cost, chosen = ui.selected === kind;
      c.fillStyle = chosen ? "#3d5c96" : "#26355a";
      c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 10); c.fill();
      c.strokeStyle = chosen ? "#ffe27a" : ui.hoverCard === i ? "#7f9ad0" : "#3a4d7c";
      c.lineWidth = chosen ? 4 : 2; c.stroke();
      c.save(); c.globalAlpha = ready ? 1 : 0.4;
      c.translate(b.x + b.w / 2 - 3, b.y + 41); c.scale(0.62, 0.62);
      drawShooter(c, kind, IDLE);
      c.restore();
      const small = b.w < 82 ? 3 : b.w < 94 ? 1.5 : 0;
      text(def.name, b.x + 7, b.y + 97, 13 - small, ready ? "#ffffff" : "#8d99b8", "left");
      text(String(cost), b.x + b.w - 6, b.y + 97, 18 - small, ready ? "#ffd95c" : "#8d8460", "right");
      text("1234567890-"[i], b.x + 11, b.y + 13, 12, "#9db0da");
    });

    if (game.boss) {                                  // the boss's health, under the platform
      const part = game.boss.health / game.boss.def.health;
      text("BOSS", BOARD_X + 34, 698, 24, "#ff7b6b", "center", 6);
      c.fillStyle = INK; c.beginPath(); c.roundRect(BOARD_X + 76, 686, BOARD_W - 80, 24, 8); c.fill();
      if (part > 0) { c.fillStyle = game.boss.angry ? "#ff4d4d" : ({ star: "#ffcf3f", spider: "#9b5cd6", yeti: "#7fd4ff", kraken: "#25b8a8", glitch: "#39e86a", gorilla: "#5cb85c", dragon: "#ff7a2e", king: "#e8b92f", mega: "#ff6b5e", choco: "#b07a45", croc: "#5fa05a" }[game.boss.def.kind] || "#b07cff"); c.beginPath(); c.roundRect(BOARD_X + 80, 690, (BOARD_W - 88) * part, 16, 5); c.fill(); }
    }

    if (game.endless) {
      text("ENDLESS", 1200, 38, 22, "#ffffff");
      text("WAVE " + Math.max(1, game.wave), 1200, 72, 26, "#ffe27a");
      text(`${game.beaten} robots beaten`, 1200, 104, 15, "#b9c7ea");
      return;
    }
    text(levelName(game.level), 1200, 38, game.level >= ARENA_SIZE ? 18 : 25, "#ffffff");
    const done = game.beaten / game.totalRobots;
    c.fillStyle = "#26355a"; c.beginPath(); c.roundRect(1134, 62, 132, 16, 8); c.fill();
    if (done > 0) { c.fillStyle = "#7ee081"; c.beginPath(); c.roundRect(1134, 62, Math.max(16, 132 * done), 16, 8); c.fill(); }
    text(`${game.beaten} / ${game.totalRobots} robots`, 1200, 100, 16, "#b9c7ea");
  }

  function at(x, y, size, draw) {
    const [sx, sy] = toScreen(x, y);
    c.save();
    c.translate(sx, sy);
    c.scale(size, size);
    draw();
    c.restore();
  }

  // Draws a character with a color washed over it: lighter when it's hit, grayer when it can't shoot.
  // (Canvas filters did this before, but they were very slow: the game lagged and could go black.)
  // It's drawn on a small canvas of its own first, so the color only covers the character.
  let TINT_HALF = 0;
  const tintCanvas = document.createElement("canvas"), tc = tintCanvas.getContext("2d");
  function tinted(color, draw) {
    if (!color) return draw(c);
    const m = c.getTransform(), need = Math.ceil(260 * Math.hypot(m.a, m.b));    // big enough for the biggest boss
    if (need > TINT_HALF) { TINT_HALF = need; tintCanvas.width = tintCanvas.height = need * 2; }
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalCompositeOperation = "source-over";
    tc.clearRect(0, 0, TINT_HALF * 2, TINT_HALF * 2);
    tc.setTransform(m.a, m.b, m.c, m.d, TINT_HALF, TINT_HALF);
    draw(tc);
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalCompositeOperation = "source-atop";       // only where the character is
    tc.fillStyle = color;
    tc.fillRect(0, 0, TINT_HALF * 2, TINT_HALF * 2);
    c.save();
    c.setTransform(1, 0, 0, 1, m.e - TINT_HALF, m.f - TINT_HALF);
    c.drawImage(tintCanvas, 0, 0);
    c.restore();
  }
  const HIT = "rgba(255,255,255,0.4)", STUNNED = "rgba(110,115,130,0.55)";

  function drawBoard(game, ui) {
    const k = CELL / 100;
    // The chosen shooter, see-through, on the square under the mouse.
    if (ui.selected && ui.selected !== "hammer" && ui.cell && game.state === "playing") {
      const { row, col } = ui.cell, ok = game.canPlace(ui.selected, row, col);
      const [x, y] = toScreen(col, row);
      c.fillStyle = ok ? "rgba(140,255,180,0.25)" : "rgba(255,90,90,0.25)";
      c.beginPath(); c.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 7); c.fill();
      if (ok) { c.globalAlpha = 0.6; at(col + 0.5, row + 0.5, k * 0.95, () => drawShooter(c, ui.selected, IDLE)); c.globalAlpha = 1; }
    }

    // The star boss warns before it attacks: a red row before it rams, and glowing spots where stars will fall.
    const attack = game.boss && game.boss.attack;
    const does = attack && ATTACKS[attack.kind] && ATTACKS[attack.kind].does;
    if (attack && (attack.kind === "dash" || does === "slam") && attack.stage === "warn") {
      for (const row of attack.row2 === undefined ? [attack.row] : [attack.row, attack.row2]) {
        const [x, y] = toScreen(0, row);
        c.fillStyle = `rgba(255,60,60,${0.18 + 0.14 * Math.sin(ui.time * 25)})`;
        c.beginPath(); c.roundRect(x + 2, y + 2, BOARD_W - 4, CELL - 4, 8); c.fill();
        if (ATTACKS[attack.kind].look === "skull") {           // the Gaster Blasters show up and get ready
          const [sx, sy] = toScreen(COLS + 0.3, row + 0.5), grow = Math.min(1, (1 - attack.t / attack.ready) * 3);
          c.save(); c.translate(sx, sy); c.scale(CELL / 100, CELL / 100); drawBlasterSkull(c, grow); c.restore();
        }
      }
    }
    if (does === "bite" && attack.target && attack.target.health > 0) {     // the shooter about to be bitten
      const [x, y] = toScreen(attack.target.col, attack.target.row);
      c.fillStyle = `rgba(255,40,40,${0.3 + 0.2 * Math.sin(ui.time * 25)})`;
      c.beginPath(); c.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 8); c.fill();
    }
    for (const m of game.marks) at(m.col + 0.5, m.row + 0.45, k, () => {
      c.strokeStyle = `rgba(${{ icicle: "150,225,255", pixel: "57,255,106", rock: "255,122,46", spark: "255,240,140", pudding: "170,100,50", hand: "255,255,255", eye: "255,255,255" }[m.look] || "255,215,80"},${0.5 + 0.4 * Math.sin(ui.time * 20)})`; c.lineWidth = 5;
      c.beginPath(); c.arc(0, 0, 44 - m.t * 10, 0, 7); c.stroke();
    });

    // Aiming a minigun by hand: light up the gun, and put a target on the square under the mouse.
    if (game.aiming && game.state === "playing") {
      const [gx, gy] = toScreen(game.aiming.col, game.aiming.row);
      c.strokeStyle = "#ffe27a"; c.lineWidth = 5;
      c.beginPath(); c.roundRect(gx + 4, gy + 4, CELL - 8, CELL - 8, 8); c.stroke();
      if (!game.boss) text("Hold the mouse on a square to fire. Click the minigun again to stop.", BOARD_X + BOARD_W / 2, 698, 21, "#ffe27a", "center", 5);
    }

    // The hammer marks the shooter it would remove.
    if (ui.selected === "hammer" && ui.cell && game.shooterAt(ui.cell.row, ui.cell.col)) {
      const [x, y] = toScreen(ui.cell.col, ui.cell.row);
      c.fillStyle = "rgba(255,90,90,0.4)";
      c.beginPath(); c.roundRect(x + 2, y + 2, CELL - 4, CELL - 4, 7); c.fill();
    }

    for (let row = 0; row < ROWS; row++) {
      // Boxers last, so their punches go over the shooters in front of them.
      const mine = game.shooters.filter((s) => s.row === row).sort((a, b) => (a.kind === "boxer") - (b.kind === "boxer"));
      for (const s of mine) {
        const grow = Math.min(1, 0.6 + s.age * 3);
        const blocked = s.kind === "boxer" && game.shooters.some((o) => o.row === row && o.col > s.col && o.col + 0.5 < s.col + 0.5 + s.reachTo);
        at(s.col + 0.5, row + 0.5, k * 0.95 * grow, () => {
          tinted(s.stun > 0 ? STUNNED : s.hurt > 0 ? HIT : null, (ctx) => drawShooter(ctx, s.kind, s, blocked));
          if (s.stun > 0) ({ web: drawWebbed, ice: drawIced, ink: drawInked, bubble: drawBubbled, lag: drawLag, pudding: drawPuddinged, void: drawVoided }[s.stunLook] || drawDizzy)(c, ui.time);
        });
        const left = s.health / SHOOTERS[s.kind].health;
        if (left < 1) at(s.col + 0.5, row + 0.93, k, () => {
          c.fillStyle = "#131a2b"; c.fillRect(-30, -3, 60, 6);
          c.fillStyle = left > 0.4 ? "#7ee081" : "#ff6b5e"; c.fillRect(-29, -2, 58 * left, 4);
        });
      }
      for (const r of game.robots) if (r.row === row) {
        const size = r.def.size || 1;
        let high = r.fall ? (r.fall / ROBOT_FALL) ** 0.6 * 0.75 : 0;        // still dropping out of the boss
        if (r.jump) high += Math.sin(Math.min(1, r.jump.t / JUMP_TIME) * Math.PI) * 0.9;     // hopping over a shooter
        if (r.kind === "jumper") high += 0.1;                                // standing on its springs
        // Bigger and smaller robots keep their feet on the ground. The newer ones are drawn as a basic or tough robot of the arena.
        at(r.x, row + 0.53 - high - (size - 1) * 0.42, k * 0.95 * size, () => {
          tinted(r.hurt > 0 ? HIT : null, (ctx) => (ROBOT_ART[r.look || game.arena.look] || drawRobot)(ctx, r.def.base || r.kind, r));
          drawRobotExtras(c, r, ui.time);
          if (r.stuck > 0) { c.scale(0.8, 0.8); drawWebbed(c); }
        });
      }
    }

    if (game.boss) {
      const b = game.boss, blowsUp = b.dying && b.def.kind !== "dragon" && b.def.kind !== "gaster", shake = blowsUp ? (Math.random() - 0.5) * 0.1 : 0;   // the dragon falls over instead
      const m = game.bossCenter(), y = m.y + (b.dying ? 0 : Math.sin(b.age * 2) * 0.03) + (blowsUp ? (2 - b.dying) * 0.15 : 0);
      // Gaster vanishes: he gets thinner and taller and fades away.
      const vanish = b.dying && b.def.kind === "gaster" ? b.dying / GASTER_VANISH : 1;
      at(m.x + shake, y, k, () => {
        if (blowsUp) c.rotate((2 - b.dying) * 0.12);
        if (vanish < 1) { c.globalAlpha = vanish; c.scale(vanish * vanish, 1 + (1 - vanish) * 0.6); }
        tinted(b.hurt > 0 ? HIT : null, (ctx) => BOSS_ART[b.def.kind](ctx, b));
        c.globalAlpha = 1;
      });
    }
    for (const r of game.rings) at(r.x, r.y, k, () => {
      const t = r.age / 0.45;
      c.globalAlpha = 1 - t;
      c.strokeStyle = r.color || "#ffe27a"; c.lineWidth = 26 * (1 - t) + 4;
      c.beginPath(); c.arc(0, 0, r.size * 100 * Math.sqrt(t), 0, 7); c.stroke();
      c.globalAlpha = 1;
    });
    for (const b of game.bullets) at(b.x, b.y, k, () => {
      c.rotate(Math.atan2(b.vy, b.vx));
      stroke(c, "rgba(255,200,90,0.45)", 9, [[-30, 0], [0, 0]]);
      box(c, "#ffd95c", -10, -5, 20, 10, 5, 3);
    });
    const onSquare = ui.cell && game.shooterAt(ui.cell.row, ui.cell.col) !== game.aiming;
    if (game.aiming && game.state === "playing" && !ui.selected && (game.aimBoss && game.boss || onSquare)) {
      const spot = game.aimBoss && game.boss ? game.bossCenter() : { x: ui.cell.col + 0.5, y: ui.cell.row + 0.45 };
      at(spot.x, spot.y, k, () => {
        c.strokeStyle = game.firing ? "#ff4d4d" : "#ffe27a"; c.lineWidth = 5;
        c.beginPath(); c.arc(0, 0, game.firing ? 24 : 30, 0, 7); c.stroke();
        for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(16, 0); c.lineTo(42, 0); c.stroke(); }
      });
    }
    for (const e of game.eggs) at(e.x, e.row + 0.5, k, () => ({ snow: drawSnowPile, copy: drawCopyBox, vine: drawVineMonkey, pad: drawSpawnPad, wrapper: drawWrapperBar, crocEgg: drawCrocEgg, voidHole: drawVoidHole }[e.look] || drawEgg)(c, e.t));
    for (const s of game.slams) at(COLS + 0.3, s.row + 0.5, k, () => drawSlam(c, (COLS + 0.3 - s.to) * 100 * Math.min(1, s.age / 0.12), 1 - Math.max(0, s.age - (s.lasts || 0.3)) / 0.2, s.look));
    for (const goo of game.globs) {
      const t = goo.age / goo.time, x = goo.fromX + (goo.col + 0.5 - goo.fromX) * t, y = goo.fromY + (goo.row + 0.45 - goo.fromY) * t - Math.sin(t * Math.PI) * 1.6;
      at(x, y, k, () => ({ snow: drawSnowball, coconut: drawCoconut, fire: drawFireball, pudding: drawPudding, void: drawVoidOrb }[goo.look] || drawGoo)(c));
    }
    for (const b of game.bolts) if (b.star) at(b.x, b.y, k, () => ({ web: drawWebBall, bubble: drawBubble, pixel: drawPixelBolt, spark: drawSpark, gaster: drawGasterBolt }[b.look] || drawBossStar)(c, b.age));
    else if (b.look === "spark") at(b.x, b.row + 0.4, k, () => drawSpark(c, b.age));       // from a walker
    else at(b.x, b.row + 0.45, k, () => {
      for (const [w, color] of [[18, "rgba(255,60,85,0.35)"], [10, "#ff3d55"], [4, "#ffe3e6"]]) stroke(c, color, w, [[-20, 0], [16, 0]]);
    });

    for (const b of game.beams) {
      const [x, y] = toScreen(b.x + 0.08, b.row + 0.4);
      c.globalAlpha = 1 - b.age / 0.25;
      for (const [w, color] of [[16, "rgba(255,60,85,0.4)"], [8, "#ff3d55"], [3, "#ffe3e6"]]) stroke(c, color, w, [[x, y], [BOARD_X + BOARD_W + 60, y]]);
      c.globalAlpha = 1;
    }
    for (const s of game.shooters) if (s.firing > 0) {     // the Blaster's laser
      const [x, y] = toScreen(s.col + 0.72, s.row + 0.44), fade = Math.min(1, s.firing / 0.2), w = 1 + (Math.random() - 0.5) * 0.15;
      c.globalAlpha = fade * 0.8;
      c.fillStyle = "rgba(255,255,255,0.4)"; c.fillRect(x, y - 30 * w, BOARD_X + BOARD_W + 60 - x, 60 * w);
      c.fillStyle = "#ffffff"; c.fillRect(x, y - 18 * w, BOARD_X + BOARD_W + 60 - x, 36 * w);
      c.globalAlpha = 1;
    }
    for (const b of game.blasts) at(b.x, b.row + 0.45, k, () => {
      const t = b.age / 0.35;
      c.globalAlpha = 1 - t;
      for (const [size, color] of [[1.25, "#ff7a2e"], [0.9, "#ffc94a"], [0.5, "#fff6d0"]]) ball(c, color, 0, 0, 100 * size * (b.size || 1) * (0.35 + 0.65 * Math.sqrt(t)), undefined, 0);
      c.globalAlpha = 1;
    });
    // Shots: crackling balls of electricity.
    for (const ch of game.chomps) at(ch.col + 0.5, ch.row + 0.45, k, () => drawChomp(c, ch.age));
    for (const z of game.zaps) {                      // glitch zaps: a jagged neon line that fades
      const [x1, y] = toScreen(z.from, z.row + 0.4), [x2] = toScreen(z.to, z.row + 0.4);
      c.globalAlpha = 1 - z.age / 0.3;
      const zig = [...Array(9)].map((_, i) => [x1 + (x2 - x1) * i / 8, y + (i % 2 ? -8 : 8) * (i && i < 8 ? 1 : 0)]);
      stroke(c, "#ff2bd6", 8, zig.map(([x, y]) => [x - 3, y]));
      stroke(c, "#39ff6a", 5, zig);
      c.globalAlpha = 1;
    }
    for (const lob of game.lobs) {                    // coconuts flying in an arc
      const t = lob.age / lob.time, toX = lob.target.x ?? lob.fromX, x = lob.fromX + (toX - lob.fromX) * t;
      at(x, lob.row + 0.4 - Math.sin(t * Math.PI) * 1.3, k, () => { c.rotate(t * 8); drawCoconut(c); });
    }
    for (const s of game.shots) {
      const special = { web: () => { c.scale(0.7, 0.7); drawWebBall(c, s.age); }, snow: () => { c.scale(1.2, 1.2); drawSnowball(c); }, bubble: () => drawBubble(c, s.age),
        royal: () => { ball(c, "#ffcf3f", 0, 0, 9, 9, 3); ball(c, "#ffffff", -2, -2, 3, 3, 0); },
        choco: () => { c.rotate(Math.sin(s.age * 12) * 0.2); drawPudding(c, 0, 0, 0.6); } }[s.kind];
      if (special) { at(s.x, s.row + 0.43, k, special); continue; }
      if (s.kind === "rocket") { at(s.x, s.row + 0.28 + Math.min(0.2, s.age * 0.5), k, () => drawRocket(c, true)); continue; }
      if (s.kind === "freezer") {
        at(s.x, s.row + 0.43, k, () => { c.rotate(s.age * 7); box(c, "#bfeaff", -10, -10, 20, 20, 4, 3); box(c, "#ffffff", -6, -6, 7, 7, 2, 0); });
        continue;
      }
      at(s.x, s.row + (s.kind === "big" ? 0.44 : 0.45), k, () => {
        const color = { basic: "#8ff3ff", double: "#a8ffc6", big: "#ffe27a" }[s.kind];
        c.globalAlpha = 0.3; ball(c, color, 0, 0, 14, 14, 0); c.globalAlpha = 1;
        const zig = [-26, -17, -8, 0, 9].map((x, i) => [x, i === 4 ? 0 : (Math.random() - 0.5) * 18]);
        stroke(c, color, 5, zig);
        stroke(c, "#ffffff", 2, zig);
        ball(c, "#ffffff", 8, 0, 6, 6, 0);
      });
    }
  }

  function drawDrops(game, ui) {
    for (const d of game.drops) {
      const leaving = ENERGY_LIFETIME - d.landed;
      c.globalAlpha = leaving < 2.5 ? 0.45 + 0.4 * Math.sin(d.landed * 14) : 1;    // blinks before it goes
      at(d.x, d.y, CELL / 100, () => drawEnergy(c, 21, d.age));
      c.globalAlpha = 1;
    }
    for (const f of ui.flying) {                      // collected energy flying to the counter
      const t = f.t / 0.4, e = t * t;
      c.save(); c.translate(f.x + (ENERGY_X - f.x) * e, f.y + (50 - f.y) * e); drawEnergy(c, 24 - 6 * t, 0); c.restore();
    }
  }

  // The hammer in the player's hand, and its swing when it hits.
  function drawHammerInHand(ui) {
    const hold = ui.selected === "hammer" && ui.cell;
    if (!hold && !ui.swing) return;
    const { row, col } = ui.swing || ui.cell;
    const turn = ui.swing ? 0.5 - 1.6 * Math.min(1, (0.25 - ui.swing.left) / 0.1) : 0.5;
    at(col + 0.75, row + 0.45, CELL / 100, () => { c.translate(0, 30); c.rotate(turn); c.translate(0, -30); drawHammer(c); });
  }

  // A shooter on the team screen: picked ones are lit up and show their number.
  function drawTeamCard(b, chosen, hover) {
    const def = SHOOTERS[b.card], n = chosen.indexOf(b.card);
    c.fillStyle = n >= 0 ? "#3d5c96" : "#1d2945";
    c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 10); c.fill();
    c.strokeStyle = n >= 0 ? "#ffe27a" : hover ? "#7f9ad0" : "#3a4d7c"; c.lineWidth = n >= 0 ? 4 : 2; c.stroke();
    c.save(); c.globalAlpha = n >= 0 ? 1 : 0.55; c.translate(b.x + b.w / 2 - 3, b.y + 46); c.scale(0.66, 0.66); drawShooter(c, b.card, IDLE); c.restore();
    text(def.name, b.x + 7, b.y + b.h - 13, 13, "#ffffff", "left");
    text(String(def.cost), b.x + b.w - 6, b.y + b.h - 13, 16, "#ffd95c", "right");
    if (n >= 0) text(String(n + 1), b.x + 13, b.y + 14, 15, "#ffe27a");
  }

  // Weather over the platform: rain, or a snowstorm that hides the right part.
  const flakes = [...Array(90)].map((_, i) => ({ x: (i * 397) % WIDTH, y: (i * 211) % HEIGHT, s: 2 + (i % 4), v: 40 + (i % 5) * 18 }));
  function drawWeather(game, ui) {
    const w = game.weather;
    if (!w || w.level <= 0) return;
    c.save(); c.globalAlpha = w.level;
    if (w.kind === "rain") {
      c.fillStyle = "rgba(20,40,60,0.22)"; c.fillRect(0, 140, WIDTH, HEIGHT - 140);
      c.strokeStyle = "rgba(190,220,255,0.55)"; c.lineWidth = 2;
      for (let i = 0; i < 120; i++) {
        const x = ((i * 173) % WIDTH + ui.time * 120) % WIDTH, y = 140 + ((i * 97) % 580 + ui.time * 700) % 580;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 22); c.stroke();
      }
    } else if (w.kind === "snow") {
      const [left] = toScreen(4, 0), fog = c.createLinearGradient(left, 0, BOARD_X + BOARD_W + 60, 0);
      fog.addColorStop(0, "rgba(235,245,255,0)"); fog.addColorStop(0.45, "rgba(235,245,255,0.8)"); fog.addColorStop(1, "rgba(235,245,255,0.95)");
      c.fillStyle = fog; c.fillRect(left, 140, WIDTH - left, HEIGHT - 140);
      c.fillStyle = "#ffffff";
      for (const f of flakes) {
        const x = (f.x - ui.time * f.v * 2.5 + WIDTH * 10) % WIDTH, y = 140 + ((f.y + ui.time * f.v) % (HEIGHT - 140));
        c.beginPath(); c.arc(x, y, f.s, 0, 7); c.fill();
      }
    }
    c.restore();
  }

  // Stars, for how well a level went: n of 3 are gold.
  function star(x, y, r, fill) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(2, r / 7); c.stroke();
  }
  function drawStars(x, y, n, r) {
    for (let i = 0; i < 3; i++) star(x + (i - 1) * r * 2.3, y, r, i < n ? "#ffd23f" : "#3a4566");
  }
  function drawMedal(x, y, r, got) {
    c.fillStyle = got ? "#c22f3d" : "#3a4566"; c.fillRect(x - r * 0.5, y - r * 1.6, r, r);     // ribbon
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = got ? "#ffcf3f" : "#4a5576"; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    star(x, y, r * 0.55, got ? "#fff3b0" : "#5d6a90");
  }

  // The Robot Book: every robot or boss, with a picture, its name and what it does. Ones not met yet are dark "???".
  function drawBook(book) {
    const cols = book.page === "bosses" ? 4 : 5, w = book.page === "bosses" ? 290 : 236, h = 152, top = 140;
    book.entries.forEach((e, i) => {
      const x = WIDTH / 2 + (i % cols - (cols - 1) / 2) * w, y = top + Math.floor(i / cols) * h;
      c.fillStyle = "rgba(38,53,90,0.85)"; c.beginPath(); c.roundRect(x - w / 2 + 6, y, w - 12, h - 10, 12); c.fill();
      c.save(); c.beginPath(); c.rect(x - w / 2 + 6, y, w - 12, h - 52); c.clip();
      c.translate(x, y + (e.boss ? 62 : 52));
      if (!e.met) c.filter = "brightness(0)";
      if (e.boss) {
        c.scale(0.36, 0.36);
        BOSS_ART[e.kind](c, { def: { kind: e.kind, health: 1 }, health: 1, age: ui.time, walk: ui.time, shootTimer: 9, sinceShot: 9, angry: false, attack: null, open: 0, load: [], volley: [],
          dying: 0, blink: 0, hurt: 0, phase: "hover", popTimer: 0, robots: 0, last: null });
      } else {
        const def = ROBOTS[e.kind], size = def.size || 1;
        c.scale(0.7 * size, 0.7 * size);
        const r = { kind: e.kind, def, health: def.health, walk: ui.time, punching: false, punchTimer: 1, push: 0, slow: 0, stuck: 0, firing: 0 };
        (ROBOT_ART[e.look] || drawRobot)(c, def.base || e.kind, r);
        drawRobotExtras(c, r, ui.time);
      }
      c.restore();
      text(e.met ? e.name : "???", x, y + h - 42, 20, e.met ? "#ffe27a" : "#8d99b8");
      if (e.met) text(e.help, x, y + h - 21, 13, "#b9c7ea");
    });
    text(`${book.entries.filter((e) => e.met).length} / ${book.entries.length} met`, WIDTH / 2, 118, 20, "#b9c7ea");
  }

  // The achievements, in two columns, with a gold medal for each one earned.
  function drawBadges(badges) {
    badges.forEach((b, i) => {
      const x = WIDTH / 2 + (i < 6 ? -560 : 20), y = 150 + (i % 6) * 72;
      c.fillStyle = b.got ? "rgba(70,60,20,0.85)" : "rgba(38,53,90,0.85)"; c.beginPath(); c.roundRect(x, y, 540, 62, 12); c.fill();
      drawMedal(x + 36, y + 34, 18, b.got);
      text(b.name, x + 72, y + 20, 22, b.got ? "#ffe27a" : "#8d99b8", "left");
      text(b.help, x + 72, y + 44, 15, b.got ? "#f4ecd0" : "#8d99b8", "left");
    });
    text(`${badges.filter((b) => b.got).length} / ${badges.length} earned`, WIDTH / 2, 118, 20, "#b9c7ea");
  }

  function drawButton(b, hover) {
    const lift = hover ? 3 : 0, middle = b.x + b.w / 2, y = b.y - lift;
    c.fillStyle = INK; c.beginPath(); c.roundRect(b.x - 3, b.y + 2, b.w + 6, b.h + 6, 14); c.fill();     // the edge below
    c.fillStyle = b.colors ? b.colors[hover ? 1 : 0] : b.main ? (hover ? "#ffe27a" : "#ffcf5a") : hover ? "#5b7cc4" : "#3d5c96";
    c.beginPath(); c.roundRect(b.x, y, b.w, b.h, 12); c.fill();
    c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    if (b.locked && b.h > 60) {                       // a padlock instead of the number
      const ly = y + b.h / 2;
      c.strokeStyle = "#8d99b8"; c.lineWidth = 5; c.beginPath(); c.arc(middle, ly - 6, 9, Math.PI, 0); c.stroke();
      c.fillStyle = "#8d99b8"; c.beginPath(); c.roundRect(middle - 14, ly - 6, 28, 22, 4); c.fill();
      c.fillStyle = "#39415a"; c.beginPath(); c.arc(middle, ly + 3, 3.5, 0, 7); c.fill();
      return;
    }
    text(b.label, middle, y + b.h / 2 + 1 - (b.note && b.h < 90 ? 6 : 0), b.h > 90 ? 54 : b.h > 60 ? 40 : 25, b.locked ? "#8d99b8" : b.main ? INK : "#ffffff");
    if (b.note) text(b.note, middle, y + b.h - 17, 17, "#c22f3d");
    if (b.stars !== undefined) for (let i = 0; i < 3; i++) star(middle + (i - 1) * 17, b.y + b.h + 12, 7, i < b.stars ? "#ffd23f" : "#3a4566");
  }

  // The Gl1TcH arena tears now and then: strips of the screen jump sideways for a moment.
  let tearFor = 0, nextTear = 3;
  function tear() {
    if (tearFor <= 0 && (nextTear -= 1 / 60) > 0) return;
    if (tearFor <= 0) { tearFor = 0.12; nextTear = 2 + Math.random() * 4; }
    tearFor -= 1 / 60;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 3; i++) {
      const y = Math.random() * canvas.height, h = (6 + Math.random() * 24) * scale, dx = (Math.random() - 0.5) * 50 * scale;
      c.drawImage(canvas, 0, y, canvas.width, h, dx, y, canvas.width, h);
    }
    c.restore();
  }

  // "YOU WIN!" for 3 seconds, then the credits roll up for 16 seconds. The same credits as Robot Rampage.
  function drawCredits(t) {
    c.fillStyle = "#000000"; c.fillRect(0, 0, WIDTH, HEIGHT);
    if (t < 3) {
      c.globalAlpha = Math.min(1, t * 3);
      text("YOU WIN!", WIDTH / 2, HEIGHT / 2, 110, "#ffe27a", "center", 16);
      c.globalAlpha = 1;
      return;
    }
    const lines = [["CREDITS", 56, "#ffe066", 110]];
    for (const [role, name] of CREDITS) lines.push([role.toUpperCase(), 18, "rgba(255,255,255,0.7)", 32], [name, 34, "#ffffff", 70]);
    lines.push(["", 0, "", 50], ["Thanks for playing!", 30, "#8fe3ff", 0]);
    const tall = lines.reduce((sum, l) => sum + l[3], 0) + 40;
    let y = HEIGHT + 30 - (t - 3) / 16 * (HEIGHT + tall + 60);
    for (const [words, size, color, gap] of lines) {
      if (words) text(words, WIDTH / 2, y, size, color);
      y += gap;
    }
  }

  function drawPieces(dt) {
    for (const p of pieces) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.turn += p.spin * dt;
      if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.spin *= 0.5; }
      c.save();
      c.globalAlpha = Math.min(1, p.life * 2.5);
      c.translate(p.x, p.y); c.rotate(p.turn);
      box(c, p.color, -p.w / 2, -p.h / 2, p.w, p.h, 3, p.w > 8 ? 3 : 0);
      c.restore();
    }
    for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].life <= 0) pieces.splice(i, 1);
  }

  return {
    // Throw parts into the air at (x, row): used when something falls apart.
    scatter(x, row, colors, count, size) {
      const [sx, sy] = toScreen(x, row + 0.4);
      for (let i = 0; i < count; i++) {
        pieces.push({
          x: sx + (Math.random() - 0.5) * 40, y: sy + (Math.random() - 0.5) * 60, floor: sy + 55,
          vx: (Math.random() - 0.3) * 260, vy: -120 - Math.random() * 260, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 16,
          w: size * (0.5 + Math.random()), h: size * (0.4 + Math.random() * 0.6), color: colors[i % colors.length], life: 0.9 + Math.random() * 0.5
        });
      }
    },
    clearPieces() { pieces.length = 0; },

    draw(game, ui, dt) {
      if (look !== game.arena.look) { look = game.arena.look; background = null; }
      if (!background) drawBackground();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(background, 0, 0);
      c.setTransform(scale, 0, 0, scale, 0, 0);
      drawBoard(game, ui);
      drawPieces(dt);
      drawWeather(game, ui);
      drawTop(game, ui);
      // The star boss's falling stars, over the top bar, so they can be seen coming.
      for (const m of game.marks) at(m.col + 0.5, m.row + 0.45 - m.t * 3, CELL / 100, () => { c.scale(1.6, 1.6); ({ icicle: drawIcicle, pixel: drawPixelBlock, rock: drawRock, spark: drawSpark, pudding: () => drawPudding(c), hand: drawGasterHand, eye: drawGasterEye }[m.look] || drawBossStar)(c, ui.time); });
      drawDrops(game, ui);
      drawHammerInHand(ui);

      if (look === "glitch" && !ui.overlay) tear();
      if (ui.inkout > 0) {                           // the kraken's ink
        c.fillStyle = ui.inkBlack ? `rgba(0,0,0,${Math.min(0.9, ui.inkout * 1.5)})` : `rgba(20,8,36,${Math.min(0.75, ui.inkout * 1.5)})`; c.fillRect(0, 0, WIDTH, HEIGHT);
      }
      if (ui.whiteout > 0) {                         // the star boss's flash
        c.fillStyle = `rgba(255,255,240,${ui.whiteout * 2})`; c.fillRect(0, 0, WIDTH, HEIGHT);
      }
      if (ui.banner > 0) {
        c.globalAlpha = Math.min(1, ui.banner * 2);
        text(ui.bannerText, WIDTH / 2, 410, 76, "#ffe27a", "center", 14);
        c.globalAlpha = 1;
      }
      if (ui.credits >= 0) drawCredits(ui.credits);
      if (ui.overlay) {
        c.fillStyle = "rgba(9,14,30,0.8)"; c.fillRect(0, 0, WIDTH, HEIGHT);
        const o = ui.overlay;
        text(o.title, WIDTH / 2, o.titleY || 260, 92, o.color || "#8ff3ff", "center", 14);
        if (o.castY) SHOOTER_ORDER.forEach((kind, i) => {
          c.save(); c.translate(WIDTH / 2 + (i - (SHOOTER_ORDER.length - 1) / 2) * Math.min(125, 1200 / SHOOTER_ORDER.length), o.castY); c.scale(1.1, 1.1); drawShooter(c, kind, IDLE); c.restore();
        });
        for (const l of o.labels || []) text(l.text, l.x || WIDTH / 2, l.y, 26, "#ffffff");
        (o.lines || []).forEach((line, i) => text(line, WIDTH / 2, o.linesY + i * 46, i ? 22 : 30, i ? "#b9c7ea" : "#ffffff"));
        if (o.show) { c.save(); c.translate(WIDTH / 2, o.showY); c.scale(2, 2); drawShooter(c, o.show, { ...IDLE, age: ui.time }); c.restore(); }
        if (o.code !== undefined) {                   // the box where the code is typed
          const x = WIDTH / 2 + (o.wrong > 0 ? Math.sin(o.wrong * 50) * 12 : 0);
          c.fillStyle = "#0d1428"; c.beginPath(); c.roundRect(x - 270, 300, 540, 84, 14); c.fill();
          c.strokeStyle = o.wrong > 0 ? "#ff6b5e" : "#ffcf5a"; c.lineWidth = 4; c.stroke();
          text(o.code + (ui.time % 1 < 0.5 ? "_" : " "), x, 343, 46, "#ffffff");
        }
        if (o.hint) drawHint(o);
        if (o.stars) drawStars(WIDTH / 2 + (o.starsX || 0), o.starsY, o.stars, o.starsX ? 26 : 34);
        if (o.book) drawBook(o.book);
        if (o.badges) drawBadges(o.badges);
        for (const b of o.buttons) if (b.card) drawTeamCard(b, o.chosen, b === ui.hoverButton);
        else if (!b.secret) drawButton(b, b === ui.hoverButton);
      }
      if (ui.toast > 0) {                            // a new achievement, at the top of everything
        const y = 24 - Math.max(0, 0.4 - ui.toast) * 120;
        c.fillStyle = INK; c.beginPath(); c.roundRect(WIDTH / 2 - 260, y - 4, 520, 62, 14); c.fill();
        c.fillStyle = "#ffcf5a"; c.beginPath(); c.roundRect(WIDTH / 2 - 256, y, 512, 54, 12); c.fill();
        drawMedal(WIDTH / 2 - 222, y + 27, 18, true);
        text("ACHIEVEMENT!", WIDTH / 2 + 16, y + 16, 16, "#7a4a00");
        text(ui.toastText, WIDTH / 2 + 16, y + 37, 22, INK);
      }
    }
  };
}
