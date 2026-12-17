// The music: two original songs, made in code (no music files).
//
// "Bolts and Bounces" plays in the levels: D minor, 168 beats per minute, an oom-pah tuba, plucky marimba, a nasal toy lead,
// robot bleeps and slide whistles.
// "Full Power" plays during the boss fight: 190 beats per minute, with a driving bass and big
// drums. It hits at full strength right away, drops to almost nothing, and builds up again.
// "Crown of Bolts" plays against the Robot King: 200 beats per minute and very dramatic. It
// mixes the parts of both songs, with a new part of huge held chords, a choir and timpani.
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

// The third part of each line is how strong that section is: 1 is the quiet build-up,
// 2 is full drums, 3 adds running notes on top.
const BOSS_SONG = {
  beatsPerMinute: 190,
  boss: true,
  sections: {
    charge: [
      ["Dm", "D5 D5 . D5 F5 . E5 D5"],
      ["Dm", "D5 D5 . D5 Ab5 - G5 F5"],
      ["Bb", "D5 D5 . D5 F5 . E5 D5"],
      ["A7", "C#5 . E5 . G5 F5 E5 C#5"]
    ],
    chase: [
      ["Dm", "A5 - - F5 D5 . F5 A5"],
      ["Bb", "Bb5 - - A5 F5 . D5 F5"],
      ["C", "C6 - - Bb5 G5 . E5 G5"],
      ["A7", "A5 - C#6 - E6 - - ."],
      ["Dm", "D6 - - A5 F5 . A5 D6"],
      ["Bb", "D6 - C6 Bb5 F5 . Bb5 D6"],
      ["Gm", "Bb5 - A5 G5 D5 . G5 Bb5"],
      ["A7", "A5 G5 E5 C#5 E5 G5 A5 C#6"]
    ],
    build: [
      ["Dm", "D4 . . D4 . . F4 ."],
      ["Dm", "D4 . . D4 . . Ab4 G4"],
      ["Gm", "G4 . . G4 . . Bb4 ."],
      ["A7", "A4 . C#5 . E5 . G5 ."]
    ]
  },
  order: [
    ["charge", ["brass"], 2], ["charge", ["brass", "toy"], 3], ["chase", ["toy", "brass"], 3],
    ["build", ["marimba"], 1], ["charge", ["brass", "toy"], 3], ["chase", ["bleep", "brass"], 3]
  ]
};
// The final boss song. Strength 4 is the new dramatic part: held chords, a choir, timpani and crashes.
// The other parts are borrowed: "tune" and "sunny" from the level song, the rest from the boss song.
const FINAL_SONG = {
  beatsPerMinute: 200,
  boss: true,
  sections: {
    doom: [
      ["Dm", "D5 - - - D5 . D5 ."],
      ["Bb", "F5 - - - F5 . E5 D5"],
      ["Gm", "G5 - - - Bb5 - A5 G5"],
      ["A7", "A5 - - - C#6 - E6 -"]
    ],
    tune: SONG.sections.tune,
    sunny: SONG.sections.sunny,
    charge: BOSS_SONG.sections.charge,
    chase: BOSS_SONG.sections.chase,
    build: BOSS_SONG.sections.build
  },
  order: [
    ["doom", ["brass", "choir"], 4], ["charge", ["brass", "toy"], 3], ["tune", ["brass", "toy"], 3],
    ["chase", ["toy", "brass"], 3], ["doom", ["brass", "choir"], 4], ["sunny", ["choir", "toy"], 3],
    ["build", ["choir"], 1], ["tune", ["brass", "bleep"], 3], ["chase", ["brass", "choir"], 3]
  ]
};

// Each chord: the tuba's two notes, then the notes of the "pah" chord.
const CHORDS = {
  Dm: ["D2", "A2", "F4", "A4"], Gm: ["G2", "D2", "G4", "Bb4"], A7: ["A2", "E2", "G4", "C#5"],
  Bb: ["Bb2", "F2", "F4", "Bb4"], F: ["F2", "C2", "F4", "A4"], C7: ["C2", "G2", "E4", "Bb4"], C: ["C2", "G2", "E4", "G4"]
};

