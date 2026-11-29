// The player's guns: the 3-slot inventory, shooting, reloading (R), switching (1/2/3 or
// the scroll wheel), and the gun model shown in the player's hand.
import * as THREE from "three";
import { GUNS } from "./guns.js";
import { makeGunModel } from "./gunModels.js";
import { MAX_GUNS } from "./config.js";
import { glowTexture } from "./textures.js";
import { playShot, playReload, playReloadDone, playEmpty, playSwitch, playEquip } from "./sounds.js";

const HAND = new THREE.Vector3(0.24, -0.24, -0.5);   // where the gun sits in view

export function createWeapons(camera, weaponScene, projectiles) {
  const slots = [];          // { id, ammo }
  let current = 0;
  let cooldown = 0;
  let reloadTimer = 0;       // > 0 while reloading
  let switchTimer = 0;       // gun swinging back up after a switch
  let recoil = 0;
  let sway = 0;

  const holder = new THREE.Group();
  holder.position.copy(HAND);
  weaponScene.add(holder);
  let model = null;

  const muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  muzzleFlash.visible = false;
  let flashTimer = 0;

  function gun() {
    return GUNS[slots[current].id];
  }

  function showModel() {
    if (model) holder.remove(model);
    model = makeGunModel(slots[current].id);
    model.rotation.y = 0.04;
    holder.add(model);
    model.add(muzzleFlash);
    muzzleFlash.position.copy(model.userData.muzzle);
    muzzleFlash.material.color.setHex(gun().color);
    reloadTimer = 0;
    switchTimer = 0.25;
  }

  // Start of every level (and restart): just the classic pistol.
  function reset() {
    slots.length = 0;
    slots.push({ id: "pistol", ammo: GUNS.pistol.mag });
    current = 0;
    cooldown = 0;
    recoil = 0;
    showModel();
  }

  function select(i) {
    if (i < 0 || i >= slots.length || i === current) return;
    current = i;
    playSwitch();
    showModel();
  }

  function startReload() {
    const s = slots[current];
    if (reloadTimer > 0 || s.ammo >= gun().mag) return;
    reloadTimer = gun().reload;
    playReload();
  }

  function fire() {
    const g = gun();
    const s = slots[current];
    if (s.ammo <= 0) {
      playEmpty();
      startReload();
      cooldown = 0.25;
      return;
    }
    s.ammo--;
    cooldown = g.interval;
    recoil = Math.min(1, recoil + (g.damage * g.pellets > 60 ? 1 : 0.5));

    // Shots start at the gun's muzzle and fly toward the middle of the screen.
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const aimPoint = camera.position.clone().addScaledVector(forward, 30);
    const muzzle = camera.localToWorld(new THREE.Vector3(0.2, -0.18, -0.7));
    const base = aimPoint.sub(muzzle).normalize();
    for (let i = 0; i < g.pellets; i++) {
      const dir = base.clone();
      dir.x += (Math.random() - 0.5) * 2 * g.spread;
      dir.y += (Math.random() - 0.5) * 2 * g.spread;
      dir.z += (Math.random() - 0.5) * 2 * g.spread;
      projectiles.spawn(muzzle, dir, g, { fromPlayer: true });
    }
    playShot(g.sound);
    if (g.kind !== "flame") {
      muzzleFlash.visible = true;
      muzzleFlash.scale.setScalar(g.pellets > 1 || g.splash ? 0.35 : 0.2);
      flashTimer = 0.05;
    }
    if (s.ammo === 0) startReload();
  }

  // active = the player can act (not paused, not knocked out)
  function update(dt, input, active, moving) {
    cooldown -= dt;
    const wheel = input.takeWheel();
    if (active) {
      if (input.wasPressed("Digit1")) select(0);
      if (input.wasPressed("Digit2")) select(1);
      if (input.wasPressed("Digit3")) select(2);
      if (wheel !== 0 && slots.length > 1) select((current + wheel + slots.length) % slots.length);
      if (input.wasPressed("KeyR")) startReload();
    }

    if (reloadTimer > 0) {
      reloadTimer -= dt;
      if (reloadTimer <= 0) {
        reloadTimer = 0;
        slots[current].ammo = gun().mag;   // spare ammo never runs out
        playReloadDone();
      }
    } else if (active && input.mouseDown && cooldown <= 0 && switchTimer <= 0) {
      fire();
    }

    // Animate the gun in the hand.
    if (switchTimer > 0) switchTimer -= dt;
    recoil = Math.max(0, recoil - dt * 6);
    if (moving) sway += dt * 9;
    const reloadDip = reloadTimer > 0 ? Math.sin((1 - reloadTimer / gun().reload) * Math.PI) : 0;
    const switchDip = Math.max(0, switchTimer / 0.25);
    holder.position.set(
      HAND.x + (moving ? Math.sin(sway) * 0.012 : 0),
      HAND.y - reloadDip * 0.15 - switchDip * 0.3 + (moving ? Math.abs(Math.cos(sway)) * 0.01 : 0),
      HAND.z + recoil * 0.06
    );
    holder.rotation.set(recoil * 0.15 - reloadDip * 0.9, 0, reloadDip * 0.3);

    if (flashTimer > 0) {
      flashTimer -= dt;
      if (flashTimer <= 0) muzzleFlash.visible = false;
    }
  }

  // Pick up a gun from the floor. Returns the gun to drop in exchange, or null.
  function equip(id, ammo) {
    playEquip();
    if (slots.length < MAX_GUNS) {
      slots.push({ id, ammo });
      current = slots.length - 1;
      showModel();
      return null;
    }
    const dropped = slots[current];
    slots[current] = { id, ammo };
    showModel();
    return dropped;
  }

  function hudInfo() {
    const s = slots[current];
    return {
      name: gun().name,
      ammo: s.ammo,
      mag: gun().mag,
      reloading: reloadTimer > 0,
      slots: slots.map((x) => GUNS[x.id].name),
      current
    };
  }

  return { reset, update, equip, hudInfo };
}
