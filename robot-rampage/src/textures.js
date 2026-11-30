// Pictures drawn in code (on a canvas) and used as textures: floor tiles, wall panels,
// crates, the space sky seen through the windows, and soft glows for shots and flames.
import * as THREE from "three";

function canvasTexture(width, height, draw, repeat = true) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

const cache = {};
function cached(key, make) {
  if (!cache[key]) cache[key] = make();
  return cache[key];
}

// Metal floor tiles: 2 x 2 tiles per texture, with seams and rivets.
export function floorTexture() {
  return cached("floor", () => canvasTexture(256, 256, (g, w) => {
    g.fillStyle = "#2b3242";
    g.fillRect(0, 0, w, w);
    const tile = w / 2;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const x = i * tile, y = j * tile;
        g.fillStyle = (i + j) % 2 ? "#303849" : "#2a3140";
        g.fillRect(x + 3, y + 3, tile - 6, tile - 6);
        g.strokeStyle = "#3d475c";
        g.lineWidth = 2;
        g.strokeRect(x + 5, y + 5, tile - 10, tile - 10);
        g.fillStyle = "#58637a";
        for (const [rx, ry] of [[12, 12], [tile - 12, 12], [12, tile - 12], [tile - 12, tile - 12]]) {
          g.beginPath();
          g.arc(x + rx, y + ry, 3, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.fillStyle = "#151a24";
    g.fillRect(0, 0, w, 3);
    g.fillRect(0, 0, 3, w);
    g.fillRect(0, tile - 1, w, 3);
    g.fillRect(tile - 1, 0, 3, w);
  }));
}

// Wall panels: seams, a darker band and little vents.
export function wallTexture() {
  return cached("wall", () => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#4a5468";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a4355";
    g.fillRect(0, h * 0.55, w, h * 0.2);
    g.fillStyle = "#262c38";
    g.fillRect(0, 0, 4, h);
    g.fillRect(w / 2 - 2, 0, 4, h);
    g.fillRect(0, h * 0.55 - 2, w, 3);
    g.fillRect(0, h * 0.75, w, 3);
    g.fillStyle = "#2c3342";
    for (let i = 0; i < 5; i++) {
      g.fillRect(30, h * 0.82 + i * 7, 60, 3);
      g.fillRect(w / 2 + 30, h * 0.82 + i * 7, 60, 3);
    }
    g.fillStyle = "#5c6880";
    g.fillRect(0, 6, w, 3);
  }));
}

// Ceiling: dark panels with a bright light in the middle.
export function ceilingTexture() {
  return cached("ceiling", () => canvasTexture(128, 128, (g, w) => {
    g.fillStyle = "#1d2330";
    g.fillRect(0, 0, w, w);
    g.strokeStyle = "#11151d";
    g.lineWidth = 4;
    g.strokeRect(0, 0, w, w);
    g.fillStyle = "#d8ecff";
    g.fillRect(w * 0.3, w * 0.3, w * 0.4, w * 0.4);
  }));
}

// Glow map for the ceiling: only the light panel glows.
export function ceilingGlowTexture() {
  return cached("ceilingGlow", () => canvasTexture(128, 128, (g, w) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#c8e4ff";
    g.fillRect(w * 0.3, w * 0.3, w * 0.4, w * 0.4);
  }));
}

// Cargo crates: a colored box with a frame, stripes and a corner marking.
export function crateTexture(color) {
  return cached("crate" + color, () => canvasTexture(128, 128, (g, w) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, w);
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillRect(0, 0, w, 10);
    g.fillRect(0, w - 10, w, 10);
    g.fillRect(0, 0, 10, w);
    g.fillRect(w - 10, 0, 10, w);
    g.fillStyle = "rgba(0,0,0,0.18)";
    for (let x = 22; x < w - 14; x += 16) g.fillRect(x, 14, 6, w - 28);
    g.fillStyle = "#f2c230";
    g.beginPath();
    g.moveTo(10, 10); g.lineTo(34, 10); g.lineTo(10, 34);
    g.fill();
  }, false));
}

