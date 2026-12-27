// Ion Overdrive: the garage and the car maker.
//  - The garage: pick one of three ready-made cars, or your own custom car, and its color.
//      Rocket: the highest top speed, but it turns wider.
//      Gecko:  grips the road: sharp turns, quick off the line and better on the grass, but a lower top speed.
//      Slider: the best at drifting: long, smooth slides that cost almost no speed.
//      Custom: the car you build in the car maker.
//  - Colors: six ready-made ones, or pick any color you like.
//  - The car maker: choose your car's body, wing, stripe and wheels, shape the body (length, width, height)
//    and the wheel size with sliders, and share 10 points between
//    speed, grip and drift (each 1 to 5). Your car spins on the right while you build it.
//  - Open the garage from the menu (or press G there), and the car maker from the garage (or press E).
//    Everything is saved in the browser, so it stays after a refresh.
//  - Online, each player sees the car and color the other one picked (src/online.js).
// Uses menuEl, showMenu, inGarage, hosting from src/tracks.js. The cars are drawn by makeCar in src/car.js.

const CARS = {
  rocket: { name: "Rocket", about: "Fastest, but turns wider", stats: [5, 2, 2],
            top: 50, accel: 14, turn: 1.4, grass: 16, driftMin: 15, driftTurn: 1.35, slide: 0.55, slideFollow: 2.5, driftLoss: 3 },
  gecko:  { name: "Gecko", about: "Grips the road: sharp turns", stats: [3, 5, 2],
            top: 43, accel: 17, turn: 2.0, grass: 19, driftMin: 15, driftTurn: 1.25, slide: 0.45, slideFollow: 3, driftLoss: 3 },
  slider: { name: "Slider", about: "The best at drifting", stats: [3, 3, 5],
            top: 45, accel: 14, turn: 1.6, grass: 16, driftMin: 12, driftTurn: 1.8, slide: 0.85, slideFollow: 1.8, driftLoss: 1 },
};
//  top: top speed (m/s)  ·  accel: speeding up (m/s each second)  ·  turn: how fast it turns  ·  grass: top speed on the grass
//  driftMin: speed you need to start a drift  ·  driftTurn: how much sharper it turns in a drift
//  slide: how far it can slide sideways  ·  slideFollow: how slowly it comes out of the slide (lower = longer slide)
//  driftLoss: speed lost each second while drifting
const PAINTS = [
  { name: "Ion Blue", color: 0x18b8e8 }, { name: "Neon Pink", color: 0xff4fd8 }, { name: "Orange", color: 0xff5a00 },
  { name: "Purple", color: 0x8a4dff }, { name: "White", color: 0xeeeeee }, { name: "Black", color: 0x26282c },
];

// ---- The car maker's parts. A car's look is { body, wing, stripe, wheels } (src/car.js draws it). ----
const MAKER = {
  body:   [["classic", "Classic"], ["long", "Long and low"], ["wide", "Wide"]],
  wing:   [["none", "None"], ["small", "Small"], ["low", "Low"], ["flat", "Flat"], ["tall", "Tall"]],
  stripe: [["none", "None"], ["white", "White"], ["black", "Black"], ["gold", "Gold"]],
  wheels: [["black", "Black"], ["chrome", "Chrome"], ["glow", "Glowing"]],
};
const BODIES = {                                           // the ready-made bodies: length, width, height (m), and a pointy front or not
  classic: { len: 4.2, wid: 2.0, hgt: 0.6 },
  long:    { len: 4.8, wid: 1.9, hgt: 0.5, splitter: true },
  wide:    { len: 4.0, wid: 2.3, hgt: 0.7 },
};
// The car maker can also change the size of the body and the wheels (within these limits).
const SIZES = { len: [3.6, 5.6], wid: [1.7, 2.7], hgt: [0.4, 1.0], wsize: [0.3, 0.65] };
const POINTS = 10;                                         // points to share between speed, grip and drift
// How a custom car drives, from its points (1 to 5 each). 3 points is about the middle of the ready-made cars.
function customRide(p) {
  const [s, g, d] = p;
  return { name: "Custom", top: 40 + 2 * s, accel: 12 + g, turn: 1.2 + 0.16 * g, grass: 14 + g,
           driftMin: 16 - 0.8 * d, driftTurn: 1.15 + 0.13 * d, slide: 0.35 + 0.1 * d, slideFollow: 3.4 - 0.32 * d, driftLoss: 4 - 0.6 * d };
}
// The sliders: the size of your car's body and wheels (limits in SIZES, src/car.js).
const SLIDERS = [["len", "Length", " m"], ["wid", "Width", " m"], ["hgt", "Height", " m"], ["wsize", "Wheels", " m"]];
// Make sure a look (maybe from another computer, or an old save) only has parts and sizes that exist.
function cleanLook(l) {
  l = l && typeof l === "object" ? l : {};
  const out = {};
  for (const k in MAKER) out[k] = MAKER[k].some(([v]) => v === l[k]) ? l[k] : MAKER[k][0][0];
  const base = BODIES[out.body];
  for (const [k] of SLIDERS) {
    const [lo, hi] = SIZES[k], v = +l[k], d = k === "wsize" ? 0.42 : base[k];
    out[k] = v >= lo && v <= hi ? Math.round(v * 100) / 100 : d;
  }
  return out;
}
function cleanPoints(p) {
  if (!Array.isArray(p) || p.length !== 3 || p.some((v) => !(v >= 1 && v <= 5)) || p.reduce((a, b) => a + b, 0) > POINTS) return [3, 3, 4];
  return p.map(Math.round);
}

