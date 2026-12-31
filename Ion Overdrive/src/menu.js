// Ion Overdrive: the main menu as neat icon buttons.
//  - A big slanted PLAY button in the middle opens Levels, with the Garage on its left and the Track maker on its right.
//  - Under them, a row of small square icon buttons: Car Shop, Championship, Bosses, Police chase, Daily level,
//    online races and Settings. Hover over a button to see what it does (and its key).
//  - Settings (the gear) opens and closes the AI cars, Power-ups and Weather choices. A line under the buttons
//    shows what is picked now.
// The buttons are the same ones the other files make (same data-act, same keys): this file only moves them and
// gives them an icon. It runs last, wrapping showMenu from src/tracks.js (and the wrappers in championship.js,
// boss.js and chase.js).

let settingsOpen = false;
// The icons: thin glowing line drawings (SVG, 48 x 48) in each button's color, no emojis.
const svg = (body) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const ICON = {
  play:  svg('<path d="M10 8 L30 24 L10 40 Z" fill="currentColor"/><path d="M26 8 L46 24 L26 40" />'),
  car:   svg('<path d="M5 30 L8 21 L15 20 L20 13 L32 13 L38 20 L43 22 L43 30 Z"/><circle cx="14" cy="32" r="5"/><circle cx="35" cy="32" r="5"/>'),
  pencil: svg('<path d="M10 38 L12 30 L33 9 L39 15 L18 36 Z"/><path d="M29 13 L35 19" fill="none"/>'),
  coin:  svg('<circle cx="24" cy="24" r="17"/><path d="M24 14 V34 M19 18 H27 a4 4 0 0 1 0 6 H21 a4 4 0 0 0 0 6 H29" fill="none"/>'),
  cup:   svg('<path d="M14 8 H34 V18 a10 10 0 0 1 -20 0 Z"/><path d="M14 11 H8 a6 6 0 0 0 7 10 M34 11 H40 a6 6 0 0 1 -7 10" fill="none"/><path d="M21 28 H27 V34 H32 V40 H16 V34 H21 Z"/>'),
  crown: svg('<path d="M7 36 L5 14 L16 23 L24 9 L32 23 L43 14 L41 36 Z"/><path d="M8 41 H40" fill="none"/>'),
  siren: svg('<path d="M13 34 V24 a11 11 0 0 1 22 0 V34 Z"/><path d="M8 40 H40 V34 H8 Z"/><path d="M24 5 V9 M9 11 L12 14 M39 11 L36 14" fill="none"/>'),
  cal:   svg('<rect x="7" y="10" width="34" height="31" rx="4"/><path d="M7 19 H41 M16 6 V13 M32 6 V13" fill="none"/><path d="M18 27 H30 L22 37" fill="none"/>'),
  wave:  svg('<circle cx="24" cy="30" r="4"/><path d="M16 22 a11 11 0 0 1 16 0 M10 16 a19 19 0 0 1 28 0" fill="none" stroke-width="4"/><path d="M24 34 V43" fill="none"/>'),
  link:  svg('<rect x="5" y="18" width="20" height="12" rx="6" fill="none" stroke-width="5"/><rect x="23" y="18" width="20" height="12" rx="6" fill="none" stroke-width="5"/>'),
  gear:  svg('<path d="M21 5 H27 L28 11 L33 13 L38 9 L42 13 L38 18 L40 23 L45 24 V30 L39 31 L37 36 L41 40 L37 44 L32 40 L27 42 L26 47 H20 L19 41 L14 39 L9 43 L5 39 L9 34 L7 29 L2 28 V22 L8 21 L10 16 L6 11 L10 7 L15 11 L20 9 Z" transform="translate(0 -2) scale(1 1)"/><circle cx="24" cy="25" r="7"/>'),
  medal: svg('<path d="M16 4 L22 18 M32 4 L26 18" fill="none"/><circle cx="24" cy="30" r="12"/><path d="M24 23 L26 28 L31 28 L27 31 L29 36 L24 33 L19 36 L21 31 L17 28 L22 28 Z" fill="currentColor" stroke-width="1.5"/>'),
  globe: svg('<circle cx="24" cy="24" r="18"/><path d="M6 24 H42 M24 6 a28 28 0 0 1 0 36 M24 6 a28 28 0 0 0 0 36" fill="none"/>'),
  user:  svg('<circle cx="24" cy="16" r="9"/><path d="M8 42 a16 14 0 0 1 32 0 Z"/>'),
};
const MENU_ICONS = {                                       // which button gets which icon and short name
  shop: [ICON.coin, "Shop"], cups: [ICON.cup, "Cups"], bosses: [ICON.crown, "Bosses"], chase: [ICON.siren, "Chase"], badges: [ICON.medal, "Badges"], olevels: [ICON.globe, "Online"],
  daily: [ICON.cal, "Daily"], host: [ICON.wave, "Host"], join: [ICON.link, "Join"],
};
function iconize(btn, icon, label, cls) {
  btn.title = (btn.querySelector("b") ? btn.querySelector("b").textContent.trim() + ": " : "") + (btn.querySelector("span") ? btn.querySelector("span").textContent.trim() : "");
  const dot = btn.querySelector(".dot");
  btn.innerHTML = `<i class="ico">${icon}</i><em>${label}</em>`;
  if (dot) btn.querySelector(".ico").appendChild(dot);
  btn.classList.add(cls);
}
if (menuEl) {
  const plain = showMenu;
  showMenu = function () {
    plain();
    const lv = menuEl.querySelector(".levels-btn");
    menuEl.classList.toggle("main", !!lv && !levelsOpen && !hosting);   // (the big slanted title, only on the main menu)
    const acct = menuEl.querySelector(".acct-btn b");          // (the sign-in button: a drawn person instead of an emoji)
    if (acct) acct.innerHTML = acct.innerHTML.replace("👤", `<i class="mini-ico">${ICON.user}</i>`);
    if (!lv || levelsOpen || hosting || menuEl.querySelector(".icon-menu")) return;   // (only the main menu)
    const q = (s) => menuEl.querySelector(s);
    const garage = q(".garage-btn"), maker = q(".maker-btn"), daily = q(".daily-btn");
    // The big row: Garage, PLAY (Levels), Track maker
    const big = document.createElement("div"); big.className = "icon-menu";
    if (garage) { iconize(garage, ICON.car, "Garage", "side-btn"); big.appendChild(garage); }
    iconize(lv, ICON.play, "Play", "play-btn"); big.appendChild(lv);
    if (maker) { iconize(maker, ICON.pencil, "Track maker", "side-btn"); big.appendChild(maker); }
    // The small row
    const small = document.createElement("div"); small.className = "icon-row";
    const add = (b, key) => { if (b) { iconize(b, MENU_ICONS[key][0], MENU_ICONS[key][1], "ico-btn"); small.appendChild(b); } };
    add(q(".shop-btn"), "shop"); add(q(".cup-btn:not(.boss-btn):not(.chase-btn)"), "cups"); add(q(".boss-btn"), "bosses"); add(q(".chase-btn"), "chase"); add(q(".badge-btn"), "badges"); add(q(".olv-btn"), "olevels");
    if (daily) { add(daily, "daily"); daily.classList.add("daily"); }
    add(q('[data-act="host"]'), "host"); add(q('[data-act="join"]'), "join");
    const gear = document.createElement("button"); gear.dataset.act = "settings"; gear.title = "Settings: AI cars, power-ups and weather";
    gear.innerHTML = `<i class="ico">${ICON.gear}</i><em>Settings</em>`; gear.className = "ico-btn" + (settingsOpen ? " on" : ""); small.appendChild(gear);
    // Settings: the choice rows, in a panel that opens and closes
    const panel = document.createElement("div"); panel.className = "settings-panel" + (settingsOpen ? " open" : "");
    menuEl.querySelectorAll(".level-row").forEach((r) => panel.appendChild(r));
    const on = (sel) => { const b = panel.querySelector(sel + ".on"); return b ? b.textContent : "?"; };
    const now = document.createElement("p"); now.className = "picked";
    now.textContent = `AI cars: ${on("[data-level]")} · Power-ups: ${on("[data-pu]")} · Weather: ${on("[data-wx]")}`;
    const h2 = q("h2");
    h2.after(big); big.after(small); small.after(now); now.after(panel);
    ["top-row", "modes-row", "online-row"].forEach((c) => { const d = q("." + c); if (d && !d.children.length) d.remove(); });
  };
  menuEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b && b.dataset.act === "settings") { settingsOpen = !settingsOpen; showMenu(); }
  });
  showMenu();
}
