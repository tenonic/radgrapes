// Your save: coins, the things you bought and what you picked (planet, skin, guns, ship, upgrades).
// It is kept in the browser, and it also travels in the link when you go between the main game and
// Space Mode, because some browsers keep a separate save for each page opened from a file.
const SAVE_KEY = "hyperspace-destruction-save";
const SAVE_DEFAULTS = { coins: 0, skins: ["classic"], skin: "classic", guns: ["pulse"], loadout: ["pulse"], map: "kessara", done: [],
                        ships: ["hopper"], ship: "hopper", upgrades: {} };
function loadSave() {
  let kept = {}, carried = null;
  try { kept = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}"); } catch (e) { /* start fresh */ }
  const m = location.hash.match(/save=([^&]*)/);
  if (m) {
    try { carried = JSON.parse(decodeURIComponent(m[1])); } catch (e) { /* a broken link */ }
    const rest = location.hash.slice(1).split("&").filter((p) => !p.startsWith("save=")).join("&");
    history.replaceState(null, "", location.pathname + (rest ? "#" + rest : ""));
  }
  const newest = carried && (carried.t || 0) >= (kept.t || 0) ? carried : kept;     // the newer of the two
  const save = Object.assign(JSON.parse(JSON.stringify(SAVE_DEFAULTS)), newest);
  storeSave(save);
  return save;
}
function storeSave(save) {
  save.t = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* can't save */ }
}
// Goes to another page of the game, taking your save along. `extra` is something for that page (like "land").
function goToPage(page, save, extra) {
  storeSave(save);
  location.href = page + "#" + (extra ? extra + "&" : "") + "save=" + encodeURIComponent(JSON.stringify(save));
}
