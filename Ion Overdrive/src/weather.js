// Ion Overdrive: weather. Clear, rain or snow (picked in the menu: Weather, or Y; "Random" picks one each race).
//  - Rain: falling raindrops around you, a gray sky, a wet shiny road and the sound of rain.
//    The road is slippery: your car turns a little less and slides more before it grips again.
//  - Snow: snowflakes drifting down, a white misty sky, a frosty field and road. Even more slippery, and a bit slower.
//  - The AI cars drive more carefully too: a little slower, braking more before corners.
//  - No weather in online races, and none on the Moon (Moon Base).
// WEATHER (the weather of this race) is picked in src/tracks.js. WX is used by src/car.js and src/racers.js.
// The rain and snow are drawn by updateWeather(dt), called every frame from src/map.js.

const WX = {
  clear: { turn: 1, follow: 1, top: 1, brake: 1 },
  rain: { turn: 0.9, follow: 0.4, top: 0.97, brake: 1.15 },
  snow: { turn: 0.84, follow: 0.28, top: 0.93, brake: 1.3 },
}[WEATHER];

const WX_BOX = 70;                                         // (the drops fill a box this big around the camera, in meters)
let wxDrops = null, wxPos = null, wxSpeed = null;

function flakeTexture() {                                  // (a soft round dot, so the snowflakes aren't square)
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const x = c.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,0.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
function initWeather() {
  const wxEl = document.getElementById("wx");
  if (wxEl) wxEl.textContent = WEATHER === "rain" ? "🌧 Rain: slippery road" : WEATHER === "snow" ? "❄ Snow: very slippery" : "";
  if (WEATHER === "clear") return;
  const rain = WEATHER === "rain";

  // The sky and the light: grayer and dimmer, with the fog closer.
  const gray = new THREE.Color(rain ? (TRACK.night ? 0x0a0c16 : 0x6a7480) : (TRACK.night ? 0x1a2030 : 0xc8d0da));
  scene.background.lerp(gray, 0.75);
  scene.fog.color.copy(scene.background);
  scene.fog.near *= rain ? 0.55 : 0.4; scene.fog.far *= rain ? 0.6 : 0.5;
  sun.intensity *= rain ? 0.55 : 0.7;

  // The ground and the road: a wet, shiny road in the rain; a frosty field and a lighter road in the snow.
  if (rain) {
    ground.material.color.multiplyScalar(0.7);   // (wet grass and sand look darker)
    road.material.roughness = 0.28; road.material.metalness = 0.25; road.material.color.multiplyScalar(0.75);
  } else {
    ground.material.color.lerp(new THREE.Color(0xf2f6fa), 0.7);
    road.material.color.lerp(new THREE.Color(0x9aa2ac), 0.45);
  }

  // The drops: rain as short streaks falling fast, snow as soft dots drifting down.
  const n = rain ? 2600 : 2400;
  wxPos = new Float32Array(n * (rain ? 6 : 3)); wxSpeed = new Float32Array(n);
  const geo = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) {
    const c = camera.position;
    const x = c.x + (Math.random() - 0.5) * WX_BOX, y = c.y - 6 + Math.random() * 40, z = c.z + (Math.random() - 0.5) * WX_BOX;
    if (rain) wxPos.set([x, y, z, x + 0.15, y + 1.3, z], i * 6); else wxPos.set([x, y, z], i * 3);
    wxSpeed[i] = rain ? 32 + Math.random() * 10 : 2 + Math.random() * 2;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(wxPos, 3));
  wxDrops = rain
    ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaec4dc, transparent: true, opacity: 0.55 }))
    : new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.4, map: flakeTexture(), transparent: true, depthWrite: false }));
  wxDrops.frustumCulled = false;
  scene.add(wxDrops);

  // The sound of rain: soft noise (no sound file). It plays with the sound effects (N turns them off).
  if (rain && typeof audio !== "undefined" && typeof noiseBuf !== "undefined" && typeof sfx !== "undefined") {
    const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    src.buffer = noiseBuf; src.loop = true; f.type = "lowpass"; f.frequency.value = 1600; g.gain.value = 0.18;
    src.connect(f); f.connect(g); g.connect(sfx); src.start();
  }
}

let wxReady = false, wxTime = 0;
function updateWeather(dt) {
  if (!wxReady) { wxReady = true; initWeather(); }
  if (!wxDrops) return;
  wxTime += dt;
  const rain = WEATHER === "rain", step = rain ? 6 : 3, c = camera.position, h = WX_BOX / 2;
  for (let i = 0, k = 0; i < wxSpeed.length; i++, k += step) {
    let y = wxPos[k + 1] - wxSpeed[i] * dt;
    let x = wxPos[k], z = wxPos[k + 2];
    if (!rain) { x += Math.sin(wxTime * 0.8 + i) * 0.6 * dt; z += Math.cos(wxTime * 0.6 + i * 1.3) * 0.6 * dt; }   // (snow sways)
    if (y < c.y - 6) y += 40;                              // (a drop that reaches the ground starts again at the top)
    // Keep every drop inside the box around the camera, so it always rains where you are.
    if (x < c.x - h) x += WX_BOX; else if (x > c.x + h) x -= WX_BOX;
    if (z < c.z - h) z += WX_BOX; else if (z > c.z + h) z -= WX_BOX;
    if (y > c.y + 34) y -= 40;
    wxPos[k] = x; wxPos[k + 1] = y; wxPos[k + 2] = z;
    if (rain) { wxPos[k + 3] = x + 0.15; wxPos[k + 4] = y + 1.3; wxPos[k + 5] = z; }
  }
  wxDrops.geometry.attributes.position.needsUpdate = true;
}
