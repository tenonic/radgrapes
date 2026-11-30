// The renderer, the 3D scene and the camera.
// The gun in the player's hand is drawn in its own small scene on top of everything,
// so it never pokes into walls.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { spaceSkyTexture } from "./textures.js";

export function createScene() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.autoClear = false;
  document.body.appendChild(renderer.domElement);

  // Soft reflections so metal looks like metal.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const scene = new THREE.Scene();
  scene.background = spaceSkyTexture();    // space, seen through the windows
  scene.fog = new THREE.Fog(0x0a0e18, 25, 70);
  scene.environment = environment;

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 200);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  const weaponScene = new THREE.Scene();
  weaponScene.environment = environment;
  weaponScene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(1, 2, 1);
  weaponScene.add(sun);
  const weaponCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 10);

  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    for (const c of [camera, weaponCamera]) {
      c.aspect = window.innerWidth / window.innerHeight;
      c.updateProjectionMatrix();
    }
  });

  function render(showWeapon) {
    renderer.clear();
    renderer.render(scene, camera);
    if (showWeapon) {
      renderer.clearDepth();
      renderer.render(weaponScene, weaponCamera);
    }
  }

  return { renderer, scene, camera, weaponScene, weaponCamera, render };
}
