// The player: where they stand, where they look, and their health.
// WASD to move, the mouse to look around.
import { EYE_HEIGHT, PLAYER_RADIUS, PLAYER_SPEED, PLAYER_MAX_HEALTH, MOUSE_SENSITIVITY } from "./config.js";
import { moveCircle } from "./collision.js";

export function createPlayer(camera) {
  const player = {
    pos: { x: 0, z: 0 },
    yaw: 0,        // turning left/right (0 = looking toward -z)
    pitch: 0,      // looking up/down
    health: PLAYER_MAX_HEALTH,
    bob: 0,        // head bob while walking
    moving: false,

    reset(x, z) {
      this.pos.x = x;
      this.pos.z = z;
      this.yaw = 0;
      this.pitch = 0;
      this.health = PLAYER_MAX_HEALTH;
      this.placeCamera();
    },

    look(input) {
      const m = input.takeMouse();
      this.yaw -= m.x * MOUSE_SENSITIVITY;
      this.pitch -= m.y * MOUSE_SENSITIVITY;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
    },

    move(dt, input, boxes) {
      let fwd = 0, side = 0;
      if (input.isDown("KeyW")) fwd += 1;
      if (input.isDown("KeyS")) fwd -= 1;
      if (input.isDown("KeyD")) side += 1;
      if (input.isDown("KeyA")) side -= 1;
      this.moving = fwd !== 0 || side !== 0;
      if (this.moving) {
        const len = Math.hypot(fwd, side);
        fwd /= len;
        side /= len;
        const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
        // Forward is (-sin, -cos); right is (cos, -sin).
        const dx = (-sin * fwd + cos * side) * PLAYER_SPEED * dt;
        const dz = (-cos * fwd - sin * side) * PLAYER_SPEED * dt;
        moveCircle(this.pos, dx, dz, PLAYER_RADIUS, boxes);
        this.bob += dt * 10;
      }
    },

    placeCamera() {
      const bobY = this.moving ? Math.sin(this.bob) * 0.04 : 0;
      camera.position.set(this.pos.x, EYE_HEIGHT + bobY, this.pos.z);
      camera.rotation.set(this.pitch, this.yaw, 0);
    }
  };
  return player;
}
