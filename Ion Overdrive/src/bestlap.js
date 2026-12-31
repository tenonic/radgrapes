// Ion Overdrive: best laps.
//  - The game times every lap you drive. Your fastest lap on each track is saved in the browser
//    (it stays after a refresh), and shows in the race box, in the menu and in the result.
//  - When you beat it, "New best lap!" shows in the middle of the screen.
// Uses you, raceTime, clock, showResult from src/race.js, myCar, myColor from src/garage.js,
// and loadBest, bestKey from src/tracks.js.

let best = TRACK.shared ? null : loadBest(TRACK_NUM);                            // { time, car, color } or null
let lapStart = 0, lapValid = false, lastCrossings = 0;

const bestEl = document.getElementById("best"), toastEl = document.getElementById("toast");
let toastTimer = 0;
function showBest() { if (bestEl) bestEl.textContent = best ? "Best lap " + clock(best.time) : ""; }
showBest();

function updateBestLap(dt) {
  if (CHASE) return;                                       // (no lap times in a police chase)
  // A new lap starts each time you cross the line going forward.
  if (you.crossings !== lastCrossings) {
    if (you.crossings > lastCrossings) {
      if (lapValid && you.crossings >= 2) lapDone(raceTime - lapStart);
      lapStart = raceTime; lapValid = true;
    } else lapValid = false;                               // (went back over the line: this lap doesn't count)
    lastCrossings = you.crossings;
  }
  if (toastTimer > 0 && (toastTimer -= dt) <= 0 && toastEl) toastEl.textContent = "";
}

function lapDone(time) {
  if (TRACK.shared) return;                                // (a friend's track isn't yours to keep records on)
  if (best && time >= best.time) return;
  best = { time: Math.round(time * 100) / 100, car: myCar, color: myColor };
  try { localStorage.setItem(bestKey(TRACK_NUM), JSON.stringify(best)); } catch (e) {}
  showBest();
  if (toastEl) { toastEl.textContent = "New best lap! " + clock(best.time); toastTimer = 3; }
  if (you.finished) showResult();                          // (the last lap: show the new best lap in the result too)
}
