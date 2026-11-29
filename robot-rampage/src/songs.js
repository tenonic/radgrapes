// The three original songs. All are fast, energetic electronic music.
//
// How a song is written:
// - A "step" is a 16th note. A bar is 16 steps. A section is 4 bars (64 steps).
// - chords: one per bar, [root note, "m" (minor) or "M" (major)]. Notes are MIDI numbers
//   (60 = middle C, +1 = one semitone up, +12 = one octave up).
// - melodies: named tunes for the lead synth, each a list of [step, note, length in steps]
//   across one section.
// - drums: one character per step in a bar: "x" = hit, "." = nothing.
// - bass: which steps of each bar the bass plays on.
// - arrangement: the sections in order, and which instruments play in each.
//   "melody" picks a tune; "fill" adds a snare roll at the end. After the last one, it loops.

// Levels 1–9: "Station Rush". A minor, 150 beats per minute, pumping off-beat bass.
export const MAIN_SONG = {
  bpm: 150,
  chords: [[57, "m"], [53, "M"], [48, "M"], [55, "M"]],      // Am  F  C  G
  drums: {
    kick:  "x...x...x...x...",
    snare: "....x.......x...",
    hat:   "..x...x...x...x.",
    tick:  "x.xxx.xxx.xxx.xx"
  },
  bass: [2, 6, 10, 14, 15],
  sounds: { bass: "saw", arp: "square", lead: "saw" },
  melodies: {
    hook: [
      [0, 76, 2], [2, 74, 2], [4, 72, 2], [6, 74, 2], [8, 76, 4], [12, 81, 4],
      [16, 77, 2], [18, 76, 2], [20, 74, 2], [22, 72, 2], [24, 74, 6], [30, 72, 2],
      [32, 72, 2], [34, 74, 2], [36, 76, 2], [38, 79, 2], [40, 81, 4], [44, 79, 4],
      [48, 79, 2], [50, 77, 2], [52, 76, 2], [54, 74, 2], [56, 71, 4], [60, 74, 4]
    ],
    answer: [
      [0, 81, 3], [3, 79, 3], [6, 76, 2], [8, 81, 2], [10, 84, 6],
      [16, 84, 3], [19, 81, 3], [22, 77, 2], [24, 81, 4], [28, 79, 4],
      [32, 79, 3], [35, 76, 3], [38, 72, 2], [40, 76, 2], [42, 79, 6],
      [48, 83, 3], [51, 79, 3], [54, 74, 2], [56, 79, 4], [60, 83, 4]
    ]
  },
  arrangement: [
    { play: ["kick", "hat", "bass"] },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], fill: true },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "hook" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "answer", fill: true },
    { play: ["hat", "arp"], melody: "hook" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "hook" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "answer", fill: true }
  ]
};

// Level 10 boss: "Firebreather". D minor, 168 beats per minute, rolling 16th-note bass,
// heavy drums and a sharp, aggressive riff.
export const BOSS_SONG = {
  bpm: 168,
  chords: [[50, "m"], [46, "M"], [43, "m"], [45, "M"]],      // Dm  Bb  Gm  A
  drums: {
    kick:  "x...x...x...x.x.",
    snare: "....x.......x...",
    hat:   "..x...x...x...x.",
    tick:  "xxxxxxxxxxxxxxxx"
  },
  bass: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  sounds: { bass: "square", arp: "saw", lead: "square" },
  melodies: {
    riff: [
      [0, 74, 1], [2, 74, 1], [3, 77, 1], [6, 76, 1], [8, 74, 2], [11, 69, 1], [12, 74, 4],
      [16, 74, 1], [18, 74, 1], [19, 77, 1], [22, 79, 1], [24, 77, 2], [27, 74, 1], [28, 70, 4],
      [32, 70, 1], [34, 70, 1], [35, 74, 1], [38, 79, 1], [40, 77, 2], [43, 74, 1], [44, 79, 4],
      [48, 81, 2], [50, 79, 2], [52, 77, 2], [54, 76, 2], [56, 73, 4], [60, 76, 4]
    ],
    climb: [
      [0, 86, 2], [2, 81, 2], [4, 77, 2], [6, 81, 2], [8, 86, 4], [12, 89, 4],
      [16, 86, 2], [18, 82, 2], [20, 77, 2], [22, 82, 2], [24, 86, 4], [28, 84, 4],
      [32, 82, 2], [34, 79, 2], [36, 74, 2], [38, 79, 2], [40, 82, 4], [44, 86, 4],
      [48, 85, 2], [50, 81, 2], [52, 76, 2], [54, 81, 2], [56, 85, 4], [60, 88, 4]
    ]
  },
  arrangement: [
    { play: ["kick", "tick", "bass"], fill: true },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "riff" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "riff", fill: true },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "climb" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "climb", fill: true },
    { play: ["tick", "arp"], melody: "riff" }
  ]
};

// Level 5 boss: "Saucer Attack". E minor, 160 beats per minute. Spacey and bouncy: a
// syncopated bass, sparkly triangle arpeggios and a smooth, swooping lead with echo.
export const UFO_SONG = {
  bpm: 160,
  chords: [[52, "m"], [48, "M"], [45, "m"], [47, "M"]],      // Em  C  Am  B
  drums: {
    kick:  "x.....x...x.....",
    snare: "....x.......x...",
    hat:   "..x...x...x...xx",
    tick:  "x.x.x.x.x.x.x.x."
  },
  bass: [0, 3, 6, 8, 11, 14],
  sounds: { bass: "saw", arp: "triangle", lead: "triangle" },
  melodies: {
    beam: [
      [0, 76, 2], [2, 79, 2], [4, 83, 4], [8, 81, 2], [10, 79, 2], [12, 76, 4],
      [16, 79, 2], [18, 76, 2], [20, 72, 4], [24, 76, 2], [26, 79, 2], [28, 84, 4],
      [32, 81, 2], [34, 76, 2], [36, 72, 2], [38, 76, 2], [40, 81, 4], [44, 83, 4],
      [48, 78, 2], [50, 75, 2], [52, 71, 4], [56, 75, 2], [58, 78, 2], [60, 83, 4]
    ],
    abduct: [
      [0, 88, 1], [1, 83, 1], [2, 79, 1], [3, 76, 1], [4, 88, 2], [6, 86, 2], [8, 83, 4], [12, 79, 4],
      [16, 84, 1], [17, 79, 1], [18, 76, 1], [19, 72, 1], [20, 84, 2], [22, 83, 2], [24, 79, 4], [28, 76, 4],
      [32, 81, 1], [33, 76, 1], [34, 72, 1], [35, 69, 1], [36, 81, 2], [38, 83, 2], [40, 84, 4], [44, 81, 4],
      [48, 87, 2], [50, 83, 2], [52, 78, 2], [54, 75, 2], [56, 78, 4], [60, 83, 4]
    ]
  },
  arrangement: [
    { play: ["tick", "arp"], fill: true },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "beam" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "beam", fill: true },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "abduct" },
    { play: ["kick", "snare", "hat", "tick", "bass", "arp"], melody: "abduct", fill: true },
    { play: ["hat", "bass", "arp"] }
  ]
};
