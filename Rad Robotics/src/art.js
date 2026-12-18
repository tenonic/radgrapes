// How every character looks. Each one is drawn with simple shapes around (0, 0), the
// middle of its square, where a square is 100 wide. Shooters face right, robots face left.

const INK = "#131a2b";      // the dark outline around everything

// Fills a shape and outlines it. With `bounds` ({ x, y, w, h, round }), it's also shaded, so it looks
// solid: lighter on top, darker underneath, and round things get a shiny spot. Small, see-through
// and outline-free details (shines, eyes, stripes) aren't shaded.
function shape(c, fill, path, line = 4, bounds) {
  c.beginPath();
  path();
  c.fillStyle = fill;
  c.fill();
  if (bounds && line && bounds.w * bounds.h > 70 && typeof fill === "string" && !fill.startsWith("rgba")) shade(c, bounds);
  if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = "round"; c.stroke(); }
}
function shade(c, { x, y, w, h, round }) {
  c.save();
  c.clip();
  const light = c.createLinearGradient(x, y, x + w * 0.25, y + h);
  light.addColorStop(0, "rgba(255,255,255,0.3)");
  light.addColorStop(0.45, "rgba(255,255,255,0)");
  light.addColorStop(0.7, "rgba(0,0,0,0)");
  light.addColorStop(1, "rgba(0,0,0,0.32)");
  c.fillStyle = light;
  c.fillRect(x, y, w, h);
  if (round) {                                            // a soft shiny spot, up and to the left
    const sx = x + w * 0.33, sy = y + h * 0.28, r = Math.min(w, h) * 0.32;
    const shine = c.createRadialGradient(sx, sy, 0, sx, sy, r);
    shine.addColorStop(0, "rgba(255,255,255,0.45)");
    shine.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = shine;
    c.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  c.restore();
}
const box = (c, fill, x, y, w, h, r = 4, line = 4) => shape(c, fill, () => c.roundRect(x, y, w, h, r), line, { x, y, w, h, round: r * 2.5 >= Math.min(w, h) });
const ball = (c, fill, x, y, rx, ry = rx, line = 4) => shape(c, fill, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), line, { x: x - rx, y: y - ry, w: rx * 2, h: ry * 2, round: true });

function stroke(c, color, width, points) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round";
  c.stroke();
}

// A soft shadow on the ground under a character.
function shadow(c, width) {
  c.save();
  c.translate(0, 41);
  c.scale(1, 8 / width);
  const soft = c.createRadialGradient(0, 0, 0, 0, 0, width * 1.15);
  soft.addColorStop(0, "rgba(5,10,25,0.5)");
  soft.addColorStop(0.6, "rgba(5,10,25,0.3)");
  soft.addColorStop(1, "rgba(5,10,25,0)");
  c.fillStyle = soft;
  c.beginPath(); c.arc(0, 0, width * 1.15, 0, Math.PI * 2); c.fill();
  c.restore();
}

// A lightning bolt, the sign for energy.
function drawEnergy(c, size, time = 0) {
  const s = size * (1 + Math.sin(time * 5) * 0.05);
  const glow = c.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 1.5);
  glow.addColorStop(0, "rgba(255,225,90,0.7)");
  glow.addColorStop(1, "rgba(255,225,90,0)");
  c.fillStyle = glow;
  c.fillRect(-s * 1.5, -s * 1.5, s * 3, s * 3);
  ball(c, "#ffd23f", 0, 0, s, s, s * 0.13);
  shape(c, "#fff8d8", () => {
    [[0.15, -0.72], [-0.48, 0.1], [-0.06, 0.1], [-0.18, 0.72], [0.48, -0.14], [0.06, -0.14]]
      .forEach(([x, y], i) => i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s));
    c.closePath();
  }, s * 0.09);
}

// ---- Shooters ----

function stand(c, color) {
  box(c, "#39455f", -27, 29, 54, 13, 6);            // the foot plate
  box(c, color, -14, 10, 28, 22, 5);                // the body
  box(c, "rgba(255,255,255,0.35)", -8, 16, 16, 4, 2, 0);
}
function eyes(c, x, y, gap = 17, r = 6) {
  for (const ex of [x, x + gap]) {
    ball(c, "#ffffff", ex, y, r, r + 1, 2.5);
    ball(c, INK, ex + 2, y, r * 0.45, r * 0.5, 0);
  }
}
// A barrel with glowing electric coils around it.
function barrel(c, x, y, length, height, kick, glow) {
  c.save();
  c.translate(-kick, 0);
  box(c, "#5d6c8c", x, y - height / 2, length, height, 4);
  for (let i = 0; i < 2; i++) box(c, glow, x + length - 24 + i * 9, y - height / 2 - 2, 5, height + 4, 2, 2);
  box(c, "#39455f", x + length - 6, y - height / 2 - 4, 9, height + 8, 3);
  c.restore();
}

