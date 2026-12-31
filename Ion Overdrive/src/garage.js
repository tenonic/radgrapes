// Ion Overdrive: the garage and the car maker.
//  - The garage: pick one of three ready-made cars, or your own custom car, and its color.
//      Rocket: the highest top speed, but it turns wider.
//      Gecko:  grips the road: sharp turns, quick off the line and better on the grass, but a lower top speed.
//      Slider: the best at drifting: long, smooth slides that cost almost no speed.
//      Custom: the car you build in the car maker.
//  - The Car Shop (menu button, or B): 24 more cars to buy with the coins you win in races (src/coins.js).
//    Cars you buy show up in the Garage. Picking one in the shop also gives it its own paint (change it in the Garage).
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
// ---- The Car Shop's cars: name, what it's like, stats (speed, grip, drift: 1 to 5), price in coins, its own paint
//      and its look (src/car.js draws it). How it drives comes from its stats, like a custom car (superRide below),
//      except the first four, which have their own numbers. The last cars have upgrade bars: stats above 5,
//      up to Blizzard with 10 / 10 / 10. ----
const SHOP_CARS = {
  bolt:    { name: "Bolt", about: "Very fast, with a gold stripe", stats: [5, 3, 3], price: 150, color: 0x18b8e8,
             look: { body: "long", wing: "small", stripe: "gold", wheels: "chrome" },
             top: 52, accel: 16, turn: 1.6, grass: 17, driftMin: 14, driftTurn: 1.45, slide: 0.6, slideFollow: 2.4, driftLoss: 2.5 },
  viper:   { name: "Viper", about: "Fast and grippy", stats: [5, 4, 3], price: 300, color: 0x2fd14a,
             look: { body: "long", wing: "tall", stripe: "black", wheels: "chrome", len: 5.0, hgt: 0.48 },
             top: 53, accel: 17, turn: 1.85, grass: 18, driftMin: 14, driftTurn: 1.45, slide: 0.6, slideFollow: 2.4, driftLoss: 2.5 },
  phantom: { name: "Phantom", about: "A drift king with glowing wheels", stats: [4, 4, 5], price: 500, color: 0x6a3dff,
             look: { body: "classic", wing: "flat", stripe: "white", wheels: "glow" },
             top: 50, accel: 16, turn: 1.8, grass: 18, driftMin: 11, driftTurn: 1.9, slide: 0.9, slideFollow: 1.6, driftLoss: 0.8 },
  titan:   { name: "Titan", about: "The best at everything", stats: [5, 5, 5], price: 1000, color: 0xffc23a,
             look: { body: "wide", wing: "tall", stripe: "gold", wheels: "glow", len: 4.6, wid: 2.5 },
             top: 55, accel: 19, turn: 2.0, grass: 20, driftMin: 11, driftTurn: 1.9, slide: 0.85, slideFollow: 1.7, driftLoss: 0.8 },
  pixel:     { name: "Pixel", about: "Tiny and quick to turn", stats: [2, 4, 3], price: 100, color: 0xff7ab8,
               look: { body: "classic", wing: "none", stripe: "white", wheels: "black", len: 3.6, wid: 1.7, hgt: 0.8, wsize: 0.32 } },
  comet:     { name: "Comet", about: "Long tail, straight-line speed", stats: [4, 2, 3], price: 120, color: 0xff5a00,
               look: { body: "long", wing: "low", stripe: "white", wheels: "black", len: 5.3 } },
  ember:     { name: "Ember", about: "Warm-glowing wheels, easy drifts", stats: [3, 2, 4], price: 140, color: 0xd8261e,
               look: { body: "classic", wing: "small", stripe: "black", wheels: "glow" } },
  glacier:   { name: "Glacier", about: "Heavy and steady on the grass", stats: [2, 5, 2], price: 160, color: 0xbfe8ff,
               look: { body: "wide", wing: "none", stripe: "white", wheels: "chrome", hgt: 0.9 } },
  lynx:      { name: "Lynx", about: "Sharp turns, light body", stats: [3, 4, 3], price: 200, color: 0xc8a060,
               look: { body: "classic", wing: "low", stripe: "black", wheels: "chrome", len: 3.9 } },
  dragonfly: { name: "Dragonfly", about: "Thin and long, a big wing", stats: [4, 3, 3], price: 220, color: 0x00c8a0,
               look: { body: "long", wing: "tall", stripe: "none", wheels: "glow", wid: 1.75, len: 5.4 } },
  volt:      { name: "Volt", about: "Electric yellow, quick off the line", stats: [3, 4, 4], price: 260, color: 0xf4f020,
               look: { body: "classic", wing: "flat", stripe: "black", wheels: "glow" } },
  rebel:     { name: "Rebel", about: "Loud stripes, loves sliding", stats: [3, 3, 5], price: 280, color: 0x26282c,
               look: { body: "wide", wing: "small", stripe: "gold", wheels: "black", len: 4.3 } },
  tornado:   { name: "Tornado", about: "Giant wheels, sits up high", stats: [3, 5, 3], price: 350, color: 0x3a6a2a,
               look: { body: "wide", wing: "none", stripe: "none", wheels: "chrome", hgt: 1.0, wsize: 0.65, len: 4.4 } },
  zephyr:    { name: "Zephyr", about: "Smooth and calm, never spins", stats: [4, 4, 3], price: 380, color: 0xeeeeee,
               look: { body: "long", wing: "none", stripe: "black", wheels: "chrome", hgt: 0.45 } },
  falcon:    { name: "Falcon", about: "Swoops through corners", stats: [4, 3, 5], price: 420, color: 0x8a8f98,
               look: { body: "long", wing: "flat", stripe: "white", wheels: "black", len: 5.1 } },
  mamba:     { name: "Mamba", about: "Low, black and very fast", stats: [5, 3, 4], price: 480, color: 0x16181c,
               look: { body: "long", wing: "low", stripe: "gold", wheels: "chrome", hgt: 0.42, len: 5.5 } },
  cyclone:   { name: "Cyclone", about: "Spins round corners in a drift", stats: [4, 3, 5], price: 550, color: 0x4fb8ff,
               look: { body: "wide", wing: "tall", stripe: "white", wheels: "glow", len: 4.2 } },
  banshee:   { name: "Banshee", about: "Screams down the straights", stats: [6, 5, 5], price: 650, color: 0xb0f040,
               look: { body: "long", wing: "tall", stripe: "black", wheels: "glow", wid: 2.1 } },
  thunder:   { name: "Thunder", about: "Big, wide and grippy", stats: [5, 7, 5], price: 720, color: 0x1a3a8a,
               look: { body: "wide", wing: "flat", stripe: "gold", wheels: "chrome", wid: 2.6, hgt: 0.75 } },
  meteor:    { name: "Meteor", about: "Burns through every corner", stats: [7, 4, 7], price: 800, color: 0xff3a1a,
               look: { body: "long", wing: "small", stripe: "gold", wheels: "glow", len: 5.2, wsize: 0.46 } },
  shadow:    { name: "Shadow", about: "Dark, quiet and very grippy", stats: [7, 7, 5], price: 900, color: 0x2a1a3a,
               look: { body: "classic", wing: "low", stripe: "none", wheels: "glow", len: 4.5, hgt: 0.5 } },
  pulsar:    { name: "Pulsar", about: "Glows and drifts forever", stats: [6, 8, 8], price: 1200, color: 0xff4fd8,
               look: { body: "wide", wing: "small", stripe: "white", wheels: "glow", len: 4.4, hgt: 0.6 } },
  quasar:    { name: "Quasar", about: "Super fast, with long drifts", stats: [9, 7, 9], price: 1500, color: 0x8a4dff,
               look: { body: "long", wing: "tall", stripe: "gold", wheels: "glow", len: 5.6, hgt: 0.44, wsize: 0.48 } },
  blizzard:  { name: "Blizzard", about: "The ultimate car, white and gold", stats: [10, 10, 10], price: 2000, color: 0xf8fbff,
               look: { body: "wide", wing: "tall", stripe: "gold", wheels: "chrome", len: 4.8, wid: 2.25, hgt: 0.55, wsize: 0.5 } },   // (10% thinner, Misha's ask)
};
for (const [k, c] of Object.entries(SHOP_CARS)) CARS[k] = c.top && c.slide ? c : { ...superRide(c.stats), ...c };
// ---- The bosses' cars (src/boss.js): not in the shop. Beat a boss and its car is yours, in the Garage. ----
const BOSS_CARS = {
  scrapper:     { name: "Scrapper", about: "Rusty's car: tough and loud", stats: [6, 6, 5], color: 0xb5652b,
                  look: { body: "wide", wing: "flat", stripe: "black", wheels: "black", hgt: 0.8, len: 4.2 } },
  jetstream:    { name: "Jetstream", about: "Jade's car: long and low, like a jet", stats: [7, 6, 6], color: 0x00d0ff,
                  look: { body: "long", wing: "tall", stripe: "white", wheels: "glow", len: 5.4, hgt: 0.42 } },
  stormbreaker: { name: "Stormbreaker", about: "Thor-Max's car: wide and grippy", stats: [7, 8, 6], color: 0x2030a0,
                  look: { body: "wide", wing: "tall", stripe: "gold", wheels: "chrome", wid: 2.6, hgt: 0.6 } },
  venom:        { name: "Venom", about: "Viper Queen's car: drifts forever", stats: [8, 7, 8], color: 0x7aff1a,
                  look: { body: "long", wing: "low", stripe: "black", wheels: "glow", len: 5.5, hgt: 0.4 } },
  magma:        { name: "Magma", about: "Inferno's car: hot and very fast", stats: [9, 8, 8], color: 0xff3a00,
                  look: { body: "classic", wing: "tall", stripe: "gold", wheels: "glow", len: 4.6, hgt: 0.5 } },
  supernova:    { name: "Supernova", about: "Nova's car: the fastest boss car", stats: [10, 10, 10], color: 0xb84dff,
                  look: { body: "long", wing: "tall", stripe: "white", wheels: "glow", len: 5.6, wid: 2.1, hgt: 0.44, wsize: 0.5 } },
};
for (const [k, c] of Object.entries(BOSS_CARS)) CARS[k] = { ...superRide(c.stats), ...c, boss: true };
const hasCar = (k) => CARS[k].boss ? ownedCars.includes(k) : !CARS[k].price || ownedCars.includes(k);   // (the first three cars are free)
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
// How a shop car drives: like a custom car up to 5, and each upgrade bar above 5 adds a bit more
// (gently, so even a 10 / 10 / 10 car stays easy to control on the tracks and stunts).
function superRide(p) {
  const r = customRide(p.map((v) => Math.min(5, v))), [s, g, d] = p.map((v) => Math.max(0, v - 5));
  r.top += 1.6 * s; r.accel += 1 * g + 0.4 * s; r.turn += 0.1 * g; r.grass += 1.2 * g;
  r.driftMin -= 0.4 * d; r.driftTurn += 0.07 * d; r.slide += 0.05 * d; r.slideFollow = Math.max(1.2, r.slideFollow - 0.06 * d); r.driftLoss = Math.max(0.3, r.driftLoss - 0.14 * d);
  return r;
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
if (!(myCar in CARS && hasCar(myCar)) && myCar !== "custom") myCar = "slider";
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
// A car with upgrade bars (a stat above 5) shows 10 bars: the ones past 5 glow in cyan.
function bars10(n) { return "▮".repeat(Math.min(5, n)) + "<u>" + "▮".repeat(Math.max(0, n - 5)) + "</u><em>" + "▮".repeat(10 - Math.max(5, n)) + "</em>"; }
function statBars(st) {
  const b = st.some((v) => v > 5) ? bars10 : bars;
  return `<span class="bars${b === bars10 ? " up" : ""}">Speed ${b(st[0])}<br>Grip&nbsp; ${b(st[1])}<br>Drift ${b(st[2])}</span>`;
}
function garageButton() {                                  // (the button at the top of the menu)
  return `<button class="garage-btn" data-act="garage"><b><i class="dot" style="background:${hex(myColor)}"></i>` +
    `Garage: ${myCarName()}</b><span>Car and color (G)</span></button>`;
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
  menuEl.innerHTML = "<h2>Garage</h2><div class='car-grid'>" + Object.entries(CARS).filter(([k]) => hasCar(k)).map(([k, c]) =>
    `<button data-car="${k}" class="${k === myCar ? "on" : ""}"><b>${c.name}</b><span>${c.about}</span>${statBars(c.stats)}</button>`).join("") +
    `<button data-car="custom" class="${myCar === "custom" ? "on" : ""}"><b>Custom</b><span>The car you make yourself</span>${statBars(custom.points)}</button>` +
    "</div>" + paintRow() +
    `<div class="btn-row"><button class="small" data-act="maker"><b>Car maker</b></button><button class="small" data-act="shop"><b>Car Shop</b></button><button class="small" data-act="done"><b>Done</b></button></div>` +
    `<p>Click a car and a color &nbsp;·&nbsp; E: car maker &nbsp;·&nbsp; B: Car Shop &nbsp;·&nbsp; Esc: back</p>`;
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
// ---- The Car Shop screen (inside the menu): every car with a price. Click one to see it on the right,
//      then buy it with your coins, or drive it if it's already yours. ----
let shopPick = null;                                       // (the car you're looking at in the shop)
function showShop() {
  inGarage = true; screen = "shop";
  menuEl.classList.add("garage", "shop"); document.body.classList.add("in-garage");
  if (!shopPick) shopPick = Object.keys(SHOP_CARS).find((k) => !hasCar(k)) || "bolt";
  const c = CARS[shopPick], own = hasCar(shopPick);
  restyleCar(player, shopPick, own && myCar === shopPick ? myColor : c.color);   // (shows the car you clicked)
  const act = myCar === shopPick ? `<button class="small" disabled><b>Driving it</b></button>`
    : own ? `<button class="small buy" data-use="${shopPick}"><b>Drive it</b></button>`
    : `<button class="small buy" data-buy="${shopPick}"${coins < c.price ? " disabled" : ""}><b>Buy for ${coinPic(20)} ${c.price}</b></button>`;
  menuEl.innerHTML = `<h2>Car Shop</h2><p class="have">You have <span class="price">${coinPic(22)} ${coins}</span> coins. Win races to earn more!</p>` +
    "<div class='shop-grid'>" + Object.entries(SHOP_CARS).map(([k, s]) =>
      `<button data-shopcar="${k}" class="${k === shopPick ? "on" : ""}${hasCar(k) ? " owned" : ""}"><i class="dot" style="background:${hex(s.color)}"></i><b>${s.name}</b>` +
      `<span class="price">${hasCar(k) ? "Yours!" : coinPic(15) + " " + s.price}</span></button>`).join("") + "</div>" +
    `<div class="shop-info"><b>${c.name}</b> &nbsp;${c.about}${statBars(c.stats)}</div>` +
    `<div class="btn-row">${act}<button class="small" data-act="garage"><b>Garage</b></button><button class="small" data-act="done"><b>Done</b></button></div>`;
}
function leaveShop() { menuEl.classList.remove("shop"); applyRide(); }   // (back to your own car on the right)
function redraw() { if (screen === "maker") showMaker(); else if (screen === "shop") showShop(); else showGarage(); }
function closeGarage() { if (screen === "shop") leaveShop(); inGarage = false; screen = ""; menuEl.classList.remove("garage"); document.body.classList.remove("in-garage"); showMenu(); }
function changed() { saveChoice(); applyRide(); redraw(); }

if (menuEl) {
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const d = b.dataset;
    if (d.act === "garage") { if (screen === "shop") leaveShop(); showGarage(); }
    else if (d.act === "shop") showShop();
    else if (d.shopcar) { shopPick = d.shopcar; showShop(); }
    else if (d.buy) {
      const k = d.buy;
      if (coins >= CARS[k].price && !hasCar(k)) {
        coins -= CARS[k].price; ownedCars.push(k); saveCoins(); badgeEvent("buy");
        myCar = k; myColor = CARS[k].color; saveChoice(); ride = myRide(); showShop();
        toastStunt("New car: " + CARS[k].name + "!");
      }
    }
    else if (d.use) { myCar = d.use; myColor = CARS[d.use].color; saveChoice(); ride = myRide(); showShop(); }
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
    if (!menuOpen || hosting || inTrackMaker || e.target.tagName === "INPUT") return;
    if (e.code === "KeyG" && !inGarage) showGarage();
    else if (e.code === "KeyB" && screen !== "shop" && screen !== "maker" && screen !== "account" && !levelsOpen && !(typeof cupsOpen !== "undefined" && cupsOpen)) showShop();
    else if (e.key === "Escape" && screen === "shop") closeGarage();
    else if (e.code === "KeyE" && screen === "garage") { myCar = "custom"; screen = "maker"; changed(); }
    else if (e.key === "Escape" && screen === "maker") showGarage();
    else if (e.key === "Escape" && inGarage) closeGarage();
  });
  showMenu();                                              // (again, now with the garage button)
}
