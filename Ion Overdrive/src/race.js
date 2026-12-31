// Ion Overdrive: the race. 3 laps (1 on the final level), your lap and position on screen, and a result when you finish.
//  - A lap counts when a car crosses the start/finish line going forward
//    (driving back over it backwards takes the lap away again, so no cheating).
//  - Your position: who has gone furthest (laps first, then how far along the track).
//  - When you finish the 3rd lap you see your place and time. Press R to race again, T for another track.
//  - You earn coins for finishing (src/coins.js): the result shows how many.
//  - In a championship race (src/championship.js) the result also shows the cup standings, and Enter starts the next race.
// Uses the track from src/map.js, your car from src/car.js and the racers from src/racers.js.

const LAPS = TRACK.laps || 3;                             // (3 laps, or 1 on the very long final level)
if (LAPS !== 3) { const h = document.getElementById("help"); if (h) h.innerHTML = h.innerHTML.replace("3 laps", LAPS === 1 ? "1 lap" : LAPS + " laps"); }
const NAMES = BOSS_RACE ? ["You", BOSS_RACE.name] : ["You", "Red", "Yellow", "Green"];
const runners = [{ pos: car.position }, ...racers.map((r) => ({ pos: r.group.position }))].map((c, i) => ({
  ...c, name: NAMES[i], idx: nearestPiece(c.pos, 0, N), crossings: 0, finished: false, finishTime: 0, finishOrder: 0,
}));
const you = runners[0];
let raceTime = 0, finishers = 0;

document.getElementById("trackname").innerHTML = TRACK.name +
  (CUP_RACE ? `<small>${CUPS[CUP_RACE.cup].name} · race ${CUP_RACE.race + 1} of 4</small>` : "") +
  (BOSS_RACE ? `<small>Boss race: ${BOSS_RACE.name}</small>` : "") + (CHASE ? "<small>Police chase</small>" : "");
const lapEl = document.getElementById("lap"), placeEl = document.getElementById("place"), timeEl = document.getElementById("time");
const resultEl = document.getElementById("result");

// How far a runner has gone: whole laps, plus how far along the track (finishers rank by their finish time).
function distance(r) { return r.finished ? 1e9 - r.finishTime : r.crossings * N + r.idx; }
function place(r) { return 1 + runners.filter((o) => o !== r && distance(o) > distance(r)).length; }
function ordinal(n) { return n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"); }
function clock(t) { const m = Math.floor(t / 60), s = (t % 60).toFixed(1); return m + ":" + (s < 10 ? "0" : "") + s; }

function updateRace(dt) {
  const go = countdown <= 0.5;
  if (go) raceTime += dt;                                  // (keeps running after you finish, to time the others)
  if (CHASE) return;                                       // (a police chase has no laps: src/chase.js)

  for (const r of runners) {
    if (r.remote) continue;                                // (your online friend's laps come from their computer, in src/online.js)
    const before = r.idx;
    const sk = shortcutIdx(r.pos);                         // (on the secret shortcut: counts as the road it skips, src/shortcuts.js)
    r.idx = sk >= 0 ? sk : nearestPiece(r.pos, r.idx, 40);
    if (before > N - 60 && r.idx < 60) r.crossings++;     // crossed the line going forward
    if (before < 60 && r.idx > N - 60) r.crossings--;     // crossed it backwards
    if (!r.finished && (FIN ? r.crossings >= 1 && r.idx >= FIN && r.idx < FIN + 200 : r.crossings > LAPS)) {   // (the first crossing is the start of lap 1; a one-way level ends at its finish line)
      r.finished = true; r.finishTime = raceTime; r.finishOrder = ++finishers;
      if (r === you) { if (FIN && typeof lapDone === "function" && lapValid) lapDone(raceTime - lapStart); showResult(); }
    }
  }

  const lap = Math.max(1, Math.min(LAPS, you.crossings));
  if (lapEl) lapEl.textContent = you.finished ? "Finished!" : "Lap " + lap + " / " + LAPS;
  if (placeEl) placeEl.textContent = "Position " + place(you) + " / " + runners.length;
  if (timeEl) timeEl.textContent = clock(you.finished ? you.finishTime : raceTime);
}

function showResult() {
  const p = place(you);
  const won = raceReward(p); addCoins(won);
  badgeRace(p);                                            // (achievements, src/achievements.js)                // (coins for finishing: more for a better place, src/coins.js)
  resultEl.innerHTML = (p === 1 ? "YOU WIN!" : "FINISHED " + ordinal(p).toUpperCase()) +
    "<small>Time " + clock(you.finishTime) + (typeof best !== "undefined" && best ? " &nbsp;·&nbsp; Best lap " + clock(best.time) : "") +
    (CUP_RACE ? "" : " &nbsp;·&nbsp; " + (ONLINE ? "T: back to the menu" : "R: race again &nbsp;·&nbsp; T: pick another track")) + "</small>" +
    `<small class="won">${coinPic(26)} +${won} coins &nbsp;·&nbsp; you have ${coins}</small>`;
  if (CUP_RACE) {                                          // (a cup race: everyone's place, each only once, for the points)
    const order = runners.slice().sort((a, b) => distance(b) - distance(a));
    resultEl.innerHTML += cupFinish(runners.map((r) => 1 + order.indexOf(r)));
  }
  if (BOSS_RACE) resultEl.innerHTML += bossFinish(p);
  resultEl.style.display = "block";
}

// After the finish: R races the same track again, T goes back to the track menu.
window.addEventListener("keydown", (e) => {
  if (!you.finished) return;
  if (CUP_RACE) cupKeys(e);                                // (no racing again in a cup: Enter goes on to the next race)
  else if (e.code === "KeyR" && !ONLINE) location.search = "?track=" + TRACK_NUM + (BOSS_RACE ? "&boss=" + bossNum : "") + "&go";
  if (e.code === "KeyT") location.search = "?track=" + TRACK_NUM;
});