// "C#5" → how fast the note vibrates.
function pitch(name) {
  const [, letter, accidental, octave] = name.match(/([A-G])([#b]?)(\d)/);
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
  return 440 * 2 ** ((step + 12 * octave - 57) / 12);
}

// Works out a song's flat list of bars, and the seconds per slot.
for (const song of [SONG, BOSS_SONG, FINAL_SONG]) {
  song.bars = song.order.flatMap(([section, players, power = 2]) =>
    song.sections[section].map(([chord, notes], i, all) => ({ chord, notes: notes.split(" "), players, power, at: i, last: i === all.length - 1 })));
  song.slot = 60 / song.beatsPerMinute / 2;
}

// Gaster's song isn't made in code: it plays from SoundCloud, so it needs the internet. If it can't
// play (no internet, or the browser blocks it), the boss song plays instead.
const GASTER_SONG = { soundcloud: "https://soundcloud.com/user-544982016/undertale-ost-gasters-theme-extended" };
const cloud = {
  widget: null, ready: false, playing: false, wanted: false,
  load(url) {
    if (this.frame) return;
    const f = this.frame = document.createElement("iframe");
    f.allow = "autoplay";
    f.title = "Gaster's song";
    f.style.cssText = "position:fixed;left:-20px;top:-20px;width:10px;height:10px;border:0;opacity:0;pointer-events:none";
    f.src = "https://w.soundcloud.com/player/?url=" + encodeURIComponent(url) + "&auto_play=false&visual=false";
    document.body.append(f);
    const api = document.createElement("script");
    api.src = "https://w.soundcloud.com/player/api.js";
    api.onload = () => {
      const w = this.widget = SC.Widget(f), E = SC.Widget.Events;
      w.bind(E.READY, () => { this.ready = true; this.volume(); if (this.wanted) w.play(); });
      w.bind(E.PLAY, () => { this.playing = true; if (!this.wanted) w.pause(); });
      w.bind(E.PAUSE, () => { this.playing = false; });
      w.bind(E.FINISH, () => { if (this.wanted) { w.seekTo(0); w.play(); } });   // it plays again and again
    };
    document.head.append(api);
  },
  play(fromStart) {
    this.wanted = true;
    if (!this.ready) return;
    if (fromStart) this.widget.seekTo(0);
    this.widget.play();
  },
  pause() {
    this.wanted = false;
    if (this.ready) this.widget.pause();
  },
  volume() { if (this.ready) this.widget.setVolume(muted ? 0 : 70); }
};

const music = {
  song: SONG, timer: null, slot: 0, next: 0, bus: null,
  wild: false,                                   // extra drums in the big wave; the angry boss also plays higher

  // One note. `bend` slides the pitch, `cutoff` makes it duller.
  tone(type, frequency, t, length, volume, { bend = 1, cutoff = 6000 } = {}) {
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
    const { bars } = this.song, bar = bars[Math.floor(index / 8) % bars.length], s = index % 8;
    if (this.song.boss) {
      this.bossBand(bar, s, t);
      this.tune(bar, s, t, this.wild ? 2 ** (2 / 12) : 1);
    } else {
      this.band(bar, s, t);
      this.tune(bar, s, t);
    }
  },

  // The band of "Bolts and Bounces".
  band(bar, s, t) {
    const SLOT = this.song.slot, [low, high, ...pah] = CHORDS[bar.chord];

    // Tuba on beats 1 and 3, chords on 2 and 4.
    if (s % 4 === 0) this.tone("triangle", pitch(s ? high : low), t, 0.26, 0.5, { cutoff: 900 });
    if (s % 4 === 2) for (const n of pah) this.tone("square", pitch(n), t, 0.09, 0.045, { cutoff: 2200 });

    // Drums: boom, clack, and a woodblock pattern.
    if (s % 4 === 0) this.tone("sine", 130, t, 0.16, 0.55, { bend: 0.35 });
    if (s % 4 === 2) this.tap(t, "bandpass", 1700, 0.09, 0.3);
    if (s % 2) this.tap(t, "highpass", 8000, 0.03, 0.1);
    if (s === 3 || s === 6) this.tone("sine", s === 3 ? 1050 : 800, t, 0.05, 0.12);
    if (this.wild) for (const half of [0, 0.5]) this.tap(t + half * SLOT, "highpass", 6000, 0.03, 0.12);
    if (bar.last && s >= 6) for (const half of [0, 0.5]) this.tap(t + half * SLOT, "bandpass", 1500, 0.07, 0.25);
    // A slide whistle at the end of each section.
    if (bar.last && s === 4) this.tone("sine", 500, t, SLOT * 3.6, 0.1, { bend: 3 });
  },

  // The band of "Full Power".
  bossBand(bar, s, t) {
    const SLOT = this.song.slot, lift = this.wild ? 2 ** (2 / 12) : 1;
    const [low, , ...chord] = CHORDS[bar.chord], root = pitch(low) * lift;
    // Loud from the first beat; the build-up starts soft and grows bar by bar.
    if (s === 0) this.bus.gain.setValueAtTime(bar.power === 1 ? 0.3 + bar.at * 0.15 : bar.power === 4 ? 0.9 : 1.2, t);
    if (bar.power === 4) {
      // The dramatic part: a crash and a held brass chord every bar, timpani, and a bass that only hits on the big beats.
      if (s === 0) {
        this.tap(t, "highpass", 3000, 1.6, 0.4);
        this.tone("sine", 60, t, 0.9, 0.5, { bend: 0.5 });
        for (const n of chord) for (const off of [0.994, 1.006]) this.tone("sawtooth", pitch(n) * lift * off, t, SLOT * 7.6, 0.04, { cutoff: 1800 });
      }
      if (s === 0 || s === 3 || s === 6) {
        this.tone("sawtooth", root, t, SLOT * (s === 6 ? 1.8 : 2.6), 0.3, { cutoff: 900 });
        this.tone("sine", s ? 80 : 70, t, 0.45, 0.45, { bend: 0.55 });         // timpani
      }
      if (s === 4) this.tap(t, "bandpass", 1300, 0.2, 0.55);
      if (bar.last && s >= 4) for (const part of [0, 0.5]) this.tone("sine", 75, t + part * SLOT, 0.12, 0.25 + (s - 4) * 0.08, { bend: 0.7 });    // timpani roll
      return;
    }
    if (bar.power === 1) {
      // Almost silent: a heartbeat, then a drum roll that gets louder and faster.
      if (s === 0 || s === 1) this.tone("sine", 110, t, 0.2, 0.6, { bend: 0.4 });
      if (s === 0) this.tone("sawtooth", root, t, SLOT * 7, 0.12, { cutoff: 300 + bar.at * 250 });
      if (bar.at >= 2) for (const part of bar.last ? [0, 0.5] : [0]) this.tap(t + part * SLOT, "bandpass", 1500, 0.08, 0.08 + (bar.at - 2) * 0.12 + s * 0.015);
      if (bar.last && s === 0) this.tone("sawtooth", 150, t, SLOT * 8, 0.09, { bend: 8, cutoff: 3000 });
      return;
    }
    if (s === 0 && bar.at === 0) {                                   // a crash when a section begins
      this.tap(t, "highpass", 3500, 1.1, 0.35);
      this.tone("sine", 90, t, 0.5, 0.5, { bend: 0.4 });
    }
    // Bass on every slot, jumping up an octave.
    this.tone("sawtooth", root * (s % 2 ? 2 : 1), t, SLOT * 0.85, 0.2, { cutoff: s % 4 === 0 ? 1400 : 700 });
    // Chord stabs off the beat.
    if (s === 0 || s === 3 || s === 6) for (const n of chord) this.tone("sawtooth", pitch(n) * lift, t, 0.13, 0.055, { cutoff: 2600 });
    // Drums.
    if (s % 2 === 0) this.tone("sine", 150, t, 0.14, 0.6, { bend: 0.3 });
    if (s % 4 === 2) { this.tap(t, "bandpass", 1500, 0.14, 0.5); this.tone("triangle", 240, t, 0.09, 0.2, { bend: 0.6 }); }
    for (const part of this.wild ? [0, 0.5] : [0]) this.tap(t + part * SLOT, "highpass", 8000, 0.03, 0.13);
    if (bar.last && s >= 4) for (const part of [0, 0.5]) this.tone("sine", 420 - (s - 4 + part) * 70, t + part * SLOT, 0.12, 0.28, { bend: 0.6 });
    // Running notes: the chord, twice as fast.
    if (bar.power === 3) for (const part of [0, 1]) {
      const step = (s * 2 + part) % 3;
      this.tone("square", (step === 2 ? root * 8 : pitch(chord[step]) * 2) * lift ** (step === 2 ? 0 : 1), t + part * SLOT / 2, 0.06, 0.03, { cutoff: 4000 });
    }
  },

  // The tune, on the instruments that carry it. `lift` plays it higher.
  tune(bar, s, t, lift = 1) {
    const SLOT = this.song.slot, name = bar.notes[s];
    if (name !== "." && name !== "-") {
      let slots = 1;
      while (bar.notes[s + slots] === "-") slots++;
      const f = pitch(name) * lift, long = slots * SLOT;
      if (bar.players.includes("marimba")) {
        this.tone("sine", f, t, 0.28, 0.26);
        this.tone("sine", f * 4, t, 0.06, 0.07);
      }
      if (bar.players.includes("toy")) this.tone("sawtooth", f, t, long * 0.85, 0.075, { cutoff: 2600 });
      if (bar.players.includes("bleep")) this.tone("square", f, t, long * 0.6, 0.075, { bend: 1.06, cutoff: 3500 });
      if (bar.players.includes("choir")) for (const [mult, off] of [[1, 0.996], [1, 1.004], [0.5, 1]]) this.tone("triangle", f * mult * off, t, long * 1.1 + 0.15, 0.07, { cutoff: 2400 });
      if (bar.players.includes("brass")) for (const off of [0.995, 1.006]) this.tone("sawtooth", f / 2 * off, t, long * 0.9, 0.11, { cutoff: 2000 });
    }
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
      this.next += this.song.slot;
    }
  },

  // Plays a song from the beginning, right away, cutting off the one before it.
  play(song) {
    if (!audio) return;
    if (song.soundcloud) return this.playCloud(song);
    cloud.pause();
    if (this.bus) this.bus.disconnect();
    this.connect();
    this.song = song;
    this.slot = 0;
    this.next = 0;
    this.wild = false;
    this.start();
  },
  // Carries on from where the music stopped.
  start() {
    if (this.song.soundcloud) { this.timer = -1; return cloud.play(); }
    if (!audio || !this.bus) return;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 40);
    this.tick();
  },
  stop() {
    clearInterval(this.timer);
    this.timer = null;
    cloud.pause();
  },
  load(song) { cloud.load(song.soundcloud); },
  setVolume() { cloud.volume(); },
  // A song from SoundCloud. If it hasn't started after 6 seconds, the boss song plays instead.
  playCloud(song) {
    this.stop();
    if (this.bus) this.bus.disconnect();
    this.song = song;
    this.load(song);
    this.timer = -1;                     // counts as playing, for pausing
    cloud.play(true);
    clearTimeout(this.backup);
    this.backup = setTimeout(() => { if (this.song === song && this.timer && !cloud.playing) this.play(BOSS_SONG); }, 6000);
  }
};
