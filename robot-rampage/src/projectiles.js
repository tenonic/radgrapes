// Shots flying through the air: glowing bolts, flames, energy orbs, rockets and lasers.
// Each frame a shot moves forward, and we check if the line it moved along touched
// a wall, a robot, or the player.
import * as THREE from "three";
import { segmentHitsAny } from "./collision.js";
import { glowTexture, flameTexture } from "./textures.js";

const BOLT = new THREE.BoxGeometry(0.05, 0.05, 0.8);
const ROCKET = new THREE.BoxGeometry(0.12, 0.12, 0.45);
const ORB = new THREE.SphereGeometry(0.22, 14, 10);
const LASER = new THREE.CapsuleGeometry(0.06, 1.8, 6, 12).rotateX(Math.PI / 2);   // long, round-ended beam

const boltMaterials = {};
function boltMaterial(color) {
  if (!boltMaterials[color]) {
    boltMaterials[color] = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  }
  return boltMaterials[color];
}
const rocketMaterial = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.4, roughness: 0.5 });

export function createProjectiles(scene, effects) {
  const shots = [];
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();

  // origin, dir: Vector3s. gun: an entry from GUNS (or BOSS_FLAME).
  // options: fromPlayer, owner (the robot that fired it), damageScale, speedScale.
  function spawn(origin, dir, gun, { fromPlayer, owner = null, damageScale = 1, speedScale = 1 }) {
    const speed = gun.speed * speedScale;
    const shot = {
      pos: origin.clone(),
      vel: dir.clone().normalize().multiplyScalar(speed),
      life: gun.range / speed,
      age: 0,
      damage: gun.damage * damageScale,
      kind: gun.kind,
      splash: gun.splash || 0,
      color: gun.color,
      fromPlayer,
      owner,
      object: null,
      glow: null
    };

    if (gun.kind === "flame") {
      const material = new THREE.SpriteMaterial({
        map: flameTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      });
      shot.object = new THREE.Sprite(material);
      shot.object.scale.setScalar(0.3);
      shot.object.material.rotation = Math.random() * Math.PI * 2;
    } else if (gun.kind === "orb") {
      shot.object = new THREE.Mesh(ORB, boltMaterial(gun.color));
    } else if (gun.kind === "rocket") {
      shot.object = new THREE.Mesh(ROCKET, rocketMaterial);
    } else if (gun.kind === "laser") {
      shot.object = new THREE.Mesh(LASER, boltMaterial(gun.color));
    } else {
      shot.object = new THREE.Mesh(BOLT, boltMaterial(gun.color));
    }
    if (gun.kind === "orb" || gun.kind === "rocket" || gun.kind === "laser") {
      // A glow around energy orbs and lasers, a burning tail behind rockets.
      shot.glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), color: gun.kind === "rocket" ? 0xff8833 : gun.color,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      shot.glow.scale.setScalar(gun.kind === "orb" ? 1.2 : 0.7);
      scene.add(shot.glow);
    }
    shot.object.position.copy(shot.pos);
    if (!shot.object.isSprite) shot.object.lookAt(shot.pos.clone().add(shot.vel));
    scene.add(shot.object);
    shots.push(shot);
  }

  // world: { shotBoxes, robots, player, hitRobot(robot, damage, shot), hitPlayer(damage, owner), robotHitT, playerHitT, explode(...) }
  function update(dt, world) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.age += dt;
      from.copy(s.pos);
      to.copy(s.pos).addScaledVector(s.vel, dt);

      let bestT = segmentHitsAny(from, to, world.shotBoxes);
      let target = null;

      if (s.fromPlayer) {
        for (const robot of world.robots) {
          if (robot.dead) continue;
          const t = world.robotHitT(robot, from, to);
          if (t !== null && (bestT === null || t < bestT)) { bestT = t; target = robot; }
        }
      } else {
        const t = world.playerHitT(from, to);
        if (t !== null && (bestT === null || t < bestT)) { bestT = t; target = "player"; }
      }

      if (bestT !== null) {
        hitPoint.copy(from).lerp(to, bestT);
        if (s.splash) {
          world.explode(hitPoint, s.splash, s.damage, s.fromPlayer, s.owner, s.color);
        } else if (target === "player") {
          world.hitPlayer(s.damage, s.owner);
        } else if (target) {
          world.hitRobot(target, s.damage, s);
          if (s.kind !== "flame") effects.sparks(hitPoint, 0xffd27a, 8, 3);
        } else if (s.kind !== "flame") {
          effects.sparks(hitPoint, s.color, 6, 2.5);
        }
        removeAt(i);
        continue;
      }

      s.pos.copy(to);
      s.object.position.copy(s.pos);
      if (s.glow) s.glow.position.copy(s.pos);
      if (s.kind === "flame") {
        const k = s.age / s.life;
        s.object.scale.setScalar(0.3 + k * 1.6);
        s.object.material.opacity = 1 - k;
      }
      if (s.age >= s.life) {
        if (s.splash) world.explode(s.pos, s.splash, s.damage, s.fromPlayer, s.owner, s.color);
        removeAt(i);
      }
    }
  }

  function removeAt(i) {
    const s = shots[i];
    scene.remove(s.object);
    if (s.object.isSprite) s.object.material.dispose();
    if (s.glow) {
      scene.remove(s.glow);
      s.glow.material.dispose();
    }
    shots.splice(i, 1);
  }

  function clear() {
    for (let i = shots.length - 1; i >= 0; i--) removeAt(i);
  }

  return { spawn, update, clear };
}