const SHOOTER_ART = {
  // Can't shoot: it has a lid on its head, which pops up when it makes energy.
  lid(c, s) {
    const pop = s.action < 0.5 ? Math.sin(s.action / 0.5 * Math.PI) * 18 : 0;
    const soon = s.timer < 1.2 ? Math.sin(s.age * 40) * 1.5 : 0;     // rattles just before
    stand(c, "#e8a92e");
    if (pop > 1) { c.fillStyle = "rgba(255,240,140,0.8)"; c.fillRect(-20, -34 - pop, 40, pop + 6); }
    ball(c, "#ffc94a", 0, -8, 31, 27);
    eyes(c, -5, -8);
    c.beginPath(); c.arc(4, 2, 8, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    c.save();
    c.translate(soon, -26 - pop);
    c.rotate(pop * 0.01);
    shape(c, "#b9c4d8", () => { c.ellipse(0, 2, 33, 17, 0, Math.PI, Math.PI * 2); c.closePath(); });
    box(c, "#8d9ab3", -36, 0, 72, 7, 3);
    ball(c, "#e5484d", 0, -18, 6);
    c.restore();
  },

  basic(c, s) {
    stand(c, "#2f9fd0");
    barrel(c, 16, -6, 36, 16, recoil(s), "#8ff3ff");
    ball(c, "#4cc3f0", -2, -10, 30, 28);
    eyes(c, -4, -13);
    stroke(c, "#6d7fa6", 3, [[-12, -38], [-14, -45]]);
    ball(c, "#8ff3ff", -14, -47, 5, 5, 3);
  },

  double(c, s) {
    stand(c, "#1f9e77");
    const second = s.action > 0.16 ? { action: s.action - 0.16 } : { action: 9 };
    barrel(c, 14, -19, 37, 13, recoil(s), "#c9ffd9");
    barrel(c, 14, 3, 37, 13, recoil(second), "#c9ffd9");
    ball(c, "#3fd0a0", -4, -9, 30, 29);
    eyes(c, -10, -12);
    for (const x of [-18, -2]) { stroke(c, "#6d7fa6", 3, [[x, -38], [x - 2, -44]]); ball(c, "#c9ffd9", x - 2, -46, 4.5, 4.5, 3); }
  },

  // A white mask is taped to its face, with two angry eyes drawn on it.
  boxer(c, s, blocked) {
    const t = s.action / 0.36;
    const out = t < 1 ? Math.sin(t * Math.PI) : 0;
    const reach = 26 + out * Math.max(0, s.reachTo * 100 - 40);
    const lift = blocked ? out * 62 : 0;                       // punches over a shooter in the way
    stand(c, "#b8433a");
    ball(c, "#e2604f", -4, -9, 30, 29);
    c.save();
    c.translate(5, -10);
    c.rotate(-0.06);
    box(c, "#fbfbf5", -19, -19, 38, 36, 3, 3);
    c.fillStyle = "#e3cf8e";
    for (const [x, y, a] of [[-19, -19, -0.7], [19, -19, 0.7], [-19, 17, 0.7], [19, 17, -0.7]]) {
      c.save(); c.translate(x, y); c.rotate(a); c.fillRect(-8, -3.5, 16, 7); c.restore();
    }
    for (const side of [-1, 1]) {
      stroke(c, "#222", 3, [[side * 14 + 1, -11], [side * 4 + 1, -4]]);
      ball(c, "#222", side * 8 + 1, 2, 3.5, 4, 0);
    }
    stroke(c, "#222", 2.5, [[-6, 11], [8, 10]]);
    c.restore();
    ball(c, "#ff3b4e", 14, 18, 12, 11);                        // the glove held back
    // The punching glove on its springy arm.
    const gx = reach, gy = 2;
    c.beginPath();
    c.moveTo(12, 6);
    c.quadraticCurveTo((12 + gx) / 2, gy - lift * 2, gx, gy);
    c.strokeStyle = INK; c.lineWidth = 11; c.lineCap = "round"; c.stroke();
    c.strokeStyle = "#9fb0cc"; c.lineWidth = 5; c.setLineDash([5, 5]); c.lineCap = "butt"; c.stroke(); c.setLineDash([]);
    ball(c, "#ff3b4e", gx + 6, gy, 16, 14);
    ball(c, "#ff3b4e", gx, gy - 11, 7, 6, 3);
    box(c, "#ffffff", gx - 14, gy - 9, 8, 18, 2, 3);
  },

  laser(c, s) {
    const charge = s.timer < 0.4 || s.action < 0.2;
    stand(c, "#6f4bc4");
    ball(c, "#9a72ee", -2, -10, 32, 29);
    box(c, "#2c1f52", -18, -22, 48, 22, 10);
    for (const x of [-4, 18]) {
      if (charge) { c.fillStyle = "rgba(255,70,90,0.45)"; c.beginPath(); c.arc(x, -11, 15, 0, 7); c.fill(); }
      ball(c, "#ff3d55", x, -11, 7.5, 7.5, 2);
      ball(c, "#ffd5da", x + 1, -12, 3, 3, 0);
    }
    stroke(c, INK, 3, [[-4, 9], [12, 9]]);
    shape(c, "#6f4bc4", () => { c.moveTo(-18, -34); c.lineTo(-8, -50); c.lineTo(2, -38); c.closePath(); });
  },

  // Can't shoot: it hides behind a thick metal shield, which cracks as it gets punched.
  shield(c, s) {
    stand(c, "#5b7189");
    ball(c, "#86a0bb", -10, -10, 27, 26);
    eyes(c, -20, -14, 15, 5.5);
    stroke(c, INK, 3, [[-18, 1], [-6, 1]]);
    box(c, "#d6dfeb", 8, -44, 25, 84, 9);
    box(c, "#ffcf5a", 14, -36, 13, 68, 5, 3);
    for (const y of [-28, -2, 24]) ball(c, "#6b778c", 20.5, y, 3, 3, 0);
    const left = (s.health ?? 1600) / 1600;
    if (left < 0.66) stroke(c, INK, 3, [[32, -30], [22, -18], [27, -9], [15, 0]]);
    if (left < 0.33) stroke(c, INK, 3, [[10, 30], [20, 18], [16, 10], [31, 6]]);
  },

  // Fires ice that slows robots down. It wears a woolly scarf and icicles.
  freezer(c, s) {
    stand(c, "#5aa9d6");
    barrel(c, 16, -8, 34, 20, recoil(s), "#ffffff");
    ball(c, "#cdefff", -3, -11, 30, 28);
    for (const [x, h] of [[-20, 12], [-8, 17], [4, 12]]) shape(c, "#ffffff", () => { c.moveTo(x - 7, -31); c.lineTo(x, -31 - h); c.lineTo(x + 7, -31); c.closePath(); }, 3);
    eyes(c, -10, -13);
    box(c, "#e5484d", -27, 8, 48, 11, 5);
    box(c, "#e5484d", -25, 13, 12, 20, 4);
  },

  // Fires rockets that explode. A spare rocket sticks out of its launcher when loaded.
  rocket(c, s) {
    const loaded = s.action > 1 || s.timer <= 0;
    stand(c, "#8b2f5c");
    ball(c, "#d9548f", -4, -5, 30, 27);
    eyes(c, -8, -4);
    c.save();
    c.translate(-recoil(s), 0);
    if (loaded) { c.save(); c.translate(38, -31); drawRocket(c, false); c.restore(); }
    box(c, "#4c5a78", -30, -43, 60, 24, 6);
    box(c, "#ffe27a", -20, -43, 8, 24, 0, 3);
    box(c, "#39455f", 24, -46, 9, 30, 3);
    c.restore();
  },

  big(c, s) {
    const kick = recoil(s);
    stand(c, "#c9622a");
    box(c, "#39455f", -36, 27, 72, 16, 7);
    ball(c, "#f5873d", -8, -11, 36, 34);
    c.save();
    c.translate(-kick, 0);
    box(c, "#39455f", 8, -24, 22, 34, 6);
    for (const y of [-18, -7, 4]) box(c, "#7c8bab", 28, y - 4, 20, 8, 3, 3);
    box(c, "#ffe27a", 42, -25, 7, 36, 3, 3);
    c.restore();
    eyes(c, -24, -16, 18, 7);
    stroke(c, INK, 4, [[-33, -29], [-19, -25]]);
    stroke(c, INK, 4, [[-11, -25], [2, -29]]);
    box(c, "#c9622a", -24, -49, 30, 9, 4);
  }
};
// The hammer tool. (0, 0) is the middle of the handle.
function drawHammer(c) {
  box(c, "#c98b4e", -6, -18, 12, 58, 5);
  box(c, "#e5574f", -7, 20, 14, 22, 5);
  box(c, "#aebaca", -30, -40, 60, 28, 6);
  box(c, "#dfe7f1", -24, -35, 48, 7, 3, 0);
}

// Nova: a little star robot. Dim and sleepy while it charges up, glowing when it's ready.
SHOOTER_ART.nova = (c, s) => {
  const ready = !s.kind || s.timer <= 0, pulse = ready ? 1 + Math.sin(s.age * 6) * 0.06 : 0.88;
  stand(c, ready ? "#d8557f" : "#6b5a78");
  c.save();
  c.translate(0, -14);
  if (ready) {
    const glow = c.createRadialGradient(0, 0, 10, 0, 0, 56);
    glow.addColorStop(0, "rgba(255,190,90,0.75)");
    glow.addColorStop(1, "rgba(255,90,160,0)");
    c.fillStyle = glow;
    c.fillRect(-56, -56, 112, 112);
  }
  c.scale(pulse, pulse);
  const star = (size) => () => {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = size * (i % 2 ? 0.6 : 1);
      c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  shape(c, ready ? "#ffb23f" : "#8a7896", star(38));
  shape(c, ready ? "#ffe89a" : "#a594b0", star(25), 0);
  if (ready) {
    eyes(c, -8, -3);
    c.beginPath(); c.arc(1, 7, 6, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  } else {
    for (const x of [-9, 9]) stroke(c, INK, 3, [[x - 5, -2], [x + 5, -2]]);
    stroke(c, INK, 3, [[-3, 9], [3, 9]]);
  }
  c.restore();
};

// Minigun: a tough little robot with a red headband and spinning barrels that can point anywhere.
SHOOTER_ART.minigun = (c, s) => {
  stand(c, "#5f7a3a");
  ball(c, "#86a94e", 0, -14, 29, 27);
  box(c, "#d9434f", -29, -32, 58, 11, 4);                 // headband, with its knot at the back
  stroke(c, INK, 8, [[-28, -27], [-42, -20]]);
  stroke(c, "#d9434f", 4, [[-28, -27], [-42, -20]]);
  eyes(c, -6, -13, 18);
  c.save();
  c.translate(0, 5);
  c.rotate(s.angle || 0);
  c.translate(-recoil(s), 0);
  const spin = s.action < 0.5 ? s.action * 14 : 0;
  for (let i = 0; i < 3; i++) box(c, "#8793a8", 8, Math.sin(spin + i * 2.1) * 7 - 3.5, 42, 7, 2, 2.5);
  box(c, "#39455f", 34, -12, 7, 24, 2, 3);
  box(c, "#4a5672", -12, -13, 26, 26, 6);
  box(c, "#ffcf5a", -6, -5, 13, 10, 2, 2.5);
  if (s.action < 0.07) ball(c, "#fff0a0", 58, 0, 12, 8, 0);
  c.restore();
};

// ---- The shooters won from bosses ----

// Web: a little robot spider with 4 eyes and a web nozzle.
SHOOTER_ART.web = (c, s) => {
  stand(c, "#5a3a7a");
  for (const [x, a] of [[-24, -0.5], [-14, -0.2], [10, 0.2], [20, 0.5]]) stroke(c, INK, 4, [[x, -4], [x + Math.sin(a) * 20, 8], [x + Math.sin(a) * 26, 26]]);
  c.save(); c.translate(-recoil(s), 0);
  box(c, "#d8d0e8", 20, -14, 22, 14, 6);                  // web nozzle
  ball(c, "#ffffff", 44, -7, 5, 5, 2.5);
  c.restore();
  ball(c, "#8a64b4", -2, -12, 28, 24);
  for (const [x, y, r] of [[2, -18, 4.5], [14, -18, 4.5], [5, -8, 3], [15, -8, 3]]) { ball(c, "#ff4040", x, y, r, r, 2); }
  stroke(c, "rgba(240,240,255,0.7)", 2, [[-26, -32], [-12, -24], [-20, -10]]);
};

// Snow: a fluffy snowball robot with a wide snow cannon and a bobble hat.
SHOOTER_ART.snow = (c, s) => {
  stand(c, "#4a8ac0");
  c.save(); c.translate(-recoil(s) * 1.5, 0);
  box(c, "#dfefff", 10, -24, 40, 30, 10);                 // the snow cannon
  ball(c, "#ffffff", 50, -9, 9, 13, 3);
  c.restore();
  ball(c, "#f4f8ff", -6, -8, 30, 28);
  eyes(c, -14, -10);
  shape(c, "#3d6fd1", () => { c.ellipse(-6, -30, 24, 14, 0, Math.PI, 0); c.closePath(); });   // bobble hat
  ball(c, "#ffffff", -6, -48, 7, 7, 3);
  box(c, "#3d6fd1", -32, 8, 50, 9, 4);
};

// Bubble: a sea-blue robot with a bubble ring, and little bubbles floating up.
SHOOTER_ART.bubble = (c, s) => {
  stand(c, "#1f8a8a");
  const puff = s.action < 0.3 ? 1 - s.action / 0.3 : 0;
  stroke(c, INK, 4, [[18, 0], [34, -8]]);
  shape(c, "rgba(0,0,0,0)", () => c.ellipse(42, -12, 10, 13, 0, 0, 7), 4);     // the bubble ring
  ball(c, "#5fd0e0", -4, -10, 30, 28);
  eyes(c, -12, -13);
  ball(c, "#1f8a8a", 12, 0, 5, 4, 3);                     // a round, blowing mouth
  for (const [x, y, r] of [[-18, -46, 5], [-4, -54, 4], [8, -44, 3]]) ball(c, "rgba(190,240,255,0.5)", x, y - (s.age * 10) % 8, r, r, 2);
  if (puff) ball(c, "rgba(190,240,255,0.5)", 52 + puff * 6, -12, 9 * puff, 9 * puff, 2);
};

// Glitch: a little computer screen with a pixel face. It flickers now and then.
SHOOTER_ART.glitch = (c, s) => {
  stand(c, "#2a2f45");
  const split = (s.age * 3) % 5 < 0.15 || s.action < 0.15;
  if (split) { box(c, "rgba(255,43,214,0.5)", -36, -46, 60, 50, 8, 0); box(c, "rgba(43,232,255,0.5)", -24, -46, 60, 50, 8, 0); }
  box(c, "#3a3f5c", -30, -46, 60, 50, 8);
  box(c, "#06180c", -24, -40, 48, 38, 5, 3);
  c.fillStyle = "#39ff6a";
  for (const x of [-14, 6]) c.fillRect(x, -32, 9, 9);
  for (let i = 0; i < 4; i++) c.fillRect(-14 + i * 7, -16 + (i % 2) * 4, 6, 4);
  stroke(c, INK, 3, [[18, -46], [26, -58]]);
  ball(c, "#39ff6a", 26, -60, 4, 4, 2.5);
  box(c, "#39455f", 30, -26, 14, 12, 3);                  // zapper
};

// Catapult: a wooden robot with a catapult arm on its back. The arm swings when it throws.
SHOOTER_ART.catapult = (c, s) => {
  stand(c, "#7a5233");
  const swing = s.action < 0.3 ? Math.sin(s.action / 0.3 * Math.PI) : 0, loaded = !s.kind || s.action > 0.8;
  ball(c, "#c98b4e", -4, -8, 30, 27);
  for (const y of [-20, -4]) stroke(c, "#8a5a30", 3, [[-30, y], [22, y]]);     // wooden planks
  eyes(c, -2, -12);
  c.save(); c.translate(-20, -24); c.rotate(-0.9 + swing * 1.6);       // the arm
  box(c, "#8a5a30", -5, -46, 10, 48, 4);
  if (loaded) drawCoconut(c, 0, -50);
  c.restore();
};

// Flame: a red robot with a nozzle. While it burns, flames shoot out in front of it.
SHOOTER_ART.flame = (c, s) => {
  if (s.kind && s.action < 0.35) {                        // the flames, out to its reach
    const long = SHOOTERS.flame.reach * 100 + 30, wob = Math.sin(s.age * 40) * 6;
    poly(c, "rgba(255,90,40,0.75)", [[40, -10], [long, -34 + wob], [long + 20, -4], [long, 26 - wob], [40, 2]], 0);
    poly(c, "rgba(255,200,80,0.85)", [[40, -7], [long * 0.75, -18 - wob], [long * 0.8, -4], [long * 0.75, 12 + wob], [40, -1]], 0);
  }
  stand(c, "#a8302a");
  box(c, "#5d6c8c", 14, -12, 28, 14, 4);                  // nozzle
  box(c, "#39455f", 38, -15, 8, 20, 3);
  ball(c, "#ff7a2e", -4, -10, 30, 28);
  eyes(c, -10, -13);
  stroke(c, INK, 4, [[-20, -28], [-6, -22]]);             // fierce eyebrows
  stroke(c, INK, 4, [[16, -28], [2, -22]]);
  poly(c, "#ffcf3f", [[-14, -36], [-8, -54], [-2, -38], [4, -56], [10, -36]], 3);   // flame hair
};

// Royal: a small purple robot with a crown and three cannons, one for each row it covers.
// Hopper: a green shooter on a big spring. It squashes down just before it jumps.
SHOOTER_ART.hopper = (c, s) => {
  const up = s.hop > 0 ? Math.sin((1 - s.hop / HOP_TIME) * Math.PI) * 55 : 0;     // how high it is
  const squash = s.hop > 0 && up < 8 ? 0.8 : 1;
  box(c, "#39455f", -24, 31, 48, 11, 5);                  // the base
  const top = 18 - up;
  stroke(c, "#ffcf3f", 5, [[-10, 31], [10, 26], [-10, 21 - up * 0.3], [10, top + 4]].map(([x, y]) => [x, Math.min(y, 31)]));     // the spring
  c.save(); c.translate(0, -up); c.scale(1, squash);
  box(c, "#2f9e5a", -14, 8, 28, 16, 5);
  barrel(c, 16, -6, 36, 16, recoil(s), "#c9ffd9");
  ball(c, "#4fd07a", -2, -10, 30, 28);
  eyes(c, -4, -13);
  c.beginPath(); c.arc(6, -2, 7, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  for (const x of [-16, 12]) stroke(c, "#6d7fa6", 3, [[x, -36], [x - 2, -46]]);      // two springy antennas
  for (const x of [-18, 10]) ball(c, "#c9ffd9", x, -48, 4.5, 4.5, 3);
  c.restore();
};

// Choco: a happy chocolate block with a pudding cannon and a pudding on its head.
SHOOTER_ART.choco = (c, s) => {
  stand(c, "#6b3a1e");
  barrel(c, 14, -4, 38, 17, recoil(s), "#a0623a");
  box(c, "#6b3a1e", -30, -38, 54, 52, 8);
  chocoSquares(c, -30, -38, 54, 52, 2, 2);
  eyes(c, -10, -16);
  c.beginPath(); c.arc(-1, -3, 7, 0.2, Math.PI - 0.2); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  drawPudding(c, -4, -44, 0.75);
};

// Biter: a dark green shooter with no nozzle, just a big mouth of razor-sharp teeth. It snaps shut when it bites.
SHOOTER_ART.biter = (c, s) => {
  const snap = s.action < 0.25 ? Math.sin(s.action / 0.25 * Math.PI) : 0, gap = 12 * (1 - snap);
  stand(c, "#1f3d24");
  ball(c, "#2a5232", -2, -10, 32, 30);
  ball(c, "#3a6b40", -12, -22, 10, 7, 0);                 // shine
  eyes(c, -12, -22, 15, 5);
  stroke(c, INK, 3.5, [[-20, -32], [-8, -29]]);
  // The mouth, on the front, open until it bites.
  c.save(); c.translate(4, 2);
  shape(c, "#5a1414", () => { c.moveTo(0, -gap - 4); c.lineTo(26, -gap - 2); c.lineTo(26, gap + 2); c.lineTo(0, gap + 4); c.closePath(); }, 3);
  for (let i = 0; i < 5; i++) {
    poly(c, "#ffffff", [[1 + i * 5, -gap - 4], [3.5 + i * 5, -gap + 5], [6 + i * 5, -gap - 4]], 1.2);    // top teeth
    poly(c, "#ffffff", [[1 + i * 5, gap + 4], [3.5 + i * 5, gap - 5], [6 + i * 5, gap + 4]], 1.2);       // bottom teeth
  }
  c.restore();
};

SHOOTER_ART.royal = (c, s) => {
  stand(c, "#b8901f");
  c.save(); c.translate(-recoil(s), 0);
  for (const a of [-0.45, 0, 0.45]) { c.save(); c.translate(10, -10); c.rotate(a); box(c, "#5d6c8c", 0, -6, 38, 12, 4); box(c, "#ffcf3f", 32, -8, 8, 16, 3, 3); c.restore(); }
  c.restore();
  ball(c, "#7a4ab4", -6, -10, 28, 27);
  eyes(c, -14, -12);
  poly(c, "#ffcf3f", [[-24, -32], [-24, -50], [-15, -40], [-6, -54], [3, -40], [12, -50], [12, -32]]);
  ball(c, "#e5484d", -6, -38, 3.5, 3.5, 0);
};

function drawRocket(c, flying) {
  if (flying) {
    const f = 14 + Math.random() * 12;
    shape(c, "#ff9d3b", () => { c.moveTo(-14, -6); c.lineTo(-14 - f, 0); c.lineTo(-14, 6); c.closePath(); }, 0);
  }
  box(c, "#f4f6fb", -16, -7, 24, 14, 3, 3);
  shape(c, "#ff4d5e", () => { c.moveTo(8, -7); c.quadraticCurveTo(21, -4, 22, 0); c.quadraticCurveTo(21, 4, 8, 7); c.closePath(); }, 3);
}
function recoil(s) { return s.action < 0.15 ? (1 - s.action / 0.15) * 7 : 0; }

function drawShooter(c, kind, s, blocked = false) {
  shadow(c, kind === "big" ? 42 : 33);
  SHOOTER_ART[kind](c, s, blocked);
}
// How a shooter looks standing still (for the cards and the see-through preview).
const IDLE = { action: 9, timer: 9, age: 0, reachTo: 0 };

// ---- Robots ----

//   paint: other colors, for the Gl1TcH arena: { metal, dark, eye, glove, armor }
function drawRobot(c, kind, r, paint = {}) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5);
  const punch = r.punching ? Math.max(0, 1 - r.punchTimer / 0.25) + Math.max(0, 1 - (r.def.punchEvery - r.punchTimer) / 0.2) : 0;
  const armored = r.def.armor && r.health > r.def.health - r.def.armor;
  const metal = paint.metal || (kind === "tough" ? "#8a6f63" : "#93a0ab");
  const dark = paint.dark || (kind === "tough" ? "#5e4a42" : "#626e7a");

  shadow(c, 34);
  c.save();
  c.translate(0, -Math.abs(step) * 2);
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));       // tips back when it gets punched
  box(c, dark, 4 + step * 7, 14, 13, 27, 3);              // back leg
  box(c, dark, 8, -24, 34, 13, 5);                        // back arm
  box(c, dark, -17 - step * 7, 14, 13, 27, 3);            // front leg
  box(c, INK, -22 - step * 7, 35, 21, 8, 3, 0);
  box(c, INK, 0 + step * 7, 35, 21, 8, 3, 0);
  box(c, metal, -25, -22, 50, 40, 6);                     // body
  box(c, "#2b3442", -15, -12, 22, 14, 3, 3);
  ball(c, "#ff9d3b", -9, -5, 3, 3, 0);
  ball(c, "#7ee081", 1, -5, 3, 3, 0);
  box(c, dark, -6, -30, 14, 9, 2);                        // neck
  box(c, metal, -24, -58, 44, 30, 7);                     // head
  box(c, "#2b1620", -27, -50, 32, 12, 4, 3);              // visor
  ball(c, paint.eye || "#ff4040", -16 + Math.sin(r.walk * 2) * 3, -44, 4.5, 4.5, 0);
  for (let i = 0; i < 4; i++) c.fillRect(-18 + i * 7, -35, 4, 3);
  stroke(c, INK, 3, [[10, -58], [14, -70]]);
  ball(c, paint.eye || "#ff4040", 14, -72, 4, 4, 3);

  if (armored) {                                          // riveted plates and a helmet
    box(c, paint.armor || "#c3ccd9", -31, -20, 58, 35, 5);
    for (const [x, y] of [[-25, -14], [21, -14], [-25, 9], [21, 9]]) ball(c, "#6b778c", x, y, 2.6, 2.6, 0);
    stroke(c, "#8e9bb0", 4, [[-18, -8], [14, 5]]);
    shape(c, paint.armor || "#c3ccd9", () => { c.moveTo(-31, -50); c.quadraticCurveTo(-28, -71, -2, -71); c.quadraticCurveTo(24, -71, 26, -50); c.closePath(); });
    box(c, "#e0b83c", -8, -77, 12, 22, 3, 3);
  }
  const ax = -28 - punch * 24;                            // front arm, which punches
  box(c, metal, ax, -14, 38 + punch * 16, 12, 5);
  box(c, paint.glove || "#d9534f", ax - 10, -18, 18, 20, 6);
  c.restore();
  if (r.slow > 0) {                                       // frozen: ice around its feet, frost on its body
    shape(c, "rgba(190,236,255,0.85)", () => {
      [[-36, 43], [-32, 24], [-22, 31], [-12, 16], [0, 28], [12, 18], [22, 30], [32, 22], [36, 43]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.closePath();
    }, 3);
    c.fillStyle = "rgba(120,210,255,0.35)";
    c.beginPath(); c.roundRect(-28, -60, 56, 80, 10); c.fill();
  }
}

// ---- Spiders (the robots of the Violence arena) ----

// A robot spider, facing left. Same size and place as a robot: (0, 0) is the middle of its square.
//   pose: walk, punch (0 to 2), raise (front legs up, 0 to 1), slow, push, armored, dark (the armored kind)
function drawSpider(c, pose) {
  const dark = pose.dark, armored = pose.armored;
  const body = dark ? "#3a2347" : "#93a0ab", shade = dark ? "#241430" : "#626e7a", joint = dark ? "#9b5cd6" : "#c3ccd9";
  const walk = pose.walk * 9;
  shadow(c, 42);
  c.save();
  if (pose.push > 0) c.rotate(Math.min(0.22, pose.push));
  // Legs: 4 on each side, spread out wide. The far ones are darker and drawn behind the body.
  const leg = (hipX, footX, phase, near, front) => {
    const lift = Math.max(0, Math.sin(walk + phase)) * 8, slide = Math.cos(walk + phase) * 5;
    let foot = [footX + slide, 40 - lift], knee = [hipX + (footX - hipX) * 0.55, -26 - lift * 0.5];
    if (front && pose.punch) { foot = [-50 - pose.punch * 14, -2]; knee = [-36, -26]; }     // strikes with a front leg
    if (front && pose.raise) { foot = [footX - 6, 40 - pose.raise * 75]; knee = [hipX - 26, -34 - pose.raise * 30]; }
    stroke(c, INK, near ? 7 : 6, [[hipX, 0], knee, foot]);
    stroke(c, near ? shade : "#1d1724", near ? 3.5 : 2.5, [[hipX, 0], knee, foot]);
    if (near) ball(c, joint, knee[0], knee[1], 3, 3, 1.5);
  };
  [[-8, -50, 0], [-3, -22, 1.6], [3, 22, 3.1], [8, 50, 4.7]].forEach(([h, f, p]) => leg(h, f, p + 1, false, false));
  // The round back part, then the head with 4 red eyes and fangs.
  ball(c, body, 16, -4, 27, 21);
  if (armored) {                                          // spiky blackish-purple shell
    shape(c, "#2a1838", () => { c.ellipse(16, -6, 28, 20, 0, Math.PI, 0); c.closePath(); }, 4);
    for (const x of [3, 16, 29]) shape(c, "#6b3d8a", () => { c.moveTo(x - 5, -22); c.lineTo(x, -36); c.lineTo(x + 5, -22); c.closePath(); }, 3);
  } else box(c, shade, 6, -14, 20, 6, 3, 0);
  [[-11, -56, 0.8], [-5, -26, 2.4], [1, 20, 3.9], [6, 46, 5.5]].forEach(([h, f, p], i) => leg(h, f, p, true, i === 0));
  ball(c, body, -18, 4, 18, 15);
  if (armored) shape(c, "#2a1838", () => { c.ellipse(-18, 2, 18, 13, 0, Math.PI, 0); c.closePath(); }, 4);
  for (const [x, y, r] of [[-30, -1, 4], [-21, -4, 4.5], [-31, 8, 3], [-22, 6, 3]]) ball(c, "#ff4040", x, y, r, r, 0);
  stroke(c, INK, 4, [[-30, 15], [-35, 22], [-30, 25]]);
  stroke(c, INK, 4, [[-22, 17], [-25, 24], [-20, 26]]);
  c.restore();
  if (pose.slow > 0) {                                    // frozen: ice around its feet
    shape(c, "rgba(190,236,255,0.85)", () => {
      [[-44, 43], [-38, 26], [-26, 33], [-14, 20], [0, 30], [14, 20], [26, 32], [38, 24], [44, 43]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.closePath();
    }, 3);
    c.fillStyle = "rgba(120,210,255,0.35)";
    c.beginPath(); c.roundRect(-36, -30, 74, 56, 12); c.fill();
  }
}
function drawSpiderRobot(c, kind, r) {
  const punch = r.punching ? Math.max(0, 1 - r.punchTimer / 0.25) + Math.max(0, 1 - (r.def.punchEvery - r.punchTimer) / 0.2) : 0;
  const armored = r.def.armor && r.health > r.def.health - r.def.armor;
  drawSpider(c, { walk: r.punching ? 0 : r.walk, punch, slow: r.slow, push: r.push, armored, dark: kind === "tough" });
}

// The Violence boss: a giant version of the spider, with glowing eyes before it attacks.
function drawSpiderBoss(c, b) {
  const a = b.attack, raise = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  c.save();
  c.translate(0, -12);
  c.scale(1.9, 1.9);
  drawSpider(c, { walk: b.walk, raise, punch: 0, slow: 0, push: 0, armored: false, dark: false });
  if (charge || raise) {
    c.globalAlpha = Math.max(charge, raise) * 0.8;
    for (const [x, y, r] of [[-30, -1, 7], [-21, -4, 8], [-31, 8, 5], [-22, 6, 5]]) ball(c, "#ffb0b0", x, y, r, r, 0);
    c.globalAlpha = 1;
  }
  if (b.angry) for (const x of [3, 16, 29]) shape(c, "#d9434f", () => { c.moveTo(x - 4, -22); c.lineTo(x, -34); c.lineTo(x + 4, -22); c.closePath(); }, 2.5);
  c.restore();
}

// A web ball, an egg and a goo blob.
function drawWebBall(c, age) {
  c.rotate(age * 5);
  ball(c, "rgba(240,240,255,0.9)", 0, 0, 13, 13, 3);
  for (let i = 0; i < 3; i++) stroke(c, "#b9c3d6", 2, [[-12 * Math.cos(i), -12 * Math.sin(i)], [12 * Math.cos(i), 12 * Math.sin(i)]]);
}
function drawEgg(c, t) {
  const wobble = Math.sin(t * (12 - t * 3)) * 0.15;
  c.rotate(wobble);
  ball(c, "#e8e0f0", 0, 18, 16, 21, 4);
  stroke(c, "#b49cc8", 3, [[-8, 10], [-2, 16], [-7, 24]]);
}
function drawGoo(c) {
  ball(c, "#7ee04a", 0, 0, 15, 13, 4);
  ball(c, "#c8ff9a", -5, -4, 5, 4, 0);
}
// Stuck in a web: lines over the shooter.
function drawWebbed(c) {
  c.strokeStyle = "rgba(240,240,255,0.85)"; c.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(0, -12); c.lineTo(Math.cos(a) * 46, -12 + Math.sin(a) * 46); c.stroke(); }
  for (const r of [16, 30, 44]) { c.beginPath(); c.arc(0, -12, r, 0, 7); c.stroke(); }
}

// ---- The bosses ----

// The Supernova boss: a big star with cool glasses. (0, 0) is its middle.
function drawStarBoss(c, b) {
  const a = b.attack, getting = a && a.stage === "warn" ? 1 - a.t / a.ready : 0;
  const charge = b.volley.length ? 1 : b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const lift = a && a.kind === "flash" ? getting * 36 : 0;           // lifts its glasses for the flash
  if (a && a.kind === "blast") c.scale(1 + getting * 0.18, 1 + getting * 0.18);
  if (a && a.kind === "dash") c.rotate(-getting * 0.5);
  const gold = b.angry ? "#ff7a3d" : "#ffcf3f", light = b.angry ? "#ffb36b" : "#fff09a";
  const star = (size, dent) => () => {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5 + Math.sin(b.age * 1.5) * 0.05, r = size * (i % 2 ? dent : 1);
      c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  };
  const glow = c.createRadialGradient(0, 0, 20, 0, 0, 135);
  glow.addColorStop(0, `rgba(255,220,120,${0.45 + charge * 0.4})`);
  glow.addColorStop(1, "rgba(255,120,160,0)");
  c.fillStyle = glow; c.fillRect(-135, -135, 270, 270);
  if (b.phase === "dodge") for (const x of [-50, 0, 50]) stroke(c, "rgba(255,255,255,0.6)", 5, [[x, b.lane < b.y ? 70 : -70], [x, b.lane < b.y ? 120 : -120]]);
  shape(c, gold, star(98, 0.52), 6);
  shape(c, light, star(64, 0.52), 0);
  if (lift) for (const x of [-27, 23]) { ball(c, "#ffffff", x, -12, 11, 9, 3); ball(c, "#fff6a0", x + 2, -12, 5, 5, 0); }
  c.save();
  c.translate(0, -lift);
  // Cool glasses: two dark lenses with a shine, and a bridge.
  for (const x of [-27, 23]) {
    box(c, "#1b1430", x - 24, -26, 48, 27, 9, 4);
    stroke(c, "rgba(255,255,255,0.55)", 4, [[x - 13, -17], [x - 3, -21]]);
  }
  stroke(c, INK, 6, [[-4, -18], [0, -21]]);
  stroke(c, INK, 5, [[-51, -16], [-62, -20]]);
  stroke(c, INK, 5, [[47, -16], [58, -20]]);
  if (charge) { c.globalAlpha = charge; for (const x of [-27, 23]) box(c, "#ff5fa8", x - 18, -20, 36, 15, 6, 0); c.globalAlpha = 1; }
  c.restore();
  // A cool, sideways smile.
  c.beginPath(); c.moveTo(-22, 20); c.quadraticCurveTo(2, 36, 26, 14);
  c.strokeStyle = INK; c.lineWidth = 6; c.lineCap = "round"; c.stroke();
}

// Blinded by the flash: little stars spin around its head.
function drawDizzy(c, time) {
  for (let i = 0; i < 3; i++) {
    const a = time * 4 + i * 2.1;
    c.save(); c.translate(Math.cos(a) * 26, -52 + Math.sin(a) * 7); c.scale(0.55, 0.55); drawBossStar(c, time); c.restore();
  }
}

// One star from the star boss.
function drawBossStar(c, age) {
  c.rotate(age * 9);
  shape(c, "#ffd23f", () => {
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, r = i % 2 ? 7 : 15;
      c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
  }, 3);
}


// A flying robot factory. (0, 0) is the middle of its body, and its hatch is underneath.
function drawBoss(c, b) {
  const charge = b.shootTimer < 0.5 && b.x <= BOSS_X ? 1 - Math.max(0, b.shootTimer) / 0.5 : 0;    // eyes light up before it shoots
  const kick = b.sinceShot < 0.2 ? (1 - b.sinceShot / 0.2) * 12 : 0;
  const metal = b.angry ? "#a8434c" : "#7b6aa8", dark = b.angry ? "#6b2531" : "#4d4173";

  for (const x of [-62, 66]) {                            // jets on both sides
    const flame = 22 + Math.random() * 16;
    shape(c, "#ff9d3b", () => { c.moveTo(x - 11, 38); c.lineTo(x, 42 + flame); c.lineTo(x + 11, 38); c.closePath(); }, 0);
    shape(c, "#fff0b0", () => { c.moveTo(x - 5, 38); c.lineTo(x, 40 + flame * 0.55); c.lineTo(x + 5, 38); c.closePath(); }, 0);
    box(c, "#39455f", x - 14, 22, 28, 20, 5);
  }
  // The hatch: light inside, and two doors that swing down.
  if (b.open > 0) {
    c.fillStyle = `rgba(255,225,120,${0.45 * b.open})`;
    c.beginPath(); c.moveTo(-32, 44); c.lineTo(34, 44); c.lineTo(50, 112); c.lineTo(-48, 112); c.closePath(); c.fill();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(1 + side * 35, 45);
    c.rotate(-side * b.open * 1.75);
    box(c, "#e8b92f", side > 0 ? -35 : 0, -5, 35, 10, 2, 3);
    for (let i = 0; i < 3; i++) { c.fillStyle = INK; c.fillRect((side > 0 ? -31 : 4) + i * 11, -3, 5, 6); }
    c.restore();
  }
  // Two cannons, one for each row.
  for (const y of [-40, 58]) {
    if (y > 0) box(c, dark, -80, 10, 16, 50, 4);
    box(c, "#39455f", -104 + kick, y - 10, 46, 20, 5);
    box(c, "#ff3d55", -108 + kick, y - 13, 10, 26, 3);
    if (charge) { c.globalAlpha = charge * 0.8; ball(c, "#ff8c9a", -110 + kick, y, 6 + 10 * charge, undefined, 0); c.globalAlpha = 1; }
  }
  box(c, dark, 56, -92, 18, 40, 3);                       // chimneys
  box(c, dark, 32, -82, 18, 30, 3);
  box(c, metal, -84, -62, 168, 104, 24, 5);               // body
  box(c, "rgba(255,255,255,0.22)", -64, -55, 120, 8, 4, 0);
  box(c, dark, -84, 22, 168, 14, 4, 3);
  for (const x of [-70, -42, 44, 72]) ball(c, "#c3ccd9", x, 29, 3.5, 3.5, 0);
  box(c, "#241325", -72, -42, 108, 34, 12);               // face
  for (const x of [-46, 8]) {
    ball(c, "#ff4040", x, -24, 12 + charge * 3, 10 + charge * 3, 0);
    ball(c, charge ? "#ffffff" : "#ffd0a0", x - 3, -24, 4 + charge * 5, undefined, 0);
  }
  stroke(c, INK, 7, [[-66, -42], [-32, -31]]);            // angry eyebrows
  stroke(c, INK, 7, [[28, -42], [-6, -31]]);
  box(c, "#241325", -58, -2, 80, 18, 5, 3);               // teeth
  for (let i = 0; i < 6; i++) box(c, "#f4f6fb", -55 + i * 12.5, 0 + (i % 2) * 5, 10, 9, 1, 0);
  ball(c, "#ffd23f", 60, -14, 13);                        // a spinning gear on its side
  for (let i = 0; i < 4; i++) {
    const a = b.age * 3 + i * Math.PI / 4;
    stroke(c, INK, 3, [[60 - Math.cos(a) * 9, -14 - Math.sin(a) * 9], [60 + Math.cos(a) * 9, -14 + Math.sin(a) * 9]]);
  }
}

// ---- The robots of Frostbite, Abyss and Gl1TcH ----

const punchOf = (r) => r.punching ? Math.max(0, 1 - r.punchTimer / 0.25) + Math.max(0, 1 - (r.def.punchEvery - r.punchTimer) / 0.2) : 0;
const armoredNow = (r) => r.def.armor && r.health > r.def.health - r.def.armor;
function poly(c, fill, points, line = 4) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x = Math.min(...xs), y = Math.min(...ys);
  shape(c, fill, () => { points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); }, line,
    { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y });
}
// Frozen by a freezer shot: ice around its feet, frost over it.
function iceOver(c, w, top) {
  poly(c, "rgba(190,236,255,0.85)", [[-w, 43], [-w + 5, 24], [-22, 31], [-12, 16], [0, 28], [12, 18], [22, 30], [w - 5, 22], [w, 43]], 3);
  c.fillStyle = "rgba(120,210,255,0.35)";
  c.beginPath(); c.roundRect(-w + 6, top, w * 2 - 12, 20 - top, 10); c.fill();
}

