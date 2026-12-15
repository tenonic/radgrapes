// How every character looks. Each one is drawn with simple shapes around (0, 0), the
// middle of its square, where a square is 100 wide. Shooters face right, robots face left.

const INK = "#131a2b";      // the dark outline around everything

function shape(c, fill, path, line = 4) {
  c.beginPath();
  path();
  c.fillStyle = fill;
  c.fill();
  if (line) { c.strokeStyle = INK; c.lineWidth = line; c.lineJoin = "round"; c.stroke(); }
}
const box = (c, fill, x, y, w, h, r = 4, line = 4) => shape(c, fill, () => c.roundRect(x, y, w, h, r), line);
const ball = (c, fill, x, y, rx, ry = rx, line = 4) => shape(c, fill, () => c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), line);

function stroke(c, color, width, points) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = "round"; c.lineJoin = "round";
  c.stroke();
}

function shadow(c, width) {
  c.fillStyle = "rgba(5,10,25,0.35)";
  c.beginPath();
  c.ellipse(0, 41, width, 8, 0, 0, Math.PI * 2);
  c.fill();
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

function drawRobot(c, kind, r) {
  const step = r.punching ? 0 : Math.sin(r.walk * 5);
  const punch = r.punching ? Math.max(0, 1 - r.punchTimer / 0.25) + Math.max(0, 1 - (r.def.punchEvery - r.punchTimer) / 0.2) : 0;
  const armored = r.def.armor && r.health > r.def.health - r.def.armor;
  const metal = kind === "tough" ? "#8a6f63" : "#93a0ab";
  const dark = kind === "tough" ? "#5e4a42" : "#626e7a";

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
  ball(c, "#ff4040", -16 + Math.sin(r.walk * 2) * 3, -44, 4.5, 4.5, 0);
  for (let i = 0; i < 4; i++) c.fillRect(-18 + i * 7, -35, 4, 3);
  stroke(c, INK, 3, [[10, -58], [14, -70]]);
  ball(c, "#ff4040", 14, -72, 4, 4, 3);

  if (armored) {                                          // riveted plates and a helmet
    box(c, "#c3ccd9", -31, -20, 58, 35, 5);
    for (const [x, y] of [[-25, -14], [21, -14], [-25, 9], [21, 9]]) ball(c, "#6b778c", x, y, 2.6, 2.6, 0);
    stroke(c, "#8e9bb0", 4, [[-18, -8], [14, 5]]);
    shape(c, "#c3ccd9", () => { c.moveTo(-31, -50); c.quadraticCurveTo(-28, -71, -2, -71); c.quadraticCurveTo(24, -71, 26, -50); c.closePath(); });
    box(c, "#e0b83c", -8, -77, 12, 22, 3, 3);
  }
  const ax = -28 - punch * 24;                            // front arm, which punches
  box(c, metal, ax, -14, 38 + punch * 16, 12, 5);
  box(c, "#d9534f", ax - 10, -18, 18, 20, 6);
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
