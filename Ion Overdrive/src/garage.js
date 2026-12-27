// Ion Overdrive: the garage. Pick your car and its color before a race.
//  - Three cars that drive differently:
//      Rocket: the highest top speed, but it turns wider.
//      Gecko:  grips the road: sharp turns, quick off the line and better on the grass, but a lower top speed.
//      Slider: the best at drifting: long, smooth slides that cost almost no speed.
//  - Six colors (not red, yellow or green, which the AI cars use).
//  - Open it from the menu (or press G there). Your choice is saved in the browser, so it stays after a refresh.
//  - Online, each player sees the car and color the other one picked (src/online.js).
// Uses menuEl, showMenu, inGarage from src/tracks.js. The cars themselves are drawn by makeCar in src/car.js.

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

// Your choice, saved in the browser.
function loadChoice(key, ok, fallback) {
  try { const v = localStorage.getItem(key); return ok(v) ? v : fallback; } catch (e) { return fallback; }
}
let myCar = loadChoice("ionOverdriveCar", (v) => v in CARS, "slider");
let myPaint = +loadChoice("ionOverdrivePaint", (v) => v !== null && PAINTS[+v], "0");
function saveChoice() {
  try { localStorage.setItem("ionOverdriveCar", myCar); localStorage.setItem("ionOverdrivePaint", String(myPaint)); } catch (e) {}
}
const hex = (c) => "#" + c.toString(16).padStart(6, "0");

// ---- The garage screen (inside the menu) ----
function bars(n) { return "▮".repeat(n) + "<em>" + "▮".repeat(5 - n) + "</em>"; }
function garageButton() {                                  // (the button at the top of the menu)
  return `<button class="garage-btn" data-act="garage"><b><i class="dot" style="background:${hex(PAINTS[myPaint].color)}"></i>` +
    `Garage: ${CARS[myCar].name}</b><span>Change your car and color (G)</span></button>`;
}
function showGarage() {
  inGarage = true;
  menuEl.classList.add("garage");                         // (moves the garage up, so you can see your car below it)
  menuEl.innerHTML = "<h2>Garage</h2><div class='car-row'>" + Object.entries(CARS).map(([k, c]) =>
    `<button data-car="${k}" class="${k === myCar ? "on" : ""}"><b>${c.name}</b><span>${c.about}</span>` +
    `<span class="bars">Speed ${bars(c.stats[0])}<br>Grip&nbsp; ${bars(c.stats[1])}<br>Drift ${bars(c.stats[2])}</span></button>`).join("") +
    "</div><div class='swatches'>" + PAINTS.map((p, i) =>
      `<button data-paint="${i}" title="${p.name}" class="${i === myPaint ? "on" : ""}" style="background:${hex(p.color)}"></button>`).join("") +
    `</div><button class="done" data-act="done"><b>Done</b></button><p>Click a car and a color &nbsp;·&nbsp; Esc: back</p>`;
}
function closeGarage() { inGarage = false; menuEl.classList.remove("garage"); showMenu(); }

if (menuEl) {
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "garage") showGarage();
    else if (b.dataset.act === "done") closeGarage();
    else if (b.dataset.car) { myCar = b.dataset.car; saveChoice(); applyRide(); showGarage(); }
    else if (b.dataset.paint) { myPaint = +b.dataset.paint; saveChoice(); applyRide(); showGarage(); }
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || hosting || e.target.tagName === "INPUT") return;
    if (e.code === "KeyG" && !inGarage) showGarage();
    else if (e.key === "Escape" && inGarage) closeGarage();
  });
  showMenu();                                              // (again, now with the garage button)
}