// A snowbot: a robot snowman on treads, with a bucket helmet and a carrot nose.
function drawSnowRobot(c, kind, r) {
  const bob = r.punching ? 0 : Math.sin(r.walk * 5), punch = punchOf(r), tough = kind === "tough", armored = armoredNow(r);
  const snow = tough ? "#d6e6f5" : "#f4f8ff", scarf = tough ? "#3d6fd1" : "#e0474c";
  shadow(c, 34);
  c.save();
  c.translate(0, -Math.abs(bob) * 2);
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  box(c, "#39455f", -28, 28, 56, 14, 7);                  // treads
  for (let i = 0; i < 4; i++) ball(c, "#8e9bb0", -19 + i * 13, 35, 3.5, 3.5, 0);
  stroke(c, INK, 8, [[8, -6], [32, -24]]);                // back arm: a metal stick
  stroke(c, "#93a0ab", 4, [[8, -6], [32, -24]]);
  ball(c, snow, 0, 8, 30, 24);                            // the big snowball
  for (const y of [0, 14]) ball(c, "#39455f", -9, y, 3.2, 3.2, 0);
  ball(c, snow, -2, -34, 21, 19);                         // the head
  box(c, scarf, -21, -19, 40, 9, 4, 3);                   // scarf
  box(c, scarf, 6, -15, 9, 20, 3, 3);
  box(c, "#2b1620", -24, -44, 24, 10, 4, 3);              // visor
  ball(c, "#ff4040", -15 + Math.sin(r.walk * 2) * 3, -39, 3.5, 3.5, 0);
  poly(c, "#ff9d3b", [[-18, -31], [-37, -28], [-18, -24]], 3);
  if (armored) {                                          // ice armor and an ice crown
    poly(c, "rgba(160,220,255,0.92)", [[-34, 10], [-30, -10], [-14, -14], [0, -8], [16, -14], [32, -6], [34, 16], [24, 30], [-26, 30]]);
    stroke(c, "rgba(255,255,255,0.8)", 3, [[-22, -2], [-10, 12]]);
    stroke(c, "rgba(255,255,255,0.8)", 3, [[10, -2], [20, 10]]);
    for (const x of [-16, -3, 10]) poly(c, "#a8e0ff", [[x - 7, -50], [x, -74], [x + 7, -50]], 3);
  } else {
    box(c, "#5d6c8c", -18, -68, 30, 18, 3);               // bucket helmet
    box(c, "#39455f", -24, -54, 42, 7, 3);
  }
  const ax = -24 - punch * 24;                            // front arm, which punches
  stroke(c, INK, 8, [[-4, -6], [ax, -6]]);
  stroke(c, "#93a0ab", 4, [[-4, -6], [ax, -6]]);
  ball(c, scarf, ax - 3, -6, 9, 9, 3);
  c.restore();
  if (r.slow > 0) iceOver(c, 36, -60);
}

