// The robots: their look, how they think (chase, keep their distance, dodge sideways,
// shoot), their floating health bars, and falling apart when their health runs out.
// There are two bosses: a giant robot that breathes fire instead of carrying a gun
// (level 10), and a floating UFO that shoots lasers (level 5).
import * as THREE from "three";
import { GUNS, BOSS_FLAME, UFO_LASER } from "./guns.js";
import { makeGunModel } from "./gunModels.js";
import { moveCircle, pushOut, segmentHitsAny, segmentSphere } from "./collision.js";
import { playShot, playRobotFall, playBossRoar, playHit, playUfoCharge, playUfoLaser, playUfoSwoop } from "./sounds.js";
import {
  GRAVITY, ROBOT_DAMAGE_SCALE, ROBOT_FIRE_SLOWDOWN, ROBOT_BULLET_SPEED
} from "./config.js";

const BOSS_SCALE = 2.3;
const BOSS_HEALTH = 1500;
const UFO_HEALTH = 1000;
const UFO_HOVER = 3.0;        // how high the UFO floats (middle of the saucer)
const UFO_SCALE = 2.3;        // how big it counts as (K.O. camera distance, how far parts fly)
const UFO_SWOOP_EVERY = 10;   // seconds between swoops behind the player
const UFO_SWOOP_SECONDS = 0.7;
const UFO_SWOOP_BEHIND = 2;   // meters behind the player it stops (a robot is about half a meter wide)

// Shapes and materials shared by every robot.
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const BAR = new THREE.PlaneGeometry(1, 1);
const BAR_FILL = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0);   // grows from its left edge
const METAL = new THREE.MeshStandardMaterial({ color: 0x9aa4b5, metalness: 0.7, roughness: 0.35 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x353c4a, metalness: 0.6, roughness: 0.45 });
const BOSS_METAL = new THREE.MeshStandardMaterial({ color: 0x5a2a2a, metalness: 0.7, roughness: 0.35 });
const BAR_BACK = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.7, depthWrite: false });

const glowCache = {};
function glowing(color) {
  if (!glowCache[color]) {
    glowCache[color] = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2, roughness: 0.3 });
  }
  return glowCache[color];
}

function add(parent, geometry, material, size, pos) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(size[0], size[1], size[2]);
  mesh.position.set(pos[0], pos[1], pos[2]);
  parent.add(mesh);
  return mesh;
}

