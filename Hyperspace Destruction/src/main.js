// Starts everything: the 3D renderer, the controls, the screens and the main loop.

(() => {
  THREE.ColorManagement.legacyMode = false;        // true-to-life colors (the colors in the code are normal screen colors)
  // The planet is round: past 120 m from you, the ground (and everything on it) curves down out of sight, like a real
  // horizon. Close by it stays flat, so aiming is exact. (The sky things have no fog, so they don't bend; shadows don't either, and nor do the floating
  // particles, which are always close: on some computers bending them made a big glowing blob.)
  THREE.ShaderChunk.project_vertex = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
#if defined( USE_FOG ) && !defined( DEPTH_PACKING ) && !defined( DISTANCE ) && !defined( FLAT_WORLD )
  vec4 roundP = modelMatrix * mvPosition;
  vec3 roundCam = -vec3(dot(viewMatrix[0].xyz, viewMatrix[3].xyz), dot(viewMatrix[1].xyz, viewMatrix[3].xyz), dot(viewMatrix[2].xyz, viewMatrix[3].xyz));   // (where the camera is; not every material gets cameraPosition)
  float roundD = max(0.0, length(roundP.xz - roundCam.xz) - 120.0);
  roundP.y -= roundD * roundD / 1800.0;
  mvPosition = viewMatrix * roundP;
#else
  mvPosition = modelViewMatrix * mvPosition;
#endif
gl_Position = projectionMatrix * mvPosition;`;
  const canvas = document.getElementById("view");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const post = createPost(renderer);                                // the camera look (post.js)
  const render = () => { post.bloom = 0.55 - (world.indoor || 0) * 0.4; post.render(scene, camera); };   // (less glow indoors: the lights are close)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CFG.camera.fov, 1, 0.1, 3000);
  // ---- Saved things: coins, what you bought and picked (see save.js) ----
  const save = loadSave();
  const store = () => storeSave(save);
  // The planet you picked in the main menu (saved), built before anything else.
  let pickedMap = CFG.maps[save.map] ? save.map : "kessara";
  setPlanet(pickedMap);
  const world = createWorld(scene, renderer);
  const real = addRealism(scene, renderer, world);                  // grass, clouds, rippling water, detailed ground (realism.js)
  if (PLANET.metal) world.base = createBase(scene, world);         // BASE: the metal city and its space cars (base.js)
  if (PLANET.country) world.country = createCountry(scene, world);   // a country you flew to: its airport, town and landmark (country.js)

  const $ = (id) => document.getElementById(id);

  let runCoins = 0;
  const hud = $("hud"), menu = $("menu"), pause = $("pause"), over = $("over"), won = $("won");
  let bannerTimer = 0, hurtFlash = 0, hitTimer = 0, promptShown = null;
  const hex = (c) => "#" + c.toString(16).padStart(6, "0");

  // ---- What the game tells the screen ----
  const hooks = {
    sound(name, at) {
      if (at && at.distanceTo(game.player.pos) > (name.startsWith("boss") ? 200 : 70)) return;        // too far away to hear
      Sound.play(name);
    },
    boom(at, size) { Sound.boom(size, at.distanceTo(camera.position)); },   // every explosion's sound (louder when close)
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
    coins(n) {
      if (!n) return;
      save.coins += n; runCoins += n; store();
      Sound.play("coin");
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
      hud.classList.toggle("driving", ["driving", "flyingcar", "boating", "taxiwait", "taxiride", "trainride"].includes(type) || !!(type && type.startsWith("flight|")));
      if (!type) { el.classList.add("hidden"); return; }
      if (type.startsWith("flight|")) {                             // on a flight: where to and how long is left
        const [, name, left] = type.split("|");
        el.innerHTML = "\u2708 Flight to <b>" + name.toUpperCase() + "</b> &nbsp; " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " left &nbsp; (move the mouse to look around)";
        el.classList.remove("hidden"); return;
      }
      if (type === "ship") el.innerHTML = "<b>E</b> fly the spaceship";
      else if (type === "car") el.innerHTML = "<b>E</b> drive the space car";
      else if (type === "flyer") el.innerHTML = "<b>E</b> fly the flying car";
      else if (type === "boat") el.innerHTML = "<b>E</b> drive the boat";
      else if (type === "taxi") el.innerHTML = "<b>E</b> take a taxi";
      else if (type === "train") el.innerHTML = "<b>E</b> board the subway";
      else if (type === "trainwait") el.innerHTML = "Subway platform: wait here for the train";
      else if (type === "trainride") el.innerHTML = "Riding the subway &nbsp; <b>E</b> get off (at a station)";
      else if (type === "liftUp") el.innerHTML = "<b>E</b> take the elevator up to the roof";
      else if (type === "liftDown") el.innerHTML = "<b>E</b> take the elevator down to the lobby";
      else if (type === "subDown") el.innerHTML = "<b>E</b> go down to the subway";
      else if (type === "subUp") el.innerHTML = "<b>E</b> go up to the street";
      else if (type === "jailDown") el.innerHTML = "<b>E</b> go down to the police jail";
      else if (type === "jailUp") el.innerHTML = "<b>E</b> go up to the street";
      else if (type === "checkin") el.innerHTML = "<b>E</b> check in for a flight";
      else if (type === "flightmenu") el.innerHTML = "Press a number to pick your flight &nbsp; <b>E</b> close";
      else if (type === "taxiwait") el.innerHTML = "<b>1</b>&ndash;<b>8</b> pick where to go &nbsp; <b>E</b> get out";
      else if (type === "taxiride") el.innerHTML = "Sit back and enjoy the ride! &nbsp; <b>E</b> stop here";
      else if (type === "flyingcar") el.innerHTML = "<b>W</b> go &nbsp; <b>A D</b> steer &nbsp; <b>Space</b> up &nbsp; <b>C</b> down &nbsp; <b>Shift</b> boost &nbsp; <b>E</b> get out";
      else if (type === "boating") el.innerHTML = "<b>W</b> go &nbsp; <b>S</b> back &nbsp; <b>A D</b> steer &nbsp; <b>Shift</b> boost &nbsp; <b>E</b> get out";
      else if (type === "driving") el.innerHTML = "<b>W</b> go &nbsp; <b>S</b> back &nbsp; <b>A D</b> steer &nbsp; <b>Shift</b> boost &nbsp; <b>E</b> get out";
      else if (type === "flying") el.innerHTML = "<b>E</b> get out &nbsp; <b>Space</b> up &nbsp; <b>C</b> down &nbsp; <b>Shift</b> boost";
      else el.innerHTML = "<b>P</b> pick up <span style='color:" + hex(CFG.guns[type].color) + "'>" + CFG.guns[type].name + "</span>";
      el.classList.remove("hidden");
    },
    taxiMenu(list, title) {                                         // the taxi's list of places, or the flights at the airport (null hides it)
      $("taxiMenu").classList.toggle("hidden", !list);
      if (list) $("taxiMenu").querySelector("h3").innerHTML = title || "TAXI &mdash; WHERE TO?";
      if (list) $("taxiList").innerHTML = list.map((p, i) => `<div class="${p.here ? "here" : ""}"><b>${i + 1}</b>${p.name}${p.here ? " <i>(you are here)</i>" : ""}</div>`).join("");
    },
    fade(text) {                                                    // the elevator: a dark screen with the floor number
      const el = $("liftFade");
      el.classList.toggle("on", !!text);
      if (text) $("liftText").textContent = text;
    },
    cockpit(on) { $("cockpit").classList.toggle("hidden", !on); },
    flyTo(id) {                                                     // a flight is nearly over: on to the country (or BASE) you're flying to
      save.map = id; store();
      goToPage("index.html", save, "fly");
    },
    leavePlanet() {                                                 // you flew up out of the sky: off to space
      $("fade").style.transition = "opacity 1.4s"; $("fade").style.background = "#000";
      requestAnimationFrame(() => ($("fade").style.opacity = 1));
      hooks.banner("LEAVING " + PLANET.name.toUpperCase());
      save.map = pickedMap; store();
      setTimeout(() => goToPage("space.html", save, "launch"), 1500);
    },
    levelComplete() {
      Sound.play("win");
      game.input.keys = {}; game.input.fire = game.input.aim = false;   // you stop moving and shooting
      const ids = Object.keys(CFG.maps).filter((id) => !CFG.maps[id].hidden), next = ids[(ids.indexOf(pickedMap) + 1) % ids.length];
      if (!save.done.includes(pickedMap)) save.done.push(pickedMap);
      const bonus = CFG.coins.level;
      save.coins += bonus; runCoins += bonus; store();
      setTimeout(() => {
        $("wonPlanet").textContent = PLANET.name;
        $("wonScore").textContent = game.score;
        $("wonKills").textContent = game.kills;
        $("wonCoins").textContent = runCoins + " (+" + bonus + " bonus)";
        $("nextBtn").textContent = "NEXT PLANET: " + CFG.maps[next].name;
        $("nextBtn").onclick = () => { save.map = next; store(); location.reload(); };
        won.classList.remove("hidden");
        hud.classList.add("hidden");
        if (document.pointerLockElement) document.exitPointerLock();
      }, 2500);
    },
    gameOver() {
      Sound.play("over");
      setTimeout(() => {
        $("overScore").textContent = game.score;
        $("overWave").textContent = game.wave;
        $("overKills").textContent = game.kills;
        $("overCoins").textContent = runCoins;
        over.classList.remove("hidden");
        hud.classList.add("hidden");
        if (document.pointerLockElement) document.exitPointerLock();
      }, 1400);
    }
  };
  const game = createGame(scene, camera, world, hooks);
  game.setSkin(save.skin);
  game.setShip(save.ship);
  game.applyStats(save);                                           // your ship and upgrades
  game.showGun(save.loadout[0] || "pulse");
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
    if (game.state === "menu") game.start(save.loadout);
    else game.state = "playing";
    lock();
  }
  $("playBtn").onclick = play;
  $("spaceBtn").onclick = () => goToPage("space.html", save);        // Space Mode is its own page (your save goes along)
  $("baseBtn").classList.toggle("on", !!PLANET.metal);
  $("baseBtn").onclick = () => {                                    // BASE: the metal city (built when the page loads)
    if (PLANET.metal) { play(); return; }
    save.map = "base";
    goToPage("index.html", save, "land");
  };
  if (location.hash === "#fly") {                                   // you're flying in: start right away, coming in to land
    history.replaceState(null, "", location.pathname);
    play();
    game.arrive();
  }
  if (location.hash === "#land") {                                  // you landed here from Space Mode: start right away
    history.replaceState(null, "", location.pathname);
    play();
    hooks.banner((PLANET.peaceful ? "WELCOME TO " : "LANDED ON ") + PLANET.name.toUpperCase());
  }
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
    Sound.start();
    if (!document.pointerLockElement) lock();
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
    if (game.taxiMenuOpen() && /^Digit[1-9]$/.test(e.code)) game.taxiGo(+e.code.slice(5) - 1);   // in a taxi: pick a place
    else if (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3") game.switchTo(+e.code.slice(5) - 1);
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

  // ---- The shop: skins and guns, bought with coins ----
  const hex6 = (c) => "#" + c.toString(16).padStart(6, "0");
  let shopTab = "skins", shopFrom = null, preview = null, previewShip = save.ship;
  const refund = (price) => Math.floor(price / 2);                 // selling gives back half the price
  const sellBtn = (act, id, price) => `<button class="sell" data-act="${act}" data-id="${id}">SELL +${refund(price)}</button>`;
  function openShop(from) {
    shopFrom = from;
    from.classList.add("hidden");
    $("shop").classList.remove("hidden");
    preview = save.skin;
    renderShop();
  }
  function closeShop() {
    $("shop").classList.add("hidden");
    shopFrom.classList.remove("hidden");
    game.shopView = false;
    game.setSkin(save.skin);                      // back to the skin you're wearing
    game.showGun(save.loadout[0] || "pulse");
    game.setShip(save.ship);                      // and the ship you fly
  }
  function renderShop() {
    $("shopCoins").textContent = save.coins;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.dataset.tab === shopTab));
    game.shopView = shopTab === "ships" ? "ship" : true;      // ships: the camera turns to your spaceship
    let html = "";
    if (shopTab === "ships") {
      const pct = (x) => (x >= 1 ? "+" : "") + Math.round((x - 1) * 100) + "%";
      for (const [id, k] of Object.entries(CFG.ships)) {
        const owned = save.ships.includes(id), flying = save.ship === id;
        const stats = `Speed ${pct(k.speed)} · Health ${pct(k.health)}<br>Damage ${pct(k.damage)} · Fire rate ${pct(1 / k.every)} · ${k.look.guns} lasers`;
        const btn = (flying ? `<span class="tag">FLYING</span>` : owned ? `<button data-act="fly" data-id="${id}">FLY IT</button>`
          : `<button data-act="buy-ship" data-id="${id}" ${save.coins < k.price ? "disabled" : ""}>BUY ${k.price}</button>`)
          + (owned && k.price ? sellBtn("sell-ship", id, k.price) : "");
        html += `<div class="card${previewShip === id ? " sel" : ""}" style="--c:${hex6(k.look.glow)}" data-act="see-ship" data-id="${id}"><div class="gunbar"></div><b>${k.name}</b><small>${k.about}</small><div class="shipstats">${stats}</div>${btn}</div>`;
      }
    } else if (shopTab === "skins") {
      for (const [id, k] of Object.entries(CFG.skins)) {
        const owned = save.skins.includes(id), worn = save.skin === id;
        const swatch = `background: linear-gradient(135deg, ${hex6(k.armor)} 0 40%, ${hex6(k.trim)} 40% 60%, ${hex6(k.visor)} 60% 80%, ${hex6(k.glow)} 80%)`;
        const btn = worn ? `<span class="tag">WEARING</span>` : owned ? `<button data-act="wear" data-id="${id}">WEAR</button>`
          : `<button data-act="buy-skin" data-id="${id}" ${save.coins < k.price ? "disabled" : ""}>BUY ${k.price}</button>`;
        const sell = owned && k.price ? sellBtn("sell-skin", id, k.price) : "";
        html += `<div class="card${preview === id ? " sel" : ""}" data-act="preview" data-id="${id}"><div class="swatch" style="${swatch}"></div><b>${k.name}</b>${btn}${sell}</div>`;
      }
    } else {
      for (const id of ["pulse", ...Object.keys(CFG.shopGuns)]) {
        const gun = CFG.guns[id], price = CFG.shopGuns[id] || 0, owned = save.guns.includes(id), slot = save.loadout.indexOf(id);
        const stats = `${gun.damage}${gun.pellets ? "×" + gun.pellets : ""} dmg · ${gun.magazine} ammo${gun.chain ? " · chains" : ""}${gun.rocket ? " · explodes" : ""}${CFG.shopGuns[id] && !["storm", "scatter", "rail", "nova", "pulse"].includes(id) ? " · shop only" : ""}`;
        const btn = !owned ? `<button data-act="buy-gun" data-id="${id}" ${save.coins < price ? "disabled" : ""}>BUY ${price}</button>`
          : slot >= 0 ? `<button class="on" data-act="unequip" data-id="${id}">SLOT ${slot + 1} ✓</button>`
          : `<button data-act="equip" data-id="${id}" ${save.loadout.length >= CFG.slots ? "disabled" : ""}>EQUIP</button>`;
        const sell = owned && price ? sellBtn("sell-gun", id, price) : "";
        html += `<div class="card" style="--c:${hex6(gun.color)}" data-act="show-gun" data-id="${id}"><div class="gunbar"></div><b style="color:${hex6(gun.color)}">${gun.name}</b><small>${stats}</small>${btn}${sell}</div>`;
      }
    }
    $("shopGrid").innerHTML = html;
    $("shopHint").textContent = shopTab === "skins" ? "Click a skin to try it on." : shopTab === "ships" ? "Click a ship to look at it. Stats are compared to the Star Hopper."
      : "You start each game with your equipped guns (up to " + CFG.slots + ").";
  }
  $("shopGrid").addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const id = el.dataset.id, act = el.dataset.act;
    if (act === "preview") { preview = id; game.setSkin(id); }
    if (act === "show-gun") game.showGun(id);
    if (act === "buy-skin" && save.coins >= CFG.skins[id].price) {
      save.coins -= CFG.skins[id].price; save.skins.push(id); save.skin = preview = id; game.setSkin(id); Sound.play("buy");
    }
    if (act === "wear") { save.skin = preview = id; game.setSkin(id); }
    if (act === "see-ship") { previewShip = id; game.setShip(id); }
    if (act === "buy-ship" && save.coins >= CFG.ships[id].price) {
      save.coins -= CFG.ships[id].price; save.ships.push(id); save.ship = previewShip = id; game.setShip(id); Sound.play("buy");
    }
    if (act === "fly") { save.ship = previewShip = id; game.setShip(id); }
    if (act === "sell-skin" && save.skins.includes(id)) {
      save.skins.splice(save.skins.indexOf(id), 1); save.coins += refund(CFG.skins[id].price); Sound.play("buy");
      if (save.skin === id) save.skin = "classic";                 // you can't wear what you sold
      preview = save.skin; game.setSkin(save.skin);
    }
    if (act === "sell-gun" && save.guns.includes(id)) {
      save.guns.splice(save.guns.indexOf(id), 1); save.coins += refund(CFG.shopGuns[id]); Sound.play("buy");
      if (save.loadout.includes(id)) save.loadout.splice(save.loadout.indexOf(id), 1);
      if (!save.loadout.length) save.loadout.push("pulse");
      game.showGun(save.loadout[0]);
    }
    if (act === "sell-ship" && save.ships.includes(id)) {
      save.ships.splice(save.ships.indexOf(id), 1); save.coins += refund(CFG.ships[id].price); Sound.play("buy");
      if (save.ship === id) save.ship = "hopper";                  // back to the Star Hopper
      previewShip = save.ship; game.setShip(save.ship);
    }
    if (act === "buy-ship" || act === "fly" || act === "sell-ship") game.applyStats(save);
    if (act === "buy-gun" && save.coins >= CFG.shopGuns[id]) {
      save.coins -= CFG.shopGuns[id]; save.guns.push(id); Sound.play("buy");
      if (save.loadout.length < CFG.slots) save.loadout.push(id);
      game.showGun(id);
    }
    if (act === "equip" && save.loadout.length < CFG.slots) { save.loadout.push(id); game.showGun(id); }
    if (act === "unequip" && save.loadout.length > 1) save.loadout.splice(save.loadout.indexOf(id), 1);
    e.stopPropagation();
    store();
    renderShop();
  });
  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => { shopTab = t.dataset.tab; renderShop(); }));
  $("shopBtn").onclick = () => { Sound.start(); openShop(menu); };

  // ---- Picking a planet in the main menu (the page reloads to build it) ----
  $("maps").innerHTML = Object.entries(CFG.maps).filter(([, m]) => !m.hidden).map(([id, m]) =>
    `<button class="map${id === pickedMap ? " on" : ""}" data-id="${id}"><b>${m.name}${save.done.includes(id) ? " ✓" : ""}</b><small>${m.about}</small></button>`).join("");
  $("maps").addEventListener("click", (e) => {
    const b = e.target.closest(".map");
    if (!b || b.dataset.id === pickedMap) return;
    save.map = b.dataset.id;
    store();
    location.reload();
  });
  $("overShopBtn").onclick = () => openShop(over);
  $("wonAgainBtn").onclick = () => location.reload();
  $("wonShopBtn").onclick = () => openShop(won);
  $("shopBack").onclick = closeShop;

  // ---- The Upgrade Zone: make your ranger and your ship stronger ----
  let upFrom = null;
  function openUpgrades(from) {
    Sound.start();
    upFrom = from;
    from.classList.add("hidden");
    $("upzone").classList.remove("hidden");
    game.shopView = true;
    renderUpgrades();
  }
  function renderUpgrades() {
    const U = CFG.upgrades;
    $("upCoins").textContent = save.coins;
    let html = "";
    for (const [side, title] of [["player", "YOUR RANGER"], ["ship", "YOUR SPACESHIP"]]) {
      html += `<div class="uphead">${title}</div>`;
      for (const [k, u] of Object.entries(U[side])) {
        const lv = save.upgrades[side + "." + k] || 0, cost = U.cost[lv];
        const pips = U.cost.map((_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("");
        const btn = lv >= U.cost.length ? `<span class="max">MAX</span>`
          : `<button data-key="${side}.${k}" ${save.coins < cost ? "disabled" : ""}>UPGRADE ${cost}</button>`;
        const sell = lv > 0 ? `<button class="sell" data-sell="${side}.${k}">SELL +${refund(U.cost[lv - 1])}</button>` : `<span></span>`;
        html += `<div class="uprow"><div><b>${u.name}</b><small>${u.about} per level</small></div><div class="pips">${pips}</div>${btn}${sell}</div>`;
      }
    }
    $("upList").innerHTML = html;
  }
  $("upList").addEventListener("click", (e) => {
    const sb = e.target.closest("button[data-sell]");
    if (sb) {                                                     // sell one level back, for half its price
      const key = sb.dataset.sell, lv = save.upgrades[key] || 0;
      if (lv <= 0) return;
      save.upgrades[key] = lv - 1;
      save.coins += refund(CFG.upgrades.cost[lv - 1]);
      Sound.play("buy");
      store(); game.applyStats(save); renderUpgrades();
      return;
    }
    const b = e.target.closest("button[data-key]");
    if (!b) return;
    const key = b.dataset.key, lv = save.upgrades[key] || 0, cost = CFG.upgrades.cost[lv];
    if (cost == null || save.coins < cost) return;
    save.coins -= cost;
    save.upgrades[key] = lv + 1;
    Sound.play("buy");
    store();
    game.applyStats(save);
    renderUpgrades();
  });
  $("upBack").onclick = () => { $("upzone").classList.add("hidden"); upFrom.classList.remove("hidden"); game.shopView = false; };
  $("upBtn").onclick = () => openUpgrades(menu);
  $("overUpBtn").onclick = () => openUpgrades(over);
  $("wonUpBtn").onclick = () => openUpgrades(won);
  game.save = save;                       // (for testing)

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    post.setSize(innerWidth, innerHeight);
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
    Sound.engine(game.state !== "playing" ? 0 : p.inShip ? 0.25 + game.ship.throttle * 0.6 : p.inCar ? 0.12 + Math.min(1, Math.abs(p.inCar.speed) / 48) * 0.5 : 0);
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
    const inv = game.invasion;
    $("wave").textContent = PLANET.peaceful ? PLANET.name.toUpperCase() + (world.clock ? " · " + world.clock() : "") : "WAVE " + Math.max(1, game.wave);
    $("left").textContent = PLANET.peaceful && !(inv && inv.active) ? "PEACEFUL" : PLANET.enemyWord + " LEFT: " + (game.robots.length + (game.toSpawn || 0));
    $("score").textContent = "SCORE " + game.score;
    const boss = game.robots.find((r) => r.isBoss);
    $("coins").textContent = "COINS " + save.coins;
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
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));   // (never backwards)
    last = now;
    game.update(dt);
    world.tick(dt, camera.position);
    real.update(dt, camera.position);
    if (game.state === "playing" || game.state === "over" || game.state === "won") updateHud(dt);
    const boss = game.robots.find((r) => r.isBoss);   // the boss song loops during the fight
    Sound.bossMusic(game.state === "playing" && !!boss, boss && boss !== lastBoss, boss && boss.kind === "tree" ? "tree" : "boss");
    if (boss) lastBoss = boss;
    render();
    requestAnimationFrame(frame);
  }
  game.step = (dt) => { game.update(dt); world.tick(dt, camera.position); real.update(dt, camera.position); updateHud(dt); render(); };   // (for testing)
  requestAnimationFrame(frame);
})();
