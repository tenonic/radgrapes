// Guns lying on the floor. They spin slowly above a glowing ring so they're easy to spot.
// Walk up to one and press E to equip it.
import * as THREE from "three";
import { GUNS } from "./guns.js";
import { makeGunModel } from "./gunModels.js";
import { glowTexture } from "./textures.js";

const RING = new THREE.RingGeometry(0.45, 0.6, 32).rotateX(-Math.PI / 2);

export function createPickups(scene) {
  const pickups = [];
  let time = 0;

  function drop(gunId, ammo, x, z) {
    const gun = GUNS[gunId];
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const model = makeGunModel(gunId);
    model.scale.setScalar(1.6);
    model.position.y = 0.55;
    group.add(model);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: gun.model.accent, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const ring = new THREE.Mesh(RING, ringMaterial);
    ring.position.y = 0.02;
    group.add(ring);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: gun.model.accent, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.position.y = 0.55;
    glow.scale.setScalar(1.3);
    group.add(glow);

    scene.add(group);
    pickups.push({ gunId, ammo, group, model, materials: [ringMaterial, glow.material], phase: Math.random() * 6 });
  }

  // The closest pickup within `range` of the player, or null.
  function nearest(pos, range) {
    let best = null, bestD = range;
    for (const p of pickups) {
      const d = Math.hypot(p.group.position.x - pos.x, p.group.position.z - pos.z);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  function remove(pickup) {
    const i = pickups.indexOf(pickup);
    if (i < 0) return;
    scene.remove(pickup.group);
    for (const m of pickup.materials) m.dispose();
    pickups.splice(i, 1);
  }

  function update(dt) {
    time += dt;
    for (const p of pickups) {
      p.model.rotation.y += dt * 1.5;
      p.model.position.y = 0.55 + Math.sin(time * 2 + p.phase) * 0.08;
    }
  }

  function clear() {
    while (pickups.length) remove(pickups[0]);
  }

  return { drop, nearest, remove, update, clear };
}