// The view through a window: space, stars and a planet.
// The space all around the station, seen through the windows. It is wrapped around the
// whole scene like a giant ball, so the view changes as you walk past a window, just
// like a real one. Through the right-hand windows (+x) there is a big blue planet; through
// the left-hand ones (-x), a purple nebula and a small grey moon.
export function spaceSkyTexture() {
  return cached("spaceSky", () => {
    const texture = canvasTexture(2048, 1024, (g, w, h) => {
      g.fillStyle = "#02030a";
      g.fillRect(0, 0, w, h);

      // Draw something at x, and again one full width over if it crosses the edge.
      const wrapped = (x, r, draw) => {
        for (const dx of [-w, 0, w]) if (x + dx + r > 0 && x + dx - r < w) draw(x + dx);
      };
      const glow = (x, y, r, color) => wrapped(x, r, (cx) => {
        const grad = g.createRadialGradient(cx, y, 0, cx, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(cx - r, y - r, r * 2, r * 2);
      });

      // Nebula clouds (left side, around the edge of the picture).
      for (let i = 0; i < 26; i++) {
        const x = (Math.random() - 0.5) * 700, y = h * 0.5 + (Math.random() - 0.5) * 380;
        glow(x < 0 ? x + w : x, y, 80 + Math.random() * 160,
          Math.random() < 0.5 ? "rgba(150,70,220,0.16)" : "rgba(60,110,255,0.13)");
      }

      // Stars: lots of tiny ones, some bright ones with a soft glow.
      for (let i = 0; i < 4500; i++) {
        const b = 140 + Math.random() * 115;
        const tint = Math.random();
        g.fillStyle = tint < 0.15 ? `rgb(255,${b},${b * 0.8})` : tint < 0.4 ? `rgb(${b * 0.85},${b * 0.9},255)` : `rgb(${b},${b},${b})`;
        g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
      }
      for (let i = 0; i < 120; i++) {
        const x = Math.random() * w, y = Math.random() * h;
        glow(x, y, 4 + Math.random() * 5, "rgba(220,235,255,0.6)");
        g.fillStyle = "#ffffff";
        g.fillRect(x - 1, y - 1, 2, 2);
      }

      // The big blue planet (right side), lit from one side.
      const px = w * 0.5, py = h * 0.56, pr = 120;
      glow(px, py, pr * 1.25, "rgba(90,160,255,0.35)");             // its atmosphere
      const planet = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      planet.addColorStop(0, "#9fd4ff");
      planet.addColorStop(0.45, "#3f7fd6");
      planet.addColorStop(0.85, "#1a326e");
      planet.addColorStop(1, "#0b1533");
      g.fillStyle = planet;
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fill();
      // Cloud bands on the planet.
      g.save();
      g.clip();
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(230,245,255,${0.06 + Math.random() * 0.1})`;
        g.beginPath();
        g.ellipse(px + (Math.random() - 0.5) * pr, py - pr + (i + 0.5) * (pr * 2 / 9), pr * (0.6 + Math.random() * 0.6), 6 + Math.random() * 10, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // A small grey moon (left side).
      const mx = w * 0.03, my = h * 0.44, mr = 28;
      wrapped(mx, mr, (cx) => {
        const moon = g.createRadialGradient(cx - mr * 0.4, my - mr * 0.4, 2, cx, my, mr);
        moon.addColorStop(0, "#e6e6ea");
        moon.addColorStop(0.7, "#8a8a96");
        moon.addColorStop(1, "#3a3a44");
        g.fillStyle = moon;
        g.beginPath();
        g.arc(cx, my, mr, 0, Math.PI * 2);
        g.fill();
      });
    }, false);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  });
}

// A soft round glow (white in the middle, see-through at the edge), tinted by materials.
export function glowTexture() {
  return cached("glow", () => canvasTexture(64, 64, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.6)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  }, false));
}

// A puff of fire: yellow-white core, orange edge.
export function flameTexture() {
  return cached("flame", () => canvasTexture(64, 64, (g, w) => {
    const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grad.addColorStop(0, "rgba(255,250,210,1)");
    grad.addColorStop(0.3, "rgba(255,190,60,0.9)");
    grad.addColorStop(0.65, "rgba(255,90,10,0.5)");
    grad.addColorStop(1, "rgba(120,20,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, w);
  }, false));
}
