// Ion Overdrive: the championship. Race a cup of 4 tracks in a row against the 3 AI cars and earn points.
//  - Points for each race: 1st 10, 2nd 6, 3rd 3, 4th 1 (given when you finish; cars still racing are ranked by how far they got).
//  - After each race the result shows the standings. Enter: the next race. T: back to the menu (the cup is kept,
//    and the menu offers to continue it).
//  - After the 4th race: a trophy for your overall place (gold, silver or bronze). Your best trophy in each cup is saved.
//  - No online races in a cup. Difficulty and power-ups work as usual.
// Saved in localStorage: ionOverdriveCup (the cup in progress) and ionOverdriveTrophies (best place in each cup).
// Uses params, menuEl, showMenu, levelsOpen, hosting, inGarage, inTrackMaker, TRACKS, TRACK_NUM from src/tracks.js.
// The race hooks (cupFinish, cupKeys) are called from src/race.js.

const CUPS = [
  { key: "rookie", name: "Rookie Cup", about: "Easy tracks to start with.", tracks: [1, 5, 6, 7] },
  { key: "pro", name: "Pro Cup", about: "Faster tracks and trickier bends.", tracks: [2, 10, 12, 13] },
  { key: "master", name: "Master Cup", about: "The hardest tracks. Good luck!", tracks: [16, 17, 18, 19] },
];
const CUP_POINTS = [10, 6, 3, 1];
const TROPHY = ["", "Gold", "Silver", "Bronze"];
const TROPHY_COLOR = ["", "#ffd23a", "#d8e0ea", "#e09a5a"];
let cupsOpen = false;                                      // (true while the championship list is showing)

function loadJSON(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
function saveJSON(key, v) { try { v ? localStorage.setItem(key, JSON.stringify(v)) : localStorage.removeItem(key); } catch (e) {} }
// The cup in progress: { cup: index, race: 0..3 (the next race to drive), points: [you, red, yellow, green] }.
let cupState = (() => {
  const s = loadJSON("ionOverdriveCup");
  return s && CUPS[s.cup] && s.race >= 0 && s.race < 4 && Array.isArray(s.points) && s.points.length === 4 ? s : null;
})();
const trophies = loadJSON("ionOverdriveTrophies") || {};
// This race is part of the cup (it was started from the championship and it is the cup's next track).
const CUP_RACE = params.has("cup") && cupState && !ONLINE && CUPS[cupState.cup].tracks[cupState.race] === TRACK_NUM ? cupState : null;

function startCup(i) { cupState = { cup: i, race: 0, points: [0, 0, 0, 0] }; saveJSON("ionOverdriveCup", cupState); goCupRace(); }
function goCupRace() { location.search = "?track=" + CUPS[cupState.cup].tracks[cupState.race] + "&cup&go"; }

// The menu: a "Championship" button, and the list of cups.
function cupButton() {
  return `<button class="cup-btn" data-act="cups"><b>Championship</b><span>` +
    (cupState ? `Continue the ${CUPS[cupState.cup].name}: race ${cupState.race + 1} of 4 (C)` : "Race 4 tracks in a row and win a trophy (C)") + "</span></button>";
}
function trophyText(c) {
  const t = trophies[c.key];
  return t ? `<i style="color:${TROPHY_COLOR[t]}">★ ${TROPHY[t]} trophy</i>` : "<i>No trophy yet</i>";
}
function showCups() {
  menuEl.innerHTML = "<h2>Championship</h2>" +
    (cupState ? `<button class="cup-btn" data-act="cupgo"><b>Continue the ${CUPS[cupState.cup].name}</b>` +
      `<span>Race ${cupState.race + 1} of 4: ${TRACKS[CUPS[cupState.cup].tracks[cupState.race] - 1].name} &nbsp;·&nbsp; you have ${cupState.points[0]} points (Enter)</span></button>` : "") +
    CUPS.map((c, i) => `<button data-cup="${i}"><b>${i + 1}. ${c.name}</b><span>${c.tracks.map((n) => TRACKS[n - 1].name).join(", ")}` +
      `<br>${c.about} &nbsp;·&nbsp; ${trophyText(c)}</span></button>`).join("") +
    `<div class="online-row"><button data-act="back"><b>Back</b><span>Esc</span></button></div>` +
    `<p>Points: 1st 10, 2nd 6, 3rd 3, 4th 1. ${cupState ? "Starting a cup again ends the one in progress." : "Click a cup or press 1 to 3."}</p>`;
}
if (menuEl) {
  const plain = showMenu;
  showMenu = function () {                                 // (the championship button goes under Levels)
    if (cupsOpen) { showCups(); return; }
    plain();
    const lv = menuEl.querySelector(".levels-btn");
    if (lv) lv.insertAdjacentHTML("afterend", cupButton());
  };
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "cups") { cupsOpen = true; showMenu(); }
    else if (b.dataset.act === "back" && cupsOpen) { cupsOpen = false; showMenu(); }
    else if (b.dataset.act === "cupgo") goCupRace();
    else if (b.dataset.cup) startCup(+b.dataset.cup);
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || inGarage || inTrackMaker || e.target.tagName === "INPUT") return;
    if (cupsOpen) {
      if (e.key === "Escape") { cupsOpen = false; showMenu(); }
      else if (e.key === "Enter" && cupState) goCupRace();
      else if (e.key >= "1" && e.key <= "3") startCup(+e.key - 1);
    } else if (e.code === "KeyC" && !levelsOpen && !hosting) { cupsOpen = true; showMenu(); }
  });
  showMenu();
}

