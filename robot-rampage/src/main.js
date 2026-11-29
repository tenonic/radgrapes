// Starts the game and runs the game loop. It also moves the game between its stages:
//
//   start      title screen (click to play)
//   banner     "LEVEL n" on screen; you can look around but not move yet
//   playing    the fight. Levels 1–9 have 3 stages (rooms): when every robot in a room is
//              down, the double doors to the next room open and "STAGE n" shows briefly.
//   clear      every robot in the last stage is down; short pause before the next level
//   ko         your health ran out: the view turns to the robot that got you, "K.O."
//   countdown  3, 2, 1, then the level restarts
//   win        "YOU WIN" after the boss
//   credits    the credits roll
//   end        "Click to play again"
import * as THREE from "three";
import { createScene } from "./scene.js";
import { createInput } from "./input.js";
import { createPlayer } from "./player.js";
import { createWeapons } from "./weapons.js";
import { createProjectiles } from "./projectiles.js";
import { createRobots } from "./robots.js";
import { createPickups } from "./pickups.js";
import { createEffects } from "./effects.js";
import { createHud } from "./hud.js";
import { createMusic } from "./music.js";
import { buildStation } from "./station.js";
import { LEVELS } from "./levels.js";
import { GUNS } from "./guns.js";
import { segmentSphere } from "./collision.js";
import {
  unlockAudio, playPlayerHurt, playKO, playBeep, playLevelUp, playWin, playExplosion, playDoorOpen
} from "./sounds.js";
import {
  PLAYER_MAX_HEALTH, PICKUP_RANGE, KO_SECONDS, COUNTDOWN_SECONDS, LEVEL_CLEAR_DELAY,
  LEVEL_BANNER_SECONDS, WIN_SECONDS, STAGE_MESSAGE_SECONDS
} from "./config.js";

const view = createScene();
const { scene, camera } = view;
const input = createInput(view.renderer.domElement);
const hud = createHud();
const effects = createEffects(scene);
const projectiles = createProjectiles(scene, effects);
const robots = createRobots(scene, effects);
const pickups = createPickups(scene);
const player = createPlayer(camera);
const weapons = createWeapons(camera, view.weaponScene, projectiles);
const music = createMusic();

// The normal levels share one song; each boss level has its own.
const songFor = (n) => LEVELS[n - 1].song || "main";

let station = null;
let levelNumber = 1;
let stage = 0;          // which stage (room) of the level the fight is in, from 0
let stageMessage = 0;   // seconds left to show "STAGE n"
let state = "start";
let timer = 0;
let paused = false;
let killer = null;
let shownCount = "";   // the number currently shown in the countdown

// For the K.O. camera move.
const koFrom = new THREE.Vector3(), koTo = new THREE.Vector3();
const koFromQ = new THREE.Quaternion(), koToQ = new THREE.Quaternion();
const looker = new THREE.PerspectiveCamera();
const tmp = new THREE.Vector3();

function loadLevel(n) {
  levelNumber = n;
  if (station) station.dispose();
  projectiles.clear();
  robots.clear();
  pickups.clear();
  effects.clear();

  const level = LEVELS[n - 1];
  station = buildStation(level, scene);
  // Every stage's robots are placed now. The ones behind closed doors can't see the
  // player, so they wait until their doors open.
  level.stages.forEach((s, k) => {
    const rz = station.roomZ[k];
    for (const [x, z, gun] of s.robots) {
      robots.spawn({ x, z: rz + z, gun, ...level.robot, accent: level.accent, stage: k }, station.boxes);
    }
    if (s.boss) {
      robots.spawn({ x: s.boss[0], z: rz + s.boss[1], boss: s.boss[2], accent: level.accent, accuracy: 0, stage: k }, station.boxes);
    }
  });
  player.reset(0, station.startZ);
  weapons.reset();
  killer = null;
  stage = 0;
  stageMessage = 0;

  hud.setLevel(n, stage, level.stages.length);
  hud.setRobotsLeft(robots.aliveCount(stage));
  hud.setHealth(player.health, PLAYER_MAX_HEALTH);
  hud.setWeapon(weapons.hudInfo());
}

// ---- Damage ----

