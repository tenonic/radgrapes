// Builds a level's part of the space station: one room per stage, in a row going toward -z,
// joined by double doors. Each room has a floor, walls, ceiling lights, glowing strips,
// and crates/pillars to hide behind. The side walls have real windows: openings through
// the wall with glass, looking out at the space all around the station (see scene.js).
//
// Between two rooms is a 1 m thick wall with a doorway in the middle. The doorway is shut
// by two door halves that slide apart into the wall when openDoor() is called.
import * as THREE from "three";
import { WALL_HEIGHT } from "./config.js";
import { makeBox } from "./collision.js";
import {
  floorTexture, wallTexture, ceilingTexture, ceilingGlowTexture, crateTexture
} from "./textures.js";

const CRATE_COLORS = ["#4f6d8f", "#8f5a3c", "#5e7d4f", "#7a5a8f", "#8f7d3c"];
const DOOR_WIDTH = 3.2;
const DOOR_HEIGHT = 3.6;
const DOOR_OPEN_SECONDS = 1.2;
const WALL = 1;               // wall thickness
const WINDOW_WIDTH = 3.2;
const WINDOW_BOTTOM = 2.0;
const WINDOW_TOP = 3.8;
const WINDOW_SPACING = 8;     // one window for every 8 m of side wall

export function buildStation(level, scene) {
  const group = new THREE.Group();
  const disposables = [];   // geometries, materials and textures to free later
  const boxes = [];         // solid things that stop movement and shots
  const shotOnly = [];      // things only shots hit (the part of a wall above a doorway)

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
  function wallMaterial(len, height = WALL_HEIGHT) {
    return own(new THREE.MeshStandardMaterial({
      map: repeated(wallTexture(), Math.max(len, 0.5) / 4, 1.5 * height / WALL_HEIGHT), metalness: 0.4, roughness: 0.55
    }));
  }
  // A block of wall from (x0, y0, z0) to (x1, y1, z1). A solid one stops movement and
  // shots (from floor to ceiling); the others only stop shots.
  function block(x0, y0, z0, x1, y1, z1, solid = true) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), wallMaterial(Math.max(w, d), h));
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    group.add(mesh);
    (solid ? boxes : shotOnly).push(makeBox(x0, solid ? -1 : y0, z0, x1, solid ? WALL_HEIGHT + 1 : y1, z1));
  }

  const accent = level.accent;
  const stripMaterial = own(new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 2 }));
  const frameMaterial = own(new THREE.MeshStandardMaterial({ color: 0x232936, metalness: 0.6, roughness: 0.4 }));
  // Window glass: almost clear, with a faint blue tint and shiny reflections.
  const glassMaterial = own(new THREE.MeshStandardMaterial({
    color: 0xa8d0ff, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false
  }));

  // A side wall at x (the middle of the wall), from z0 to z1, facing the room (face = +1 or
  // -1 along x), with window openings cut through it.
  function sideWall(x, z0, z1, face) {
    const xa = x - WALL / 2, xb = x + WALL / 2;
    const len = z1 - z0;
    const count = Math.floor(len / WINDOW_SPACING);
    const hw = WINDOW_WIDTH / 2;
    let z = z0;
    for (let i = 0; i < count; i++) {
      const wz = z0 + (i + 0.5) * (len / count);
      block(xa, 0, z, xb, WALL_HEIGHT, wz - hw);                     // wall up to the window
      block(xa, 0, wz - hw, xb, WINDOW_BOTTOM, wz + hw);             // under the window (stops you walking out)
      block(xa, WINDOW_TOP, wz - hw, xb, WALL_HEIGHT, wz + hw, false); // above the window
      z = wz + hw;

      // The glass, in the middle of the wall.
      const glass = new THREE.Mesh(own(new THREE.PlaneGeometry(WINDOW_WIDTH, WINDOW_TOP - WINDOW_BOTTOM)), glassMaterial);
      glass.position.set(x, (WINDOW_BOTTOM + WINDOW_TOP) / 2, wz);
      glass.rotation.y = Math.PI / 2;
      group.add(glass);

      // A dark metal frame around the opening on the inside, a sill to lean on, and a bar
      // down the middle splitting it into two panes.
      const inner = x + face * (WALL / 2 + 0.04);
      const wh = WINDOW_TOP - WINDOW_BOTTOM;
      for (const [d, h, y, zz] of [
        [WINDOW_WIDTH + 0.36, 0.18, WINDOW_TOP + 0.09, wz],     // top
        [0.18, wh, (WINDOW_BOTTOM + WINDOW_TOP) / 2, wz - hw - 0.09],   // sides
        [0.18, wh, (WINDOW_BOTTOM + WINDOW_TOP) / 2, wz + hw + 0.09]
      ]) {
        const bar = new THREE.Mesh(own(new THREE.BoxGeometry(0.08, h, d)), frameMaterial);
        bar.position.set(inner, y, zz);
        group.add(bar);
      }
      const sill = new THREE.Mesh(own(new THREE.BoxGeometry(0.3, 0.1, WINDOW_WIDTH + 0.36)), frameMaterial);
      sill.position.set(x + face * (WALL / 2 + 0.1), WINDOW_BOTTOM - 0.05, wz);
      group.add(sill);
      const mullion = new THREE.Mesh(own(new THREE.BoxGeometry(0.1, wh, 0.1)), frameMaterial);
      mullion.position.set(x, (WINDOW_BOTTOM + WINDOW_TOP) / 2, wz);
      group.add(mullion);
      // A glowing line under the sill.
      const glowLine = new THREE.Mesh(own(new THREE.BoxGeometry(0.05, 0.05, WINDOW_WIDTH)), stripMaterial);
      glowLine.position.set(x + face * (WALL / 2 + 0.06), WINDOW_BOTTOM - 0.16, wz);
      group.add(glowLine);
    }
    block(xa, 0, z, xb, WALL_HEIGHT, z1);
  }

  // Glowing strips on the inside face of a wall.
  //   along   "x" for walls across the room, "z" for side walls
  //   at      the face's z (or x), center/len: where along the wall, face: which way it faces
  //   door    true if the wall has a doorway in the middle (x = 0)
  function decorate(along, at, center, len, face, door) {
    const place = (obj, u, y, push) => {
      if (along === "x") {
        obj.position.set(u, y, at + face * push);
        obj.rotation.y = face > 0 ? 0 : Math.PI;
      } else {
        obj.position.set(at + face * push, y, u);
        obj.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      group.add(obj);
    };
    // Strips: the bottom one is split around the doorway.
    const pieces = door
      ? [[center - len / 2, -DOOR_WIDTH / 2 - 0.2], [DOOR_WIDTH / 2 + 0.2, center + len / 2]]
      : [[center - len / 2, center + len / 2]];
    for (const [a, b] of pieces) {
      place(new THREE.Mesh(own(new THREE.BoxGeometry(b - a, 0.06, 0.05)), stripMaterial), (a + b) / 2, 0.15, 0.02);
    }
    place(new THREE.Mesh(own(new THREE.BoxGeometry(len, 0.06, 0.05)), stripMaterial), center, WALL_HEIGHT - 0.3, 0.02);
  }

  // ---- Rooms ----

  const rooms = [];
  let z = 0;
  level.stages.forEach((stage, k) => {
    const [width, depth] = stage.size;
    if (k > 0) z -= rooms[k - 1].depth / 2 + WALL + depth / 2;
    rooms.push({ width, depth, z, hw: width / 2, hd: depth / 2 });
  });
  const last = rooms.length - 1;
  const spanX = Math.max(...rooms.map((r) => r.hw)) + WALL;

  rooms.forEach((room, k) => {
    const { width, depth, hw, hd, z: cz } = room;
    const stage = level.stages[k];

    // Floor
    const floor = new THREE.Mesh(
      own(new THREE.PlaneGeometry(width, depth)),
      own(new THREE.MeshStandardMaterial({ map: repeated(floorTexture(), width / 4, depth / 4), metalness: 0.4, roughness: 0.6 }))
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = cz;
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
    ceiling.position.set(0, WALL_HEIGHT, cz);
    group.add(ceiling);

    // Side walls, with windows to space
    for (const side of [-1, 1]) {
      sideWall(side * (hw + WALL / 2), cz - hd, cz + hd, -side);
      decorate("z", side * hw, cz, depth, -side, false);
    }

    // The +z wall of the first room and the -z wall of the last room have no door.
    if (k === 0) block(-hw - WALL, 0, cz + hd, hw + WALL, WALL_HEIGHT, cz + hd + WALL);
    if (k === last) block(-hw - WALL, 0, cz - hd - WALL, hw + WALL, WALL_HEIGHT, cz - hd);
    decorate("x", cz + hd, 0, width, -1, k > 0);
    decorate("x", cz - hd, 0, width, 1, k < last);

    // Crates and pillars: [x, z, width, depth, height]. Tall ones (4 m or more) are pillars.
    stage.obstacles.forEach(([x, oz, w, d, h], i) => {
      const pz = cz + oz;
      const pillar = h >= 4;
      const height = pillar ? WALL_HEIGHT : h;
      const material = pillar
        ? wallMaterial(Math.max(w, d))
        : own(new THREE.MeshStandardMaterial({ map: crateTexture(CRATE_COLORS[i % CRATE_COLORS.length]), metalness: 0.3, roughness: 0.6 }));
      const mesh = new THREE.Mesh(own(new THREE.BoxGeometry(w, height, d)), material);
      mesh.position.set(x, height / 2, pz);
      group.add(mesh);
      boxes.push(makeBox(x - w / 2, 0, pz - d / 2, x + w / 2, height, pz + d / 2));
      if (pillar) {
        const ring = new THREE.Mesh(own(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06)), stripMaterial);
        ring.position.set(x, 1.2, pz);
        group.add(ring);
      }
    });

    // Lights
    const lightColor = new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.6);
    const spots = rooms.length > 1
      ? [[0, -0.5], [0, 0.5]]
      : [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
    for (const [lx, lz] of spots) {
      const light = new THREE.PointLight(lightColor, rooms.length > 1 ? 45 : 30, 0, 1.6);
      light.position.set(lx * hw, WALL_HEIGHT - 0.8, cz + lz * hd);
      group.add(light);
    }
  });
  group.add(new THREE.HemisphereLight(0xbfd4ff, 0x2a2f3a, 1.1));
  group.add(new THREE.AmbientLight(0xffffff, 0.25));

  // ---- Doors between the rooms ----

  const panelMaterial = own(new THREE.MeshStandardMaterial({ color: 0x5a6478, metalness: 0.7, roughness: 0.35 }));
  const doors = [];
  for (let k = 0; k < last; k++) {
    const wz = rooms[k].z - rooms[k].hd - WALL / 2;     // middle of the wall between room k and k+1
    const z0 = wz - WALL / 2, z1 = wz + WALL / 2;
    const half = DOOR_WIDTH / 2;

    // The wall, with a gap for the doorway.
    block(-spanX, 0, z0, -half, WALL_HEIGHT, z1);
    block(half, 0, z0, spanX, WALL_HEIGHT, z1);
    block(-half, DOOR_HEIGHT, z0, half, WALL_HEIGHT, z1, false);

    // The floor of the doorway: a metal plate with a glowing line across the middle.
    const plate = new THREE.Mesh(own(new THREE.BoxGeometry(DOOR_WIDTH + 0.2, 0.04, WALL + 0.1)), frameMaterial);
    plate.position.set(0, 0.0, wz);
    group.add(plate);
    const line = new THREE.Mesh(own(new THREE.BoxGeometry(DOOR_WIDTH, 0.05, 0.06)), stripMaterial);
    line.position.set(0, 0.01, wz);
    group.add(line);

    // Glowing frame around the doorway, on both sides.
    for (const face of [-1, 1]) {
      const fz = wz + face * (WALL / 2 + 0.03);
      for (const [w, h, x, y] of [
        [DOOR_WIDTH + 0.4, 0.12, 0, DOOR_HEIGHT + 0.06],
        [0.12, DOOR_HEIGHT, -half - 0.06, DOOR_HEIGHT / 2],
        [0.12, DOOR_HEIGHT, half + 0.06, DOOR_HEIGHT / 2]
      ]) {
        const bar = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, 0.06)), stripMaterial);
        bar.position.set(x, y, fz);
        group.add(bar);
      }
    }

    // The two door halves. Each slides sideways into the wall.
    const panels = [-1, 1].map((side) => {
      const panel = new THREE.Mesh(own(new THREE.BoxGeometry(half, DOOR_HEIGHT, 0.3)), panelMaterial);
      panel.position.set(side * half / 2, DOOR_HEIGHT / 2, wz);
      // A glowing stripe down the edge where the two halves meet.
      const edge = new THREE.Mesh(own(new THREE.BoxGeometry(0.08, DOOR_HEIGHT * 0.8, 0.34)), stripMaterial);
      edge.position.x = -side * (half / 2 - 0.1);
      panel.add(edge);
      group.add(panel);
      return { mesh: panel, side };
    });

    // A light over the door on both sides: red while locked, green once open.
    const lampMaterial = own(new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.5 }));
    for (const face of [-1, 1]) {
      const lamp = new THREE.Mesh(own(new THREE.BoxGeometry(0.6, 0.18, 0.1)), lampMaterial);
      lamp.position.set(0, DOOR_HEIGHT + 0.45, wz + face * (WALL / 2 + 0.05));
      group.add(lamp);
    }

    const box = makeBox(-half, -1, z0, half, DOOR_HEIGHT, z1);
    boxes.push(box);
    doors.push({ panels, lampMaterial, box, open: false, progress: 0 });
  }

  scene.add(group);

  // Shots also stop at the floor and ceiling.
  const minZ = rooms[last].z - rooms[last].hd - WALL, maxZ = rooms[0].z + rooms[0].hd + WALL;
  const shotBoxes = boxes.concat(shotOnly, [
    makeBox(-spanX - 1, -2, minZ - 1, spanX + 1, 0, maxZ + 1),
    makeBox(-spanX - 1, WALL_HEIGHT, minZ - 1, spanX + 1, WALL_HEIGHT + 2, maxZ + 1)
  ]);

  function removeBox(list, box) {
    const i = list.indexOf(box);
    if (i >= 0) list.splice(i, 1);
  }

  return {
    boxes,
    shotBoxes,
    // Where each stage's room is (its middle along z), so robots can be placed in it.
    roomZ: rooms.map((r) => r.z),
    // The player starts near the +z wall of the first room.
    startZ: rooms[0].z + rooms[0].hd - 3,

    // The edges of the room at z (for robot parts bouncing off the walls).
    boundsAt(pz) {
      const room = rooms.find((r) => pz >= r.z - r.hd - WALL / 2) || rooms[last];
      return { minX: -room.hw + 0.2, maxX: room.hw - 0.2, minZ: room.z - room.hd + 0.2, maxZ: room.z + room.hd - 0.2 };
    },

    // Open the double door at the far end of room k (0 = the first room).
    openDoor(k) {
      const door = doors[k];
      if (!door || door.open) return;
      door.open = true;
      door.lampMaterial.color.set(0x22ff66);
      door.lampMaterial.emissive.set(0x22ff66);
    },

    update(dt) {
      for (const door of doors) {
        if (!door.open || door.progress >= 1) continue;
        door.progress = Math.min(1, door.progress + dt / DOOR_OPEN_SECONDS);
        const e = door.progress * door.progress * (3 - 2 * door.progress);
        for (const p of door.panels) {
          p.mesh.position.x = p.side * (DOOR_WIDTH / 4 + e * (DOOR_WIDTH / 2 - 0.05));
        }
        // Once the halves are most of the way apart, the doorway is clear.
        if (door.progress > 0.6) {
          removeBox(boxes, door.box);
          removeBox(shotBoxes, door.box);
        }
      }
    },

    dispose() {
      scene.remove(group);
      for (const d of disposables) d.dispose();
    }
  };
}
