// The music: an original song, "Bolts and Bounces", made in code (no music file).
// D minor, 168 beats per minute: an oom-pah tuba, plucky marimba, a nasal toy lead,
// robot bleeps and slide whistles.
//
// How it's written: every bar has 8 slots (eighth notes). "." is a rest and "-" holds the
// note before it. Each bar also has a chord, which the tuba and the "pah" chords follow.

const SONG = {
  beatsPerMinute: 168,
  sections: {
    // The main tune: sneaky and bouncy.
    tune: [
      ["Dm", "D5 . F5 E5 D5 . A4 ."],
      ["Dm", "D5 E5 F5 . A5 - F5 ."],
      ["Gm", "G5 . Bb5 A5 G5 . D5 ."],
      ["A7", "E5 . C#5 . A4 - . ."],
      ["Dm", "D5 . F5 E5 D5 . A4 ."],
      ["Bb", "D5 F5 Bb5 . A5 . F5 ."],
      ["A7", "E5 G5 E5 C#5 A4 B4 C#5 E5"],
      ["Dm", "D5 . D5 . D5 - . ."]
    ],
    // The sunny part.
    sunny: [
      ["F", "A5 - . A5 C6 . A5 ."],
      ["C7", "G5 - . G5 Bb5 . G5 ."],
      ["F", "F5 G5 A5 . F5 . C5 ."],
      ["C7", "E5 . G5 . C5 - . ."],
      ["Bb", "D6 - . D6 Bb5 . F5 ."],
      ["F", "C6 - . C6 A5 . F5 ."],
      ["Gm", "Bb5 A5 G5 . D5 E5 F5 G5"],
      ["A7", "A5 . E5 . C#5 - . ."]
    ],
    // The robots answer each other with bleeps.
    bleeps: [
      ["Dm", "D6 D6 . A5 . . . ."],
      ["Dm", "D4 D4 . A4 . . . ."],
      ["A7", "C#6 E6 . A5 . . . ."],
      ["A7", "A4 C#5 E5 G5 A5 - - -"]
    ]
  },
  // Which section plays, and which instruments carry its tune.
  order: [
    ["tune", ["marimba"]], ["tune", ["marimba", "toy"]], ["sunny", ["toy"]],
    ["tune", ["marimba", "toy"]], ["bleeps", ["bleep"]], ["sunny", ["marimba", "toy"]]
  ]
};
// Each chord: the tuba's two notes, then the notes of the "pah" chord.
const CHORDS = {
  Dm: ["D2", "A2", "F4", "A4"], Gm: ["G2", "D2", "G4", "Bb4"], A7: ["A2", "E2", "G4", "C#5"],
  Bb: ["Bb2", "F2", "F4", "Bb4"], F: ["F2", "C2", "F4", "A4"], C7: ["C2", "G2", "E4", "Bb4"]
};

// "C#5" → how fast the note vibrates.
function pitch(name) {
  const [, letter, accidental, octave] = name.match(/([A-G])([#b]?)(\d)/);
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
  return 440 * 2 ** ((step + 12 * octave - 57) / 12);
}

// The whole song as a flat list of bars.
const BARS = SONG.order.flatMap(([section, players]) =>
  SONG.sections[section].map(([chord, notes], i, all) => ({ chord, notes: notes.split(" "), players, last: i === all.length - 1 })));
const SLOT = 60 / SONG.beatsPerMinute / 2;       // seconds per eighth note

const music = {
  timer: null, slot: 0, next: 0, bus: null,
  wild: false,                                   // extra drums during the big wave

  // One note. `bend` slides the pitch, `cutoff` makes it duller.
  play(type, frequency, t, length, volume, { bend = 1, cutoff = 6000 } = {}) {
    const osc = audio.createOscillator(), gain = audio.createGain(), filter = audio.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(frequency * bend, t + length);
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(filter).connect(gain).connect(this.bus);
    osc.start(t);
    osc.stop(t + length + 0.02);
  },
  tap(t, filterType, frequency, length, volume) {
    const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
    src.buffer = hiss;
    filter.type = filterType;
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    src.connect(filter).connect(gain).connect(this.bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + length + 0.02);
  },

  // Everything that plays in one slot.
  playSlot(index, t) {
    const bar = BARS[Math.floor(index / 8) % BARS.length], s = index % 8;
    const [low, high, ...pah] = CHORDS[bar.chord];

    // Tuba on beats 1 and 3, chords on 2 and 4.
    if (s % 4 === 0) this.play("triangle", pitch(s ? high : low), t, 0.26, 0.5, { cutoff: 900 });
    if (s % 4 === 2) for (const n of pah) this.play("square", pitch(n), t, 0.09, 0.045, { cutoff: 2200 });

    // Drums: boom, clack, and a woodblock pattern.
    if (s % 4 === 0) this.play("sine", 130, t, 0.16, 0.55, { bend: 0.35 });
    if (s % 4 === 2) this.tap(t, "bandpass", 1700, 0.09, 0.3);
    if (s % 2) this.tap(t, "highpass", 8000, 0.03, 0.1);
    if (s === 3 || s === 6) this.play("sine", s === 3 ? 1050 : 800, t, 0.05, 0.12);
    if (this.wild) for (const half of [0, 0.5]) this.tap(t + half * SLOT, "highpass", 6000, 0.03, 0.12);
    if (bar.last && s >= 6) for (const half of [0, 0.5]) this.tap(t + half * SLOT, "bandpass", 1500, 0.07, 0.25);

    // The tune.
    const name = bar.notes[s];
    if (name !== "." && name !== "-") {
      let slots = 1;
      while (bar.notes[s + slots] === "-") slots++;
      const f = pitch(name), long = slots * SLOT;
      if (bar.players.includes("marimba")) {
        this.play("sine", f, t, 0.28, 0.26);
        this.play("sine", f * 4, t, 0.06, 0.07);
      }
      if (bar.players.includes("toy")) this.play("sawtooth", f, t, long * 0.85, 0.075, { cutoff: 2600 });
      if (bar.players.includes("bleep")) this.play("square", f, t, long * 0.6, 0.075, { bend: 1.06, cutoff: 3500 });
    }
    // A slide whistle at the end of each section.
    if (bar.last && s === 4) this.play("sine", 500, t, SLOT * 3.6, 0.1, { bend: 3 });
  },

  connect() {
    this.bus = audio.createGain();
    this.bus.gain.value = 0.85;     // how loud the music is
    this.bus.connect(output);
  },
  // Schedules notes a little ahead of time, so the beat stays steady.
  tick() {
    if (this.next < audio.currentTime) this.next = audio.currentTime + 0.05;
    while (this.next < audio.currentTime + 0.2) {
      this.playSlot(this.slot++, this.next);
      this.next += SLOT;
    }
  },

  // start(true) begins the song again; start() carries on from where it stopped.
  start(fromTop = false) {
    if (!audio) return;
    if (!this.bus) this.connect();
    if (fromTop) { this.slot = 0; this.wild = false; }
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 40);
    this.tick();
  },
  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
};