function damageRobot(robot, amount) {
  const fellApart = robots.damage(robot, amount, player.pos);
  if (!fellApart) return;
  if (robot.gunId) pickups.drop(robot.gunId, GUNS[robot.gunId].mag, robot.pos.x, robot.pos.z);
  hud.setRobotsLeft(robots.aliveCount(stage));
}

function hurtPlayer(amount, owner) {
  if (state !== "playing") return;
  player.health -= amount;
  hud.hurt();
  hud.setHealth(player.health, PLAYER_MAX_HEALTH);
  playPlayerHurt();
  if (player.health <= 0) knockOut(owner);
}

// What shots need to know about the world (see projectiles.js).
const world = {
  get shotBoxes() { return station.shotBoxes; },
  robots: robots.list,
  robotHitT: robots.hitT,
  playerHitT(p, q) {
    let best = null;
    for (const [y, r] of [[1.0, 0.45], [1.5, 0.3]]) {
      tmp.set(player.pos.x, y, player.pos.z);
      const t = segmentSphere(p, q, tmp, r);
      if (t !== null && (best === null || t < best)) best = t;
    }
    return best;
  },
  hitRobot: (robot, damage) => damageRobot(robot, damage),
  hitPlayer: (damage, owner) => hurtPlayer(damage, owner),
  explode(pos, radius, damage, fromPlayer, owner, color) {
    effects.explosion(pos, radius, color);
    playExplosion(fromPlayer ? 1 : 0.6);
    if (fromPlayer) {
      for (const robot of robots.list) {
        if (robot.dead) continue;
        const d = Math.hypot(robot.pos.x - pos.x, 1.2 * robot.scale - pos.y, robot.pos.z - pos.z) - robot.radius;
        if (d < radius) damageRobot(robot, damage * (1 - 0.6 * Math.max(0, d) / radius));
      }
    } else {
      const d = Math.hypot(player.pos.x - pos.x, 1.2 - pos.y, player.pos.z - pos.z);
      if (d < radius) hurtPlayer(damage * (1 - 0.6 * d / radius), owner);
    }
  }
};

// ---- Stages ----

function knockOut(owner) {
  state = "ko";
  timer = KO_SECONDS;
  killer = owner;
  stageMessage = 0;
  hud.showBig("K.O.", "ko");
  music.stop();
  hud.setPlaying(false);
  hud.setPrompt("");
  playKO();

  // Swing the camera around to look at the robot that did it.
  koFrom.copy(camera.position);
  koFromQ.copy(camera.quaternion);
  koTo.copy(koFrom);
  koToQ.copy(koFromQ);
  if (killer) {
    const head = robots.headPosition(killer);
    const toPlayer = tmp.set(player.pos.x - killer.pos.x, 0, player.pos.z - killer.pos.z);
    if (toPlayer.lengthSq() < 1e-6) toPlayer.set(0, 0, 1);
    toPlayer.normalize();
    koTo.copy(head).addScaledVector(toPlayer, 3 * killer.scale);
    koTo.y = head.y + 0.3 * killer.scale;
    looker.position.copy(koTo);
    looker.lookAt(head);
    koToQ.copy(looker.quaternion);
  }
}

function startPlaying() {
  state = "playing";
  hud.hideBig();
  hud.setPlaying(true);
  if (!input.locked) pause();
}

// Every robot in this stage is down: open the doors to the next room.
function nextStage() {
  const stages = LEVELS[levelNumber - 1].stages.length;
  station.openDoor(stage);
  stage++;
  playDoorOpen();
  hud.setLevel(levelNumber, stage, stages);
  hud.setRobotsLeft(robots.aliveCount(stage));
  hud.showBig("STAGE " + (stage + 1), "level");
  stageMessage = STAGE_MESSAGE_SECONDS;
}

function pause() {
  paused = true;
  music.stop();
  hud.showOverlay("PAUSED", "Click to keep playing");
}

function startLevelBanner(n) {
  loadLevel(n);
  state = "banner";
  timer = LEVEL_BANNER_SECONDS;
  hud.showBig("LEVEL " + n, "level");
  music.play(songFor(n));
  hud.setPlaying(true);
}

// Clicking the start / pause / play-again screen.
hud.onOverlayClick(() => {
  unlockAudio();
  input.lock();
  if (state === "start" || state === "end") {
    hud.hideOverlay();
    startLevelBanner(1);
    playLevelUp();
  }
});

