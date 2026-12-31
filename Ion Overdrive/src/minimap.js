// Ion Overdrive: the map in the corner, so you can see where you're going.
//  - The whole track seen from above, with the start/finish line.
//  - You are the light blue arrow (it points the way your car points). The AI racers are colored dots.
//  - In an online race the host is a light blue arrow and the guest a pink one.
// Uses the track from src/map.js, your car from src/car.js and the racers from src/racers.js.

const mapCanvas = document.getElementById("minimap");
const mapCtx = mapCanvas.getContext("2d");
const MAP_SIZE = mapCanvas.width, MAP_PAD = 16;

// Fit the track into the map. Seen from above with +z at the top, +x is on the left.
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
for (const p of along) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
let mapScale = (MAP_SIZE - MAP_PAD * 2) / Math.max(maxX - minX, maxZ - minZ);
let midX = (minX + maxX) / 2, midZ = (minZ + maxZ) / 2;
if (FIN) mapScale = (MAP_SIZE - MAP_PAD * 2) / 900;          // (a one-way level: the map shows the 900 m around you, and moves with you)
function toMap(x, z) { return [MAP_SIZE / 2 - (x - midX) * mapScale, MAP_SIZE / 2 - (z - midZ) * mapScale]; }

// The track is drawn once into its own picture, then copied each frame.
const trackPic = document.createElement("canvas");
trackPic.width = trackPic.height = MAP_SIZE;
{
  const c = trackPic.getContext("2d");
  c.lineJoin = "round";
  c.beginPath();
  along.forEach((p, i) => { const [x, y] = toMap(p.x, p.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
  c.closePath();
  c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 7; c.stroke();
  c.strokeStyle = "#3a3d42"; c.lineWidth = 4; c.stroke();
  // The start/finish line: a short white bar across the track.
  const [sx, sy] = toMap(sp.x, sp.z), ang = Math.atan2(-st.z, -st.x);   // (the way the track runs there)
  c.save(); c.translate(sx, sy); c.rotate(ang);
  c.fillStyle = "#fff"; c.fillRect(-1.5, -7, 3, 14);
  c.restore();
}

const DOT_COLORS = racers.map((r) => "#" + r.color.toString(16).padStart(6, "0"));

function updateMinimap() {
  mapCtx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
  if (FIN) {                                              // (draw the road near you, and the finish line when it's close)
    midX = car.position.x; midZ = car.position.z;
    const c = mapCtx; c.lineJoin = "round"; c.beginPath(); let on = false;
    for (let i = 0; i <= FIN + 70; i += 2) {
      const p = along[i], far = Math.abs(p.x - midX) > 700 || Math.abs(p.z - midZ) > 700;
      if (far) { on = false; continue; }
      const [x, y] = toMap(p.x, p.z); if (on) c.lineTo(x, y); else c.moveTo(x, y); on = true;
    }
    c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 7; c.stroke(); c.strokeStyle = "#3a3d42"; c.lineWidth = 4; c.stroke();
    const [fx, fy] = toMap(along[FIN].x, along[FIN].z);
    c.fillStyle = "#ffd23a"; c.fillRect(Math.max(4, Math.min(MAP_SIZE - 12, fx - 4)), Math.max(4, Math.min(MAP_SIZE - 12, fy - 4)), 8, 8);   // (the finish: a gold square, at the edge while it's far away)
  } else mapCtx.drawImage(trackPic, 0, 0);
  racers.forEach((r, i) => {                              // the AI racers: colored dots
    const [x, y] = toMap(r.group.position.x, r.group.position.z);
    mapCtx.beginPath(); mapCtx.arc(x, y, 4, 0, Math.PI * 2);
    mapCtx.fillStyle = DOT_COLORS[i] || "#3a6aff";   // (police cars that joined a chase later: blue)
    mapCtx.fill();
    mapCtx.strokeStyle = "#000"; mapCtx.lineWidth = 1; mapCtx.stroke();
  });
  // Arrows in each car's color. Yours goes on top, with a white edge so you can always find it.
  if (friend && friend.group.visible) mapArrow(friend.group.position, friend.heading, hex(friend.color), "#000");
  mapArrow(car.position, heading, hex(myColor), "#fff");
}
// An arrow at a car's place, pointing the way the car points.
function mapArrow(pos, h, color, edge) {
  const [x, y] = toMap(pos.x, pos.z);
  mapCtx.save(); mapCtx.translate(x, y); mapCtx.rotate(Math.atan2(-Math.cos(h), -Math.sin(h)));
  mapCtx.beginPath(); mapCtx.moveTo(8, 0); mapCtx.lineTo(-6, -5.5); mapCtx.lineTo(-3, 0); mapCtx.lineTo(-6, 5.5); mapCtx.closePath();
  mapCtx.fillStyle = color; mapCtx.fill();
  mapCtx.strokeStyle = edge; mapCtx.lineWidth = 1.5; mapCtx.stroke();
  mapCtx.restore();
}
