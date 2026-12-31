// Ion Overdrive: coins, and the cars you bought with them.
//  - You earn coins when you finish a race: 50 for 1st place, 30 for 2nd, 20 for 3rd, 10 for 4th,
//    times 1 on Easy, 1.5 on Medium, 2 on Hard, 3 on Insane, 4 on Extreme and 5 on Ultra. The daily level gives 20 more.
//  - Each account (src/accounts.js) has its own coins and cars.
//  - Spend them in the Car Shop (in the menu, src/garage.js) on new cars. Your coins and cars are saved in the browser.
// The coin picture is COIN_IMG (src/coinimg.js).

let coins = (() => { try { return Math.max(0, parseInt(localStorage.getItem(acctKey("ionOverdriveCoins"))) || 0); } catch (e) { return 0; } })();
let ownedCars = (() => { try { const o = JSON.parse(localStorage.getItem(acctKey("ionOverdriveOwned"))); return Array.isArray(o) ? o : []; } catch (e) { return []; } })();
function saveCoins() {
  try { localStorage.setItem(acctKey("ionOverdriveCoins"), String(coins)); localStorage.setItem(acctKey("ionOverdriveOwned"), JSON.stringify(ownedCars)); } catch (e) {}
  showCoins();
}
function addCoins(n) { coins += n; saveCoins(); }
const coinPic = (size) => `<img class="coin" src="${COIN_IMG}" style="width:${size}px;height:${size}px" alt="coins">`;

// The coin counter in the top right corner (during a race and in the menu).
const coinsEl = document.createElement("div");
coinsEl.id = "coins";
document.body.appendChild(coinsEl);
function showCoins() { coinsEl.innerHTML = coinPic(30) + "<b>" + coins + "</b>"; }
showCoins();

// Coins for finishing a race in place p (1 to 4).
function raceReward(p) {
  if (typeof BOSS_RACE !== "undefined" && BOSS_RACE) return p === 1 ? BOSS_RACE.prize : 20;   // (a boss race: its prize for a win, src/boss.js)
  const base = [50, 30, 20, 10][p - 1] || 10, times = { easy: 1, medium: 1.5, hard: 2, insane: 3, extreme: 4, ultra: 5 }[difficulty] || 1;
  // (Insane, Extreme, Ultra and the Bonus level pay at least their own prize, whatever racers you picked:
  //  1st place 150, 200, 220 and 450 coins; 2nd, 3rd and 4th get the same share of it as usual: 3/5, 2/5, 1/5.)
  const levelPrize = { insane: 150, extreme: 200, ultra: 220, bonus: 450 }[typeof levelTag === "function" && !TRACK.daily ? levelTag(TRACK_NUM) : ""] || 0;
  return Math.max(Math.round(base * times), Math.round(levelPrize * base / 50)) + (TRACK.daily ? 20 : 0);
}