// ---- Called from src/race.js when you finish a cup race: give points and show the standings. ----
function cupFinish(places) {                               // places: each runner's place (you first)
  const s = CUP_RACE, c = CUPS[s.cup];
  places.forEach((p, i) => { s.points[i] += CUP_POINTS[p - 1]; });
  s.race++;
  const order = [0, 1, 2, 3].sort((a, b) => s.points[b] - s.points[a] || (a === 0 ? -1 : b === 0 ? 1 : a - b));
  const table = "<table class='standings'>" + order.map((i, k) =>
    `<tr class="${i === 0 ? "me" : ""}"><td>${k + 1}.</td><td>${NAMES[i]}</td><td>+${CUP_POINTS[places[i] - 1]}</td><td>${s.points[i]} pts</td></tr>`).join("") + "</table>";
  if (s.race < 4) {
    saveJSON("ionOverdriveCup", s);
    return `<div class="cup-box"><b>${c.name} · after race ${s.race} of 4</b>${table}` +
      `<span>Enter: next race (${TRACKS[c.tracks[s.race] - 1].name}) &nbsp;·&nbsp; T: menu</span></div>`;
  }
  const overall = 1 + order.indexOf(0);                    // (your place in the cup: ties go your way)
  saveJSON("ionOverdriveCup", null); cupState = null;
  if (overall === 1) badgeEvent("cup");
  if (overall <= 3 && (!trophies[c.key] || overall < trophies[c.key])) { trophies[c.key] = overall; saveJSON("ionOverdriveTrophies", trophies); }
  return `<div class="cup-box final"><b>${overall === 1 ? "CHAMPION!" : c.name + ": " + ordinal(overall) + " overall"}</b>` +
    (overall <= 3 ? `<div class="trophy" style="color:${TROPHY_COLOR[overall]}">🏆</div><div class="trophy-name">${TROPHY[overall]} trophy</div>` : "<div class='trophy-name'>No trophy this time. Try again!</div>") +
    `${table}<span>T: back to the menu</span></div>`;
}
function cupKeys(e) {                                      // (after a cup race: Enter = next race)
  if (e.key === "Enter" && cupState && cupState.race < 4) goCupRace();
}