document.addEventListener("pointerlockchange", () => {
  if (input.locked) {
    if (paused) {
      paused = false;
      hud.hideOverlay();
      music.play(songFor(levelNumber));
    }
  } else if (["banner", "playing", "clear"].includes(state)) {
    pause();
  }
});

// ---- Game loop ----

function step(dt) {
  const acting = state === "playing" || state === "clear";

  if (state === "banner" || acting) player.look(input);
  else input.takeMouse();
  if (acting) player.move(dt, input, station.boxes);
  if (state !== "ko" && state !== "countdown") player.placeCamera();
  camera.updateMatrixWorld();

  weapons.update(dt, input, acting, acting && player.moving);

  // Equip a gun from the floor with E.
  if (acting) {
    const near = pickups.nearest(player.pos, PICKUP_RANGE);
    hud.setPrompt(near ? "Press E to equip " + GUNS[near.gunId].name : "");
    if (near && input.wasPressed("KeyE")) {
      const { x, z } = near.group.position;
      pickups.remove(near);
      const dropped = weapons.equip(near.gunId, near.ammo);
      if (dropped) pickups.drop(dropped.id, dropped.ammo, x, z);
    }
  }

  robots.update(dt, {
    player, camera, projectiles,
    boxes: station.boxes,
    boundsAt: station.boundsAt,
    canAttack: state === "playing",
    frozen: state === "banner" || state === "ko" || state === "countdown"
  });
  projectiles.update(dt, world);
  station.update(dt);
  pickups.update(dt);
  effects.update(dt);
  hud.setWeapon(weapons.hudInfo());

  if (stageMessage > 0) {
    stageMessage -= dt;
    if (stageMessage <= 0 && state === "playing") hud.hideBig();
  }

  // Move between stages.
  timer -= dt;
  switch (state) {
    case "banner":
      if (timer <= 0) startPlaying();
      break;

    case "playing":
      if (robots.aliveCount(stage) === 0 && stage < LEVELS[levelNumber - 1].stages.length - 1) {
        nextStage();
      } else if (robots.aliveCount() === 0) {
        state = "clear";
        timer = LEVEL_CLEAR_DELAY;
      }
      break;

    case "clear":
      if (timer <= 0) {
        hud.setPrompt("");
        if (levelNumber === LEVELS.length) {
          state = "win";
          timer = WIN_SECONDS;
          hud.setPlaying(false);
          hud.showBig("YOU WIN", "win");
          playWin();
          music.stop();
        } else {
          startLevelBanner(levelNumber + 1);
          playLevelUp();
        }
      }
      break;

    case "ko": {
      const k = Math.min(1, (KO_SECONDS - timer) / 0.7);
      const e = k * k * (3 - 2 * k);
      camera.position.lerpVectors(koFrom, koTo, e);
      camera.quaternion.slerpQuaternions(koFromQ, koToQ, e);
      if (timer <= 0) {
        state = "countdown";
        timer = COUNTDOWN_SECONDS;
        shownCount = String(COUNTDOWN_SECONDS);
        hud.showBig(shownCount, "count");
        playBeep();
      }
      break;
    }

    case "countdown": {
      const shown = String(Math.ceil(timer));
      if (timer > 0 && shown !== shownCount) {
        shownCount = shown;
        hud.showBig(shown, "count");
        playBeep();
      }
      if (timer <= 0) {
        playBeep(true);
        loadLevel(levelNumber);
        music.play(songFor(levelNumber));
        startPlaying();
      }
      break;
    }

    case "win":
      if (timer <= 0) {
        hud.hideBig();
        state = "credits";
        input.unlock();
        music.play("main");
        hud.rollCredits(() => {
          music.stop();
          state = "end";
          hud.showOverlay("YOU WIN", "Click to play again", false);
        });
      }
      break;
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused && state !== "start" && state !== "end" && state !== "credits") step(dt);
  if (input.wasPressed("KeyM")) music.toggleMute();
  hud.update(dt);
  view.render(["banner", "playing", "clear"].includes(state));
  input.endFrame();
}

// Show level 1 behind the title screen.
loadLevel(1);
player.placeCamera();
hud.setPlaying(false);
hud.showOverlay("ROBOT RAMPAGE", "Click to play");
requestAnimationFrame(frame);
