// Ion Overdrive: boss races.
//  - After each group of levels there is a boss: one super-fast car, one on one, on the group's last track.
//  - A boss unlocks when you have finished that last track once (it has a best lap).
//  - Before the race, a movie clip shows the boss and its car (press Enter or Space to skip it).
//  - Beat the boss (finish 1st) and its car is yours: it shows up in the Garage (src/garage.js, BOSS_CARS),
//    and you win the boss's coin prize. Lose, and press R to try again.
//  - Bosses use their own speed (level, top, and pace: all its speeds times this), whatever difficulty is picked in the menu. No online boss races.
// Saved in localStorage (per account, with the coins): beaten bosses are the boss cars you own.
// Uses params, menuEl, showMenu, levelsOpen, hosting, inGarage, inTrackMaker, TRACKS, TRACK_NUM, loadBest, ONLINE from src/tracks.js.
// racers.js, race.js and car.js check BOSS_RACE; updateBoss(dt) is called every frame (src/map.js).

const BOSSES = [
  { name: "Rusty",       car: "scrapper",     group: "Easy",    track: 9,  level: "hard",    top: 45, prize: 200 },
  { name: "Jade",        car: "jetstream",    group: "Medium",  track: 14, level: "insane",  top: 45, prize: 300 },
  { name: "Thor-Max",    car: "stormbreaker", group: "Hard",    track: 19, level: "extreme", top: 45, prize: 400 },
  { name: "Viper Queen", car: "venom",        group: "Insane",  track: 23, level: "ultra",   top: 44, prize: 500 },
  { name: "Inferno",     car: "magma",        group: "Extreme", track: 26, level: "ultra",   top: 46, prize: 600, pace: 0.895 },   // (10.5% slower: Misha's ask)
  { name: "Nova",        car: "supernova",    group: "Ultra",   track: 28, level: "ultra",   top: 48, prize: 800 },
];
let bossesOpen = false;                                    // (true while the list of bosses is showing)
const bossNum = parseInt(params.get("boss"));
// This race is a boss race (started from the Bosses list, on that boss's track).
const BOSS_RACE = params.has("boss") && !ONLINE && BOSSES[bossNum] && BOSSES[bossNum].track === TRACK_NUM ? BOSSES[bossNum] : null;
const bossUnlocked = (b) => !!loadBest(b.track);
const bossBeaten = (b) => ownedCars.includes(b.car);
function goBoss(i) { if (bossUnlocked(BOSSES[i])) location.search = "?track=" + BOSSES[i].track + "&boss=" + i + "&go"; }

// ---- The menu: a "Bosses" button, and the list of bosses ----
function bossButton() {
  const beaten = BOSSES.filter(bossBeaten).length;
  return `<button class="cup-btn boss-btn" data-act="bosses"><b>Bosses</b><span>Beat a boss to win its car · ${beaten} of ${BOSSES.length} beaten (X)</span></button>`;
}
function showBosses() {
  menuEl.innerHTML = "<h2>Bosses</h2><div class='boss-grid'>" + BOSSES.map((b, i) => {
    const c = CARS[b.car], open = bossUnlocked(b);
    return `<button data-boss="${i}" class="${open ? "" : "locked"}${bossBeaten(b) ? " beaten" : ""}"${open ? "" : " disabled"}>` +
      `<b><i class="dot" style="background:${hex(c.color)}"></i>${i + 1}. ${b.name}</b>` +
      `<span>${b.group} boss · ${TRACKS[b.track - 1].name} · drives the ${c.name}<br>` +
      (bossBeaten(b) ? `<i class="won">★ Beaten! The ${c.name} is yours</i>` : open ? `Win: the ${c.name} and ${coinPic(15)} ${b.prize}`
        : `🔒 Finish ${TRACKS[b.track - 1].name} to unlock`) + "</span></button>";
  }).join("") + "</div>" +
    `<div class="online-row"><button data-act="bossback"><b>Back</b><span>Esc</span></button></div>` +
    `<p>Race one boss, one on one. Click a boss or press 1 to 6.</p>`;
}
if (menuEl) {
  const plain = showMenu;
  showMenu = function () {                                 // (the bosses button goes under the championship)
    if (bossesOpen) { showBosses(); return; }
    plain();
    const cup = menuEl.querySelector(".cup-btn");
    if (cup && !menuEl.querySelector(".boss-btn")) cup.insertAdjacentHTML("afterend", bossButton());
  };
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "bosses") { bossesOpen = true; showMenu(); }
    else if (b.dataset.act === "bossback") { bossesOpen = false; showMenu(); }
    else if (b.dataset.boss) goBoss(+b.dataset.boss);
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || inGarage || inTrackMaker || e.target.tagName === "INPUT") return;
    if (bossesOpen) {
      if (e.key === "Escape") { bossesOpen = false; showMenu(); }
      else if (e.key >= "1" && e.key <= "6") goBoss(+e.key - 1);
    } else if (e.code === "KeyX" && !levelsOpen && !hosting && !(typeof cupsOpen !== "undefined" && cupsOpen)) { bossesOpen = true; showMenu(); }
  });
  showMenu();
}

// ---- The boss's intro clip: before the countdown, the camera circles the boss's car ----
let bossIntro = BOSS_RACE ? 4.5 : 0;                       // seconds of the clip left (the countdown waits for it)
function updateBoss(dt) {
  if (!BOSS_RACE || menuOpen) return;
  if (bossIntro <= 0) return;
  const r = racers[0], p = r.group.position;
  if (!document.body.classList.contains("boss-intro")) {
    cineEl.querySelector("b").innerHTML = `BOSS: ${BOSS_RACE.name.toUpperCase()}<small>in the ${CARS[BOSS_RACE.car].name} · beat it to win this car!</small>`;
    document.body.classList.add("cine", "boss-intro");
  }
  bossIntro -= dt;
  const t = 4.5 - bossIntro, a = r.heading + 0.6 + t * 0.75, rad = 8 - t * 0.6;
  camera.position.set(p.x + Math.sin(a) * rad, 1.4 + t * 0.35, p.z + Math.cos(a) * rad);
  camera.lookAt(p.x, 0.9, p.z);
  if (bossIntro <= 0) endBossIntro();
}
function endBossIntro() {
  bossIntro = 0; document.body.classList.remove("cine", "boss-intro"); camReady = false;
}
window.addEventListener("keydown", (e) => { if (bossIntro > 0 && !menuOpen && (e.key === "Enter" || e.key === " ")) endBossIntro(); });

// ---- Called from src/race.js when you finish a boss race ----
function bossFinish(p) {
  const b = BOSS_RACE, c = CARS[b.car];
  if (p !== 1) return `<div class="cup-box"><b>${b.name} wins this time!</b><span>R: try again &nbsp;·&nbsp; T: menu</span></div>`;
  const first = !ownedCars.includes(b.car);
  if (first) { ownedCars.push(b.car); saveCoins(); }
  return `<div class="cup-box final"><b>BOSS BEATEN!</b><div class="trophy">🏁</div>` +
    `<div class="trophy-name">${first ? `The ${c.name} is yours! Find it in the Garage.` : `You beat ${b.name} again!`}</div><span>T: back to the menu</span></div>`;
}
