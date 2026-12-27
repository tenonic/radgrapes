// Ion Overdrive: a song for each track. Upbeat electronic, chiptune-style music, made right in the browser
// with Web Audio (no sound files). Each song is original.
//  - The song starts at GO and loops. Press M to turn the music off and on.
//  - Browsers only play sound after you click or press a key, so the music may start with your first key press.
// How a song is written: 8 bars, each bar 16 steps (16th notes). A melody bar is 16 tokens:
//   a note like "E5" or "G#4", "-" to hold the note before, "." for silence.

const SONGS = {
  "Green Valley": {
    title: "Neon Meadow", bpm: 150, lead: "square",
    bass: ["C2", "G2", "A2", "F2", "C2", "G2", "A2", "F2"],
    melody: [
      "E5 - G5 - C6 - G5 E5 . E5 G5 - A5 G5 E5 -",
      "D5 - G5 - B5 - G5 D5 . D5 G5 - B5 A5 G5 -",
      "C5 - E5 - A5 - E5 C5 . C5 E5 - A5 B5 C6 -",
      "A5 - C6 - F5 - A5 C6 - D6 C6 A5 G5 - - -",
      "G5 G5 . G5 A5 . G5 . E5 E5 . E5 G5 . C6 .",
      "B5 B5 . B5 D6 . B5 . G5 G5 . A5 B5 . D6 .",
      "C6 C6 . C6 B5 . A5 . E5 E5 . G5 A5 . B5 .",
      "C6 - A5 - F5 - A5 - C6 - D6 - E6 - - -",
    ],
  },
  "Desert Canyon": {
    title: "Dune Runner", bpm: 160, lead: "sawtooth",
    bass: ["A1", "F1", "G1", "E1", "A1", "F1", "G1", "E1"],
    melody: [
      "A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 .",
      "F4 . A4 . C5 . F5 . E5 . C5 . A4 . C5 .",
      "G4 . B4 . D5 . G5 . F5 . D5 . B4 . D5 .",
      "E5 - G#5 - B5 - E6 - D6 - B5 - G#5 - . .",
      "A5 - - C6 B5 A5 E5 - A5 - - C6 B5 A5 G5 -",
      "F5 - - A5 G5 F5 C5 - F5 - - A5 G5 F5 E5 -",
      "G5 - - B5 A5 G5 D5 - G5 - B5 - D6 - B5 -",
      "E6 - D6 - B5 - G#5 - E5 - G#5 - B5 - - -",
    ],
  },
  "Snow Peak": {
    title: "Frostbyte", bpm: 140, lead: "triangle",
    bass: ["B1", "G1", "D2", "A1", "B1", "G1", "D2", "A1"],
    melody: [
      "F#5 - D5 - B4 - D5 - F#5 - B5 - A5 - F#5 -",
      "G5 - D5 - B4 - D5 - G5 - B5 - A5 - G5 -",
      "F#5 - D5 - A4 - D5 - F#5 - A5 - B5 - A5 -",
      "E5 - C#5 - A4 - C#5 - E5 - A5 - G5 - E5 -",
      "B5 . B5 . A5 . F#5 . D5 - - - F#5 . A5 .",
      "B5 . B5 . A5 . G5 . D5 - - - G5 . A5 .",
      "A5 . A5 . F#5 . D6 . C#6 - - - A5 . F#5 .",
      "E5 - - - C#5 - - - E5 - A5 - C#6 - - -",
    ],
  },
};
const SONG = SONGS[TRACK.name];

// "C#5" -> frequency in hertz.
function noteFreq(n) {
  const m = /^([A-G])(#?)(\d)$/.exec(n);
  const semi = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
  return 440 * Math.pow(2, (semi + (+m[3] + 1) * 12 - 69) / 12);
}

// Turn each melody bar into 16 steps: { freq, steps } where a note starts, null otherwise.
const melodySteps = SONG.melody.flatMap((bar) => {
  const toks = bar.trim().split(/\s+/), out = toks.map(() => null);
  let last = -1;
  toks.forEach((t, i) => {
    if (t === "-") { if (last >= 0) out[last].steps++; }
    else if (t === ".") last = -1;
    else { out[i] = { freq: noteFreq(t), steps: 1 }; last = i; }
  });
  return out;
});

const audio = new (window.AudioContext || window.webkitAudioContext)();
const master = audio.createGain();
master.gain.value = 0.45;
master.connect(audio.destination);
let musicOn = true;

// White noise, for the drums.
const noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
{ const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

function tone(type, freq, t, len, vol, filterHz) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.setValueAtTime(vol, t + len * 0.7);
  g.gain.linearRampToValueAtTime(0, t + len);
  let out = o;
  if (filterHz) { const f = audio.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filterHz; o.connect(f); out = f; }
  out.connect(g); g.connect(master);
  o.start(t); o.stop(t + len + 0.02);
}
function kick(t) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
}
function noise(t, len, vol, type, hz) {
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = hz;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + len + 0.02);
}

// Play one 16th-note step of the song.
function playStep(step, t) {
  const stepLen = 60 / SONG.bpm / 4, s = step % 16, bar = Math.floor(step / 16) % 8;
  if (s % 4 === 0) kick(t);                                             // kick on every beat
  if (s === 4 || s === 12) noise(t, 0.14, 0.35, "bandpass", 1800);      // snare on beats 2 and 4
  if (s % 2 === 1) noise(t, 0.04, 0.12, "highpass", 7000);              // hi-hat between
  if (s % 2 === 0) {                                                    // bass: root note, low and high, in 8ths
    const f = noteFreq(SONG.bass[bar]) * (s % 4 === 2 ? 2 : 1);
    tone("square", f, t, stepLen * 1.8, 0.1, 900);
  }
  const n = melodySteps[(step % 128)];
  if (n) tone(SONG.lead, n.freq, t, stepLen * n.steps * 0.95, SONG.lead === "sawtooth" ? 0.06 : 0.08, SONG.lead === "sawtooth" ? 3000 : 0);
}

// The scheduler: every 25 ms, line up the steps that start in the next 0.15 s.
let songStep = 0, nextStepTime = 0, songStarted = false;
setInterval(() => {
  if (!songStarted) {
    if (countdown > 0.5 || audio.state !== "running") return;           // (starts at GO)
    songStarted = true; nextStepTime = audio.currentTime + 0.05;
  }
  if (nextStepTime < audio.currentTime - 0.2) nextStepTime = audio.currentTime;   // (after the tab was hidden: don't rush to catch up)
  while (nextStepTime < audio.currentTime + 0.15) {
    playStep(songStep++, nextStepTime);
    nextStepTime += 60 / SONG.bpm / 4;
  }
}, 25);

// Sound may only start after a click or key press.
const wakeAudio = () => { if (audio.state !== "running") audio.resume(); };
window.addEventListener("keydown", wakeAudio);
window.addEventListener("pointerdown", wakeAudio);
window.addEventListener("keydown", (e) => {
  if (e.code !== "KeyM") return;
  musicOn = !musicOn;
  master.gain.setTargetAtTime(musicOn ? 0.45 : 0, audio.currentTime, 0.05);
});
document.getElementById("song").textContent = "♪ " + SONG.title;