// A robot crab: walks sideways on 6 legs and pinches with its big claw.
function drawCrabRobot(c, kind, r) {
  const walk = r.punching ? 0 : r.walk * 9, punch = punchOf(r), tough = kind === "tough", armored = armoredNow(r);
  const shell = tough ? "#3b5a8a" : "#e2734f", shade = tough ? "#263c5e" : "#a94b33";
  shadow(c, 42);
  c.save();
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  const leg = (x, side, phase) => {
    const lift = Math.max(0, Math.sin(walk + phase)) * 7, knee = [x + side * 16, -2 - lift], foot = [x + side * 22, 40 - lift];
    stroke(c, INK, 7, [[x, 8], knee, foot]);
    stroke(c, shade, 3.5, [[x, 8], knee, foot]);
  };
  [-20, -12, -4].forEach((x, i) => leg(x, -1, i * 2.1));
  [12, 20, 28].forEach((x, i) => leg(x, 1, i * 2.1 + 1));
  ball(c, shade, 40, -8, 11, 9);                          // the small back claw
  for (const [x, top] of [[-10, -40], [8, -42]]) {        // eyes on stalks
    stroke(c, INK, 6, [[x, -10], [x - 3, top]]);
    stroke(c, shade, 2.5, [[x, -10], [x - 3, top]]);
    ball(c, "#ffe27a", x - 3, top - 4, 7, 7, 3);
    ball(c, INK, x - 6, top - 4, 3, 3, 0);
  }
  ball(c, shell, 4, 4, 36, 22);                           // the body
  box(c, "rgba(255,255,255,0.3)", -16, -10, 30, 5, 3, 0);
  for (let i = 0; i < 4; i++) c.fillRect(-14 + i * 7, 10, 4, 6);    // its mouth grill
  if (armored) {                                          // a sandy shell, covered in barnacles
    shape(c, "#c9b48a", () => { c.ellipse(4, 0, 38, 24, 0, Math.PI, 0); c.closePath(); });
    for (const [x, y] of [[-18, -8], [-4, -16], [12, -14], [26, -6], [4, -4]]) ball(c, "#efe4c8", x, y, 5, 4, 2.5);
  }
  const ax = -30 - punch * 22, open = punch > 0 ? 0.5 : 0.25;        // the big claw opens and snaps
  stroke(c, INK, 9, [[-22, 4], [ax + 8, -4]]);
  stroke(c, shade, 5, [[-22, 4], [ax + 8, -4]]);
  c.save(); c.translate(ax, -4);
  c.save(); c.rotate(-open); shape(c, shell, () => { c.ellipse(-10, 0, 15, 8, 0, 0, 7); }); c.restore();
  c.save(); c.rotate(open); shape(c, shell, () => { c.ellipse(-10, 0, 15, 8, 0, 0, 7); }); c.restore();
  c.restore();
  c.restore();
  if (r.slow > 0) iceOver(c, 44, -34);
}

// A Gl1TcH robot: dark with neon colors. Now and then it splits into color copies of itself.
const GLITCH_PAINT = {
  basic: { metal: "#2f3550", dark: "#1c2033", eye: "#39ff6a", glove: "#ff2bd6", armor: "#6a4cff" },
  tough: { metal: "#4b2f66", dark: "#2c1a40", eye: "#39ff6a", glove: "#ff2bd6", armor: "#6a4cff" }
};
function drawGlitchRobot(c, kind, r) {
  const t = r.walk + r.punchTimer * 3 + r.x * 2, split = Math.sin(t * 7.3) > 0.82, paint = GLITCH_PAINT[kind];
  if (split) for (const [dx, metal, dark] of [[-8, "#ff2bd6", "#a0168a"], [8, "#2be8ff", "#168aa0"]]) {
    c.save(); c.globalAlpha = 0.45; c.translate(dx, 0);
    drawRobot(c, kind, r, { ...paint, metal, dark, armor: metal });
    c.restore();
  }
  drawRobot(c, kind, r, paint);
  for (let i = 0; i < 4; i++) {                           // loose pixels floating around it
    c.fillStyle = i % 2 ? "#39ff6a" : "#ff2bd6";
    c.fillRect(Math.sin(t * 3 + i * 2.1) * 32, -66 + (t * 20 + i * 23) % 90, 6, 6);
  }
  if (split) { c.fillStyle = "rgba(57,255,106,0.6)"; c.fillRect(-34, -50 + (t * 50) % 70, 68, 4); }
}

// ---- The bosses of Frostbite, Abyss and Gl1TcH. (0, 0) is the middle of each. ----

// A giant robot yeti: white fur, a metal face plate, ice horns and glowing eyes.
function drawYetiBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const fur = b.angry ? "#dcecff" : "#f4f8ff", shade = b.angry ? "#9cc4e8" : "#c8d6e8", eye = b.angry ? "#ff4040" : "#5fd0ff";
  const step = Math.sin(b.walk * 6) * 5;
  const furry = (x, y, rx, ry) => {                       // a ball with tufts of fur around it
    for (let i = 0; i < 14; i++) { const t = i * Math.PI / 7; ball(c, fur, x + Math.cos(t) * rx, y + Math.sin(t) * ry, 13, 13, 4); }
    ball(c, fur, x, y, rx, ry, 0);
  };
  for (const [x, s] of [[-40, step], [24, -step]]) {      // legs and metal boots
    box(c, shade, x, 52 + s * 0.3, 34, 46, 12);
    box(c, "#5d6c8c", x - 4, 88 + s * 0.3, 42, 18, 6);
  }
  box(c, shade, 64, -34, 32, 88, 16);                     // back arm
  ball(c, "#5d6c8c", 80, 62, 19);
  furry(0, 6, 74, 68);                                    // the body
  box(c, "#8fa3bf", -38, -8, 70, 58, 12);                 // a metal belly plate, with a glowing core
  ball(c, eye, -3, 21, 12, 12, 3);
  ball(c, "#ffffff", -6, 18, 4, 4, 0);
  for (const [x, y] of [[-30, 0], [24, 0], [-30, 42], [24, 42]]) ball(c, "#5d6c8c", x, y, 3.5, 3.5, 0);
  for (const x of [-44, 22]) poly(c, "#a8e0ff", [[x - 10, -96], [x - 4, -132], [x + 10, -96]]);     // ice horns
  furry(-6, -72, 48, 36);                                 // the head
  box(c, "#5d6c8c", -50, -92, 80, 46, 16);                // face plate
  for (const x of [-32, 2]) {
    if (charge) { c.globalAlpha = charge * 0.5; ball(c, eye, x, -74, 16, 14, 0); c.globalAlpha = 1; }
    ball(c, eye, x, -74, 8, 7, 3);
  }
  stroke(c, INK, 6, [[-44, -90], [-22, -82]]);            // angry eyebrows
  stroke(c, INK, 6, [[12, -90], [-10, -82]]);
  const mouth = a && a.kind === "freeze" ? getting : 0;   // opens its mouth before the icy breath
  box(c, "#241325", -30, -62 + 0, 40, 8 + mouth * 14, 4, 3);
  for (let i = 0; i < 4; i++) box(c, "#f4f6fb", -27 + i * 9, -61, 7, 6, 1, 0);
  if (mouth) { c.globalAlpha = mouth * 0.7; ball(c, "#d8f4ff", -50, -50, 20 * mouth, 14 * mouth, 0); c.globalAlpha = 1; }
  // Front arm: raised up when it throws a snowball.
  const lift = b.last === "snowball" && b.sinceShot < 0.5 ? 1 - b.sinceShot / 0.5 : 0;
  c.save(); c.translate(-82, -24); c.rotate(lift * 2.2);
  box(c, shade, -16, -10, 32, 86, 16);
  ball(c, "#5d6c8c", 0, 78, 19);
  if (lift > 0.6) drawSnowball(c, 0, 96);
  c.restore();
}

// A robot kraken: a big metal head with goggle eyes and 6 waving tentacles.
function drawKrakenBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const skin = b.angry ? "#c4405a" : "#8a4fc4", dark = b.angry ? "#7a2238" : "#5a2f8a";
  for (let i = 0; i < 6; i++) {                           // the tentacles
    const x0 = -60 + i * 24, pts = [];
    const up = a && a.kind === "slam" && i === 0 ? getting : 0;           // lifts one before it slams
    for (let k = 0; k <= 8; k++) {
      const t = k / 8, wave = Math.sin(b.age * 2.5 + i * 1.3 + t * 4) * 16 * t;
      pts.push([x0 + wave - t * 18 - up * t * 70, 20 + t * (96 + (i % 2) * 10) * (1 - up * 1.9)]);
    }
    stroke(c, INK, 22, pts);
    stroke(c, i % 2 ? dark : skin, 14, pts);
    for (const k of [3, 5, 7]) ball(c, "#f0c8e8", pts[k][0], pts[k][1], 3.5, 3.5, 0);
  }
  const puff = a && a.kind === "ink" ? getting * 0.12 : 0;               // puffs up before squirting ink
  c.save(); c.scale(1 + puff, 1 + puff);
  ball(c, skin, 0, -34, 84, 74, 5);                       // the head
  ball(c, "rgba(255,255,255,0.18)", -16, -72, 40, 20, 0);
  if (b.angry) for (const x of [-40, 0, 40]) poly(c, "#ff8a9a", [[x - 10, -98 + Math.abs(x) * 0.3], [x, -122 + Math.abs(x) * 0.3], [x + 10, -98 + Math.abs(x) * 0.3]], 3);
  box(c, "#5d6c8c", -86, -4, 172, 22, 10);                // metal band with rivets
  for (let i = 0; i < 7; i++) ball(c, "#c3ccd9", -70 + i * 23, 7, 3, 3, 0);
  for (const x of [-38, 14]) {                            // goggle eyes
    ball(c, "#5d6c8c", x, -44, 25, 25, 4);
    ball(c, charge ? "#fff3a0" : "#e8f6ff", x, -44, 17, 17, 3);
    if (charge) { c.globalAlpha = charge * 0.6; ball(c, "#ffe27a", x, -44, 26, 26, 0); c.globalAlpha = 1; }
    ball(c, INK, x - 5, -44, 7, 8, 0);
  }
  stroke(c, INK, 6, [[-58, -76], [-24, -68]]);
  stroke(c, INK, 6, [[34, -76], [2, -68]]);
  box(c, dark, -108, -24, 30, 18, 7);                     // its ink tube
  c.restore();
}

// The Gl1TcH: a giant broken computer screen with a pixel face. It flickers and tears.
function drawGlitchBoss(c, b) {
  const charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const split = b.blink > 0 || Math.sin(b.age * 5.3) > 0.93, green = b.angry ? "#ff3b4d" : "#39ff6a";
  if (split) {
    box(c, "rgba(255,43,214,0.55)", -124, -104, 220, 176, 18, 0);
    box(c, "rgba(43,232,255,0.55)", -96, -96, 220, 176, 18, 0);
  }
  stroke(c, INK, 4, [[-24, -98], [-54, -136]]);           // antennas
  stroke(c, INK, 4, [[24, -98], [46, -138]]);
  ball(c, green, -54, -138, 6, 6, 3);
  ball(c, green, 46, -140, 6, 6, 3);
  box(c, "#39455f", -28, 70, 56, 30, 4);                  // the stand
  box(c, "#2b3442", -72, 96, 144, 16, 6);
  box(c, "#3a3f5c", -110, -100, 220, 176, 18, 5);         // the case
  box(c, b.angry ? "#2a0610" : "#06180c", -94, -86, 188, 138, 12, 4);    // the screen
  c.fillStyle = green;
  const px = (x, y, w, h) => c.fillRect(x, y, w, h);
  for (const x of [-60, 14]) {                            // pixel eyes: squares, or X's when it's angry
    if (b.angry) for (let i = 0; i < 5; i++) { px(x + i * 8, -66 + i * 8, 8, 8); px(x + 32 - i * 8, -66 + i * 8, 8, 8); }
    else { px(x, -66, 40, 34); c.fillStyle = "#06180c"; px(x + 6 + Math.sin(b.age) * 4, -56, 14, 14); c.fillStyle = green; }
  }
  for (let i = 0; i < 8; i++) px(-62 + i * 16, -14 + (i % 2) * 10, 14, 8);            // zigzag mouth
  if (charge) {                                           // a loading bar before it attacks
    c.strokeStyle = green; c.lineWidth = 2; c.strokeRect(-70, 24, 140, 12);
    px(-68, 26, 136 * charge, 8);
  }
  c.fillStyle = "rgba(0,0,0,0.28)";                       // scan lines
  for (let y = -84; y < 50; y += 6) px(-92, y, 184, 2);
  for (const x of [60, 80]) ball(c, "#5d6c8c", x, 63, 5, 5, 2);
  if (split) for (let i = 0; i < 4; i++) {                // torn strips
    c.globalAlpha = 0.75;
    c.fillStyle = ["#39ff6a", "#ff2bd6", "#2be8ff", "#ffffff"][i];
    px(-130 + Math.random() * 50, -100 + Math.random() * 180, 110 + Math.random() * 130, 4 + Math.random() * 8);
    c.globalAlpha = 1;
  }
}

// ---- Their attacks ----

