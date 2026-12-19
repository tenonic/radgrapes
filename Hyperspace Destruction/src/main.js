// Starts everything: the 3D renderer, the controls, the screens and the main loop.

(() => {
  THREE.ColorManagement.legacyMode = false;        // true-to-life colors (the colors in the code are normal screen colors)
  const canvas = document.getElementById("view");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CFG.camera.fov, 1, 0.1, 3000);
  const world = createWorld(scene, renderer);

  const $ = (id) => document.getElementById(id);
  const hud = $("hud"), menu = $("menu"), pause = $("pause"), over = $("over");
  let bannerTimer = 0, hurtFlash = 0, hitTimer = 0, promptShown = null;
  const hex = (c) => "#" + c.toString(16).padStart(6, "0");

  // ---- What the game tells the screen ----
  const hooks = {
    sound(name, at) {
      if (at && at.distanceTo(game.player.pos) > (name.startsWith("boss") ? 200 : 70)) return;        // too far away to hear
      Sound.play(name);
    },
    number(at, text, kind) {
      const p = at.clone().project(camera);
      if (p.z > 1) return;
      const el = document.createElement("div");
      el.className = "num " + kind;
      el.textContent = text;
      el.style.left = ((p.x + 1) / 2 * innerWidth + (Math.random() - 0.5) * 30) + "px";
      el.style.top = ((1 - p.y) / 2 * innerHeight) + "px";
      $("numbers").appendChild(el);
      setTimeout(() => el.remove(), 900);
    },
    hitMarker(crit) {
      const m = $("hitmark");
      m.className = crit ? "show crit" : "show";
      hitTimer = 0.12;
    },
    hurt(kind) { hurtFlash = 1; $("hurt").className = kind; },
    banner(text, gun) {
      const b = $("banner");
      b.textContent = text;
      b.style.color = gun ? hex(CFG.guns[gun].color) : "";
      b.classList.add("show");
      bannerTimer = 2.2;
    },
    prompt(type) {
      if (type === promptShown) return;
      promptShown = type;
      const el = $("prompt");
      hud.classList.toggle("flying", type === "flying");
      if (!type) { el.classList.add("hidden"); return; }
      if (type === "ship") el.innerHTML = "<b>E</b> fly the spaceship";
      else if (type === "flying") el.innerHTML = "<b>E</b> get out &nbsp; <b>Space</b> up &nbsp; <b>C</b> down &nbsp; <b>Shift</b> boost";
      else el.innerHTML = "<b>P</b> pick up <span style='color:" + hex(CFG.guns[type].color) + "'>" + CFG.guns[type].name + "</span>";
      el.classList.remove("hidden");
    },
    gameOver() {
      Sound.play("over");
      setTimeout(() => {
        $("overScore").textContent = game.score;
        $("overWave").textContent = game.wave;
        $("overKills").textContent = game.kills;
        over.classList.remove("hidden");
        hud.classList.add("hidden");
        if (document.pointerLockElement) document.exitPointerLock();
      }, 1400);
    }
  };
  const game = createGame(scene, camera, world, hooks);
  window.game = game;                                              // (for testing)

  // ---- Controls ----
  let hadLock = false;
  function lock() { try { canvas.requestPointerLock(); } catch (e) { /* not allowed here */ } }
  function play() {
    Sound.start();
    Sound.loadSong();                 // get the boss song ready early
    menu.classList.add("hidden");
    pause.classList.add("hidden");
    hud.classList.remove("hidden");
    if (game.state === "menu") game.start();
    else game.state = "playing";
    lock();
  }
  $("playBtn").onclick = play;
  $("resumeBtn").onclick = play;
  $("againBtn").onclick = () => location.reload();
  $("soundBtn").onclick = () => { Sound.on = !Sound.on; $("soundBtn").textContent = "SOUND: " + (Sound.on ? "ON" : "OFF"); };
  document.addEventListener("pointerlockchange", () => {
    if (document.pointerLockElement === canvas) hadLock = true;
    else if (hadLock && game.state === "playing") pauseGame();
  });
  function pauseGame() {
    game.state = "paused";
    game.input.fire = game.input.aim = false;
    game.input.keys = {};
    pause.classList.remove("hidden");
    Sound.engine(0);
  }
  canvas.addEventListener("mousedown", (e) => {
    if (game.state !== "playing") return;
    if (hadLock && !document.pointerLockElement) lock();
    if (e.button === 0) game.input.fire = true;
    if (e.button === 2) game.input.aim = true;
  });
  window.addEventListener("mouseup", (e) => {
    if (e.button === 0) game.input.fire = false;
    if (e.button === 2) game.input.aim = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("mousemove", (e) => {
    if (game.state === "playing" && document.pointerLockElement === canvas) game.look(e.movementX, e.movementY);
  });
  window.addEventListener("keydown", (e) => {
    if (game.state !== "playing") return;
    game.input.keys[e.code] = true;
    if (e.code === "KeyR") game.reload();
    if (e.code === "KeyP") game.pickUp();
    if (e.code === "KeyE" && !e.repeat) game.useShip();
    if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") game.switchTo(+e.code.slice(5) - 1);
    if (e.code === "Space") e.preventDefault();
    if (e.code === "Escape" && !document.pointerLockElement) pauseGame();
  });
  window.addEventListener("keyup", (e) => { game.input.keys[e.code] = false; });
  let wheelWait = 0;
  window.addEventListener("wheel", (e) => {
    if (game.state !== "playing" || performance.now() < wheelWait || !e.deltaY) return;
    wheelWait = performance.now() + 120;
    game.switchNext(e.deltaY > 0 ? 1 : -1);
  }, { passive: true });
  window.addEventListener("blur", () => { game.input.keys = {}; game.input.fire = game.input.aim = false; });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // ---- The screen (HUD) ----
  let slotsKey = "";
  function updateHud(dt) {
    const p = game.player, P = CFG.player;
    $("healthFill").style.width = (p.health / P.health * 100) + "%";
    $("shieldFill").style.width = (p.shield / P.shield * 100) + "%";
    $("healthNum").textContent = Math.ceil(p.health);
    $("shieldNum").textContent = Math.ceil(p.shield);
    const slot = game.gun(), gun = CFG.guns[slot.type];
    $("shipFill").style.width = Math.max(0, game.ship.health / CFG.ship.health * 100) + "%";
    $("shipNum").textContent = Math.max(0, Math.ceil(game.ship.health));
    Sound.engine(p.inShip && game.state === "playing" ? 0.25 + game.ship.throttle * 0.6 : 0);
    if (p.inShip) { $("ammo").textContent = "SHIP LASERS"; $("ammo").className = ""; return finishHud(dt); }
    $("ammo").textContent = p.reloading > 0 ? "RELOADING" : slot.ammo + " / " + gun.magazine;
    $("ammo").className = p.reloading > 0 || slot.ammo <= Math.ceil(gun.magazine / 5) ? "low" : "";
    // The gun slots.
    const key = p.slots.map((s) => s ? s.type + s.ammo : "-").join() + p.current;
    if (key !== slotsKey) {
      slotsKey = key;
      $("slots").innerHTML = p.slots.map((s, i) => s
        ? `<div class="slot${i === p.current ? " on" : ""}" style="--c:${hex(CFG.guns[s.type].color)}"><i>${i + 1}</i><b>${CFG.guns[s.type].name}</b><span>${s.ammo}</span></div>`
        : `<div class="slot empty"><i>${i + 1}</i></div>`).join("");
    }
    finishHud(dt);
  }
  function finishHud(dt) {
    const p = game.player;
    $("wave").textContent = "WAVE " + Math.max(1, game.wave);
    $("left").textContent = "ROBOTS LEFT: " + (game.robots.length + (game.toSpawn || 0));
    $("score").textContent = "SCORE " + game.score;
    const boss = game.robots.find((r) => r.kind === "boss");
    $("bossbar").classList.toggle("hidden", !boss);
    if (boss) { $("bossName").textContent = boss.def.name; $("bossFill").style.width = Math.max(0, boss.health / boss.maxHealth * 100) + "%"; }
    $("cross").className = p.aimT > 0.5 ? "aim" : "";
    if ((bannerTimer -= dt) <= 0) $("banner").classList.remove("show");
    if ((hitTimer -= dt) <= 0) $("hitmark").className = "";
    hurtFlash = Math.max(0, hurtFlash - dt * 2.5);
    $("hurt").style.opacity = hurtFlash;
  }

  // ---- The main loop ----
  let last = performance.now(), lastBoss = null;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    if (game.state === "playing" || game.state === "over") updateHud(dt);
    const boss = game.robots.find((r) => r.kind === "boss");   // the boss song loops during the fight
    Sound.bossMusic(game.state === "playing" && !!boss, boss && boss !== lastBoss);
    if (boss) lastBoss = boss;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  game.step = (dt) => { game.update(dt); updateHud(dt); renderer.render(scene, camera); };   // (for testing)
  requestAnimationFrame(frame);
})();