// Builds a robot's model. It faces -z.
function buildModel({ boss, accent, gunId }) {
  const s = boss ? BOSS_SCALE : 1;
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(s);
  root.add(body);
  const metal = boss ? BOSS_METAL : METAL;
  const parts = {};

  parts.legL = add(body, BOX, DARK, [0.22, 0.8, 0.22], [-0.18, 0.45, 0]);
  parts.legR = add(body, BOX, DARK, [0.22, 0.8, 0.22], [0.18, 0.45, 0]);
  add(body, BOX, metal, [0.28, 0.1, 0.38], [-0.18, 0.05, -0.05]);
  add(body, BOX, metal, [0.28, 0.1, 0.38], [0.18, 0.05, -0.05]);
  add(body, BOX, DARK, [0.55, 0.15, 0.3], [0, 0.88, 0]);
  add(body, BOX, metal, [0.7, 0.7, 0.45], [0, 1.3, 0]);
  add(body, BOX, glowing(accent), [0.3, 0.14, 0.02], [0, 1.42, -0.23]);
  add(body, CYL, DARK, [0.08, 0.14, 0.08], [0, 1.71, 0]);
  parts.head = new THREE.Group();
  parts.head.position.set(0, 1.92, 0);
  body.add(parts.head);
  add(parts.head, BOX, metal, [0.46, 0.34, 0.4], [0, 0, 0]);
  add(parts.head, BOX, glowing(boss ? 0xff2a00 : 0x66f0ff), [0.36, 0.09, 0.02], [0, 0.03, -0.205]);

  if (boss) {
    // A glowing mouth grill (brighter while breathing fire) and horns.
    parts.mouthMaterial = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff5500, emissiveIntensity: 0.4 });
    add(parts.head, BOX, parts.mouthMaterial, [0.28, 0.07, 0.03], [0, -0.1, -0.205]);
    add(parts.head, BOX, DARK, [0.06, 0.2, 0.06], [-0.18, 0.24, 0]).rotation.z = 0.4;
    add(parts.head, BOX, DARK, [0.06, 0.2, 0.06], [0.18, 0.24, 0]).rotation.z = -0.4;
  } else {
    add(parts.head, CYL, DARK, [0.015, 0.25, 0.015], [0.12, 0.29, 0]);
    add(parts.head, BALL, glowing(accent), [0.045, 0.045, 0.045], [0.12, 0.43, 0]);
  }

  parts.armL = add(body, BOX, metal, [0.15, 0.62, 0.15], [-0.46, 1.28, 0]);
  if (gunId) {
    // Right arm points forward, holding the gun.
    const shoulder = new THREE.Group();
    shoulder.position.set(0.46, 1.52, 0);
    body.add(shoulder);
    add(shoulder, BOX, metal, [0.15, 0.15, 0.5], [0, -0.05, -0.2]);
    parts.gun = makeGunModel(gunId);
    parts.gun.position.set(0, -0.02, -0.55);
    shoulder.add(parts.gun);
  } else {
    parts.armR = add(body, BOX, metal, [0.15, 0.62, 0.15], [0.46, 1.28, 0]);
  }

  // Health bar floating above the robot.
  const bar = new THREE.Group();
  bar.position.y = boss ? BOSS_SCALE * 2.3 : 2.55;
  const width = boss ? 2.4 : 1;
  const back = new THREE.Mesh(BAR, BAR_BACK);
  back.scale.set(width + 0.06, 0.14, 1);
  bar.add(back);
  const fillMaterial = new THREE.MeshBasicMaterial({ color: 0x44ee55, depthWrite: false });
  const fill = new THREE.Mesh(BAR_FILL, fillMaterial);
  fill.position.set(-width / 2, 0, 0.001);
  fill.scale.set(width, 0.09, 1);
  bar.add(fill);
  bar.renderOrder = 5;
  root.add(bar);

  return { root, body, parts, bar, fill, fillMaterial, barWidth: width, scale: s };
}