// ---- Your choice, saved in the browser ----
function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
let myCar = load("ionOverdriveCar");
if (!(myCar in CARS) && myCar !== "custom") myCar = "slider";
let myColor = parseInt(load("ionOverdriveColor"));
if (!(myColor >= 0 && myColor <= 0xffffff)) {             // (older saves kept a number from the color list)
  const old = PAINTS[+load("ionOverdrivePaint")];
  myColor = old ? old.color : PAINTS[0].color;
}
let custom = (() => { try { return JSON.parse(load("ionOverdriveCustom")); } catch (e) { return null; } })() || {};
custom = { ...cleanLook(custom.look || { body: "classic", wing: "tall", stripe: "white", wheels: "chrome" }), points: cleanPoints(custom.points) };
function saveChoice() {
  try {
    localStorage.setItem("ionOverdriveCar", myCar);
    localStorage.setItem("ionOverdriveColor", String(myColor));
    localStorage.setItem("ionOverdriveCustom", JSON.stringify({ look: cleanLook(custom), points: custom.points }));
  } catch (e) {}
}
function myRide() { return myCar === "custom" ? customRide(custom.points) : CARS[myCar]; }
function myLook() { return myCar === "custom" ? cleanLook(custom) : myCar; }   // (a ready-made car's look is just its name)
function myCarName() { return myCar === "custom" ? "Custom" : CARS[myCar].name; }
const hex = (c) => "#" + c.toString(16).padStart(6, "0");

