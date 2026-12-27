// Sound effects: the engine hum, the countdown beeps and the tire screech when you drift.
//  - Engine: a low rumble that goes up as you speed up and drops a little when the car shifts gear.
//  - Countdown: a short beep on 3, 2 and 1, and a higher, longer beep on GO.
//  - Drift: a squeal of the tires while you drift.
//  - N turns the sound effects on and off (M is only for the music).
// It uses the same audio as the music (from music.js), but has its own volume.

const sfx = audio.createGain();
sfx.gain.value = 0;                                        // (silent while the menu is open)
sfx.connect(audio.destination);
let sfxOn = true;
const SFX_VOL = 0.4;

// ---- Engine: a low rumble, like a real car ----
// The engine has gears: the sound goes up as you speed up, then drops a bit when the car shifts to the next gear.
// It's made of a soft, deep tone (filtered so it isn't buzzy), a smooth rumble under it, and a little air noise.
const GEARS = [0, 9, 18, 27, 36, 46];                      // speeds (m/s) where each gear starts and ends
const engineGain = audio.createGain();
engineGain.gain.value = 0;
engineGain.connect(sfx);
const engineFilter = audio.createBiquadFilter();           // takes the sharp buzz off the tone
engineFilter.type = "lowpass"; engineFilter.Q.value = 0.5;
engineFilter.connect(engineGain);
const engineTone = audio.createOscillator();               // the main engine note
engineTone.type = "sawtooth"; engineTone.connect(engineFilter);
const rumble = audio.createOscillator(), rumbleGain = audio.createGain();   // a smooth, deep rumble on the same note
rumble.type = "triangle"; rumble.connect(rumbleGain); rumbleGain.gain.value = 0.6; rumbleGain.connect(engineGain);
const airSrc = audio.createBufferSource(), airFilter = audio.createBiquadFilter(), airGain = audio.createGain();
airSrc.buffer = noiseBuf; airSrc.loop = true;                // air going into the engine (a soft whoosh)
airFilter.type = "bandpass"; airFilter.Q.value = 1.2;
airSrc.connect(airFilter); airFilter.connect(airGain); airGain.connect(engineGain);
engineTone.start(); rumble.start(); airSrc.start();
let rpm = 900;
function engineRpm(v) {
  v = Math.abs(v);
  let g = 0; while (g < GEARS.length - 2 && v > GEARS[g + 1]) g++;
  const k = Math.min(1, (v - GEARS[g]) / (GEARS[g + 1] - GEARS[g]));
  return g === 0 ? 900 + k * 4600 : 2600 + k * 3000;       // first gear starts at idle; later gears start higher
}

// ---- Drift: the tires squeal. Noise through a narrow filter, softened so it isn't sharp ----
const screechSrc = audio.createBufferSource();
screechSrc.buffer = noiseBuf; screechSrc.loop = true;
const screechFilter = audio.createBiquadFilter();
screechFilter.type = "bandpass"; screechFilter.frequency.value = 1000; screechFilter.Q.value = 14;
const screechSoft = audio.createBiquadFilter();
screechSoft.type = "lowpass"; screechSoft.frequency.value = 2200;
const screechGain = audio.createGain();
screechGain.gain.value = 0;
screechSrc.connect(screechFilter); screechFilter.connect(screechSoft); screechSoft.connect(screechGain); screechGain.connect(sfx);
screechSrc.start();

// ---- Countdown beeps ----
function beep(freq, len) {
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = "square"; o.frequency.value = freq;
  g.gain.setValueAtTime(0.18, t);
  g.gain.setValueAtTime(0.18, t + len * 0.8);
  g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g); g.connect(sfx); o.start(t); o.stop(t + len + 0.02);
}
let lastCount = null;

// Every 30 ms, match the sounds to the car.
setInterval(() => {
  const now = audio.currentTime, racing = !menuOpen;
  sfx.gain.setTargetAtTime(racing && sfxOn ? SFX_VOL : 0, now, 0.05);
  if (!racing) return;

  // Engine: the rpm follows the speed and the gear. It's a little louder when you press the gas.
  const s = Math.min(1, Math.abs(speed) / MAX_SPEED);
  const gas = countdown <= 0.5 && (keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown);
  rpm += (engineRpm(speed) - rpm) * 0.25;
  const fire = rpm / 30;                                   // how many times a second the engine fires (4 cylinders)
  engineTone.frequency.setTargetAtTime(fire, now, 0.04);
  rumble.frequency.setTargetAtTime(fire, now, 0.04);
  engineFilter.frequency.setTargetAtTime(200 + fire * (gas ? 4 : 2.5), now, 0.08);
  airFilter.frequency.setTargetAtTime(400 + fire * 4, now, 0.08);
  airGain.gain.setTargetAtTime(0.15 + s * 0.35, now, 0.1);
  engineGain.gain.setTargetAtTime((gas ? 0.09 : 0.06) + s * 0.03, now, 0.08);

  // Drift squeal: soft, a bit louder at high speed, with a slow wobble in pitch.
  const squeal = drifting ? 0.12 + s * 0.12 : 0;
  screechGain.gain.setTargetAtTime(squeal, now, drifting ? 0.08 : 0.12);
  screechFilter.frequency.setTargetAtTime(950 + s * 150 + Math.sin(now * 7) * 60, now, 0.05);

  // Countdown: beep each time the number changes.
  if (onlineWaiting) return;
  const count = countdown > 0.5 ? Math.ceil(countdown - 0.5) : "GO";
  if (count !== lastCount && countdown > -0.5) {
    if (count === "GO") beep(880, 0.45); else beep(440, 0.15);
  }
  lastCount = count;
}, 30);

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyN") sfxOn = !sfxOn;
});
