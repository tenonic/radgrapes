// Sound effects, made in code (no sound files). Browsers only allow sound after a click,
// so unlockSound() is called on the first one.

let audio = null, output = null, hiss = null, muted = false;
const lastPlayed = {};

function unlockSound() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    output = audio.createGain();
    output.gain.value = muted ? 0 : 0.5;
    output.connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audio.state === "suspended") audio.resume();
}

function toggleMute() {
  muted = !muted;
  if (output) output.gain.value = muted ? 0 : 0.5;
}

// A note sliding from one pitch to another.
function note(type, from, to, length, volume, delay = 0) {
  const t = audio.currentTime + delay, osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(output);
  osc.start(t);
  osc.stop(t + length);
}

// A burst of noise through a filter: bangs, thuds and crackles.
function burst(filterType, frequency, length, volume, delay = 0) {
  const t = audio.currentTime + delay, src = audio.createBufferSource();
  const filter = audio.createBiquadFilter(), gain = audio.createGain();
  src.buffer = hiss;
  filter.type = filterType;
  filter.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(filter).connect(gain).connect(output);
  src.start(t, Math.random() * 0.5);
  src.stop(t + length);
}

const SOUNDS = {
  shoot: () => { note("square", 1500, 500, 0.08, 0.05); burst("highpass", 4000, 0.06, 0.08); },
  laser: () => { note("sawtooth", 1800, 300, 0.2, 0.08); },
  punch: () => { burst("lowpass", 500, 0.12, 0.6); note("sine", 220, 70, 0.12, 0.3); },
  explode: () => { burst("lowpass", 700, 0.45, 0.8); note("sine", 160, 40, 0.4, 0.35); },
  freeze: () => { note("sine", 1800, 2600, 0.15, 0.08); note("sine", 2400, 3200, 0.2, 0.06, 0.06); },
  hit: () => { note("triangle", 900, 600, 0.05, 0.08); },
  armorOff: () => { burst("bandpass", 1800, 0.25, 0.5); note("square", 500, 200, 0.2, 0.08); },
  fallApart: () => { note("square", 500, 80, 0.5, 0.08); burst("bandpass", 1500, 0.1, 0.4, 0.2); burst("bandpass", 900, 0.12, 0.4, 0.35); },
  shooterHit: () => { burst("lowpass", 350, 0.12, 0.6); },
  shooterBroken: () => { burst("bandpass", 700, 0.3, 0.6); note("triangle", 400, 100, 0.35, 0.2); },
  place: () => { note("triangle", 300, 520, 0.1, 0.2); burst("lowpass", 600, 0.08, 0.3); },
  hammer: () => { note("square", 900, 250, 0.12, 0.1); burst("lowpass", 900, 0.2, 0.7); burst("bandpass", 1600, 0.15, 0.3, 0.12); },
  collect: () => { note("sine", 800, 1200, 0.1, 0.18); note("sine", 1200, 1600, 0.14, 0.15, 0.07); },
  makeEnergy: () => { note("sine", 400, 900, 0.2, 0.12); },
  bossWarning: () => { for (let i = 0; i < 4; i++) { note("sawtooth", 600, 400, 0.4, 0.1, i * 0.5); } },
  bossShoot: () => { note("sawtooth", 900, 160, 0.28, 0.12); note("square", 1400, 300, 0.15, 0.05); },
  bossHatch: () => { burst("bandpass", 500, 0.4, 0.4); note("sawtooth", 90, 160, 0.45, 0.14); },
  bossDrop: () => { burst("lowpass", 300, 0.2, 0.7, 0.35); },
  bossAngry: () => { note("sawtooth", 110, 330, 0.7, 0.2); burst("lowpass", 900, 0.6, 0.6); },
  bossGone: () => { burst("lowpass", 500, 1.2, 1); note("sine", 140, 30, 1, 0.5); },
  nova: () => { burst("lowpass", 1200, 0.7, 1); note("sine", 220, 35, 0.6, 0.45); note("triangle", 2400, 500, 0.5, 0.12); },
  unlock: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note("triangle", f, f, 0.4, 0.16, i * 0.09)); burst("highpass", 5000, 1, 0.15, 0.5); },
  minigun: () => { burst("highpass", 1800, 0.07, 0.35); note("square", 420, 110, 0.09, 0.1); },
  aim: () => { note("square", 300, 700, 0.12, 0.07); },
  click: () => { note("triangle", 500, 750, 0.08, 0.2); },
  bossStar: () => { note("triangle", 1500, 2200, 0.12, 0.08); note("sine", 2600, 1800, 0.1, 0.05); },
  bossDodge: () => { burst("bandpass", 2000, 0.25, 0.4); note("sine", 300, 1200, 0.2, 0.1); },
  bossCharge: () => { note("sawtooth", 200, 900, 0.8, 0.07); },
  bossRain: () => { for (let i = 0; i < 3; i++) note("sine", 2400, 600, 1.1, 0.05, i * 0.1); },
  starLand: () => { burst("lowpass", 900, 0.3, 0.6); note("triangle", 1800, 900, 0.2, 0.1); },
  bossDash: () => { burst("bandpass", 1200, 0.5, 0.7); note("sawtooth", 700, 150, 0.5, 0.12); },
  bossFlash: () => { note("sine", 3000, 1500, 0.4, 0.15); burst("highpass", 6000, 0.4, 0.4); },
  bossBlast: () => { burst("lowpass", 600, 0.8, 1); note("sine", 180, 40, 0.7, 0.45); },
  bossWeb: () => { note("sine", 500, 200, 0.3, 0.1); burst("bandpass", 3000, 0.2, 0.2); },
  webbed: () => { burst("highpass", 4000, 0.2, 0.3); },
  bossEggs: () => { for (let i = 0; i < 2; i++) note("sine", 300, 180, 0.15, 0.2, i * 0.15); },
  hatch: () => { burst("bandpass", 2500, 0.12, 0.4); note("square", 900, 1400, 0.08, 0.06); },
  bossStomp: () => { burst("lowpass", 300, 0.7, 1); note("sine", 90, 30, 0.6, 0.6); },
  bossGoo: () => { note("sine", 220, 500, 0.3, 0.15); },
  bossLob: () => { note("sine", 300, 700, 0.25, 0.15); burst("bandpass", 2500, 0.15, 0.2); },
  bossBuild: () => { for (let i = 0; i < 2; i++) burst("lowpass", 1200, 0.2, 0.4, i * 0.18); },
  bossFreeze: () => { burst("highpass", 3000, 0.8, 0.4); note("sine", 2600, 1200, 0.6, 0.08); },
  bossSlam: () => { burst("lowpass", 400, 0.6, 1); note("sine", 120, 40, 0.5, 0.5); note("sine", 600, 200, 0.3, 0.1); },
  bossInk: () => { burst("lowpass", 900, 0.5, 0.7); note("sine", 400, 120, 0.4, 0.2); },
  bossBubble: () => { note("sine", 300, 900, 0.2, 0.15); note("sine", 500, 1200, 0.15, 0.1, 0.1); },
  trapped: () => { note("sine", 900, 1500, 0.12, 0.12); },
  bossWhirl: () => { burst("bandpass", 600, 0.9, 0.8); note("sine", 200, 600, 0.8, 0.15); },
  bossTeleport: () => { note("square", 1800, 200, 0.12, 0.07); note("square", 200, 1800, 0.12, 0.07, 0.12); },
  // Gaster vanishing: a fading, sliding-down tone with a soft rush of air and quick blips.
  gasterVanish: () => {
    note("sine", 1400, 180, 0.55, 0.14); note("triangle", 700, 90, 0.6, 0.08, 0.03);
    burst("highpass", 3000, 0.5, 0.25);
    for (let i = 0; i < 3; i++) note("square", 2200 - i * 500, 2200 - i * 500, 0.04, 0.03, 0.08 + i * 0.07);
  },
  bossWarp: () => { note("sine", 1800, 300, 0.25, 0.1); note("sine", 300, 1800, 0.25, 0.1, 0.25); },
  bossDrain: () => { for (let i = 0; i < 4; i++) note("triangle", 900 - i * 150, 700 - i * 150, 0.1, 0.12, i * 0.09); },
  bossBlackout: () => { note("sine", 220, 55, 1.2, 0.25); burst("lowpass", 400, 1, 0.5); },
  bossRush: () => { burst("bandpass", 1500, 0.3, 0.5); note("square", 200, 600, 0.2, 0.06); },
  bossSwap: () => { note("sine", 500, 1500, 0.18, 0.12); note("sine", 1500, 500, 0.18, 0.12, 0.18); },
  bossLag: () => { for (let i = 0; i < 4; i++) note("square", 440, 440, 0.06, 0.06, i * 0.12); },
  bossCopy: () => { note("square", 700, 700, 0.08, 0.07); note("square", 1050, 1050, 0.08, 0.07, 0.12); },
  bossPixel: () => { note("square", 1200, 900, 0.06, 0.05); },
  puddingHit: () => { burst("lowpass", 600, 0.15, 0.5); note("sine", 220, 110, 0.12, 0.12); },
  bossBite: () => { burst("lowpass", 900, 0.12, 0.9); note("square", 300, 80, 0.15, 0.2); burst("bandpass", 2000, 0.08, 0.5, 0.1); },
  gblaster: () => { note("sawtooth", 160, 90, 1.3, 0.07); burst("bandpass", 900, 1.3, 0.3); note("sine", 1200, 600, 0.25, 0.08); },
  biterBite: () => { burst("lowpass", 1200, 0.07, 0.6); note("square", 400, 150, 0.08, 0.1); },
  hop: () => { note("sine", 300, 900, 0.15, 0.12); },
  jump: () => { note("triangle", 220, 880, 0.18, 0.12); },
  walkerShoot: () => { note("sawtooth", 1500, 500, 0.08, 0.05); burst("highpass", 3000, 0.05, 0.15); },
  stuck: () => { burst("highpass", 3500, 0.15, 0.25); },
  bubblePop: () => { note("sine", 500, 1400, 0.1, 0.15); },
  zap: () => { note("square", 2000, 300, 0.1, 0.06); note("square", 300, 2000, 0.08, 0.05, 0.05); },
  lob: () => { note("triangle", 200, 400, 0.15, 0.12); },
  coconutHit: () => { burst("lowpass", 800, 0.15, 0.6); note("sine", 300, 120, 0.12, 0.25); },
  flame: () => { burst("lowpass", 1500, 0.3, 0.12); },
  gooSplat: () => { burst("lowpass", 700, 0.3, 0.7); note("sine", 300, 90, 0.25, 0.2); },
  no: () => { note("square", 180, 140, 0.15, 0.08); },
  bigWave: () => { for (let i = 0; i < 3; i++) note("sawtooth", 330, 440, 0.3, 0.1, i * 0.4); },
  won: () => { [523, 659, 784, 1047].forEach((f, i) => note("square", f, f, 0.25, 0.08, i * 0.13)); },
  lost: () => { [400, 340, 280, 200].forEach((f, i) => note("sawtooth", f, f * 0.9, 0.3, 0.08, i * 0.22)); }
};

// Sounds from files (in the sounds folder), instead of made in code.
const FILE_SOUNDS = { gasterDies: "sounds/gaster-vanish.mp3" };   // Gaster vanishing when he's beaten (from Undertale)
function playSound(name) {
  if (FILE_SOUNDS[name]) {
    if (muted) return;
    const clip = new Audio(FILE_SOUNDS[name]);
    clip.volume = 0.9;
    clip.play().catch(() => {});        // the browser may not allow it: then it's quiet
    return;
  }
  if (!audio || !SOUNDS[name]) return;
  const now = audio.currentTime;
  if (now - (lastPlayed[name] ?? -1) < 0.04) return;    // don't pile up the same sound
  lastPlayed[name] = now;
  SOUNDS[name]();
}
