// Ion Overdrive: achievements (badges with coin prizes).
//  - 25 badges, for winning on hard difficulties, doing stunts, long drifts, top speed, beating bosses,
//    escaping the police and more. Each one gives its coins once, the first time you earn it.
//  - When you earn one, a banner slides in at the top: the badge, its name and the coins.
//  - The menu's "Badges" button (key J) shows them all: the ones you have, and how to get the others.
//    Reset there (click twice) locks them all again. Coins are only paid the first time, even after a reset.
// Saved in localStorage (per account, like the coins): ionOverdriveBadges (the keys of the badges you have).
// The other files call badgeRace(place) when you finish a race (src/race.js), badgeStunt(kind) (src/stunts.js),
// badgeOil() (src/powerups.js), badgeEvent(key) (cups, bosses, the shop); updateBadges(dt) runs every frame (src/map.js).

const BADGES = [
  { key: "first_win", name: "First Victory", how: "Win a race", coins: 50 },
  { key: "win_hard", name: "Hard Racer", how: "Win a race against Hard AI cars", coins: 100 },
  { key: "win_insane", name: "Insane!", how: "Win a race against Insane AI cars", coins: 150 },
  { key: "win_extreme", name: "Extreme Pilot", how: "Win a race against Extreme AI cars", coins: 200 },
  { key: "win_ultra", name: "Ultra Champion", how: "Win a race against Ultra AI cars", coins: 300 },
  { key: "storm", name: "Storm Chaser", how: "Win a race in the rain or snow", coins: 100 },
  { key: "hyper", name: "Core Breaker", how: "Finish Hyper Core, the bonus level", coins: 300 },
  { key: "world", name: "World Tour", how: "Finish all 29 levels", coins: 500 },
  { key: "daily", name: "Daily Driver", how: "Finish a daily level", coins: 50 },
  { key: "loops5", name: "Loop de Loop", how: "Drive 5 loops in one race", coins: 100 },
  { key: "cliff", name: "Lava Flyer", how: "Fly over the lava off a cliff", coins: 50 },
  { key: "drift5", name: "Drift King", how: "Drift for 5 seconds without stopping", coins: 100 },
  { key: "speed200", name: "Overdrive", how: "Go faster than 200 km/h", coins: 100 },
  { key: "oil", name: "Slippery", how: "Spin out another car with an oil slick", coins: 50 },
  { key: "cup", name: "Champion", how: "Win a gold trophy in a championship", coins: 200 },
  { key: "boss1", name: "Boss Hunter", how: "Beat a boss", coins: 150 },
  { key: "boss_all", name: "Boss Slayer", how: "Beat all 6 bosses", coins: 600 },
  { key: "chase60", name: "Getaway", how: "Stay free from the police for 1 minute", coins: 100 },
  { key: "chase180", name: "Most Wanted", how: "Stay free from the police for 3 minutes", coins: 300 },
  { key: "buy", name: "New Wheels", how: "Buy a car in the Car Shop", coins: 50 },
  { key: "blizzard", name: "The Ultimate", how: "Own Blizzard, the best car in the shop", coins: 200 },
  { key: "rich", name: "Rich", how: "Have 5000 coins at once", coins: 200 },
  { key: "online", name: "Online Racer", how: "Finish an online race", coins: 100 },
  { key: "maker", name: "Track Designer", how: "Race on a track you drew", coins: 50 },
  { key: "shortcut", name: "Secret Finder", how: "Find a secret shortcut", coins: 150 },
];
let badges = (() => { try { const b = JSON.parse(localStorage.getItem(acctKey("ionOverdriveBadges"))); return Array.isArray(b) ? b : []; } catch (e) { return []; } })();
// Badges whose coins were already paid: they stay paid after a reset, so a badge never pays twice.
let badgesPaid = (() => { try { const b = JSON.parse(localStorage.getItem(acctKey("ionOverdriveBadgesPaid"))); return Array.isArray(b) ? b : badges.slice(); } catch (e) { return badges.slice(); } })();
let badgesOpen = false, resetAsk = false;

// ---- Earning a badge: save it, give its coins, and show the banner ----
const badgeQueue = [];
let badgeEl = null, badgeShow = 0;
function badgeEvent(key) {
  const b = BADGES.find((x) => x.key === key);
  if (!b || badges.includes(key)) return;
  badges.push(key);
  const pay = !badgesPaid.includes(key);
  if (pay) { badgesPaid.push(key); addCoins(b.coins); }
  saveBadges();
  badgeQueue.push({ ...b, coins: pay ? b.coins : 0 });
}
function saveBadges() {
  try { localStorage.setItem(acctKey("ionOverdriveBadges"), JSON.stringify(badges)); localStorage.setItem(acctKey("ionOverdriveBadgesPaid"), JSON.stringify(badgesPaid)); } catch (e) {}
}
// Reset: all badges are locked again, to earn them again (their coins were paid already, so no coins the second time).
function resetBadges() { badges = []; raceLoops = 0; saveBadges(); }
function badgeBanner(dt) {
  if (!badgeEl) { badgeEl = document.createElement("div"); badgeEl.id = "badge-toast"; document.body.appendChild(badgeEl); }
  if (badgeShow > 0) { badgeShow -= dt; if (badgeShow <= 0) badgeEl.classList.remove("show"); return; }
  if (!badgeQueue.length || badgeEl.classList.contains("show")) return;
  const b = badgeQueue.shift();
  badgeEl.innerHTML = `<i class="medal">★</i><div><small>Achievement unlocked</small><b>${b.name}</b><span>${b.how}${b.coins ? ` &nbsp;·&nbsp; ${coinPic(18)} +${b.coins}` : ""}</span></div>`;
  badgeEl.classList.add("show"); badgeShow = 3.5;
}