// ---- The garage screen (inside the menu) ----
function bars(n) { return "▮".repeat(n) + "<em>" + "▮".repeat(5 - n) + "</em>"; }
function statBars(st) { return `<span class="bars">Speed ${bars(st[0])}<br>Grip&nbsp; ${bars(st[1])}<br>Drift ${bars(st[2])}</span>`; }
function garageButton() {                                  // (the button at the top of the menu)
  return `<button class="garage-btn" data-act="garage"><b><i class="dot" style="background:${hex(myColor)}"></i>` +
    `Garage: ${myCarName()}</b><span>Change your car and color, or make your own (G)</span></button>`;
}
function paintRow() {
  return "<div class='swatches'>" + PAINTS.map((p) =>
    `<button data-color="${p.color}" title="${p.name}" class="${p.color === myColor ? "on" : ""}" style="background:${hex(p.color)}"></button>`).join("") +
    `<input type="color" class="colorpick${PAINTS.some((p) => p.color === myColor) ? "" : " on"}" value="${hex(myColor)}" title="Any color"></div>`;
}
let screen = "";                                           // "garage" or "maker" (while one is open)
function showGarage() {
  inGarage = true; screen = "garage";
  menuEl.classList.add("garage");                         // (moves the garage to the left, so you can see your car on the right)
  document.body.classList.add("in-garage");               // (hides the race box and the map meanwhile)
  menuEl.innerHTML = "<h2>Garage</h2><div class='car-grid'>" + Object.entries(CARS).map(([k, c]) =>
    `<button data-car="${k}" class="${k === myCar ? "on" : ""}"><b>${c.name}</b><span>${c.about}</span>${statBars(c.stats)}</button>`).join("") +
    `<button data-car="custom" class="${myCar === "custom" ? "on" : ""}"><b>Custom</b><span>The car you make yourself</span>${statBars(custom.points)}</button>` +
    "</div>" + paintRow() +
    `<div class="btn-row"><button class="small" data-act="maker"><b>Car maker</b></button><button class="small" data-act="done"><b>Done</b></button></div>` +
    `<p>Click a car and a color &nbsp;·&nbsp; E: car maker &nbsp;·&nbsp; Esc: back</p>`;
}
function showMaker() {
  inGarage = true; screen = "maker";
  menuEl.classList.add("garage"); document.body.classList.add("in-garage");
  const left = POINTS - custom.points.reduce((a, b) => a + b, 0);
  const row = ([part, opts]) =>
    `<div class="opt-row"><label>${part[0].toUpperCase() + part.slice(1)}</label>` + opts.map(([v, label]) =>
      `<button class="opt${custom[part] === v ? " on" : ""}" data-part="${part}" data-val="${v}">${label}</button>`).join("") + "</div>";
  const parts = Object.entries(MAKER);
  menuEl.innerHTML = "<h2>Car maker</h2>" + row(parts[0]) +
    "<div class='sliders'>" + SLIDERS.map(([k, name, unit]) =>
      `<label>${name} <b id="v-${k}">${custom[k].toFixed(2)}${unit}</b><input type="range" class="size" data-size="${k}" min="${SIZES[k][0]}" max="${SIZES[k][1]}" step="0.05" value="${custom[k]}"></label>`).join("") +
    "</div>" + parts.slice(1).map(row).join("") +
    "<div class='stats'>" + ["Speed", "Grip", "Drift"].map((name, i) =>
      `<div class="opt-row"><label>${name}</label><button class="opt pm" data-stat="${i}" data-d="-1">−</button>` +
      `<span class="bars big">${bars(custom.points[i])}</span><button class="opt pm" data-stat="${i}" data-d="1">+</button></div>`).join("") +
    `<div class="left">Points left: <b>${left}</b></div></div>` + paintRow() +
    `<div class="btn-row"><button class="small" data-act="garage"><b>Back</b></button><button class="small" data-act="done"><b>Done</b></button></div>`;
}
function redraw() { if (screen === "maker") showMaker(); else showGarage(); }
function closeGarage() { inGarage = false; screen = ""; menuEl.classList.remove("garage"); document.body.classList.remove("in-garage"); showMenu(); }
function changed() { saveChoice(); applyRide(); redraw(); }

if (menuEl) {
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.act === "garage") showGarage();
    else if (d.act === "maker") { myCar = "custom"; screen = "maker"; changed(); }
    else if (d.act === "done") closeGarage();
    else if (d.car) { myCar = d.car; changed(); }
    else if (d.color) { myColor = +d.color; changed(); }
    else if (d.part) {
      custom[d.part] = d.val; myCar = "custom";
      if (d.part === "body") Object.assign(custom, { len: BODIES[d.val].len, wid: BODIES[d.val].wid, hgt: BODIES[d.val].hgt });   // (a new body starts at its own size)
      changed();
    }
    else if (d.stat) {
      const p = custom.points, i = +d.stat, left = POINTS - p.reduce((a, c) => a + c, 0);
      const v = p[i] + +d.d;
      if (v >= 1 && v <= 5 && (+d.d < 0 || left > 0)) { p[i] = v; myCar = "custom"; changed(); }
    }
  });
  menuEl.addEventListener("input", (e) => {
    const t = e.target;
    if (t.classList.contains("colorpick")) { myColor = parseInt(t.value.slice(1), 16); saveChoice(); applyRide(); }   // (the "any color" picker)
    else if (t.classList.contains("size")) {               // (a size slider: the car changes while you drag)
      const k = t.dataset.size;
      custom[k] = +t.value; myCar = "custom";
      document.getElementById("v-" + k).textContent = custom[k].toFixed(2) + " m";
      saveChoice(); applyRide();
    }
  });
  menuEl.addEventListener("change", (e) => { if (e.target.classList.contains("colorpick")) redraw(); });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || hosting || e.target.tagName === "INPUT") return;
    if (e.code === "KeyG" && !inGarage) showGarage();
    else if (e.code === "KeyE" && screen === "garage") { myCar = "custom"; screen = "maker"; changed(); }
    else if (e.key === "Escape" && screen === "maker") showGarage();
    else if (e.key === "Escape" && inGarage) closeGarage();
  });
  showMenu();                                              // (again, now with the garage button)
}
