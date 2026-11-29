// Builds one room of the space station from a level's layout: floor, walls, ceiling
// lights, windows looking out at space, glowing strips, and crates/pillars to hide behind.
import * as THREE from "three";
import { WALL_HEIGHT } from "./config.js";
import { makeBox } from "./collision.js";
import {
  floorTexture, wallTexture, ceilingTexture, ceilingGlowTexture, crateTexture, spaceTexture
} from "./textures.js";

const CRATE_COLORS = ["#4f6d8f", "#8f5a3c", "#5e7d4f", "#7a5a8f", "#8f7d3c"];

export function buildStation(level, scene) {
  const [width, depth] = level.size;
  const hw = width / 2, hd = depth / 2;
  const group = new THREE.Group();
  const disposables = [];   // per-level geometries, materials and textures to free later
  const boxes = [];         // solid things that stop movement and shots

  function own(thing) {
    disposables.push(thing);
    return thing;
  }
  function repeated(texture, rx, ry) {
    const t = own(texture.clone());
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return t;
  }

  // Floor
  const floor = new THREE.Mesh(
    own(new THREE.PlaneGeometry(width, depth)),
    own(new THREE.MeshStandardMaterial({ map: repeated(floorTexture(), width / 4, depth / 4), metalness: 0.4, roughness: 0.6 }))
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Ceiling with light panels
  const ceiling = new THREE.Mesh(
    own(new THREE.PlaneGeometry(width, depth)),
    own(new THREE.MeshStandardMaterial({
      map: repeated(ceilingTexture(), width / 4, depth / 4),
      emissiveMap: repeated(ceilingGlowTexture(), width / 4, depth / 4),
      emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.8
    }))
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_HEIGHT;
  group.add(ceiling);

  // Walls (1 m thick, just outside the room)
  const accent = level.accent;
  const stripMaterial = own(new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2 }));
  const windowMaterial = own(new THREE.MeshBasicMaterial({ map: spaceTexture() }));
  const frameMaterial = own(new THREE.MeshStandardMaterial({ color: 0x232936, metalness: 0.6, roughness: 0.4 }));
  const walls = [
    { x: 0, z: -hd - 0.5, w: width + 2, d: 1, len: width, face: 1, along: "x" },
    { x: 0, z: hd + 0.5, w: width + 2, d: 1, len: width, face: -1, along: "x" },
    { x: -hw - 0.5, z: 0, w: 1, d: depth, len: depth, face: 1, along: "z" },
    { x: hw + 0.5, z: 0, w: 1, d: depth, len: depth, face: -1, along: "z" }
  ];
  for (const w of walls) {
    const material = own(new THREE.MeshStandardMaterial({
      map: repeated(wallTexture(), w.len / 4, 1.5), metalness: 0.4, roughness: 0.55
    }));
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w.w, WALL_HEIGHT, w.d)), material);
    mesh.position.set(w.x, WALL_HEIGHT / 2, w.z);
    group.add(mesh);
    boxes.push(makeBox(w.x - w.w / 2, -1, w.z - w.d / 2, w.x + w.w / 2, WALL_HEIGHT + 1, w.z + w.d / 2));

    // Glowing strips along the bottom and top of the wall.
    const inner = w.along === "x" ? w.z + w.face * 0.52 : w.x + w.face * 0.52;
    for (const y of [0.15, WALL_HEIGHT - 0.3]) {
      const strip = new THREE.Mesh(
        own(new THREE.BoxGeometry(w.along === "x" ? w.len : 0.05, 0.06, w.along === "x" ? 0.05 : w.len)),
        stripMaterial
      );
      if (w.along === "x") strip.position.set(0, y, inner);
      else strip.position.set(inner, y, 0);
      group.add(strip);
    }

    // Windows every 8 m.
    const count = Math.floor(w.len / 8);
    for (let i = 0; i < count; i++) {
      const offset = -w.len / 2 + (i + 0.5) * (w.len / count);
      const pane = new THREE.Mesh(own(new THREE.PlaneGeometry(3.2, 1.6)), windowMaterial);
      const frame = new THREE.Mesh(own(new THREE.BoxGeometry(3.5, 1.9, 0.06)), frameMaterial);
      for (const [obj, push] of [[frame, 0.51], [pane, 0.55]]) {
        if (w.along === "x") {
          obj.position.set(offset, 2.9, w.z + w.face * push);
          obj.rotation.y = w.face > 0 ? 0 : Math.PI;
        } else {
          obj.position.set(w.x + w.face * push, 2.9, offset);
          obj.rotation.y = w.face > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        group.add(obj);
      }
    }
  }

  // Crates and pillars: [x, z, width, depth, height]. Tall ones (4 m or more) are pillars.
  level.obstacles.forEach(([x, z, w, d, h], i) => {
    const pillar = h >= 4;
    const height = pillar ? WALL_HEIGHT : h;
    const material = pillar
      ? own(new THREE.MeshStandardMaterial({ map: repeated(wallTexture(), Math.max(w, d) / 4, 1.5), metalness: 0.4, roughness: 0.55 }))
      : own(new THREE.MeshStandardMaterial({ map: crateTexture(CRATE_COLORS[i % CRATE_COLORS.length]), metalness: 0.3, roughness: 0.6 }));
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, height, d)), material);
    mesh.position.set(x, height / 2, z);
    group.add(mesh);
    boxes.push(makeBox(x - w / 2, 0, z - d / 2, x + w / 2, height, z + d / 2));
    if (pillar) {
      const ring = new THREE.Mesh(own(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06)), stripMaterial);
      ring.position.set(x, 1.2, z);
      group.add(ring);
    }
  });

  // Light
  group.add(new THREE.HemisphereLight(0xbfd4ff, 0x2a2f3a, 1.1));
  group.add(new THREE.AmbientLight(0xffffff, 0.25));
  const lightColor = new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.6);
  for (const [lx, lz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    const light = new THREE.PointLight(lightColor, 30, 0, 1.6);
    light.position.set(lx * hw, WALL_HEIGHT - 0.8, lz * hd);
    group.add(light);
  }

  scene.add(group);

  // Shots also stop at the floor and ceiling.
  const shotBoxes = boxes.concat([
    makeBox(-hw - 1, -2, -hd - 1, hw + 1, 0, hd + 1),
    makeBox(-hw - 1, WALL_HEIGHT, -hd - 1, hw + 1, WALL_HEIGHT + 2, hd + 1)
  ]);

  return {
    boxes,
    shotBoxes,
    bounds: { x: hw - 0.2, z: hd - 0.2 },
    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    }
  };
}