function drawSnowball(c, x = 0, y = 0) {
  ball(c, "#f4f8ff", x, y, 15, 14, 4);
  ball(c, "#c8dcf0", x + 4, y + 4, 7, 5, 0);
}
function drawIcicle(c) {
  poly(c, "#bfeaff", [[-11, -26], [11, -26], [0, 24]], 3);
  stroke(c, "#ffffff", 3, [[-4, -20], [0, 8]]);
}
function drawPixelBlock(c, age) {
  const blink = Math.floor(age * 10) % 2;
  box(c, blink ? "#39ff6a" : "#ff2bd6", -15, -15, 30, 30, 2, 3);
  box(c, blink ? "#ff2bd6" : "#2be8ff", -7, -7, 14, 14, 1, 0);
}
function drawPixelBolt(c, age) {
  c.rotate(Math.floor(age * 8) * Math.PI / 4);
  box(c, Math.floor(age * 12) % 2 ? "#39ff6a" : "#2be8ff", -9, -9, 18, 18, 1, 3);
}
function drawBubble(c, age) {
  const wob = 1 + Math.sin(age * 9) * 0.06;
  c.scale(wob, 2 - wob);
  ball(c, "rgba(170,235,255,0.35)", 0, 0, 16, 16, 3);
  ball(c, "rgba(255,255,255,0.85)", -6, -6, 4, 3, 0);
}
// A snowbot being built, or a robot being pasted: they turn into robots when t reaches 0.
function drawSnowPile(c, t) {
  const grow = 1 - Math.min(1, t / 3);
  ball(c, "#f4f8ff", 0, 28, 26, 14 + grow * 8, 4);
  if (grow > 0.4) ball(c, "#f4f8ff", -2, 2 - grow * 10, 12 + grow * 6, 11 + grow * 6, 4);
}
function drawCopyBox(c, t) {
  c.setLineDash([8, 6]); c.lineDashOffset = -t * 40;
  c.strokeStyle = "#39ff6a"; c.lineWidth = 4;
  c.strokeRect(-30, -66, 60, 108);
  c.setLineDash([]);
  c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 20);
  c.fillStyle = "#39ff6a"; c.font = "bold 16px monospace"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("PASTE", 0, -10);
  c.globalAlpha = 1;
}

// Shooters that can't shoot: frozen in ice, covered in ink, in a bubble, or lagging.
function drawIced(c) {
  c.fillStyle = "rgba(170,225,255,0.5)";
  c.beginPath(); c.roundRect(-40, -56, 80, 98, 10); c.fill();
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 3; c.stroke();
  stroke(c, "rgba(255,255,255,0.8)", 4, [[-28, -44], [-14, -30]]);
}
function drawInked(c) {
  for (const [x, y, r] of [[-12, -22, 20], [12, -10, 16], [-4, 6, 13], [20, -30, 9], [-26, 0, 8]]) ball(c, "rgba(30,14,48,0.88)", x, y, r, r * 0.9, 0);
  for (const x of [-16, 8]) { c.fillStyle = "rgba(30,14,48,0.88)"; c.fillRect(x, 0, 6, 22 + (x & 7)); }
}
function drawBubbled(c, time) {
  const wob = 1 + Math.sin(time * 6) * 0.04;
  c.scale(wob, 2 - wob);
  ball(c, "rgba(170,235,255,0.3)", 0, -8, 50, 52, 3);
  ball(c, "rgba(255,255,255,0.8)", -22, -36, 10, 6, 0);
}
function drawLag(c, time) {
  for (let i = 0; i < 8; i++) {                           // a loading circle above it
    const a = i * Math.PI / 4;
    c.globalAlpha = ((i - Math.floor(time * 10)) % 8 + 8) % 8 / 8;
    ball(c, "#39ff6a", Math.cos(a) * 16, -66 + Math.sin(a) * 16, 4, 4, 0);
  }
  c.globalAlpha = 1;
  c.fillStyle = "#39ff6a"; c.font = "bold 18px monospace"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("LAG", 0, -2);
}
// ---- The robots of Jungle and Volcano ----

// A robot monkey: long arms, big ears and a curly tail.
function drawMonkeyRobot(c, kind, r) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5), punch = punchOf(r), tough = kind === "tough", armored = armoredNow(r);
  const metal = tough ? "#6b5a3a" : "#a8754a", dark = tough ? "#4a3e28" : "#7a5233", face = "#f0d2a8";
  shadow(c, 32);
  c.save();
  c.translate(0, -Math.abs(step) * 3);
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  c.beginPath(); c.moveTo(16, 12); c.quadraticCurveTo(48, 12, 42, -18); c.quadraticCurveTo(38, -36, 26, -30);   // tail
  c.strokeStyle = INK; c.lineWidth = 9; c.lineCap = "round"; c.stroke();
  c.strokeStyle = dark; c.lineWidth = 4.5; c.stroke();
  box(c, dark, 2 + step * 6, 14, 12, 26, 5);              // legs
  box(c, dark, -14 - step * 6, 14, 12, 26, 5);
  box(c, INK, -18 - step * 6, 35, 18, 7, 3, 0);
  box(c, INK, -2 + step * 6, 35, 18, 7, 3, 0);
  box(c, dark, 8, -20, 14, 42, 6);                        // back arm
  ball(c, metal, 0, 0, 22, 24);                           // body
  ball(c, face, -5, 4, 13, 15, 0);
  for (const x of [-26, 16]) { ball(c, metal, x, -44, 10, 10); ball(c, face, x, -44, 5, 5, 0); }    // ears
  ball(c, metal, -5, -40, 21, 20);                        // head
  ball(c, face, -11, -35, 14, 12, 3);
  ball(c, "#ff4040", -17 + Math.sin(r.walk * 2) * 2, -42, 3.5, 3.5, 0);
  ball(c, "#ff4040", -6 + Math.sin(r.walk * 2) * 2, -42, 3.5, 3.5, 0);
  stroke(c, INK, 3, [[-19, -29], [-6, -29]]);
  if (armored) {                                          // a jungle-green helmet and chest plate
    shape(c, "#5a6b3a", () => { c.ellipse(-5, -46, 24, 18, 0, Math.PI, 0); c.closePath(); });
    box(c, "#5a6b3a", -20, -12, 36, 28, 6);
    for (const [x, y] of [[-15, -7], [11, -7], [-15, 11], [11, 11]]) ball(c, "#8e9b6a", x, y, 2.5, 2.5, 0);
  } else stroke(c, INK, 3, [[-2, -60], [2, -70]]);
  const ax = -18 - punch * 24;                            // the long front arm, which punches
  box(c, metal, ax, -14, 28 + punch * 16, 11, 5);
  ball(c, dark, ax - 2, -9, 9, 9);
  c.restore();
  if (r.slow > 0) iceOver(c, 34, -62);
}

// A lava robot: made of dark rock with glowing cracks and a flame on its head.
function drawLavaRobot(c, kind, r) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5), punch = punchOf(r), tough = kind === "tough", armored = armoredNow(r);
  const rock = tough ? "#2e2438" : "#3d302c", dark = tough ? "#1e1628" : "#2a201e", glow = "#ff7a2e";
  const flame = Math.sin(r.walk * 9 + r.x * 3) * 4;
  shadow(c, 34);
  c.save();
  c.translate(0, -Math.abs(step) * 2);
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  poly(c, "#ff9d3b", [[-14, -60], [-6, -84 + flame], [0, -66], [8, -88 - flame], [14, -60]], 3);    // flame on its head
  poly(c, "#ffe27a", [[-6, -60], [2, -74 + flame], [8, -60]], 0);
  box(c, dark, 4 + step * 7, 14, 14, 27, 3);              // legs
  box(c, dark, -18 - step * 7, 14, 14, 27, 3);
  box(c, dark, 8, -22, 32, 14, 5);                        // back arm
  poly(c, rock, [[-26, -20], [-10, -26], [12, -24], [26, -16], [24, 16], [6, 20], [-22, 18]]);       // body
  poly(c, rock, [[-24, -56], [-4, -64], [18, -58], [20, -30], [-2, -26], [-24, -32]]);               // head
  stroke(c, glow, 3, [[-16, -12], [-4, -2], [-10, 10]]);  // glowing cracks
  stroke(c, glow, 3, [[10, -18], [6, 4], [16, 12]]);
  stroke(c, glow, 2.5, [[6, -60], [10, -44]]);
  box(c, "#ffe27a", -20, -48, 16, 7, 3, 2);               // glowing eye slit
  if (armored) {                                          // shiny obsidian plates
    poly(c, "#1a1424", [[-30, -18], [-6, -26], [24, -18], [28, 12], [-26, 14]]);
    stroke(c, "rgba(190,150,255,0.6)", 3, [[-20, -12], [-4, -16]]);
    poly(c, "#1a1424", [[-28, -50], [-4, -68], [22, -52], [20, -40], [-26, -40]]);
  }
  const ax = -28 - punch * 24;                            // front arm, which punches
  box(c, rock, ax, -14, 38 + punch * 16, 12, 5);
  ball(c, glow, ax - 2, -8, 10, 10);
  c.restore();
  if (r.slow > 0) iceOver(c, 36, -62);
}

// ---- The bosses of Jungle, Volcano and FINAL BOSS ----

// A giant robot gorilla with huge arms. It pounds its chest before its shock wave.
function drawGorillaBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const fur = b.angry ? "#5a2a2a" : "#3d3a40", metal = "#8e9bb0", eye = "#ff4040";
  const pound = a && a.kind === "pound" ? getting : 0, step = Math.sin(b.walk * 6) * 4;
  for (const [x, s] of [[-36, step], [16, -step]]) box(c, fur, x, 50 + s * 0.3, 30, 52, 10);     // legs
  box(c, fur, 56, -40, 38, 120, 18);                      // back arm, down to the floor
  ball(c, metal, 75, 86, 22, 16);
  ball(c, fur, 0, 4, 78, 70);                             // body
  box(c, metal, -46, -26, 84, 70, 20);                    // chest plate
  for (const [x, y] of [[-36, -16], [28, -16], [-36, 34], [28, 34]]) ball(c, "#5d6c8c", x, y, 3.5, 3.5, 0);
  ball(c, fur, -10, -74, 44, 38);                         // head
  box(c, metal, -44, -86, 60, 40, 14);                    // face plate
  stroke(c, INK, 10, [[-46, -88], [14, -88]]);            // big brow
  for (const x of [-30, -4]) {
    if (charge) { c.globalAlpha = charge * 0.5; ball(c, eye, x, -74, 14, 12, 0); c.globalAlpha = 1; }
    ball(c, eye, x, -74, 6, 6, 0);
  }
  box(c, "#241325", -34, -60, 36, 9, 3, 3);
  // Front arm: up for a coconut throw, both arms up to pound.
  const lift = Math.max(pound, b.last === "coconut" && b.sinceShot < 0.5 ? 1 - b.sinceShot / 0.5 : 0);
  c.save(); c.translate(-74, -36); c.rotate(lift * 2.4);
  box(c, fur, -19, -10, 38, 118, 18);
  ball(c, metal, 0, 110, 22, 16);
  if (lift > 0.6 && !pound) drawCoconut(c, 0, 130);
  c.restore();
}

// A robot dragon: a long neck, horns, wings, and fire in its mouth.
// When it's beaten, it tips forward and falls flat on the ground, dizzy, with its tail straight up.
function drawDragonBoss(c, b) {
  if (!b.dying) return drawDragonStanding(c, b);
  const t = DRAGON_FALL - b.dying;
  c.globalAlpha = Math.min(1, b.dying / 0.5);             // fades away at the end
  if (t < 0.45) {                                         // tipping over, around its feet
    c.save(); c.translate(0, 98); c.rotate(-((t / 0.45) ** 2) * 1.2); c.translate(0, -98);
    drawDragonStanding(c, b);
    c.restore();
  } else {
    const bounce = Math.max(0, Math.sin((t - 0.45) * 12)) * 14 * Math.max(0, 1 - (t - 0.45) * 2.5);
    c.save(); c.translate(-45, -bounce);                  // a bit to the left, so all of it shows
    drawDragonKnockedOut(c, b, t);
    c.restore();
  }
  c.globalAlpha = 1;
}
function drawDragonKnockedOut(c, b, t) {
  const scale = "#8a1f2a", dark = "#5a1018";
  c.beginPath(); c.moveTo(56, 70); c.lineTo(60, -100);    // the tail, pointing straight up
  c.strokeStyle = INK; c.lineWidth = 22; c.lineCap = "round"; c.stroke();
  c.strokeStyle = scale; c.lineWidth = 14; c.stroke();
  poly(c, dark, [[60, -132], [44, -104], [76, -104]]);
  for (const [x, y] of [[-14, 84], [44, 86]]) box(c, dark, x, y, 34, 16, 6);     // legs sticking out
  ball(c, scale, 20, 66, 70, 32);                         // body, flat on the ground
  ball(c, "#e8b06a", 4, 80, 34, 14, 0);
  for (const side of [1, -1]) {                           // wings, flopped open over its back (the same shape as when it stands)
    c.save(); c.translate(26, 44); c.rotate(side * 0.75); c.scale(0.85, 0.85);
    poly(c, dark, [[0, 0], [70 * side, -80], [90 * side, -10], [60 * side, 0], [40 * side, 30]]);
    stroke(c, INK, 4, [[0, 0], [70 * side, -80]]);
    c.restore();
  }
  c.beginPath(); c.moveTo(-36, 72); c.quadraticCurveTo(-70, 86, -96, 84);           // neck, lying down
  c.strokeStyle = INK; c.lineWidth = 34; c.stroke();
  c.strokeStyle = scale; c.lineWidth = 26; c.stroke();
  c.save(); c.translate(-120, 82);                        // head on the ground, knocked out
  poly(c, "#f4f0e0", [[16, -14], [44, -34], [26, -6]], 3);
  poly(c, scale, [[30, -16], [6, -22], [-20, -14], [-46, -4], [-50, 6], [-20, 12], [30, 14]]);
  ball(c, "#ff8aa8", -40, 16, 9, 6, 3);                   // tongue hanging out
  for (let i = 0; i < 3; i++) poly(c, "#ffffff", [[-44 + i * 11, 6], [-40 + i * 11, 13], [-36 + i * 11, 6]], 1.5);
  stroke(c, INK, 4, [[-2, -14], [10, -4]]);               // X eyes
  stroke(c, INK, 4, [[10, -14], [-2, -4]]);
  c.restore();
  for (let i = 0; i < 3; i++) {                           // dizzy stars around its head
    const a = t * 5 + i * 2.1;
    c.save(); c.translate(-112 + Math.cos(a) * 34, 40 + Math.sin(a) * 9); c.scale(0.65, 0.65); drawBossStar(c, t); c.restore();
  }
}
function drawDragonStanding(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const scale = b.angry ? "#8a1f2a" : "#c43a2e", belly = "#e8b06a", dark = b.angry ? "#5a1018" : "#8a2a20";
  const flap = Math.sin(b.age * 4) * 0.25, open = a && a.kind === "breath" ? getting : charge * 0.4;
  for (const side of [1, -1]) {                           // wings
    c.save(); c.translate(30, -30); c.rotate(side * 0.2 + flap * side);
    poly(c, dark, [[0, 0], [70 * side, -80], [90 * side, -10], [60 * side, 0], [40 * side, 30]]);
    stroke(c, INK, 4, [[0, 0], [70 * side, -80]]);
    c.restore();
  }
  c.beginPath(); c.moveTo(60, 50); c.quadraticCurveTo(120, 70, 100, 110);          // tail
  c.strokeStyle = INK; c.lineWidth = 22; c.lineCap = "round"; c.stroke();
  c.strokeStyle = scale; c.lineWidth = 14; c.stroke();
  for (const x of [-20, 30]) box(c, dark, x, 50, 26, 48, 8);                        // legs
  ball(c, scale, 20, 20, 64, 54);                         // body
  ball(c, belly, 0, 36, 34, 32, 0);
  for (let i = 0; i < 4; i++) stroke(c, "#c48a4a", 3, [[-26, 18 + i * 12], [26, 18 + i * 12]]);
  c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(-30, -50, -50, -70);        // neck
  c.strokeStyle = INK; c.lineWidth = 36; c.stroke();
  c.strokeStyle = scale; c.lineWidth = 28; c.stroke();
  c.save(); c.translate(-56, -76);                        // head, facing left, with a pointed snout
  poly(c, "#f4f0e0", [[8, -18], [44, -46], [24, -12]], 3);                         // horns
  poly(c, "#f4f0e0", [[16, -10], [50, -28], [28, -4]], 3);
  c.save(); c.translate(18, 6); c.rotate(-open * 0.55);   // lower jaw, which opens
  if (open > 0.1) poly(c, "#3a0a0a", [[0, -4], [-62, -6], [-58, 8], [0, 8]], 0);
  poly(c, dark, [[2, -2], [-58, -2], [-62, 4], [-34, 12], [2, 10]]);
  for (let i = 0; i < 3; i++) poly(c, "#ffffff", [[-50 + i * 12, -1], [-46 + i * 12, -9], [-42 + i * 12, -1]], 1.5);
  c.restore();
  if (open > 0.2) {                                       // fire inside its open mouth
    c.globalAlpha = open; ball(c, "#ffb03b", -40, 6, 16 * open, 9 * open, 0); ball(c, "#fff0b0", -36, 6, 7 * open, 4 * open, 0); c.globalAlpha = 1;
  }
  poly(c, scale, [[26, -20], [4, -26], [-20, -18], [-48, -8], [-54, 2], [-20, 4], [26, 10]]);   // upper head and snout
  for (let i = 0; i < 4; i++) poly(c, "#ffffff", [[-46 + i * 11, 2], [-42 + i * 11, 10], [-38 + i * 11, 2]], 1.5);
  ball(c, INK, -44, -6, 3, 2, 0);                         // nostril
  stroke(c, dark, 3, [[-30, -16], [-6, -22]]);
  poly(c, charge ? "#fff3a0" : "#ffe27a", [[-4, -16], [14, -18], [10, -8], [-2, -10]], 2.5);    // a narrow, mean eye
  stroke(c, INK, 3, [[5, -17], [4, -9]]);
  stroke(c, INK, 5, [[-8, -22], [18, -22]]);              // heavy brow
  c.restore();
  if (a && a.kind === "eruption") {                       // glows hot before its eruption
    c.globalAlpha = getting * 0.5; ball(c, "#ff7a2e", 20, 20, 70 + getting * 10, 60 + getting * 10, 0); c.globalAlpha = 1;
  }
}

