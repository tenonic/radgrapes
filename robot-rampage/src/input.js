// Keyboard and mouse. The mouse is "locked" to the game while playing, so moving it
// turns the view instead of moving a pointer.

export function createInput(canvas) {
  const keys = new Set();       // keys held down right now
  const pressed = new Set();    // keys pressed since the last frame
  let mouseX = 0, mouseY = 0, wheel = 0;
  let mouseDown = false;

  const locked = () => document.pointerLockElement === canvas;

  window.addEventListener("keydown", (e) => {
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); mouseDown = false; });

  document.addEventListener("mousemove", (e) => {
    if (!locked()) return;
    mouseX += e.movementX;
    mouseY += e.movementY;
  });
  document.addEventListener("mousedown", (e) => {
    if (locked() && e.button === 0) mouseDown = true;
  });
  document.addEventListener("mouseup", (e) => {
    if (e.button === 0) mouseDown = false;
  });
  document.addEventListener("wheel", (e) => {
    if (locked() && e.deltaY !== 0) wheel += Math.sign(e.deltaY);
  });
  document.addEventListener("pointerlockchange", () => {
    if (!locked()) { mouseDown = false; keys.clear(); }
  });

  return {
    isDown: (code) => keys.has(code),
    wasPressed: (code) => pressed.has(code),
    get mouseDown() { return mouseDown; },
    get locked() { return locked(); },
    takeMouse() {
      const m = { x: mouseX, y: mouseY };
      mouseX = mouseY = 0;
      return m;
    },
    takeWheel() {
      const w = wheel;
      wheel = 0;
      return w;
    },
    lock() { canvas.requestPointerLock(); },
    unlock() { if (locked()) document.exitPointerLock(); },
    endFrame() { pressed.clear(); }
  };
}