// The UFO boss: a simple flying saucer with very smooth, rounded edges: a silver body,
// a glass dome on top and a glowing core underneath. Its shape is one smooth
// curve spun around in a circle (a "lathe"), with lots of segments so it looks round.
const UFO_HULL = new THREE.LatheGeometry(
  new THREE.SplineCurve([
    new THREE.Vector2(0, -0.5), new THREE.Vector2(1.3, -0.44), new THREE.Vector2(2.4, -0.26),
    new THREE.Vector2(2.95, -0.08), new THREE.Vector2(3.1, 0.02), new THREE.Vector2(2.95, 0.12),
    new THREE.Vector2(2.3, 0.3), new THREE.Vector2(1.3, 0.44), new THREE.Vector2(0, 0.48)
  ]).getPoints(80),
  128
);
const UFO_DOME = new THREE.SphereGeometry(1.2, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
const UFO_CORE = new THREE.SphereGeometry(0.75, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const UFO_METAL = new THREE.MeshStandardMaterial({ color: 0xc9d2de, emissive: 0x2a3444, metalness: 0.7, roughness: 0.2 });
const UFO_GLASS = new THREE.MeshStandardMaterial({
  color: 0x7fe8ff, emissive: 0x0b3d52, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.6
});
const UFO_GREEN = 0x39ff6a;

function buildUfo() {
  const root = new THREE.Group();
  const body = new THREE.Group();      // moves up and down a little as it hovers
  root.add(body);
  const parts = {};

  const saucer = new THREE.Group();
  saucer.position.y = UFO_HOVER;
  body.add(saucer);
  add(saucer, UFO_HULL, UFO_METAL, [1, 1, 1], [0, 0, 0]);
  add(saucer, UFO_DOME, UFO_GLASS, [1, 1, 1], [0, 0.4, 0]);

  // The glowing laser core underneath. It gets brighter while charging up, and the
  // lasers come out of it.
  parts.coreMaterial = new THREE.MeshStandardMaterial({ color: UFO_GREEN, emissive: UFO_GREEN, emissiveIntensity: 0.8, roughness: 0.2 });
  parts.core = add(saucer, UFO_CORE, parts.coreMaterial, [1, 1, 1], [0, -0.42, 0]);

  // Health bar floating above the dome.
  const bar = new THREE.Group();
  bar.position.y = UFO_HOVER + 2;
  const width = 2.4;
  const back = new THREE.Mesh(BAR, BAR_BACK);
  back.scale.set(width + 0.06, 0.14, 1);
  bar.add(back);
  const fillMaterial = new THREE.MeshBasicMaterial({ color: 0x44ee55, depthWrite: false });
  const fill = new THREE.Mesh(BAR_FILL, fillMaterial);
  fill.position.set(-width / 2, 0, 0.001);
  fill.scale.set(width, 0.09, 1);
  bar.add(fill);
  bar.renderOrder = 5;
  root.add(bar);

  return { root, body, parts, bar, fill, fillMaterial, barWidth: width, scale: UFO_SCALE };
}

export function createRobots(scene, effects) {
  const robots = [];
  const debris = [];   // robot parts that have fallen off
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();

  // def: { x, z, gun, health, speed, accuracy, accent, boss, stage }
  // boss: "fire" (the fire-breathing giant) or "ufo" (the flying saucer); none for a robot.
  function spawn(def, boxes) {
    const kind = def.boss || null;
    const ufo = kind === "ufo";
    const model = ufo ? buildUfo() : buildModel({ boss: !!kind, accent: def.accent, gunId: kind ? null : def.gun });
    const health = ufo ? UFO_HEALTH : kind ? BOSS_HEALTH : def.health;
    const robot = {
      ...model,
      pos: model.root.position,
      gunId: kind ? null : def.gun,
      isBoss: !!kind,
      bossKind: kind,
      stage: def.stage || 0,
      health,
      maxHealth: health,
      speed: ufo ? 2.4 : kind ? 1.6 : def.speed,
      accuracy: def.accuracy,
      radius: ufo ? 1.6 : 0.45 * model.scale,
      charge: 0,         // UFO: seconds left charging its lasers
      volley: 0,         // UFO: lasers left to fire in this volley
      volleyTimer: 0,
      hover: Math.random() * 10,
      swoopTimer: UFO_SWOOP_EVERY,   // UFO: seconds until it swoops behind the player
      swoop: null,                   // UFO: { fromX, fromZ, toX, toZ, t } while swooping
      yaw: 0,
      cooldown: 1 + Math.random(),
      alerted: false,
      hasLOS: false,
      losTimer: Math.random() * 0.2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      strafeTimer: 1 + Math.random() * 2,
      walk: Math.random() * 10,
      breathing: false,
      breathTimer: 1.5,
      flameTimer: 0,
      dead: false
    };
    robot.pos.set(def.x, 0, def.z);
    pushOut(robot.pos, robot.radius, boxes);
    scene.add(robot.root);
    robots.push(robot);
    return robot;
  }

  // Where the middle of the UFO is right now (it bobs up and down).
  function ufoHeight(robot) {
    return UFO_HOVER + robot.body.position.y;
  }

  // The UFO's hit spheres: one in the middle and six around the wide saucer.
  function ufoHitT(robot, p, q) {
    const y = ufoHeight(robot);
    let best = null;
    for (let i = -1; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const d = i < 0 ? 0 : 2.1;
      tmp.set(robot.pos.x + Math.cos(a) * d, y, robot.pos.z + Math.sin(a) * d);
      const t = segmentSphere(p, q, tmp, i < 0 ? 1.4 : 0.9);
      if (t !== null && (best === null || t < best)) best = t;
    }
    return best;
  }

  // The robot's three hit spheres: legs, body, head.
  function hitT(robot, p, q) {
    if (robot.bossKind === "ufo") return ufoHitT(robot, p, q);
    const s = robot.scale;
    let best = null;
    for (const [y, r] of [[0.5, 0.32], [1.25, 0.48], [1.92, 0.3]]) {
      tmp.set(robot.pos.x, y * s, robot.pos.z);
      const t = segmentSphere(p, q, tmp, r * s);
      if (t !== null && (best === null || t < best)) best = t;
    }
    return best;
  }

  function headPosition(robot, out = new THREE.Vector3()) {
    if (robot.bossKind === "ufo") return out.set(robot.pos.x, ufoHeight(robot), robot.pos.z);
    return out.set(robot.pos.x, 1.92 * robot.scale, robot.pos.z);
  }

  // Returns true if this hit made the robot fall apart.
  function damage(robot, amount, attackerPos) {
    if (robot.dead) return false;
    robot.health -= amount;
    robot.alerted = true;
    playHit();
    const frac = Math.max(0, robot.health / robot.maxHealth);
    robot.fill.scale.x = robot.barWidth * frac;
    robot.fillMaterial.color.setHex(frac > 0.5 ? 0x44ee55 : frac > 0.25 ? 0xffcc33 : 0xff4433);
    if (robot.health <= 0) {
      fallApart(robot, attackerPos);
      return true;
    }
    return false;
  }

  // The robot falls apart: every part flies off backward (away from the player) and
  // tumbles to the floor. The gun is removed here; main.js drops a pickup in its place.
  function fallApart(robot, attackerPos) {
    robot.dead = true;
    const away = tmp2.set(robot.pos.x - attackerPos.x, 0, robot.pos.z - attackerPos.z);
    if (away.lengthSq() < 1e-6) away.set(0, 0, -1);
    away.normalize();
    if (robot.parts.gun) robot.parts.gun.parent.remove(robot.parts.gun);
    robot.root.remove(robot.bar);
    robot.fillMaterial.dispose();

    robot.root.updateMatrixWorld(true);
    const meshes = [];
    robot.body.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const s = robot.scale;
    for (const mesh of meshes) {
      scene.attach(mesh);    // keeps it where it was, but now loose in the world
      const height = mesh.position.y / s;
      const push = (0.8 + height * 1.4 + Math.random() * 0.8) * (robot.isBoss ? 1.3 : 1);
      const vel = new THREE.Vector3(
        away.x * push + (Math.random() - 0.5) * 1.2,
        1.2 + Math.random() * 2.5,
        away.z * push + (Math.random() - 0.5) * 1.2
      );
      // Spin so the top tips backward.
      const spin = new THREE.Vector3(away.z, 0, -away.x).multiplyScalar(-3 - Math.random() * 4);
      spin.x += (Math.random() - 0.5) * 4;
      spin.z += (Math.random() - 0.5) * 4;
      // How high the part sits once it lands: half its thinnest side.
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3()).multiply(mesh.scale);
      const rest = Math.min(size.x, size.y, size.z) / 2;
      if (Math.max(size.x, size.z) > 3) spin.multiplyScalar(0.12);   // big parts (the UFO's saucer) just tip over
      debris.push({ mesh, vel, spin, rest, settled: false });
    }
    scene.remove(robot.root);
    if (robot.bossKind === "ufo") effects.explosion(headPosition(robot, new THREE.Vector3()), 3, UFO_GREEN);
    playRobotFall(robot.isBoss ? 1.4 : 1);
    effects.sparks(headPosition(robot, new THREE.Vector3()), 0x9fe8ff, 20, 4);
  }

  // boundsAt(z) gives the edges of the room at z, so parts bounce off its walls.
  function updateDebris(dt, boundsAt) {
    for (const d of debris) {
      if (d.settled) continue;
      d.vel.y -= GRAVITY * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      tmpQ.setFromAxisAngle(tmp.copy(d.spin).normalize(), d.spin.length() * dt);
      if (d.spin.lengthSq() > 1e-6) d.mesh.quaternion.premultiply(tmpQ);
      const p = d.mesh.position;
      if (!d.bounds) d.bounds = boundsAt(p.z);   // the room the part started in
      const b = d.bounds;
      if (p.x < b.minX || p.x > b.maxX) { p.x = Math.max(b.minX, Math.min(b.maxX, p.x)); d.vel.x *= -0.4; }
      if (p.z < b.minZ || p.z > b.maxZ) { p.z = Math.max(b.minZ, Math.min(b.maxZ, p.z)); d.vel.z *= -0.4; }
      if (p.y < d.rest) {
        p.y = d.rest;
        d.vel.y = -d.vel.y * 0.3;
        d.vel.x *= 0.6;
        d.vel.z *= 0.6;
        d.spin.multiplyScalar(0.5);
        if (Math.abs(d.vel.y) < 0.6 && d.vel.lengthSq() < 0.3) d.settled = true;
      }
    }
  }

  // ctx: { player, boxes, projectiles, canAttack, frozen, camera, boundsAt }
  function update(dt, ctx) {
    const { player, boxes, projectiles, canAttack, camera } = ctx;
    for (const r of robots) {
      if (r.dead) continue;
      if (r.bossKind === "ufo") {
        // Hover up and down.
        r.hover += dt;
        r.body.position.y = Math.sin(r.hover * 1.6) * 0.25;
      }
      if (ctx.frozen) {
        // Standing still (level banner, K.O. view): just keep the health bar facing the camera.
        r.bar.quaternion.copy(r.root.quaternion).invert().multiply(camera.quaternion);
        continue;
      }
      const dx = player.pos.x - r.pos.x;
      const dz = player.pos.z - r.pos.z;
      const dist = Math.hypot(dx, dz);

      // Can it see the player? (Checked a few times a second.)
      r.losTimer -= dt;
      if (r.losTimer <= 0) {
        r.losTimer = 0.2;
        headPosition(r, tmp);
        tmp2.set(player.pos.x, 1.5, player.pos.z);
        r.hasLOS = segmentHitsAny(tmp, tmp2, boxes) === null;
        if (r.hasLOS && dist < 35) r.alerted = true;
      }

      if (r.alerted) {
        // Turn toward the player.
        const want = Math.atan2(-dx, -dz);
        let diff = want - r.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const turn = (r.bossKind === "fire" ? 2 : 5) * dt;
        r.yaw += Math.max(-turn, Math.min(turn, diff));
        r.root.rotation.y = r.yaw;

        // Every 10 seconds the UFO swoops to a spot behind the player.
        if (r.bossKind === "ufo" && ufoSwoop(r, dt, ctx)) {
          r.bar.quaternion.copy(r.root.quaternion).invert().multiply(camera.quaternion);
          continue;
        }

        // Decide how to move.
        const keep = r.bossKind === "fire" ? 5 : r.bossKind === "ufo" ? 10 : GUNS[r.gunId].keepAway;
        let fwd = 0, side = 0;
        r.strafeTimer -= dt;
        if (r.strafeTimer <= 0) {
          r.strafeDir = -r.strafeDir;
          r.strafeTimer = 1.2 + Math.random() * 2;
        }
        if (!r.hasLOS) { fwd = 1; side = r.strafeDir * 0.6; }
        else if (dist > keep + 1.5) { fwd = 1; side = r.strafeDir * 0.3; }
        else if (dist < keep - 2) { fwd = -0.7; side = r.strafeDir * 0.5; }
        else if (r.bossKind !== "fire") side = r.strafeDir;
        if (r.breathing) fwd *= 0.3;

        const len = Math.hypot(fwd, side);
        if (len > 0 && dist > 0.01) {
          const fx = dx / dist, fz = dz / dist;        // toward the player
          const step = r.speed * dt / Math.max(1, len);
          moveCircle(r.pos, (fx * fwd - fz * side) * step, (fz * fwd + fx * side) * step, r.radius, boxes);
          r.walk += dt * 8 * (r.speed / 2);
          if (r.parts.legL) {
            r.parts.legL.rotation.x = Math.sin(r.walk) * 0.45;
            r.parts.legR.rotation.x = -Math.sin(r.walk) * 0.45;
            r.parts.armL.rotation.x = -Math.sin(r.walk) * 0.35;
            if (r.parts.armR) r.parts.armR.rotation.x = Math.sin(r.walk) * 0.35;
            r.body.position.y = Math.abs(Math.sin(r.walk)) * 0.04 * r.scale;
          }
        }

        r.root.updateMatrixWorld(true);
        if (r.bossKind === "fire") breatheFire(r, dt, dist, ctx);
        else if (r.bossKind === "ufo") fireLasers(r, dt, dist, ctx);
        else shoot(r, dt, dist, Math.abs(diff), ctx);
      } else if (r.parts.head) {
        // Idle: look around a little.
        r.walk += dt;
        r.parts.head.rotation.y = Math.sin(r.walk * 0.8) * 0.5;
      }

      // Keep the health bar facing the camera.
      r.bar.quaternion.copy(r.root.quaternion).invert().multiply(camera.quaternion);
    }

    // Robots don't walk through each other.
    for (let i = 0; i < robots.length; i++) {
      for (let j = i + 1; j < robots.length; j++) {
        const a = robots[i], b = robots[j];
        if (a.dead || b.dead) continue;
        const ddx = b.pos.x - a.pos.x, ddz = b.pos.z - a.pos.z;
        const d = Math.hypot(ddx, ddz), min = a.radius + b.radius;
        if (d < min && d > 1e-4) {
          const push = (min - d) / 2 / d;
          a.pos.x -= ddx * push; a.pos.z -= ddz * push;
          b.pos.x += ddx * push; b.pos.z += ddz * push;
          pushOut(a.pos, a.radius, boxes);
          pushOut(b.pos, b.radius, boxes);
        }
      }
    }

    updateDebris(dt, ctx.boundsAt);
  }

  function shoot(r, dt, dist, aimError, { player, projectiles, canAttack }) {
    const gun = GUNS[r.gunId];
    r.cooldown -= dt;
    if (!canAttack || !r.hasLOS || dist > gun.range * 0.9 || aimError > 0.35 || r.cooldown > 0) return;
    r.cooldown = Math.max(gun.interval * ROBOT_FIRE_SLOWDOWN, 0.2) * (0.8 + Math.random() * 0.5);

    const muzzle = r.parts.gun.localToWorld(r.parts.gun.userData.muzzle.clone());
    const target = new THREE.Vector3(player.pos.x, 1.1 + Math.random() * 0.5, player.pos.z);
    const base = target.sub(muzzle).normalize();
    const spread = gun.spread + r.accuracy;
    for (let i = 0; i < gun.pellets; i++) {
      const dir = base.clone();
      dir.x += (Math.random() - 0.5) * 2 * spread;
      dir.y += (Math.random() - 0.5) * 2 * spread;
      dir.z += (Math.random() - 0.5) * 2 * spread;
      projectiles.spawn(muzzle, dir, gun, {
        fromPlayer: false, owner: r, damageScale: ROBOT_DAMAGE_SCALE, speedScale: ROBOT_BULLET_SPEED
      });
    }
    if (gun.kind !== "flame") effects.flash(muzzle, gun.color, 0.35, 0.08);
    playShot(gun.sound, Math.max(0.08, 0.6 - dist / 50), true);
  }

  // The boss breathes fire in bursts when the player is close enough.
  function breatheFire(r, dt, dist, { player, projectiles, canAttack }) {
    r.breathTimer -= dt;
    if (r.breathing) {
      r.flameTimer -= dt;
      const mouth = r.parts.head.localToWorld(new THREE.Vector3(0, -0.1, -0.25));
      while (r.flameTimer <= 0) {
        r.flameTimer += 0.04;
        const dir = new THREE.Vector3(player.pos.x, 1.2, player.pos.z).sub(mouth).normalize();
        dir.x += (Math.random() - 0.5) * 2 * BOSS_FLAME.spread;
        dir.y += (Math.random() - 0.5) * 2 * BOSS_FLAME.spread;
        dir.z += (Math.random() - 0.5) * 2 * BOSS_FLAME.spread;
        projectiles.spawn(mouth, dir, BOSS_FLAME, { fromPlayer: false, owner: r });
      }
      playShot("flame", 0.9, true);
      if (r.breathTimer <= 0 || !canAttack) {
        r.breathing = false;
        r.breathTimer = 1.6;
      }
    } else if (canAttack && r.hasLOS && dist < BOSS_FLAME.range - 1 && r.breathTimer <= 0) {
      r.breathing = true;
      r.breathTimer = 2.5;
      r.flameTimer = 0;
      playBossRoar();
    }
    r.parts.mouthMaterial.emissiveIntensity = r.breathing ? 4 : 0.4;
  }

  // Every UFO_SWOOP_EVERY seconds, the UFO flies fast to a spot 2 m behind the player
  // (over crates, it's flying). Right after, it charges its lasers. Returns true while
  // swooping, so it doesn't do anything else.
  function ufoSwoop(r, dt, { player, boxes, canAttack, boundsAt }) {
    if (r.swoop) {
      const w = r.swoop;
      w.t = Math.min(1, w.t + dt / UFO_SWOOP_SECONDS);
      const e = w.t * w.t * (3 - 2 * w.t);
      r.pos.x = w.fromX + (w.toX - w.fromX) * e;
      r.pos.z = w.fromZ + (w.toZ - w.fromZ) * e;
      if (w.t >= 1) {
        pushOut(r.pos, r.radius, boxes);
        r.swoop = null;
        r.swoopTimer = UFO_SWOOP_EVERY;
        r.cooldown = 0;        // charge the lasers right away
      }
      r.parts.coreMaterial.emissiveIntensity = 3;
      return true;
    }
    if (!canAttack) return false;
    r.swoopTimer -= dt;
    if (r.swoopTimer > 0) return false;

    // The spot behind the player (the player looks toward (-sin yaw, -cos yaw)),
    // kept inside the room.
    const b = boundsAt(player.pos.z);
    const m = r.radius;
    const toX = player.pos.x + Math.sin(player.yaw) * UFO_SWOOP_BEHIND;
    const toZ = player.pos.z + Math.cos(player.yaw) * UFO_SWOOP_BEHIND;
    r.swoop = {
      fromX: r.pos.x, fromZ: r.pos.z,
      toX: Math.max(b.minX + m, Math.min(b.maxX - m, toX)),
      toZ: Math.max(b.minZ + m, Math.min(b.maxZ - m, toZ)),
      t: 0
    };
    r.charge = 0;
    r.volley = 0;
    playUfoSwoop();
    return true;
  }

  // The UFO charges up (its core glows brighter), then fires a quick volley of lasers,
  // one from each emitter underneath in turn.
  function fireLasers(r, dt, dist, { player, projectiles, canAttack }) {
    if (!canAttack) {
      r.charge = 0;
      r.volley = 0;
    } else if (r.volley > 0) {
      r.volleyTimer -= dt;
      if (r.volleyTimer <= 0) {
        r.volleyTimer = 0.13;
        r.volley--;
        const from = r.parts.core.localToWorld(new THREE.Vector3(0, -0.6, 0));
        const dir = new THREE.Vector3(player.pos.x, 1.1 + Math.random() * 0.5, player.pos.z).sub(from).normalize();
        dir.x += (Math.random() - 0.5) * 2 * UFO_LASER.spread;
        dir.y += (Math.random() - 0.5) * 2 * UFO_LASER.spread;
        dir.z += (Math.random() - 0.5) * 2 * UFO_LASER.spread;
        projectiles.spawn(from, dir, UFO_LASER, { fromPlayer: false, owner: r });
        effects.flash(from, UFO_GREEN, 0.5, 0.06);
        playUfoLaser();
        if (r.volley === 0) r.cooldown = 1.4 + Math.random() * 0.8;
      }
    } else if (r.charge > 0) {
      r.charge -= dt;
      if (r.charge <= 0) {
        r.volley = 6;
        r.volleyTimer = 0;
      }
    } else {
      r.cooldown -= dt;
      if (r.hasLOS && dist < UFO_LASER.range * 0.8 && r.cooldown <= 0) {
        r.charge = 0.6;
        playUfoCharge();
      }
    }
    r.parts.coreMaterial.emissiveIntensity = r.charge > 0 ? 0.8 + (1 - r.charge / 0.6) * 5 : r.volley > 0 ? 5 : 0.8;
  }

  // How many robots are still standing (in one stage, or in all of them).
  function aliveCount(stage) {
    return robots.filter((r) => !r.dead && (stage === undefined || r.stage === stage)).length;
  }

  function clear() {
    for (const r of robots) {
      if (!r.dead) {
        scene.remove(r.root);
        r.fillMaterial.dispose();
      }
      if (r.parts.mouthMaterial) r.parts.mouthMaterial.dispose();
      if (r.parts.coreMaterial) r.parts.coreMaterial.dispose();
    }
    for (const d of debris) scene.remove(d.mesh);
    robots.length = 0;
    debris.length = 0;
  }

  return { list: robots, spawn, update, damage, hitT, headPosition, aliveCount, clear };
}

