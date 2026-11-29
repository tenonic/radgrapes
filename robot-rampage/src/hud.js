// Everything drawn on top of the 3D view: crosshair, health bar, guns and ammo,
// "Press E" prompt, big messages (K.O., countdown, LEVEL n, YOU WIN), the start and
// pause screens, and the credits.

const CREDITS = [
  ["Game idea", "radgrapes"],
  ["Code", "Claude"],
  ["Graphics", "Claude"],
  ["Sound effects", "Claude"],
  ["Music", "Claude"],
  ["Level design", "Claude"]
];

function el(tag, className, parent, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
}

export function createHud() {
  const root = el("div", "hud", document.body);

  el("div", "crosshair", root);
  const hurtFlash = el("div", "hurt-flash", root);

  const info = el("div", "info", root);
  const levelText = el("div", "level", info);
  const robotsText = el("div", "robots-left", info);

  const health = el("div", "health", root);
  el("div", "label", health, "HEALTH");
  const healthBar = el("div", "bar", health);
  const healthFill = el("div", "fill", healthBar);
  const healthText = el("div", "value", health);

  const weapon = el("div", "weapon", root);
  const slotsRow = el("div", "slots", weapon);
  const gunName = el("div", "gun-name", weapon);
  const ammoText = el("div", "ammo", weapon);

  const prompt = el("div", "prompt", root);
  const big = el("div", "big", root);

  const overlay = el("div", "overlay", root);
  const overlayTitle = el("h1", "", overlay);
  const overlayText = el("p", "", overlay);
  const controls = el("div", "controls", overlay);
  controls.innerHTML =
    "<b>WASD</b> move &nbsp; <b>Mouse</b> aim &nbsp; <b>Left-click</b> shoot<br>" +
    "<b>R</b> reload &nbsp; <b>E</b> equip &nbsp; <b>1 2 3</b> / <b>scroll</b> switch guns &nbsp; <b>M</b> music on/off";

  const credits = el("div", "credits", root);
  const creditsRoll = el("div", "roll", credits);
  el("div", "credits-title", creditsRoll, "CREDITS");
  for (const [role, name] of CREDITS) {
    const line = el("div", "credit", creditsRoll);
    el("div", "role", line, role);
    el("div", "name", line, name);
  }
  el("div", "credit thanks", creditsRoll, "Thanks for playing!");

  let hurtTimer = 0;

  return {
    // stage is counted from 0. Levels with one stage just show "LEVEL n".
    setLevel(n, stage = 0, stages = 1) {
      levelText.textContent = "LEVEL " + n + (stages > 1 ? "  ·  STAGE " + (stage + 1) + "/" + stages : "");
    },
    setRobotsLeft(n) { robotsText.textContent = n === 1 ? "1 robot left" : n + " robots left"; },

    setHealth(value, max) {
      const frac = Math.max(0, value / max);
      healthFill.style.width = frac * 100 + "%";
      healthFill.style.background = frac > 0.5 ? "#44ee66" : frac > 0.25 ? "#ffcc33" : "#ff5533";
      healthText.textContent = Math.max(0, Math.ceil(value));
    },

    setWeapon(w) {
      gunName.textContent = w.name;
      ammoText.textContent = w.reloading ? "RELOADING..." : w.ammo + " / " + w.mag + "  ∞";
      ammoText.classList.toggle("low", !w.reloading && w.ammo <= Math.ceil(w.mag * 0.2));
      const html = w.slots.map((name, i) =>
        `<div class="slot${i === w.current ? " active" : ""}"><span>${i + 1}</span>${name}</div>`).join("");
      if (slotsRow.innerHTML !== html) slotsRow.innerHTML = html;
    },

    setPrompt(text) {
      prompt.textContent = text || "";
      prompt.style.display = text ? "block" : "none";
    },

    // Big message in the middle of the screen. style: "ko", "count", "level", "win".
    showBig(text, style) {
      big.textContent = text;
      big.className = "big show " + style;
    },
    hideBig() { big.className = "big"; },

    hurt() { hurtTimer = 0.25; },
    update(dt) {
      hurtTimer = Math.max(0, hurtTimer - dt);
      hurtFlash.style.opacity = hurtTimer * 3;
    },

    showOverlay(title, text, showControls = true) {
      overlayTitle.textContent = title;
      overlayText.textContent = text;
      controls.style.display = showControls ? "block" : "none";
      overlay.style.display = "flex";
    },
    hideOverlay() { overlay.style.display = "none"; },
    onOverlayClick(fn) { overlay.addEventListener("click", fn); },

    // Hide the in-game parts (for the K.O. view, start screen and credits).
    setPlaying(on) { root.classList.toggle("playing", on); },

    // Roll the credits, then call done().
    rollCredits(done) {
      credits.style.display = "block";
      creditsRoll.classList.remove("rolling");
      void creditsRoll.offsetWidth;            // restart the animation
      creditsRoll.classList.add("rolling");
      creditsRoll.addEventListener("animationend", function end() {
        creditsRoll.removeEventListener("animationend", end);
        credits.style.display = "none";
        done();
      });
    }
  };
}