// The Robot King: a dark, evil robot king with horns, a spiked crown, glowing red eyes and a jagged grin.
function drawKingBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const metal = b.angry ? "#3a1a2a" : "#2c2c3a", dark = b.angry ? "#1e0c16" : "#1a1a24", red = b.angry ? "#ff2020" : "#ff3b3b";
  const pulse = 0.5 + 0.5 * Math.sin(b.age * 4), step = Math.sin(b.walk * 6) * 4;
  const aura = c.createRadialGradient(0, -30, 30, 0, -30, 175);          // a dark red glow around it
  aura.addColorStop(0, `rgba(170,0,30,${0.35 + charge * 0.3})`); aura.addColorStop(1, "rgba(60,0,20,0)");
  c.fillStyle = aura; c.fillRect(-175, -205, 350, 350);
  poly(c, b.angry ? "#3a0008" : "#5a0a14", [[-64, -60], [68, -60], [96, 96], [78, 84], [66, 106], [48, 88], [30, 108], [12, 90], [-8, 108], [-26, 90], [-44, 106], [-60, 88], [-74, 100]]);   // torn cape
  for (const [x, s] of [[-40, step], [12, -step]]) {      // legs, with spiked knees
    box(c, dark, x, 50 + s * 0.3, 30, 46, 6);
    poly(c, "#4a4a58", [[x + 6, 62 + s * 0.3], [x + 15, 46 + s * 0.3], [x + 24, 62 + s * 0.3]], 3);
    box(c, INK, x - 4, 90 + s * 0.3, 38, 12, 4, 0);
  }
  box(c, metal, 58, -40, 28, 80, 12);                     // back arm
  for (const side of [-1, 1]) poly(c, "#4a4a58", [[side * 50, -54], [side * 96, -88], [side * 66, -38]]);    // shoulder spikes
  box(c, metal, -62, -54, 124, 108, 18);                  // body
  for (const y of [-38, -24]) stroke(c, dark, 4, [[-48, y], [-26, y]]);
  for (const y of [-38, -24]) stroke(c, dark, 4, [[26, y], [48, y]]);
  box(c, "#6a0c18", -62, 30, 124, 14, 4, 3);              // belt
  ball(c, "#120008", 0, -6, 24, 24, 4);                   // the glowing core
  c.globalAlpha = 0.4; ball(c, red, 0, -6, 30 + pulse * 8, 30 + pulse * 8, 0); c.globalAlpha = 1;
  ball(c, red, 0, -6, 11 + pulse * 4 + charge * 4, 11 + pulse * 4 + charge * 4, 0);
  for (const side of [-1, 1]) poly(c, "#4a4a58", [[side * 36, -112], [side * 72, -166], [side * 24, -120]]);   // horns
  box(c, metal, -46, -120, 92, 66, 14);                   // head
  poly(c, "#b8901f", [[-36, -118], [-36, -140], [-26, -128], [-18, -158], [-8, -130], [0, -166], [8, -130], [18, -158], [26, -128], [36, -140], [36, -118]]);   // spiked crown
  for (const [x, y] of [[-18, -128], [0, -134], [18, -128]]) ball(c, "#c8102e", x, y, 4.5, 4.5, 2);
  box(c, "#0c0a10", -38, -108, 76, 30, 8, 3);             // dark face
  c.globalAlpha = 0.5 + charge * 0.5;
  for (const side of [-1, 1]) ball(c, red, side * 18, -94, 18, 10, 0);
  c.globalAlpha = 1;
  for (const side of [-1, 1]) poly(c, red, [[side * 32, -102], [side * 6, -94], [side * 10, -86], [side * 30, -92]], 0);   // slanted evil eyes
  box(c, "#0c0a10", -30, -74, 60, 16, 4, 3);              // jagged grin, glowing red inside
  c.globalAlpha = 0.6; box(c, red, -24, -70, 48, 8, 3, 0); c.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    poly(c, "#e8e4dc", [[-26 + i * 9, -74], [-22 + i * 9, -66], [-18 + i * 9, -74]], 0);
    poly(c, "#e8e4dc", [[-22 + i * 9, -58], [-18 + i * 9, -65], [-14 + i * 9, -58]], 0);
  }
  // Front arm with a spiked scepter, raised before a warned attack.
  c.save(); c.translate(-74, -34); c.rotate(getting * 1.4);
  box(c, metal, -14, -8, 28, 76, 12);
  stroke(c, INK, 9, [[0, 70], [0, -40]]);
  stroke(c, "#6a6a78", 5, [[0, 70], [0, -40]]);
  for (let i = 0; i < 4; i++) { const t = i * Math.PI / 2 + b.age; poly(c, "#4a4a58", [[Math.cos(t) * 8, -46 + Math.sin(t) * 8], [Math.cos(t) * 22, -46 + Math.sin(t) * 22], [Math.cos(t + 0.5) * 8, -46 + Math.sin(t + 0.5) * 8]], 2); }
  ball(c, "#120008", 0, -46, 12, 12, 3);
  ball(c, red, 0, -46, 7 + pulse * 2, 7 + pulse * 2, 0);
  ball(c, dark, 0, 68, 14, 14);
  c.restore();
}

// ---- Their attacks ----

function drawCoconut(c, x = 0, y = 0) {
  ball(c, "#7a4a2a", x, y, 15, 14, 4);
  for (const [dx, dy] of [[-4, -5], [4, -5], [0, 2]]) ball(c, "#3a2414", x + dx, y + dy, 2.5, 2.5, 0);
}
function drawFireball(c) {
  poly(c, "#ff7a2e", [[-6, -14], [30, -4], [34, 6], [-6, 14]], 0);
  ball(c, "#ff9d3b", 0, 0, 15, 14, 4);
  ball(c, "#fff0b0", -3, -2, 7, 6, 0);
}
function drawRock(c, age) {
  poly(c, "rgba(255,140,60,0.6)", [[-12, -10], [0, -46], [12, -10]], 0);
  c.rotate(age * 3);
  poly(c, "#4a3a34", [[-14, -6], [-6, -15], [10, -12], [15, 2], [6, 14], [-10, 12]]);
  stroke(c, "#ff7a2e", 3, [[-6, -4], [4, 6]]);
}
// A monkey sliding down a vine: it lands when t reaches 0.
function drawVineMonkey(c, t) {
  const y = -t / 3 * 140;
  stroke(c, INK, 7, [[0, -260], [0, y + 10]]);
  stroke(c, "#3f8a3a", 4, [[0, -260], [0, y + 10]]);
  c.save(); c.translate(0, y + 30); c.scale(0.6, 0.6);
  ball(c, "#a8754a", 0, 0, 24, 22);
  ball(c, "#f0d2a8", -6, 4, 13, 10, 0);
  ball(c, "#ff4040", -10, -4, 3.5, 3.5, 0);
  c.restore();
}
// Something long slamming along a row: from (0, 0) to the left, `long` wide.
function drawSlam(c, long, fade, look) {
  const pts = [];
  for (let k = 0; k <= 12; k++) pts.push([-long * k / 12, Math.sin(k * 1.3) * 10 * (k / 12)]);
  c.globalAlpha = Math.max(0, fade);
  if (look === "blaster" || look === "skull") {          // Gaster's big blaster: a straight white beam
    const end = look === "skull" ? 0 : -50;                // starts in front of him (or comes out of a Gaster Blaster)
    // The long laser flickers, and is a little see-through, so the shooters in it still show.
    if (look === "skull") { const w = 1 + (Math.random() - 0.5) * 0.12; c.save(); c.scale(1, w); c.globalAlpha = Math.max(0, fade) * 0.72; }
    c.fillStyle = "#ffffff"; c.fillRect(-long, -34, long + end, 68);
    c.fillStyle = "#000000"; c.fillRect(-long, -34, long + end, 6); c.fillRect(-long, 28, long + end, 6);
    c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(-long, -52, long + end, 104);
    if (look === "skull") { c.restore(); c.globalAlpha = Math.max(0, fade); drawBlasterSkull(c, 1, true); }
  } else if (look === "fire") {
    stroke(c, "rgba(255,90,40,0.7)", 64, pts);
    stroke(c, "#ff9d3b", 40, pts);
    stroke(c, "#fff0b0", 16, pts);
  } else {
    const spiky = look === "vine" || look === "tail";
    const [skin, spots] = look === "tail" ? ["#5b6b34", "#3a4622"] : look === "vine" ? ["#3f8a3a", "#8ad88a"] : ["#8a4fc4", "#f0c8e8"];
    stroke(c, INK, 34, pts);
    stroke(c, skin, 24, pts);
    for (let k = 1; k < 12; k += 2) spiky
      ? poly(c, spots, [[pts[k][0], pts[k][1] - 8], [pts[k][0] - 12, pts[k][1] - 22], [pts[k][0] + 6, pts[k][1] - 18]], 2)
      : ball(c, spots, pts[k][0], pts[k][1] + 6, 5, 4, 0);
  }
  c.globalAlpha = 1;
}

// ---- BONUS: the walkers (red basic shooters on legs, facing left) and the Mega Basic ----

//   paint: other colors, for the Mega Basic: { red, dark, eye }
function drawWalkerRobot(c, kind, r, paint = {}) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5), tough = kind === "tough", armored = armoredNow(r);
  const kick = r.firing > 0 ? r.firing / 0.2 * 7 : 0, butt = punchOf(r);
  const red = paint.red || (tough ? "#c93a3a" : "#ff6b5e"), dark = paint.dark || (tough ? "#7a2020" : "#b8392f");
  shadow(c, 32);
  c.save();
  c.translate(-butt * 8, -Math.abs(step) * 2);            // headbutts the shooter in front of it
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  c.scale(-1, 1);                                         // drawn like a shooter, then turned around
  for (const [x, s] of [[-16, step], [4, -step]]) {       // walking legs
    box(c, "#39455f", x + s * 6, 12, 12, 26, 3);
    box(c, INK, x - 4 + s * 6, 34, 20, 8, 3, 0);
  }
  box(c, dark, -16, 2, 32, 18, 5);                        // hips
  barrel(c, 16, -6, 36, 16, kick, paint.eye || "#ffe27a");
  ball(c, red, -2, -10, 30, 28);
  eyes(c, -4, -13);
  stroke(c, INK, 3.5, [[-12, -25], [-1, -20]]);           // angry eyebrows
  stroke(c, INK, 3.5, [[8, -20], [19, -25]]);
  if (armored) {                                          // a helmet and a chest plate
    shape(c, "#c3ccd9", () => { c.moveTo(-33, -22); c.quadraticCurveTo(-30, -45, -2, -45); c.quadraticCurveTo(26, -45, 29, -22); c.closePath(); });
    box(c, "#c3ccd9", -20, 4, 36, 15, 4);
    for (const x of [-14, 10]) ball(c, "#6b778c", x, 11, 2.4, 2.4, 0);
  }
  stroke(c, "#6d7fa6", 3, [[-12, armored ? -44 : -38], [-14, -50]]);
  ball(c, paint.eye || "#ffe27a", -14, -52, 5, 5, 3);
  c.restore();
  if (r.slow > 0) iceOver(c, 36, -50);
}

// The Mega Basic: a giant walker. Its barrel glows before it fires.
function drawMegaBoss(c, b) {
  const charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0, getting = b.attack ? 1 - b.attack.t / b.attack.ready : 0;
  const glow = c.createRadialGradient(0, 0, 20, 0, 0, 150);
  glow.addColorStop(0, `rgba(255,90,80,${0.2 + charge * 0.3 + getting * 0.3})`); glow.addColorStop(1, "rgba(255,90,80,0)");
  c.fillStyle = glow; c.fillRect(-150, -150, 300, 300);
  c.save();
  if (getting) c.translate((Math.random() - 0.5) * 6 * getting, 0);     // shakes before a shock wave
  c.translate(0, -8);
  c.scale(2.4, 2.4);
  const fired = Math.max(0, 0.2 - b.sinceShot);
  drawWalkerRobot(c, "basic", { walk: b.walk * 1.5, punching: false, firing: fired, push: 0, slow: 0, health: 1, def: { armor: 0 } },
    { red: b.angry ? "#e02a2a" : "#ff6b5e", dark: b.angry ? "#7a1010" : "#b8392f", eye: charge > 0.3 ? "#ffffff" : "#ffe27a" });
  shape(c, "#ffcf3f", () => {                             // a gold crown, since it's the biggest basic
    [[-24, -34], [-26, -50], [-16, -42], [-8, -54], [0, -42], [8, -50], [6, -34]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath();
  }, 2);
  c.restore();
}

// A pad where the Mega Basic builds a new walker.
function drawSpawnPad(c, t) {
  const pulse = 0.5 + 0.5 * Math.sin(t * 14);
  ball(c, "#39455f", 0, 36, 32, 9, 3);
  ball(c, "#8ff3ff", 0, 35, 24, 6, 0);
  c.fillStyle = `rgba(143,243,255,${0.2 + pulse * 0.3})`;
  c.fillRect(-20, -40 + t * 20, 40, 74 - t * 20);
}

// A crackling yellow shot.
function drawSpark(c, age) {
  const glow = c.createRadialGradient(0, 0, 3, 0, 0, 22);
  glow.addColorStop(0, "rgba(255,240,140,0.9)"); glow.addColorStop(1, "rgba(255,200,60,0)");
  c.fillStyle = glow; c.fillRect(-22, -22, 44, 44);
  ball(c, "#ffe27a", 0, 0, 8, 8, 3);
  c.rotate(age * 12);
  for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); stroke(c, "#fff8d8", 3, [[10, 0], [15, 3], [19, -2]]); }
}