// ---- Hooks from the other files ----
let raceLoops = 0;
function badgeStunt(kind) {
  if (kind === "loop" && ++raceLoops >= 5) badgeEvent("loops5");
  if (kind === "cliff") badgeEvent("cliff");
}
function badgeOil() { badgeEvent("oil"); }
function badgeRace(p) {                                    // (you finished a race in place p)
  if (TRACK.daily) badgeEvent("daily");
  if (TRACK_NUM === BUILT_IN && !TRACK.daily) badgeEvent("hyper");
  if (TRACK_NUM === MY_TRACK_NUM) badgeEvent("maker");
  if (ONLINE) badgeEvent("online");
  let all = true; for (let n = 1; n <= BUILT_IN; n++) if (!loadBest(n)) { all = false; break; }
  if (all) badgeEvent("world");
  if (p !== 1) return;
  badgeEvent("first_win");
  if (typeof BOSS_RACE !== "undefined" && BOSS_RACE) return;
  if (["hard", "insane", "extreme", "ultra"].includes(difficulty)) badgeEvent("win_" + difficulty);
  if (WEATHER === "rain" || WEATHER === "snow") badgeEvent("storm");
}

// ---- Every frame: things you can earn while driving, and the banner ----
function updateBadges(dt) {
  badgeBanner(dt);
  if (menuOpen) return;
  if (drifting && driftTime >= 5) badgeEvent("drift5");
  if (Math.abs(speed) * 3.6 >= 200) badgeEvent("speed200");
  if (typeof CHASE !== "undefined" && CHASE && !chaseOver) { if (chaseTime >= 60) badgeEvent("chase60"); if (chaseTime >= 180) badgeEvent("chase180"); }
  if (coins >= 5000) badgeEvent("rich");
  if (ownedCars.includes("blizzard")) badgeEvent("blizzard");
  if (typeof BOSSES !== "undefined" && BOSSES.some((b) => ownedCars.includes(b.car))) badgeEvent("boss1");
  if (typeof BOSSES !== "undefined" && BOSSES.every((b) => ownedCars.includes(b.car))) badgeEvent("boss_all");
}

// ---- The badges screen (from the menu) ----
function badgeButton() {
  return `<button class="cup-btn badge-btn" data-act="badges"><b>Badges</b><span>Achievements with coin prizes · ${badges.length} of ${BADGES.length} (J)</span></button>`;
}
function showBadges() {
  menuEl.innerHTML = `<h2>Badges</h2><p class="have">${badges.length} of ${BADGES.length} earned</p><div class="badge-grid">` + BADGES.map((b) => {
    const got = badges.includes(b.key);
    return `<div class="badge${got ? " got" : ""}"><i class="medal">${got ? "★" : "?"}</i><div><b>${b.name}</b><span>${b.how}</span></div><em>${coinPic(14)} ${b.coins}</em></div>`;
  }).join("") + "</div>" +
    `<div class="online-row"><button data-act="badgeback"><b>Back</b><span>Esc</span></button>` +
    `<button data-act="badgereset" class="reset${resetAsk ? " ask" : ""}"><b>${resetAsk ? "Are you sure?" : "Reset"}</b><span>${resetAsk ? "Click again to lock all badges" : "Lock all badges again"}</span></button></div>` +
    `<p>Reset only locks the badges. Coins, cars and best laps stay, and a badge only pays its coins once.</p>`;
}
if (menuEl) {
  const plain = showMenu;
  showMenu = function () {
    if (badgesOpen) { showBadges(); return; }
    plain();
    const after = menuEl.querySelector(".chase-btn");
    if (after && !menuEl.querySelector(".badge-btn")) after.insertAdjacentHTML("afterend", badgeButton());
  };
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "badges") { badgesOpen = true; showMenu(); }
    else if (b.dataset.act === "badgeback") { badgesOpen = false; resetAsk = false; showMenu(); }
    else if (b.dataset.act === "badgereset") { if (resetAsk) resetBadges(); resetAsk = !resetAsk; showMenu(); }   // (asks first: click twice)
  });
  window.addEventListener("keydown", (e) => {
    if (!menuOpen || inGarage || inTrackMaker || e.target.tagName === "INPUT") return;
    if (badgesOpen && e.key === "Escape") { badgesOpen = false; resetAsk = false; showMenu(); }
    else if (e.code === "KeyJ" && !badgesOpen && !levelsOpen && !hosting) { badgesOpen = true; showMenu(); }
  });
  showMenu();
}
