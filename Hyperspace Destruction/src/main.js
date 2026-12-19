// Starts everything: the 3D renderer, the controls, the screens and the main loop.

(() => {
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
  let bannerTimer = 0, hurtFlash = 0, hitTimer = 0;

  // ---- What the game tells the screen ----
  const hooks = {
    sound(name, at) {
      if (at && at.distanceTo(game.player.pos) > 70) return;        // too far away to hear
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
    banner(text) { const b = $("banner"); b.textContent = text; b.classList.add("show"); bannerTimer = 2.2; },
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
    if (e.code === "Space") e.preventDefault();
    if (e.code === "KeyP") { if (document.pointerLockElement) document.exitPointerLock(); pauseGame(); }
  });
  window.addEventListener("keyup", (e) => { game.input.keys[e.code] = false; });
  window.addEventListener("blur", () => { game.input.keys = {}; game.input.fire = game.input.aim = false; });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // ---- The screen (HUD) ----
  function updateHud(dt) {
    const p = game.player, P = CFG.player;
    $("healthFill").style.width = (p.health / P.health * 100) + "%";
    $("shieldFill").style.width = (p.shield / P.shield * 100) + "%";
    $("healthNum").textContent = Math.ceil(p.health);
    $("shieldNum").textContent = Math.ceil(p.shield);
    $("ammo").textContent = p.reloading > 0 ? "RELOADING" : p.ammo + " / " + CFG.blaster.magazine;
    $("ammo").className = p.reloading > 0 || p.ammo <= 6 ? "low" : "";
    $("wave").textContent = "WAVE " + Math.max(1, game.wave);
    $("left").textContent = "ROBOTS LEFT: " + (game.robots.length + (game.toSpawn || 0));
    $("score").textContent = "SCORE " + game.score;
    $("cross").className = p.aimT > 0.5 ? "aim" : "";
    if ((bannerTimer -= dt) <= 0) $("banner").classList.remove("show");
    if ((hitTimer -= dt) <= 0) $("hitmark").className = "";
    hurtFlash = Math.max(0, hurtFlash - dt * 2.5);
    $("hurt").style.opacity = hurtFlash;
  }

  // ---- The main loop ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt);
    if (game.state === "playing" || game.state === "over") updateHud(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  game.step = (dt) => { game.update(dt); updateHud(dt); renderer.render(scene, camera); };   // (for testing)
  requestAnimationFrame(frame);
})();