// What the newer robots wear, so you can tell them apart.
function drawRobotExtras(c, r, time) {
  if (r.pudding > 0) {                                    // covered in chocolate pudding: it drips off its head
    c.save(); c.globalAlpha = Math.min(1, r.pudding);
    shape(c, "#5a2e14", () => {
      c.moveTo(-28, -50); c.quadraticCurveTo(0, -74, 28, -50);
      for (let i = 0; i <= 5; i++) c.lineTo(28 - i * 11.2, -44 + ((i * 5) % 3) * 7 + Math.sin(time * 2 + i) * 2);
      c.closePath();
    }, 3);
    ball(c, "rgba(255,220,180,0.4)", -8, -58, 7, 3, 0);
    c.restore();
  }
  if (r.kind === "zoomer" && !r.punching && !(r.stuck > 0)) {          // speed lines behind it
    for (const [y, l] of [[-30, 26], [-8, 34], [14, 22]]) stroke(c, "rgba(255,255,255,0.55)", 4, [[38, y], [38 + l + Math.sin(time * 20 + y) * 5, y]]);
  }
  if (r.kind === "jumper") {                              // springs on its feet
    for (const x of [-10, 10]) stroke(c, "#ffcf3f", 3.5, [[x - 6, 42], [x + 6, 45], [x - 6, 48], [x + 6, 51], [x - 6, 54]]);
  }
}

// ---- Chocolate Land ----

const CHOCO = "#6b3a1e", CHOCO_DARK = "#4a2612", CHOCO_LIGHT = "#8b5a2b";

// A chocolate bar's front: squares in a grid, with a shine on each.
function chocoSquares(c, x, y, w, h, cols, rows) {
  const sw = w / cols, sh = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    box(c, CHOCO_LIGHT, x + i * sw + 3, y + j * sh + 3, sw - 6, sh - 6, 3, 0);
    c.fillStyle = "rgba(255,220,180,0.25)"; c.fillRect(x + i * sw + 6, y + j * sh + 5, sw - 14, 3);
  }
}
// Angry eyebrows, eyes and a frown, looking left.
function angryFace(c, x, y, size = 1) {
  for (const ex of [x - 9 * size, x + 9 * size]) {
    ball(c, "#ffffff", ex, y, 6 * size, 6.5 * size, 2.5);
    ball(c, INK, ex - 2 * size, y + 1, 3 * size, 3.2 * size, 0);
  }
  stroke(c, INK, 4 * size, [[x - 17 * size, y - 12 * size], [x - 3 * size, y - 6 * size]]);
  stroke(c, INK, 4 * size, [[x + 3 * size, y - 6 * size], [x + 17 * size, y - 12 * size]]);
  c.beginPath(); c.arc(x, y + 17 * size, 8 * size, Math.PI + 0.4, -0.4); c.strokeStyle = INK; c.lineWidth = 3.5 * size; c.stroke();
}

// A little angry chocolate bar on legs. The armored one is still half in its red and gold wrapper.
function drawChocoRobot(c, kind, r) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5), punch = punchOf(r), armored = armoredNow(r);
  shadow(c, 30);
  c.save();
  c.translate(0, -Math.abs(step) * 2);
  if (r.push > 0) c.rotate(Math.min(0.22, r.push));
  box(c, CHOCO_DARK, 4 + step * 7, 18, 11, 23, 3);         // legs
  box(c, CHOCO_DARK, -15 - step * 7, 18, 11, 23, 3);
  box(c, INK, -19 - step * 7, 37, 18, 7, 3, 0);
  box(c, INK, 1 + step * 7, 37, 18, 7, 3, 0);
  box(c, CHOCO_DARK, 12, -20, 26, 10, 5);                  // back arm
  box(c, CHOCO, -24, -62, 48, 84, 6);                      // the bar
  chocoSquares(c, -24, -62, 48, 84, 2, 4);
  poly(c, CHOCO, [[24, -62], [24, -48], [14, -54], [10, -62]], 0);   // a bite out of the corner
  angryFace(c, -2, -38);
  if (armored) {                                           // the wrapper, over its bottom half
    box(c, "#d23a3a", -28, -14, 56, 40, 4);
    box(c, "#ffcf3f", -28, -14, 56, 8, 2, 2);
    for (let i = 0; i < 6; i++) poly(c, "#e8e4dc", [[-26 + i * 9, -14], [-22 + i * 9, -20], [-18 + i * 9, -14]], 2);   // torn foil
    c.font = "bold 13px sans-serif"; c.fillStyle = "#ffe9a8"; c.textAlign = "center"; c.fillText("CHOCO", 0, 13);
  }
  const ax = -26 - punch * 22;                             // front arm, which punches
  box(c, CHOCO_DARK, ax, -16, 34 + punch * 14, 10, 5);
  ball(c, CHOCO, ax - 3, -11, 9, 9);
  c.restore();
  if (r.slow > 0) iceOver(c, 34, -66);
}

// The Giant Choco Bar: a huge angry chocolate bar in its wrapper, with a big spoon of pudding.
function drawChocoBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const step = Math.sin(b.walk * 6) * 4, wobble = Math.sin(b.age * 3) * 0.02;
  c.save(); c.rotate(wobble);
  for (const [x, s] of [[-40, step], [12, -step]]) {       // legs
    box(c, CHOCO_DARK, x, 70 + s * 0.3, 28, 34, 8);
    box(c, INK, x - 4, 98 + s * 0.3, 36, 10, 4, 0);
  }
  box(c, CHOCO_DARK, 62, -30, 26, 80, 12);                 // back arm
  box(c, CHOCO, -70, -150, 140, 230, 10);                  // the bar
  chocoSquares(c, -70, -150, 140, 230, 3, 6);
  poly(c, CHOCO, [[70, -150], [70, -112], [52, -122], [46, -140], [36, -150]], 0);    // a big bite
  for (const [x, y] of [[66, -116], [54, -124], [44, -146]]) ball(c, CHOCO_DARK, x, y, 4, 4, 0);
  box(c, b.angry ? "#a01e1e" : "#d23a3a", -76, -10, 152, 92, 6);    // the wrapper, torn at the top
  box(c, "#ffcf3f", -76, -10, 152, 14, 3, 3);
  for (let i = 0; i < 9; i++) poly(c, "#e8e4dc", [[-74 + i * 17, -10], [-66 + i * 17, -22], [-58 + i * 17, -10]], 2);
  c.font = "bold 34px sans-serif"; c.fillStyle = "#ffe9a8"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("CHOCO", 0, 42);
  // Its face, glaring. The eyes glow red when it's about to throw.
  if (charge || getting) { c.globalAlpha = Math.max(charge, getting) * 0.5; for (const x of [-26, 14]) ball(c, "#ff4040", x, -88, 20, 18, 0); c.globalAlpha = 1; }
  angryFace(c, -6, -88, 2);
  if (b.angry) for (const x of [-40, 30]) stroke(c, "#ffffff", 3, [[x, -132], [x + 4, -120], [x - 2, -118]]);   // steam
  // Front arm with a spoon of pudding, raised to throw.
  const lift = Math.max(getting, b.sinceShot < 0.5 ? 1 - b.sinceShot / 0.5 : 0, charge * 0.6);
  c.save(); c.translate(-76, -30); c.rotate(lift * 2.2);
  box(c, CHOCO_DARK, -13, -8, 26, 84, 12);
  stroke(c, INK, 9, [[0, 70], [0, 118]]);
  stroke(c, "#c3ccd9", 5, [[0, 70], [0, 118]]);
  ball(c, "#c3ccd9", 0, 128, 18, 14, 3);
  if (b.sinceShot > 0.3) drawPudding(c, 0, 122, 0.8);
  c.restore();
  c.restore();
}

// A blob of chocolate pudding, with a shine and a cherry on top.
function drawPudding(c, x = 0, y = 0, size = 1) {
  c.save(); c.translate(x, y); c.scale(size, size);
  shape(c, "#5a2e14", () => { c.moveTo(-18, 8); c.quadraticCurveTo(-20, -14, 0, -16); c.quadraticCurveTo(20, -14, 18, 8); c.quadraticCurveTo(0, 16, -18, 8); });
  for (const dx of [-10, 2, 12]) ball(c, "#5a2e14", dx, 9, 4, 5 + Math.abs(dx) % 3, 0);    // drips
  ball(c, "rgba(255,220,180,0.4)", -7, -8, 5, 3, 0);
  ball(c, "#e5484d", 2, -17, 5, 5, 2);
  c.restore();
}
// A shooter covered in sticky pudding: it can't shoot for a while.
function drawPuddinged(c, time) {
  shape(c, "rgba(90,46,20,0.85)", () => {
    c.moveTo(-34, -44); c.quadraticCurveTo(0, -60, 34, -44);
    for (let i = 0; i <= 6; i++) { const x = 34 - i * 11.3, drip = 10 + ((i * 7) % 4) * 6 + Math.sin(time * 2 + i) * 3; c.lineTo(x, -20 + drip); }
    c.closePath();
  }, 3);
  ball(c, "rgba(255,220,180,0.35)", -12, -46, 8, 3, 0);
}
// A wrapped mini bar that wobbles, then a chocolate bar jumps out.
function drawWrapperBar(c, t) {
  c.rotate(Math.sin(t * (12 - t * 3)) * 0.15);
  box(c, "#d23a3a", -14, 0, 28, 40, 4);
  box(c, "#ffcf3f", -14, 14, 28, 8, 2, 2);
  for (const y of [0, 40]) poly(c, "#e8e4dc", [[-14, y], [-20, y + (y ? 6 : -6)], [0, y], [20, y + (y ? 6 : -6)], [14, y]], 2);
}

// ---- Swamp ----

// A crocodile, low and long, facing left. (0, 0) is the middle of its square; its feet are at y 38.
//   pose: walk, lunge (0 to 2, a bite forward), open (jaw, 0 to 1), tail (raised, 0 to 1),
//         armored, skin, dark, belly, eye, push, slow
function drawCroc(c, pose) {
  const step = Math.sin(pose.walk * 6), skin = pose.skin, dark = pose.dark, belly = pose.belly || "#c9c18a";
  const open = pose.open || 0;                            // the crocs keep their mouths closed (open is 0), even when they bite
  // A short straight leg, with claws.
  const leg = (x, s, color) => {
    const pts = [[x, 14], [x - 4 + s * 3, 32]];
    stroke(c, INK, 9, pts); stroke(c, color, 5.5, pts);
    const [fx, fy] = pts[1];
    for (const d of [-4, 0, 4]) stroke(c, INK, 2, [[fx + d, fy], [fx + d - 3, fy + 3]]);
  };
  c.save();
  c.translate(-(pose.lunge || 0) * 6, 6);                // low to the ground
  if (pose.push > 0) c.rotate(Math.min(0.15, pose.push));
  leg(-8, step, dark);                                    // the far legs, behind the body
  leg(26, -step, dark);
  // The tail, which lifts before a smack.
  c.save(); c.translate(22, 6); c.rotate(-(pose.tail || 0) * 1.2);
  shape(c, skin, () => { c.moveTo(0, -12); c.quadraticCurveTo(24, -8, 46, 4); c.lineTo(47, 7); c.quadraticCurveTo(24, 9, 0, 12); c.closePath(); }, 3);
  for (let i = 0; i < 5; i++) poly(c, dark, [[3 + i * 8, -9 + i * 2.5], [6 + i * 8, -15 + i * 3.2], [9 + i * 8, -8 + i * 2.5]], 0);
  c.restore();
  // The lower jaw, under the head. It drops open to bite, showing the mouth.
  c.save(); c.translate(-22, 12); c.rotate(open * 0.5);
  if (open > 0.05) box(c, "#8a2e2e", -32, -6, 34, 8, 2, 0);
  shape(c, skin, () => { c.moveTo(2, -1); c.lineTo(-32, -1); c.quadraticCurveTo(-36, 1, -33, 4); c.lineTo(2, 6); c.closePath(); }, 3);
  for (let i = 0; i < 4; i++) poly(c, "#f4f0e0", [[-29 + i * 7, -1], [-27 + i * 7, -6], [-25 + i * 7, -1]], 1);
  c.restore();
  // The body and head: one long shape from the snout to the hips.
  shape(c, skin, () => {
    c.moveTo(-56, 9); c.quadraticCurveTo(-57, 3, -50, 3); c.lineTo(-30, 2);
    c.quadraticCurveTo(-26, -6, -20, -6); c.quadraticCurveTo(-14, -6, -10, -4);
    c.quadraticCurveTo(6, -15, 26, -6); c.quadraticCurveTo(32, 2, 26, 14);
    c.quadraticCurveTo(4, 22, -14, 18); c.quadraticCurveTo(-20, 15, -24, 12); c.lineTo(-56, 11); c.closePath();
  }, 3);
  shape(c, belly, () => { c.moveTo(-16, 16); c.quadraticCurveTo(4, 22, 24, 14); c.quadraticCurveTo(4, 16, -16, 13); c.closePath(); }, 0);
  c.globalAlpha = 0.3;                                    // scaly skin
  for (const [x, y] of [[-4, 2], [6, 6], [16, 2], [-12, 8], [12, 11], [0, 12], [-40, 6], [-32, 5]]) ball(c, dark, x, y, 3.5, 2.5, 0);
  c.globalAlpha = 1;
  // Two rows of bumpy scales down its back (metal plates on the armored one).
  for (let k = 0; k < 7; k++) {
    const t = 0.1 + k * 0.13, x = (1 - t) ** 2 * -10 + 2 * (1 - t) * t * 6 + t * t * 26, y = (1 - t) ** 2 * -4 + 2 * (1 - t) * t * -15 + t * t * -6;
    if (pose.armored) { ball(c, "#b8c0cc", x, y + 1, 4.5, 3.5, 2); ball(c, "#6b778c", x, y + 1, 1.2, 1.2, 0); }
    else { ball(c, dark, x, y + 1, 2.6, 2.2, 0); ball(c, dark, x + 1, y + 5, 2, 1.7, 0); }
  }
  // The mouth line and teeth sticking out of the upper jaw.
  stroke(c, INK, 2, [[-54, 10], [-24, 11]]);
  for (let i = 0; i < 5; i++) poly(c, "#f4f0e0", [[-52 + i * 6, 10], [-50 + i * 6, 15], [-48 + i * 6, 10]], 1);
  ball(c, dark, -52, 3, 1.8, 1.4, 0);                     // nostril
  ball(c, skin, -20, -6, 5.5, 5, 2.5);                    // the eye, on top of its head, with a slit
  ball(c, pose.eye, -20, -7, 3.4, 3.2, 1.5);
  box(c, INK, -20.7, -9.8, 1.4, 5.6, 0.7, 0);
  leg(-16, -step, skin);                                  // the near legs
  leg(18, step, skin);
  c.restore();
  if (pose.slow > 0) iceOver(c, 40, -22);
}

function drawCrocRobot(c, kind, r) {
  const tough = kind === "tough";
  shadow(c, 40);
  const big = 1.025 * 1.15;                                // 2.5% bigger, then 15% bigger
  c.save(); c.translate(0, -38 * (big - 1)); c.scale(big, big);     // feet stay on the ground
  drawCroc(c, { walk: r.punching ? 0 : r.walk, lunge: punchOf(r), armored: armoredNow(r), skin: tough ? "#4a5a30" : "#5b6b34", dark: tough ? "#2e381c" : "#3a4622",
    eye: "#d8c84a", push: r.push, slow: r.slow });
  c.restore();
}

// The Giant Croc: a huge robot crocodile. It lifts its tail before a smack or a spin, and opens its jaws before a bite.
function drawCrocBoss(c, b) {
  const a = b.attack, getting = a ? 1 - a.t / a.ready : 0, how = a && ATTACKS[a.kind];
  const tail = how && (how.does === "slam" || how.does === "ring") ? getting : 0;     // its mouth stays closed, even when it bites
  c.save();
  c.translate(-8, 10);
  if (how && how.does === "ring") c.rotate(Math.sin(b.age * 30) * 0.05 * getting);
  shadow(c, 100);
  c.scale(2.255, 2.255);                                  // 2.2, then 2.5% bigger
  drawCroc(c, { walk: b.walk, open: 0, tail, skin: b.angry ? "#4e4a26" : "#4a5a2a", dark: b.angry ? "#2e2a14" : "#2e3a1a",
    belly: "#bfb27a", eye: b.angry ? "#ff4040" : "#d8c84a" });
  c.restore();
}

