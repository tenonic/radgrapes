// Short visual effects: sparks when a shot hits, glowing flashes, and explosions.
import * as THREE from "three";
import { glowTexture } from "./textures.js";

export function createEffects(scene) {
  const live = [];   // { object, update(dt) -> false when finished }

  function flash(pos, color, size, life) {
    const material = new THREE.SpriteMaterial({
      map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(pos);
    sprite.scale.setScalar(size);
    scene.add(sprite);
    let t = 0;
    live.push({
      object: sprite,
      update(dt) {
        t += dt;
        const k = t / life;
        material.opacity = 1 - k;
        sprite.scale.setScalar(size * (1 + k));
        return k < 1;
      }
    });
  }

  function sparks(pos, color, count = 10, speed = 4) {
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      velocities.push(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5)
        .normalize().multiplyScalar(speed * (0.4 + Math.random())));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color, size: 0.08, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    let t = 0;
    const life = 0.45;
    live.push({
      object: points,
      update(dt) {
        t += dt;
        for (let i = 0; i < count; i++) {
          velocities[i].y -= 9 * dt;
          positions[i * 3] += velocities[i].x * dt;
          positions[i * 3 + 1] += velocities[i].y * dt;
          positions[i * 3 + 2] += velocities[i].z * dt;
        }
        geometry.attributes.position.needsUpdate = true;
        material.opacity = 1 - t / life;
        return t < life;
      }
    });
  }

  function explosion(pos, radius, color = 0xffaa33) {
    flash(pos, 0xffffff, radius * 0.8, 0.25);
    flash(pos, color, radius * 1.6, 0.5);
    sparks(pos, color, 30, radius * 3);
  }

  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      if (!live[i].update(dt)) {
        remove(live[i].object);
        live.splice(i, 1);
      }
    }
  }

  function remove(object) {
    scene.remove(object);
    if (object.geometry && object.isPoints) object.geometry.dispose();
    object.material.dispose();
  }

  function clear() {
    for (const e of live) remove(e.object);
    live.length = 0;
  }

  return { flash, sparks, explosion, update, clear };
}
