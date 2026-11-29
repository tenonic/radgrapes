// Sound effects, made in code with the browser's Web Audio API (no sound files).
// Browsers only allow sound after a click or key press, so unlockAudio() is called
// from the first click.

let ctx = null;
let master = null;
let noiseBuffer = null;
const lastPlayed = {};   // stops the same sound piling up when many robots shoot at once

export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
}

// The audio system, for the music (null until the first click).
export function getAudio() {
  return ctx ? { ctx, master, noiseBuffer } : null;
}

function ready(key, gap) {
  if (!ctx) return false;
  if (key) {
    const now = ctx.currentTime;
    if (lastPlayed[key] && now - lastPlayed[key] < gap) return false;
    lastPlayed[key] = now;
  }
  return true;
}

// A note that slides from f0 to f1 and fades out.
function tone({ type = "square", f0, f1 = f0, dur, vol, delay = 0, vibrato = 0, vibratoRate = 8 }) {
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = vibratoRate;
    depth.gain.value = vibrato;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur);
  }
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A burst of hiss through a filter (bangs, clanks, whooshes).
function noise({ dur, vol, type = "lowpass", f0 = 2000, f1 = f0, q = 1, delay = 0 }) {
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(f0, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

// A gun shot. `volume` is lower for robots far away.
export function playShot(kind, volume = 1, fromRobot = false) {
  if (!ready(fromRobot ? "robot-" + kind : "player-" + kind, fromRobot ? 0.07 : 0.03)) return;
  const v = volume;
  switch (kind) {
    case "pistol":
      tone({ type: "square", f0: 900, f1: 120, dur: 0.1, vol: 0.12 * v });
      noise({ dur: 0.08, vol: 0.25 * v, f0: 3000, f1: 400 });
      break;
    case "smg":
      tone({ type: "square", f0: 1200, f1: 300, dur: 0.05, vol: 0.08 * v });
      noise({ dur: 0.05, vol: 0.18 * v, f0: 4000, f1: 800 });
      break;
    case "rifle":
      tone({ type: "sawtooth", f0: 600, f1: 90, dur: 0.12, vol: 0.12 * v });
      noise({ dur: 0.12, vol: 0.3 * v, f0: 2500, f1: 300 });
      break;
    case "laser":
      tone({ type: "sine", f0: 1800, f1: 300, dur: 0.12, vol: 0.15 * v });
      break;
    case "sniper":
      tone({ type: "sawtooth", f0: 1400, f1: 60, dur: 0.35, vol: 0.15 * v });
      noise({ dur: 0.3, vol: 0.4 * v, f0: 6000, f1: 200 });
      break;
    case "shotgun":
      noise({ dur: 0.3, vol: 0.5 * v, f0: 1800, f1: 120 });
      tone({ type: "triangle", f0: 180, f1: 50, dur: 0.2, vol: 0.2 * v });
      break;
    case "heavy":
      tone({ type: "square", f0: 300, f1: 80, dur: 0.07, vol: 0.1 * v });
      noise({ dur: 0.07, vol: 0.22 * v, f0: 1500, f1: 300 });
      break;
    case "cannon":
      tone({ type: "sine", f0: 400, f1: 60, dur: 0.4, vol: 0.25 * v });
      noise({ dur: 0.25, vol: 0.2 * v, type: "bandpass", f0: 800, f1: 200, q: 2 });
      break;
    case "flame":
      noise({ dur: 0.12, vol: 0.12 * v, type: "bandpass", f0: 900, f1: 500, q: 0.8 });
      break;
  }
}

export function playExplosion(volume = 1) {
  if (!ready("explosion", 0.05)) return;
  noise({ dur: 0.7, vol: 0.6 * volume, f0: 1200, f1: 60 });
  tone({ type: "sine", f0: 120, f1: 30, dur: 0.6, vol: 0.35 * volume });
}

// A shot hitting a robot: a metal "tink".
export function playHit() {
  if (!ready("hit", 0.03)) return;
  tone({ type: "triangle", f0: 2400, f1: 1800, dur: 0.08, vol: 0.08 });
  noise({ dur: 0.04, vol: 0.1, type: "highpass", f0: 5000 });
}

// The awkward sound of a robot falling apart: a wobbly slide-whistle going down,
// clunky clanks as the parts land, and a sad little "bwomp".
export function playRobotFall(volume = 1) {
  if (!ready("fall", 0.05)) return;
  const v = volume;
  tone({ type: "square", f0: 700, f1: 90, dur: 0.8, vol: 0.09 * v, vibrato: 35, vibratoRate: 9 });
  tone({ type: "sine", f0: 320, f1: 180, dur: 0.25, vol: 0.12 * v, vibrato: 25, vibratoRate: 14 });
  noise({ dur: 0.09, vol: 0.35 * v, type: "bandpass", f0: 1800, q: 4, delay: 0.55 });
  noise({ dur: 0.15, vol: 0.4 * v, f0: 300, f1: 80, delay: 0.62 });
  noise({ dur: 0.07, vol: 0.25 * v, type: "bandpass", f0: 2600, q: 5, delay: 0.74 });
  noise({ dur: 0.06, vol: 0.18 * v, type: "bandpass", f0: 2200, q: 5, delay: 0.86 });
  tone({ type: "triangle", f0: 140, f1: 55, dur: 0.4, vol: 0.2 * v, delay: 0.92 });
}

export function playPlayerHurt() {
  if (!ready("hurt", 0.12)) return;
  tone({ type: "sawtooth", f0: 220, f1: 110, dur: 0.15, vol: 0.12 });
  noise({ dur: 0.1, vol: 0.15, f0: 900, f1: 200 });
}

export function playReload() {
  if (!ready("reload", 0.1)) return;
  noise({ dur: 0.06, vol: 0.25, type: "bandpass", f0: 1500, q: 3 });
  noise({ dur: 0.08, vol: 0.3, type: "bandpass", f0: 900, q: 3, delay: 0.25 });
}

export function playReloadDone() {
  if (!ready("reloadDone", 0.1)) return;
  noise({ dur: 0.05, vol: 0.3, type: "bandpass", f0: 2200, q: 4 });
  tone({ type: "square", f0: 900, dur: 0.04, vol: 0.05, delay: 0.03 });
}

export function playEmpty() {
  if (!ready("empty", 0.15)) return;
  tone({ type: "square", f0: 1500, f1: 1400, dur: 0.03, vol: 0.06 });
}

export function playEquip() {
  if (!ready("equip", 0.1)) return;
  tone({ type: "triangle", f0: 500, f1: 900, dur: 0.12, vol: 0.12 });
  noise({ dur: 0.06, vol: 0.2, type: "bandpass", f0: 1800, q: 3, delay: 0.05 });
}

export function playSwitch() {
  if (!ready("switch", 0.05)) return;
  noise({ dur: 0.05, vol: 0.2, type: "bandpass", f0: 1300, q: 3 });
}

export function playKO() {
  if (!ready()) return;
  tone({ type: "sawtooth", f0: 300, f1: 60, dur: 1.2, vol: 0.2 });
  tone({ type: "square", f0: 150, f1: 40, dur: 1.2, vol: 0.12 });
}

export function playBeep(high = false) {
  if (!ready()) return;
  tone({ type: "square", f0: high ? 1320 : 660, dur: high ? 0.4 : 0.15, vol: 0.12 });
}

export function playLevelUp() {
  if (!ready()) return;
  [523, 659, 784, 1047].forEach((f, i) => tone({ type: "square", f0: f, dur: 0.18, vol: 0.1, delay: i * 0.1 }));
}

export function playWin() {
  if (!ready()) return;
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
    tone({ type: "square", f0: f, dur: i === 6 ? 0.8 : 0.2, vol: 0.1, delay: i * 0.15 }));
}

export function playBossRoar() {
  if (!ready("roar", 1)) return;
  tone({ type: "sawtooth", f0: 90, f1: 50, dur: 1.0, vol: 0.25, vibrato: 12, vibratoRate: 18 });
  noise({ dur: 1.0, vol: 0.2, f0: 600, f1: 150 });
}

// The double doors opening: two chimes, an air hiss and a heavy sliding rumble.
export function playDoorOpen() {
  if (!ready()) return;
  tone({ type: "triangle", f0: 880, dur: 0.15, vol: 0.12 });
  tone({ type: "triangle", f0: 1320, dur: 0.25, vol: 0.12, delay: 0.12 });
  noise({ dur: 0.5, vol: 0.35, type: "highpass", f0: 3000, f1: 1200, delay: 0.25 });
  noise({ dur: 1.1, vol: 0.3, f0: 400, f1: 120, delay: 0.3 });
  tone({ type: "sawtooth", f0: 70, f1: 45, dur: 1.0, vol: 0.12, delay: 0.3 });
  noise({ dur: 0.15, vol: 0.4, type: "bandpass", f0: 500, q: 2, delay: 1.4 });
}

// The UFO boss charging its lasers: a rising, wobbly "woooOOO".
export function playUfoCharge() {
  if (!ready("ufoCharge", 0.3)) return;
  tone({ type: "sine", f0: 250, f1: 1100, dur: 0.6, vol: 0.14, vibrato: 40, vibratoRate: 14 });
  tone({ type: "triangle", f0: 125, f1: 550, dur: 0.6, vol: 0.08, vibrato: 20, vibratoRate: 14 });
}

// A UFO laser: a bright, falling "pew" with a shimmer.
export function playUfoLaser() {
  if (!ready("ufoLaser", 0.05)) return;
  tone({ type: "square", f0: 2200, f1: 500, dur: 0.16, vol: 0.07, vibrato: 60, vibratoRate: 40 });
  tone({ type: "sine", f0: 1400, f1: 300, dur: 0.2, vol: 0.1 });
}

// The UFO swooping behind the player: a fast "vwoooom" that rises and falls.
export function playUfoSwoop() {
  if (!ready("ufoSwoop", 0.5)) return;
  noise({ dur: 0.7, vol: 0.3, type: "bandpass", f0: 300, f1: 2500, q: 3 });
  tone({ type: "sine", f0: 300, f1: 1400, dur: 0.35, vol: 0.12, vibrato: 30, vibratoRate: 20 });
  tone({ type: "sine", f0: 1400, f1: 250, dur: 0.4, vol: 0.12, vibrato: 30, vibratoRate: 20, delay: 0.35 });
}