// Jaws snapping shut over a shooter.
function drawChomp(c, t) {
  const shut = Math.min(1, t / 0.15), gap = 46 * (1 - shut);
  c.globalAlpha = 1 - Math.max(0, t - 0.3) / 0.2;
  for (const side of [-1, 1]) {
    c.save(); c.translate(0, side * (gap + 6));
    box(c, "#5b6b34", -50, side < 0 ? -26 : 0, 100, 26, 10);
    for (let i = 0; i < 7; i++) poly(c, "#ffffff", [[-42 + i * 13, 0], [-36 + i * 13, -side * 12], [-30 + i * 13, 0]], 2);
    c.restore();
  }
  c.globalAlpha = 1;
}
// A croc egg that wobbles, then a robot croc hatches out.
function drawCrocEgg(c, t) {
  c.rotate(Math.sin(t * (12 - t * 3)) * 0.15);
  ball(c, "#f0ecd8", 0, 18, 18, 23, 4);
  for (const [x, y] of [[-6, 8], [7, 18], [-4, 28]]) ball(c, "#6fa85a", x, y, 4, 3, 0);
}

// ---- The secret boss: W. D. Gaster ----

// Gaster, pixel by pixel, copied from the picture: # black, o white. A white edge goes around him, so his black robe shows on the dark.
const GASTER_PIXELS = [
  ".......######......",
  "......#oooooo##....",
  ".....##oooooooo#...",
  "....#o#ooooooooo#..",
  "....#o#ooooooooo#..",
  "...#oo#ooooo##oo#..",
  "...#o#ooooo####oo#.",
  "..#oo#ooo#o#####o#.",
  "..#oo##oo#o#####o#.",
  "..#ooo#o##o#####o#.",
  "..#o#o####o#####o#.",
  "..#o######oo###oo#.",
  "..#oo####oooo#ooo#.",
  "..#ooo##ooooo#ooo#.",
  "...#ooooooooo#ooo#.",
  "...#oo#oooooo##oo#.",
  "...#oo##ooooo##o#..",
  "....#oo##oo###oo#..",
  "....#ooo#####oo#...",
  ".....#ooo####oo#...",
  "....##oooo##oo#....",
  "...####oooooo###...",
  "...#############...",
  "..######ooooo####..",
  "..######ooooo####..",
  "..######ooooo#####.",
  "..######ooooo#####.",
  "..######ooooo#####.",
  ".#######oooo######.",
  ".########ooo######.",
  ".########ooo######.",
  ".########ooo######.",
  ".###oo####o########",
  "###o##o############",
  "##ooooo#######oo###",
  "##ooooo######oo#o##",
  "##ooooo######oo#o##",
  "###ooo#######oooo##",
  "##############oo###",
  "###################",
  "###################",
  "###################",
  "###################",
  "###################",
  ".#################.",
  "..################.",
  "...##############..",
  "........#######...."
];
const GASTER_PX = 3.8;                // how big one pixel is
// Turns rows of pixels into a small picture (made once), with a white edge around it.
const pixelPictures = new Map();
function pixelPicture(rows) {
  if (pixelPictures.has(rows)) return pixelPictures.get(rows);
  const w = rows[0].length, h = rows.length, s = document.createElement("canvas");
  pixelPictures.set(rows, s);
  s.width = w + 2; s.height = h + 2;
  const p = s.getContext("2d"), on = (x, y) => rows[y] && rows[y][x] && rows[y][x] !== ".";
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (on(x, y)) p.fillStyle = rows[y][x] === "#" ? "#000000" : "#ffffff";
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) p.fillStyle = "#ffffff";    // the white edge
    else continue;
    p.fillRect(x + 1, y + 1, 1, 1);
  }
  return s;
}
function drawGasterBoss(c, b) {
  const s = pixelPicture(GASTER_PIXELS), P = GASTER_PX, charge = b.shootTimer < 0.6 ? 1 - Math.max(0, b.shootTimer) / 0.6 : 0;
  const x0 = -s.width * P / 2, y0 = -s.height * P / 2 - 10;
  const glitchy = b.blink > 0 || (b.angry && Math.sin(b.age * 6.1) > 0.85);        // he flickers when he's angry
  c.imageSmoothingEnabled = false;
  if (glitchy) { c.globalAlpha = 0.35; c.drawImage(s, x0 - 10, y0, s.width * P, s.height * P); c.drawImage(s, x0 + 10, y0, s.width * P, s.height * P); c.globalAlpha = 1; }
  c.drawImage(s, x0, y0 + Math.sin(b.age * 1.3) * 3, s.width * P, s.height * P);
  c.imageSmoothingEnabled = true;
  // His eye lights up just before he attacks.
  const ex = x0 + 14.5 * P, ey = y0 + 9.5 * P;
  if (charge) { c.globalAlpha = charge * 0.6; c.fillStyle = "#ffffff"; c.beginPath(); c.arc(ex, ey, 10 + charge * 8, 0, 7); c.fill(); c.globalAlpha = 1; }
  if (charge) { c.fillStyle = b.angry ? "#ff3b4d" : "#ffffff"; c.fillRect(ex - P / 2, ey - P / 2, P, P); }
}

// The black and white robots of his void.
const VOID_PAINT = {
  basic: { metal: "#d8d8d8", dark: "#8a8a8a", eye: "#111111", glove: "#ffffff", armor: "#bdbdbd" },
  tough: { metal: "#4a4a4a", dark: "#262626", eye: "#ffffff", glove: "#d8d8d8", armor: "#9a9a9a" }
};
// They're glitched: they flicker and split into shifted copies, strips of them slide sideways,
// and pixels come loose. Like the Gl1TcH robots, but in black and white.
function drawVoidRobot(c, kind, r) {
  const t = r.walk + r.punchTimer * 3 + r.x * 2, paint = VOID_PAINT[kind];
  const split = Math.sin(t * 7.3) > 0.3, tear = Math.sin(t * 11.7 + 1) > 0.4;
  if (split) for (const [dx, metal] of [[-9, "#ffffff"], [9, "#555555"]]) {      // shifted copies
    c.save(); c.globalAlpha = 0.5; c.translate(dx, 0);
    drawRobot(c, kind, r, { ...paint, metal, dark: metal, armor: metal });
    c.restore();
  }
  drawRobot(c, kind, r, paint);
  if (tear) for (let i = 0; i < 2; i++) {                 // a strip of it slides sideways
    const y = -70 + ((Math.floor(t * 9) * 37 + i * 41) % 100), shift = (i ? -1 : 1) * 12;
    c.save(); c.beginPath(); c.rect(-50, y, 100, 10); c.clip(); c.translate(shift, 0);
    c.fillStyle = "#000000"; c.fillRect(-50 - shift, y, 100, 10);
    drawRobot(c, kind, r, paint);
    c.restore();
  }
  for (let i = 0; i < 5; i++) {                            // loose pixels floating around it
    c.fillStyle = i % 2 ? "#ffffff" : "#000000";
    c.fillRect(Math.sin(t * 3 + i * 2.1) * 34, -70 + (t * 20 + i * 19) % 95, 6, 6);
  }
  if (Math.floor(t * 8) % 7 === 0) { c.fillStyle = "rgba(255,255,255,0.7)"; c.fillRect(-36, -60 + (t * 50) % 80, 72, 3); }   // a scan line
}

// His attacks: little pixel blasters, white hands falling from above, and darkness.
function drawGasterBolt(c, age) {
  const p = 5, blink = Math.floor(age * 12) % 2;
  c.fillStyle = "#000000"; c.fillRect(-p * 2.5, -p * 2.5, p * 5, p * 5);
  c.fillStyle = blink ? "#ffffff" : "#cfcfcf";
  for (const [x, y] of [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [0, 0], [2, 0], [-1, 1], [1, 1], [-1, 2], [1, 2]]) c.fillRect((x - 0.5) * p, (y - 0.5) * p, p, p);
}
const HAND_PIXELS = ["..####..", ".#oooo#.", "#oooooo#", "#oo##oo#", "#oo##oo#", "#oooooo#", ".#oooo#.", "..####.."];
function drawGasterHand(c) {
  const p = 4;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = HAND_PIXELS[y][x];
    if (v === ".") continue;
    c.fillStyle = v === "#" ? "#000000" : "#ffffff";
    c.fillRect((x - 4) * p, (y - 4) * p, p, p);
  }
}
function drawVoided(c, time) {
  const p = 8;
  for (let y = -6; y < 5; y++) for (let x = -4; x < 4; x++) {
    const n = Math.sin(x * 12.9 + y * 78.2 + Math.floor(time * 12) * 3.1) * 4e4 % 1;
    if (Math.abs(n) < 0.25) continue;
    c.fillStyle = Math.abs(n) > 0.85 ? "rgba(255,255,255,0.8)" : "rgba(0,0,0,0.82)";
    c.fillRect(x * p, y * p, p, p);
  }
}

// A black orb with a white ring, thrown by Gaster.
function drawVoidOrb(c) {
  const p = 5;
  c.fillStyle = "#ffffff"; c.fillRect(-3 * p, -2 * p, 6 * p, 4 * p); c.fillRect(-2 * p, -3 * p, 4 * p, 6 * p);
  c.fillStyle = "#000000"; c.fillRect(-2 * p, -p, 4 * p, 2 * p); c.fillRect(-p, -2 * p, 2 * p, 4 * p);
}
// A hole in the floor that a void robot climbs out of.
function drawVoidHole(c, t) {
  const grow = 1 - Math.min(1, t / 2) * 0.6;
  c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(0, 30, 40 * grow + 4, 14 * grow + 4, 0, 0, 7); c.fill();
  c.fillStyle = "#000000"; c.beginPath(); c.ellipse(0, 30, 40 * grow, 14 * grow, 0, 0, 7); c.fill();
  for (let i = 0; i < 3; i++) { c.fillStyle = "#ffffff"; c.fillRect(Math.sin(t * 5 + i * 2) * 24 * grow - 3, 30 - ((t * 40 + i * 20) % 50), 6, 6); }
}

// A white pixel eye falling from above.
function drawGasterEye(c) {
  const p = 4, rows = [".####.", "#oooo#", "#o##o#", "#o##o#", "#oooo#", ".####."];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
    const v = rows[y][x];
    if (v === ".") continue;
    c.fillStyle = v === "#" ? "#000000" : "#ffffff";
    c.fillRect((x - 3) * p, (y - 3) * p, p, p);
  }
}

// A Gaster Blaster: a big pixel skull, copied from the picture, turned so its mouth points left.
const BLASTER_PIXELS = [
  "....................##....................",
  "...................#oo#...................",
  "...................#oo#...................",
  "...................#oo#...................",
  "..................#oooo#..................",
  "........##.......#oooooo#.......##........",
  ".......#oo#.....#oooooooo#.....#oo#.......",
  "......#oo#....##oooooooooo##....#oo#......",
  ".....#oo#...##oooooooooooooo##...#oo#.....",
  "....#oo#..##oooooooooooooooooo##..#oo#....",
  "...#ooo#.#oooooooooooooooooooooo#.#ooo#...",
  "...#oo#o#oooooooooooooooooooooooo#o#oo#...",
  "...#oo##oooooooooooo##oooooooooooo##oo#...",
  "..#ooooooooooooooooo##ooooooooooooooooo#..",
  "..#ooooooooooooooooo##ooooooooooooooooo#..",
  ".#oooooooooooooooooo##oooooooooooooooooo#.",
  ".#oooooooooooooooooo##oooooooooooooooooo#.",
  "#ooooooooooooooooooo##ooooooooooooooooooo#",
  "#ooooooo#ooooooooooo##ooooooooooo#ooooooo#",
  "#oooooo#oooooooooooo##oooooooooooo#oooooo#",
  "#ooooo##oooooooooooo##oooooooooooo##ooooo#",
  "#ooooo##oooooooooooo##oooooooooooo##ooooo#",
  ".#oooo#ooo###ooooooo##ooooooo###ooo#oooo#.",
  ".#oooo#oo#####oooooo##oooooo#####oo#oooo#.",
  "..#ooo#oo######ooooo##ooooo######oo#ooo#..",
  "...#oo##o###oo##oooo##oooo##oo###o##oo#...",
  "...#oo##o##oooo#oooo##oooo#oooo##o##oo#...",
  "...#oo##o##o##o#oooo##oooo#o##o##o##oo#...",
  "...#oo##oo#o##o#oooo##oooo#o##o#oo##oo#...",
  "....#o##oo#oo#o##ooo##ooo##o#oo#oo##o#....",
  "....#oo##o##ooo##ooo##ooo##ooo##o##oo#....",
  "....#oo##ooo#####ooo##ooo#####ooo##oo#....",
  "....#oo###ooooooooo####ooooooooo###oo#....",
  ".##..#o###ooooooooo####ooooooooo###o#..##.",
  "#oo#.#o###oooooooo######oooooooo###o#.#oo#",
  ".##o##oo##oooooooo######oooooooo##oo##o##.",
  "..#oo#oo##o#oooooo######oooooo#o##oo#oo#..",
  "..#oooooo#o#oooooo######oooooo#o#oooooo#..",
  "..#ooooooo###oooooo####oooooo###ooooooo#..",
  "...#oooooo###o#oooooooooooo#o###oooooo#...",
  "...#oooooo###o#oooooooooooo#o###oooooo#...",
  "....#ooooo###o#o#ooo##ooo#o#o###ooooo#....",
  ".....#ooooo##o####o####o####o##ooooo#.....",
  "......#oooo##o####o####o####o##oooo#......",
  ".......#oooo#o####o####o####o#oooo#.......",
  "........##oooo####o####o####oooo##........",
  "..........#ooo####o####o####ooo#..........",
  "...........#ooo############ooo#...........",
  "............#oo#o##oooo##o#oo#............",
  ".............#o#o##oooo##o#o#.............",
  ".............#o#o#oooooo#o#o#.............",
  "..............#oo#oooooo#oo#..............",
  "..............#oooooooooooo#..............",
  "...............#oooooooooo#...............",
  "...............#oooooooooo#...............",
  "................#oooooooo#................",
  ".................########................."
];
const BLASTER_PX = 2.4;
function drawBlasterSkull(c, grow = 1, firing = false) {
  const s = pixelPicture(BLASTER_PIXELS), w = s.width * BLASTER_PX * grow, h = s.height * BLASTER_PX * grow;
  c.save();
  c.translate(firing ? 22 + (Math.random() - 0.5) * 6 : 22, 0);   // it shakes while it fires
  c.rotate(Math.PI / 2);
  c.imageSmoothingEnabled = false;
  c.drawImage(s, -w / 2, -h / 2, w, h);
  c.restore();
}

// The prize for beating Gaster: a small Gaster Blaster on a stand, mouth to the right. It shakes while it fires.
SHOOTER_ART.gblaster = (c, s) => {
  stand(c, "#3a3a3a");
  const pic = pixelPicture(BLASTER_PIXELS), P = 1.15, w = pic.width * P, h = pic.height * P;
  c.save();
  c.translate(-2 + (s.firing > 0 ? (Math.random() - 0.5) * 4 : 0), -6);
  c.rotate(-Math.PI / 2);
  c.imageSmoothingEnabled = false;
  c.drawImage(pic, -w / 2, -h / 2, w, h);
  c.restore();
};
