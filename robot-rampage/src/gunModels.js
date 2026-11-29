// Builds a 3D model for each gun from simple shapes. The gun points forward along -z,
// with its body centered on the origin.
import * as THREE from "three";
import { GUNS } from "./guns.js";

// Shapes and materials shared by every gun (made once, never thrown away).
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const DARK = new THREE.MeshStandardMaterial({ color: 0x1e232c, metalness: 0.6, roughness: 0.45 });

const materials = {};
function solid(color) {
  const key = "s" + color;
  if (!materials[key]) materials[key] = new THREE.MeshStandardMaterial({ color, metalness: 0.5, roughness: 0.4 });
  return materials[key];
}
function glowing(color) {
  const key = "g" + color;
  if (!materials[key]) {
    materials[key] = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.3 });
  }
  return materials[key];
}

function part(group, geometry, material, sx, sy, sz, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

// A cylinder lying along the z axis.
function tube(group, material, radius, length, x, y, z) {
  const mesh = part(group, CYL, material, radius, length, radius, x, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function makeGunModel(id) {
  const s = GUNS[id].model;
  const group = new THREE.Group();
  const body = solid(s.color);
  const glow = glowing(s.accent);

  // Body, grip, barrel and a glowing stripe.
  part(group, BOX, body, s.w, s.h, s.len, 0, 0, 0);
  part(group, BOX, DARK, s.w * 0.8, s.h * 1.7, Math.max(0.05, s.h * 0.8), 0, -s.h * 1.2, s.len * 0.22);
  if (s.barrelLen > 0.03) tube(group, DARK, s.barrelR, s.barrelLen, 0, s.h * 0.1, -s.len / 2 - s.barrelLen / 2);
  part(group, BOX, glow, s.w * 1.04, s.h * 0.14, s.len * 0.6, 0, s.h * 0.32, -s.len * 0.05);

  switch (s.extra) {
    case "tank":    // fuel tank under the flamethrower
      tube(group, glow, 0.05, s.len * 0.6, 0, -s.h * 0.9, -s.len * 0.05);
      break;
    case "scope":   // sniper scope on top
      tube(group, DARK, 0.025, 0.28, 0, s.h * 0.9, -s.len * 0.05);
      part(group, BALL, glow, 0.02, 0.02, 0.005, 0, s.h * 0.9, -s.len * 0.05 - 0.14);
      part(group, BOX, DARK, s.w * 0.9, s.h * 0.9, 0.25, 0, -s.h * 0.1, s.len / 2 + 0.1);
      break;
    case "fins":    // cooling fins on the energy rifle
      for (let i = 0; i < 4; i++) {
        part(group, BOX, glow, s.w * 1.5, s.h * 0.08, 0.02, 0, 0, -s.len * 0.35 + i * 0.06);
      }
      break;
    case "pump":    // shotgun pump under the barrel
      tube(group, DARK, 0.03, 0.18, 0, -s.h * 0.55, -s.len * 0.45);
      part(group, BOX, body, s.w * 0.8, s.h * 1.1, 0.22, 0, -s.h * 0.2, s.len / 2 + 0.1);
      break;
    case "drum":    // big ammo drum on the heavy gun
      tube(group, glow, 0.09, 0.08, 0, -s.h * 0.9, 0).rotation.set(0, 0, Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        tube(group, DARK, 0.018, s.barrelLen, Math.cos(a) * 0.035, s.h * 0.1 + Math.sin(a) * 0.035, -s.len / 2 - s.barrelLen / 2);
      }
      break;
    case "scrap":   // bolted-on scrap plates
      part(group, BOX, solid(0x9c8a5a), s.w * 1.2, s.h * 0.6, s.len * 0.3, 0.01, s.h * 0.1, -s.len * 0.2).rotation.z = 0.15;
      part(group, BOX, solid(0x5b6b7b), s.w * 1.1, s.h * 0.5, s.len * 0.25, -0.01, -s.h * 0.2, s.len * 0.15).rotation.z = -0.2;
      break;
    case "core":    // glowing energy core
      part(group, BALL, glow, 0.06, 0.06, 0.06, 0, s.h * 0.55, 0);
      break;
    case "stock":   // rifle stock and a red sight
      part(group, BOX, body, s.w * 0.9, s.h * 1.2, 0.25, 0, -s.h * 0.2, s.len / 2 + 0.12);
      part(group, BOX, glow, 0.02, 0.03, 0.04, 0, s.h * 0.75, -s.len * 0.3);
      break;
    case "mag":     // long magazine
      part(group, BOX, glow, s.w * 0.7, s.h * 2.2, 0.05, 0, -s.h * 1.4, -s.len * 0.15);
      break;
    case "tube":    // rocket launcher tube with a glowing ring
      tube(group, body, s.barrelR, s.len * 1.05, 0, 0, 0);
      tube(group, glow, s.barrelR * 1.1, 0.04, 0, 0, -s.len * 0.5);
      break;
  }

  // Where shots come out, in the model's own coordinates.
  group.userData.muzzle = new THREE.Vector3(0, s.h * 0.1, -s.len / 2 - Math.max(s.barrelLen, 0.03));
  return group;
}
