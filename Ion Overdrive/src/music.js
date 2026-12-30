// Ion Overdrive: a different song for each track (29 songs). Upbeat electronic, chiptune-style music, made right in the browser
// with Web Audio (no sound files). Each song is original.
//  - The song starts at GO. It has parts: intro, verse, chorus, break and drop (32 bars, about 50 seconds),
//    then loops back to the verse. Press M to turn the music off and on.
//  - Instruments: kick, snare, hi-hats (closed and open), crash cymbal, drum fills, bass, lead melody,
//    a harmony an octave below the lead, a fast arpeggio, a soft chord pad and a high chime.
//  - Browsers only play sound after you click or press a key, so the music may start with your first key press.
// How a song is written: melody part A (4 bars) and part B (4 bars), each bar 16 steps (16th notes),
// 4 chords that repeat, and a bass note for each bar. A melody bar is 16 tokens:
//   a note like "E5" or "G#4", "-" to hold the note before, "." for silence.

const SONGS = {
  "Green Valley": {
    title: "Neon Meadow", bpm: 150, lead: "square",
    bass: ["C2", "G2", "A2", "F2", "C2", "G2", "A2", "F2"],
    chords: [["C4", "E4", "G4"], ["G3", "B3", "D4"], ["A3", "C4", "E4"], ["F3", "A3", "C4"]],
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
    chords: [["A3", "C4", "E4"], ["F3", "A3", "C4"], ["G3", "B3", "D4"], ["E3", "G#3", "B3"]],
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
    chords: [["B3", "D4", "F#4"], ["G3", "B3", "D4"], ["D4", "F#4", "A4"], ["A3", "C#4", "E4"]],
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
  "Neon City": {
    title: "Midnight Circuit", bpm: 128, lead: "sawtooth",
    bass: ["E2", "C2", "G2", "D2", "E2", "C2", "G2", "D2"],
    chords: [["E3", "G3", "B3"], ["C3", "E3", "G3"], ["G3", "B3", "D4"], ["D3", "F#3", "A3"]],
    melody: [
      "E5 . G5 . B5 - A5 G5 . E5 . G5 A5 - B5 -",
      "C6 - B5 - G5 . E5 . G5 - A5 - B5 . G5 .",
      "D5 . G5 . B5 - D6 - B5 . G5 . D5 . G5 .",
      "F#5 - A5 - D6 - C#6 - A5 - F#5 - E5 - - -",
      "B5 - - - G5 - E5 - B5 - - - C6 - B5 -",
      "G5 - - - E5 - C5 - G5 - A5 - B5 - C6 -",
      "D6 - - - B5 - G5 - D6 - E6 - D6 - B5 -",
      "A5 - - - F#5 - D5 - F#5 - A5 - D6 - - -",
    ],
  },
  // ---- Songs for levels 5 to 19: every level has its own song. ----
  "Autumn Forest": {
    title: "Golden Leaves", bpm: 138, lead: "square",
    bass: ["G2", "E2", "C2", "D2", "G2", "E2", "C2", "D2"],
    chords: [["G3", "B3", "D4"], ["E3", "G3", "B3"], ["C3", "E3", "G3"], ["D3", "F#3", "A3"]],
    melody: [
      "G5 - F#5 G5 - G5 F#5 - G5 - F#5 G5 - E5 - -",
      "G5 - F#5 D5 - D5 C5 - B4 - G4 E4 - G4 - -",
      "G5 - A5 B5 - A5 F#5 - E5 - D5 E5 - D5 - -",
      "G5 - . G5 A5 - . G5 F#5 - . G5 F#5 - E5 -",
      "B5 . B5 C6 . B5 C6 . B5 . D6 B5 . G5 - .",
      "D6 . C6 A5 . G5 A5 . G5 . E5 C5 . A4 - .",
      "B5 . A5 G5 . B5 B5 . B5 . A5 B5 . A5 - .",
      "A5 - . G5 F#5 - . D5 C5 - . E5 B5 - B5 -",
    ],
  },
  "Sunset Beach": {
    title: "Coral Drive", bpm: 150, lead: "triangle",
    bass: ["D2", "A1", "B1", "G2", "D2", "A1", "B1", "G2"],
    chords: [["D3", "F#3", "A3"], ["A3", "C#4", "E4"], ["B3", "D4", "F#4"], ["G3", "B3", "D4"]],
    melody: [
      "F#4 G4 . F#4 F#4 . E4 . D4 C#4 . E4 D4 . E4 -",
      "C#5 E5 . D5 C#5 . B4 . A4 B4 . C#5 A4 . C#5 -",
      "D5 F#5 . D5 D5 . E5 . D5 E5 . F#5 F#5 . E5 -",
      "B4 - B4 C#5 - A4 F#4 - G4 - A4 G4 - F#4 - -",
      "A4 - - C#5 - - B4 - C#5 - - D5 - - E5 -",
      "F#5 - - F#5 - - A5 - F#5 - - F#5 - - A5 -",
      "A5 - - F#5 - - E5 - F#5 - - G5 - - F#5 -",
      "F#5 - G5 A5 - F#5 G5 - F#5 - A5 F#5 - F#5 - -",
    ],
  },
  "Cherry Hills": {
    title: "Petal Rush", bpm: 144, lead: "square",
    bass: ["F2", "A#1", "D2", "C2", "F2", "A#1", "D2", "C2"],
    chords: [["F3", "A3", "C4"], ["A#3", "D4", "F4"], ["D3", "F3", "A3"], ["C3", "E3", "G3"]],
    melody: [
      "F4 . D4 . F4 . D4 . F4 . F4 . F4 . A4 .",
      "D5 . C5 . A#4 . C5 . A#4 . C5 . A#4 . C5 .",
      "D5 . D5 . D5 . F5 . F5 . E5 . D5 . E5 .",
      "F5 . E5 . E5 F5 - . G5 . E5 . E5 F5 - .",
      "A4 . C5 C5 . A#4 C5 . C5 . D5 C5 . A4 - .",
      "A5 . C6 A#5 . G5 F5 . F5 . E5 D5 . D5 - .",
      "C6 . A5 F5 . G5 A#5 . F5 . D5 D5 . A#4 - .",
      "E5 . D5 . E5 G5 - . G5 . A5 . A5 A5 - .",
    ],
  },
  "Ice Lake": {
    title: "Glass Horizon", bpm: 132, lead: "triangle",
    bass: ["E2", "C2", "G2", "D2", "E2", "C2", "G2", "D2"],
    chords: [["E3", "G3", "B3"], ["C3", "E3", "G3"], ["G3", "B3", "D4"], ["D3", "F#3", "A3"]],
    melody: [
      "E4 - D4 - E4 - F#4 - E4 - D4 - E4 - C4 -",
      "G5 - E5 - E5 - F#5 - E5 - G5 - G5 - E5 -",
      "G5 - E5 - G5 - E5 - D5 - C5 - D5 - C5 -",
      "E5 . D5 . D5 . C5 . D5 . E5 . D5 . E5 .",
      "D5 D5 . E5 D5 . C5 . B4 B4 . D5 B4 . B4 -",
      "G5 E5 . F#5 E5 . E5 . E5 D5 . C5 B4 . G4 -",
      "F#5 E5 . F#5 F#5 . G5 . F#5 E5 . F#5 F#5 . A5 -",
      "A5 . B5 . A5 . A5 . A5 . B5 . G5 . G5 .",
    ],
  },
  "Red Mesa": {
    title: "Rust Canyon", bpm: 158, lead: "sawtooth",
    bass: ["D2", "G2", "D2", "C2", "D2", "G2", "D2", "C2"],
    chords: [["D3", "F3", "A3"], ["G3", "B3", "D4"], ["D3", "F3", "A3"], ["C3", "E3", "G3"]],
    melody: [
      "A4 - - G4 F4 - A4 - A4 - - B4 D5 - F5 -",
      "G4 - - B4 B4 - C5 - D5 - - E5 D5 - E5 -",
      "A4 - - G4 F4 - G4 - A4 - - G4 A4 - B4 -",
      "D5 . B4 . C5 C5 - . C5 . A4 . G4 A4 - .",
      "F5 - - - F5 - - - F5 - F5 - F5 - - -",
      "F5 - - - F5 - - - F5 - E5 - D5 - - -",
      "F4 - - - F4 - - - F4 - G4 - F4 - - -",
      "E5 . C5 . B4 A4 - . B4 . C5 . F5 F5 - .",
    ],
  },
  "Tropical Island": {
    title: "Island Boost", bpm: 152, lead: "square",
    bass: ["A1", "E2", "B1", "D2", "A1", "E2", "B1", "D2"],
    chords: [["A3", "C#4", "E4"], ["E3", "G#3", "B3"], ["B3", "D4", "F#4"], ["D3", "F#3", "A3"]],
    melody: [
      "E5 . C#5 . C#5 . B4 . C#5 . B4 . A4 . F#4 .",
      "E5 . F#5 . E5 . G#5 . G#5 . A5 . B5 . B5 .",
      "F#5 . F#5 . F#5 . G#5 . F#5 . A5 . B5 . G#5 .",
      "A5 A5 . F#5 F#5 . F#5 . F#5 E5 . D5 D5 . C#5 -",
      "E5 - . D5 C#5 - . D5 C#5 - . E5 E5 - D5 -",
      "B5 - . A5 B5 - . A5 G#5 - . A5 B5 - A5 -",
      "D6 - . E6 C#6 - . B5 D6 - . C#6 A5 - B5 -",
      "C#6 D6 . B5 A5 . B5 . A5 G#5 . F#5 C#6 . C#6 -",
    ],
  },
  "Midnight Dunes": {
    title: "Starlit Sands", bpm: 126, lead: "sawtooth",
    bass: ["C#2", "A1", "F#2", "G#2", "C#2", "A1", "F#2", "G#2"],
    chords: [["C#3", "E3", "G#3"], ["A3", "C#4", "E4"], ["F#3", "A3", "C#4"], ["G#3", "C4", "D#4"]],
    melody: [
      "C#4 . E4 . E4 . F#4 . G#4 . F#4 . E4 . G#4 .",
      "A4 . G#4 . A4 . F#4 . A4 . A4 . A4 . C#5 .",
      "C#5 . D#5 . C#5 . D#5 . C#5 . C#5 . A4 . G#4 .",
      "G#4 - - A4 - - A4 - G#4 - - A4 - - G#4 -",
      "G#4 - . A4 C5 - . C#5 C5 - . A4 G#4 - A4 -",
      "G#5 - . G#5 G#5 - . E5 E5 - . E5 E5 - F#5 -",
      "E5 - . E5 E5 - . G#5 E5 - . G#5 E5 - E5 -",
      "E5 - - E5 - - C#5 - C5 - - A4 - - E5 -",
    ],
  },
  "Jungle Run": {
    title: "Vine Swing", bpm: 162, lead: "square",
    bass: ["C2", "A#1", "F2", "G2", "C2", "A#1", "F2", "G2"],
    chords: [["C3", "D#3", "G3"], ["A#3", "D4", "F4"], ["F3", "A3", "C4"], ["G3", "A#3", "D4"]],
    melody: [
      "D#4 - . C4 C4 - . D4 C4 - . D#4 D#4 - F4 -",
      "C5 - . A#4 A#4 - . G4 F4 - . D4 D4 - F4 -",
      "C5 - . D5 C5 - . D5 C5 - . A#4 C5 - D#5 -",
      "D5 - - - D5 - - - D5 - C5 - D5 - - -",
      "D#4 - - G4 - - D#4 - D#4 - - F4 - - G4 -",
      "D#5 - - D#5 - - F5 - D5 - - A#4 - - A4 -",
      "C5 - - A#4 - - A4 - A4 - - G4 - - G4 -",
      "D5 - - - D5 - - - D5 - D#5 - D#5 - - -",
    ],
  },
  "Glacier Pass": {
    title: "Cold Circuit", bpm: 136, lead: "triangle",
    bass: ["F#2", "D2", "E2", "C#2", "F#2", "D2", "E2", "C#2"],
    chords: [["F#3", "A3", "C#4"], ["D3", "F#3", "A3"], ["E3", "G#3", "B3"], ["C#3", "E3", "G#3"]],
    melody: [
      "A4 . A4 G#4 . F#4 F#4 . F#4 . G#4 G#4 . G#4 - .",
      "A5 . G#5 A5 . G#5 A5 . A5 . F#5 F#5 . D5 - .",
      "E5 . F#5 G#5 . F#5 F#5 . G#5 . A5 F#5 . A5 - .",
      "E5 - D5 D5 - B4 A4 - C#5 - B4 B4 - D5 - -",
      "C#5 D5 . C#5 C#5 . D5 . E5 D5 . D5 C#5 . B4 -",
      "C#6 A5 . C#6 C#6 . A5 . A5 C#6 . B5 C#6 . A5 -",
      "G#5 F#5 . E5 D5 . F#5 . G#5 G#5 . A5 B5 . A5 -",
      "G#5 - A5 B5 - A5 B5 - G#5 - E5 G#5 - A5 - -",
    ],
  },
  "Volcano Ridge": {
    title: "Magma Core", bpm: 168, lead: "sawtooth",
    bass: ["E2", "C2", "A1", "B1", "E2", "C2", "A1", "B1"],
    chords: [["E3", "G3", "B3"], ["C3", "E3", "G3"], ["A3", "C4", "E4"], ["B3", "D#4", "F#4"]],
    melody: [
      "E5 - E5 G5 - F#5 G5 - G5 - F#5 G5 - E5 - -",
      "C5 - B4 A4 - A4 B4 - C5 - B4 G4 - E4 - -",
      "A4 - G4 B4 - G4 A4 - A4 - A4 A4 - A4 - -",
      "F#5 - F#5 - F#5 - G5 - F#5 - F#5 - F#5 - E5 -",
      "G5 . A5 B5 . A5 B5 . B5 . B5 G5 . G5 - .",
      "G5 . A5 G5 . B5 G5 . G5 . A5 A5 . B5 - .",
      "E5 . C5 C5 . B4 C5 . C5 . D#5 E5 . D#5 - .",
      "F#5 - F#5 - F#5 - E5 - F#5 - D#5 - G5 - G5 -",
    ],
  },
  "Neon Harbor": {
    title: "Harbor Lights", bpm: 128, lead: "sawtooth",
    bass: ["G#2", "E2", "B1", "F#2", "G#2", "E2", "B1", "F#2"],
    chords: [["G#3", "B3", "D#4"], ["E3", "G#3", "B3"], ["B3", "D#4", "F#4"], ["F#3", "A#3", "C#4"]],
    melody: [
      "B4 . G#4 F#4 . G#4 F#4 . G#4 . A#4 G#4 . A#4 - .",
      "E5 . G#5 B5 . A#5 G#5 . G#5 . A#5 A#5 . G#5 - .",
      "D#5 . F#5 F#5 . G#5 E5 . D#5 . E5 D#5 . E5 - .",
      "A#5 - . B5 G#5 - . F#5 F#5 - . F#5 F#5 - E5 -",
      "F#5 - D#5 E5 - E5 D#5 - D#5 - C#5 B4 - C#5 - -",
      "D#6 - D#6 B5 - A#5 G#5 - G#5 - F#5 D#5 - C#5 - -",
      "D#6 - B5 D#6 - B5 A#5 - A#5 - B5 A#5 - G#5 - -",
      "B5 - . B5 A#5 - . A#5 A#5 - . G#5 B5 - B5 -",
    ],
  },
  "Frozen Night": {
    title: "Polar Drift", bpm: 134, lead: "triangle",
    bass: ["D#2", "G#2", "B1", "A#1", "D#2", "G#2", "B1", "A#1"],
    chords: [["D#3", "F#3", "A#3"], ["G#3", "B3", "D#4"], ["B3", "D#4", "F#4"], ["A#3", "C#4", "F4"]],
    melody: [
      "F#4 - - - F#4 - - - F#4 - F4 - D#4 - - -",
      "D#5 - - - D#5 - - - D#5 - F5 - D#5 - - -",
      "B4 - - - B4 - - - B4 - D#5 - D#5 - - -",
      "C#5 A#4 . G#4 A#4 . B4 . A#4 G#4 . B4 C#5 . B4 -",
      "F#4 - D#4 F4 - D#4 F#4 - F#4 - F4 F4 - D#4 - -",
      "B4 - C#5 D#5 - F#5 G#5 - F#5 - D#5 D#5 - D#5 - -",
      "A#5 - F#5 F#5 - A#5 F#5 - F#5 - F#5 F#5 - D#5 - -",
      "C#5 C#5 . C#5 C#5 . C#5 . C#5 D#5 . F5 F#5 . F#5 -",
    ],
  },
  "Moon Base": {
    title: "Low Gravity", bpm: 120, lead: "square",
    bass: ["A#1", "G#2", "D#2", "A#1", "A#1", "G#2", "D#2", "A#1"],
    chords: [["A#3", "D4", "F4"], ["G#3", "C4", "D#4"], ["D#3", "G3", "A#3"], ["A#3", "D4", "F4"]],
    melody: [
      "F5 - G5 F5 - G5 F5 - F5 - G5 G#5 - G5 - -",
      "C6 - D6 A#5 - G#5 F5 - G#5 - A#5 G5 - F5 - -",
      "A#5 - G5 G#5 - G#5 A#5 - A#5 - G#5 C6 - C6 - -",
      "D5 . D5 F5 . G5 G#5 . A#5 . D6 A#5 . G#5 - .",
      "D5 D#5 . F5 F5 . D#5 . D5 C5 . D5 D5 . D#5 -",
      "C6 D6 . F6 D6 . C6 . C6 G#5 . F5 D#5 . D5 -",
      "G5 G5 . G#5 G5 . F5 . G5 G5 . G#5 G5 . G#5 -",
      "D6 . C6 C6 . D6 C6 . D6 . D#6 C6 . D6 - .",
    ],
  },
  "Crystal Caverns": {
    title: "Prism Echo", bpm: 146, lead: "triangle",
    bass: ["B1", "D2", "G2", "F#2", "B1", "D2", "G2", "F#2"],
    chords: [["B3", "D4", "F#4"], ["D3", "F#3", "A3"], ["G3", "B3", "D4"], ["F#3", "A3", "C#4"]],
    melody: [
      "B5 - - C#6 B5 - A5 - B5 - - A5 B5 - G5 -",
      "D5 - - E5 D5 - E5 - D5 - - E5 D5 - C#5 -",
      "G5 - - G5 G5 - A5 - G5 - - A5 G5 - B5 -",
      "C#6 - C#6 - C#6 - C#6 - C#6 - B5 - C#6 - B5 -",
      "D5 . C#5 B4 . D5 E5 . D5 . E5 C#5 . D5 - .",
      "C#6 . C#6 D6 . E6 D6 . C#6 . D6 B5 . A5 - .",
      "D6 . E6 D6 . B5 A5 . B5 . B5 B5 . C#6 - .",
      "C#6 - E6 - E6 - F#6 - E6 - F#6 - D6 - D6 -",
    ],
  },
  "Thunder Peak": {
    title: "Storm Chaser", bpm: 174, lead: "sawtooth",
    bass: ["A1", "F2", "D2", "E2", "A1", "F2", "D2", "E2"],
    chords: [["A3", "C4", "E4"], ["F3", "A3", "C4"], ["D3", "F3", "A3"], ["E3", "G#3", "B3"]],
    melody: [
      "E5 - . G#5 A5 - . B5 C6 - . C6 A5 - A5 -",
      "F5 - . G#5 A5 - . F5 F5 - . G#5 A5 - B5 -",
      "D5 - . D5 D5 - . E5 F5 - . E5 F5 - A5 -",
      "A5 - - G#5 - - F5 - G#5 - - E5 - - C5 -",
      "G#5 - F5 - G#5 - F5 - G#5 - G#5 - G#5 - F5 -",
      "C6 - A5 - A5 - G#5 - E5 - F5 - E5 - D5 -",
      "A5 - B5 - A5 - B5 - A5 - F5 - F5 - F5 -",
      "C6 - - B5 - - A5 - B5 - - C6 - - C6 -",
    ],
  },
  // ---- Songs for levels 20 to 29 (Insane, Extreme and Ultra): faster and wilder. ----
  "Sandstorm Run": {
    title: "Dust Devil", bpm: 164, lead: "sawtooth",
    bass: ["A1", "F2", "D2", "E2", "A1", "F2", "D2", "E2"],
    chords: [["A3", "C4", "E4"], ["F4", "A4", "C5"], ["D4", "F4", "A4"], ["E4", "G4", "B4"]],
    melody: [
      "E5 . D5 A4 . A4 . E5 - F5 . E5 A5 . A5 -",
      "A5 - D6 . C6 . F5 - F5 . C6 . C6 - C6 .",
      "E5 . D5 . D5 - D5 . D5 . E5 . D5 - D5 -",
      "A5 . E5 E5 . E5 . A5 - B5 . E6 E5 - - -",
      "A5 - - - B5 - F5 - C6 - - - A5 - C6 -",
      "B5 - A5 - C6 - - - F5 - F5 - G5 - - -",
      "E6 - A5 - A5 - B5 - A5 - - - - - - -",
      "B5 - - - F5 - E6 - F5 - - - E6 - - -",
    ],
  },
  "Emerald Swamp": {
    title: "Bog Hopper", bpm: 146, lead: "triangle",
    bass: ["E1", "A1", "C2", "B1", "E1", "A1", "C2", "B1"],
    chords: [["E3", "G3", "B3"], ["A3", "C4", "E4"], ["C4", "E4", "G4"], ["B3", "D4", "F#4"]],
    melody: [
      "G4 . G4 F#4 . E4 . G4 - E4 . G4 E5 . E5 -",
      "E5 A5 . A5 . A5 - C5 C5 . C5 . A4 - E5 -",
      "C6 - G5 . A5 . C6 - C6 . E5 . F#5 - E5 .",
      "B5 . B5 B5 . F#5 . B5 - B5 . E5 B4 - - -",
      "E5 - - - C6 - - - E6 - E6 - F#5 - E6 -",
      "E6 - E6 - A5 - - - A5 - A5 - C6 - - -",
      "C6 - - - C6 - C6 - C6 - - - C6 - E6 -",
      "B5 - - - B5 - - - F#5 - B5 - B5 - - -",
    ],
  },
  "Coral Reef Road": {
    title: "Tide Turner", bpm: 154, lead: "square",
    bass: ["F1", "C2", "D2", "A#1", "F1", "C2", "D2", "A#1"],
    chords: [["F3", "A3", "C4"], ["C4", "E4", "G4"], ["D4", "F4", "A4"], ["A#3", "D4", "F4"]],
    melody: [
      "C5 . F4 G4 . F4 . F4 - A4 . A4 F4 . A4 -",
      "G5 - G5 . E5 . E5 - E5 . G5 . C5 - E5 .",
      "D5 F5 . D5 . D5 - F5 D5 . G5 . F5 - G5 -",
      "A#5 . A#5 A#5 . A#5 . A#5 - C6 . A#5 A#4 - - -",
      "C6 - - - G5 - - - C6 - F5 - A#5 - A#5 -",
      "E6 - - - C6 - E6 - C6 - - - E6 - D6 -",
      "D6 - D6 - E6 - D6 - D6 - - - - - - -",
      "G5 - - - A#5 - - - D6 - F5 - A#5 - - -",
    ],
  },
  "Storm Coast": {
    title: "Gale Force", bpm: 166, lead: "sawtooth",
    bass: ["D2", "C2", "A#1", "A1", "D2", "C2", "A#1", "A1"],
    chords: [["D3", "F3", "A3"], ["C4", "E4", "G4"], ["A#3", "D4", "F4"], ["A3", "C4", "E4"]],
    melody: [
      "D5 . D5 . F4 - D5 . G4 . D5 . D5 - G4 -",
      "C6 . E5 G5 . D6 . A5 - D6 . D6 C6 . C6 -",
      "A#4 - D5 . C6 . A#5 - A#5 . D5 . A#4 - D5 .",
      "A4 . A4 . A4 - A4 . F5 . E5 . A4 - - -",
      "F5 - - - F5 - - - D5 - F5 - A5 - D6 -",
      "E6 - - - G5 - C6 - C6 - - - C6 - C6 -",
      "A#5 - A#5 - A#5 - A#5 - A#5 - - - - - - -",
      "A5 - - - A5 - - - E6 - A5 - A5 - - -",
    ],
  },
  "Inferno Pass": {
    title: "Fire Line", bpm: 172, lead: "sawtooth",
    bass: ["C2", "G#1", "A#1", "G1", "C2", "G#1", "A#1", "G1"],
    chords: [["C3", "D#3", "G3"], ["G#3", "C4", "D#4"], ["A#3", "D4", "F4"], ["G3", "A#3", "D4"]],
    melody: [
      "C5 . C5 . D#5 - D5 . D#5 . D#5 . C5 - C5 -",
      "F5 . D#5 G#5 . G#5 . G#5 - G#5 . A#5 G#5 . G#5 -",
      "F5 - A#4 . F5 . F5 - A#4 . A#4 . A#4 - A#4 .",
      "G#4 . G4 . G4 - G4 . G4 . C5 . G4 - - -",
      "G5 - - - C6 - D6 - D#5 - - - C6 - C6 -",
      "D#6 - G#5 - G#5 - G#5 - G#5 - - - - - - -",
      "A#5 - - - C6 - - - A#5 - F5 - A#5 - A#5 -",
      "G5 - - - A#5 - D6 - D6 - - - G5 - - -",
    ],
  },
  "Aurora Fields": {
    title: "Polar Glow", bpm: 148, lead: "triangle",
    bass: ["G1", "E2", "C2", "D2", "G1", "E2", "C2", "D2"],
    chords: [["G3", "B3", "D4"], ["E4", "G4", "B4"], ["C4", "E4", "G4"], ["D4", "F#4", "A4"]],
    melody: [
      "G4 . E5 . G5 - G5 . G5 . B4 . D5 - B4 -",
      "B5 - F#5 . F#5 . E6 - E6 . E6 . E6 - E6 .",
      "G5 C6 . C6 . C6 - G5 C6 . C6 . C6 - C6 -",
      "A5 . A5 . D5 - D5 . D5 . G5 . D5 - - -",
      "G5 - - - D6 - - - E6 - G5 - C6 - D6 -",
      "B5 - A5 - B5 - B5 - F#5 - - - - - - -",
      "G5 - - - D6 - E6 - E6 - - - G5 - E6 -",
      "E6 - - - A5 - - - D6 - E6 - D6 - - -",
    ],
  },
  "Cyber Grid": {
    title: "Data Rush", bpm: 176, lead: "square",
    bass: ["B1", "G2", "E2", "A2", "B1", "G2", "E2", "A2"],
    chords: [["B3", "D4", "F#4"], ["G4", "B4", "D5"], ["E4", "G4", "B4"], ["A4", "C#5", "E5"]],
    melody: [
      "F#5 . F#5 . F#5 - B5 . B5 . B5 . B5 - D5 -",
      "G5 - A5 . A5 . D6 - G5 . B5 . B5 - G5 .",
      "F#5 . C#6 E6 . F#5 . B5 - E6 . G5 E6 . F#5 -",
      "B5 . A5 . C#6 - E6 . A5 . E6 . A5 - - -",
      "B5 - - - F#5 - B5 - B5 - - - F#5 - G5 -",
      "G5 - - - C#6 - - - D6 - G5 - B5 - G5 -",
      "B5 - E6 - E6 - - - G5 - E6 - E6 - - -",
      "A5 - - - B5 - A5 - E6 - - - A5 - - -",
    ],
  },
  "Black Ice": {
    title: "Zero Degrees", bpm: 170, lead: "triangle",
    bass: ["F#1", "B1", "E2", "C#2", "F#1", "B1", "E2", "C#2"],
    chords: [["F#3", "A3", "C#4"], ["B3", "D4", "F#4"], ["E4", "G#4", "B4"], ["C#4", "E4", "G#4"]],
    melody: [
      "G#4 - F#4 . F#4 . D5 - D5 . G#5 . B4 - A4 .",
      "F#5 . C#5 B4 . B4 . D5 - C#5 . B4 B4 . D5 -",
      "E6 A5 . E5 . G#5 - E5 G#5 . C#6 . E6 - E6 -",
      "F#5 - G#5 . D6 . D6 - E5 . C#5 . C#5 - - -",
      "F#5 - - - F#5 - C#6 - D6 - - - F#5 - A5 -",
      "F#5 - B5 - C#6 - - - C#6 - B5 - B5 - - -",
      "E6 - G#5 - B5 - E6 - E6 - - - - - - -",
      "G#5 - - - F#5 - G#5 - C#6 - - - C#6 - - -",
    ],
  },
  "Starfall": {
    title: "Meteor Shower", bpm: 178, lead: "square",
    bass: ["D2", "A1", "B1", "G1", "D2", "A1", "B1", "G1"],
    chords: [["D3", "F#3", "A3"], ["A3", "C#4", "E4"], ["B3", "D4", "F#4"], ["G3", "B3", "D4"]],
    melody: [
      "A4 F#4 . G4 . D5 - A4 A4 . D5 . E4 - D5 -",
      "E5 . A5 . C#5 - A5 . E5 . A5 . C#5 - C#5 -",
      "E5 . D5 G5 . C#6 . C#6 - B5 . B5 C#6 . D5 -",
      "G5 G5 . B4 . B4 - E5 G5 . G5 . G4 - - -",
      "B5 - E5 - D5 - - - D5 - D5 - F#5 - - -",
      "F#5 - - - B5 - A5 - E6 - - - A5 - A5 -",
      "F#5 - - - F#5 - - - E6 - D6 - D6 - C#6 -",
      "G5 - B5 - D6 - - - A5 - G5 - G5 - - -",
    ],
  },
  "Hyper Core": {
    title: "Overdrive Max", bpm: 184, lead: "sawtooth",
    bass: ["E1", "C2", "D2", "B1", "E1", "C2", "D2", "B1"],
    chords: [["E3", "G3", "B3"], ["C4", "E4", "G4"], ["D4", "F#4", "A4"], ["B3", "D4", "F#4"]],
    melody: [
      "G4 - E4 . E4 . G4 - C5 . B4 . G4 - G4 .",
      "G5 . E5 . A5 - C6 . C6 . D6 . A5 - G5 -",
      "A5 F#5 . D5 . D5 - F#5 F#5 . A5 . D5 - A5 -",
      "C5 - D5 . G5 . E5 - B5 . B5 . B4 - - -",
      "E5 - - - G5 - C6 - E6 - - - E6 - E6 -",
      "C6 - - - E6 - - - E6 - C6 - C6 - A5 -",
      "G5 - D6 - D6 - B5 - E6 - - - - - - -",
      "D6 - - - B5 - B5 - C6 - - - B5 - - -",
      "E5 . G5 . B5 - A5 . G5 . E5 - D5 - E5 .",          // C: a new verse tune
      "C5 . E5 . G5 - F#5 . E5 . C5 - B4 - C5 .",
      "D5 . F#5 . A5 - G5 . F#5 . D5 - A4 - D5 .",
      "B4 . D5 . F#5 - E5 . D5 . B4 - - - - -",
      "B5 - - - A5 - G5 - E5 - - - G5 - A5 -",            // D: a new chorus tune, high and long
      "G5 - - - E5 - C5 - E5 - G5 - C6 - - -",
      "A5 - - - F#5 - D5 - F#5 - A5 - D6 - - -",
      "F#5 - - - D5 - B4 - D5 - F#5 - B5 - - -",
    ],
    // (Hyper Core takes about 5 minutes, so its song is 5 times longer than the others: 160 bars, about 3.5 minutes
    //  before it starts again. More parts, two more tunes (C and D), and it goes up in key (`up`, in semitones) as it goes.)
    parts: [
      { name: "intro",   bars: 4, pad: true, arp: true, hats: true },
      { name: "verse",   bars: 8, lead: "A", kick: true, snare: true, hats: true, bass: true, crash: true },
      { name: "chorus",  bars: 8, lead: "B", kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "break",   bars: 4, chime: "A", pad: true, arp: true, hats: true },
      { name: "drop",    bars: 8, lead: "B", kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, chime: "B", crash: true },
      { name: "verse",   bars: 8, lead: "C", kick: true, snare: true, hats: true, bass: true, crash: true },
      { name: "chorus",  bars: 8, lead: "D", kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "break",   bars: 4, chime: "C", pad: true, arp: true },
      { name: "build",   bars: 4, kick: true, snare: true, hats: true, arp: true },
      { name: "drop",    bars: 8, lead: "C", up: 2, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, chime: "C", crash: true },
      { name: "chorus",  bars: 8, lead: "B", up: 2, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "bridge",  bars: 8, chime: "D", up: 2, pad: true, bass: true, hats: true },
      { name: "verse",   bars: 8, lead: "A", up: 2, kick: true, snare: true, hats: true, bass: true, arp: true, crash: true },
      { name: "chorus",  bars: 8, lead: "D", up: 2, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "break",   bars: 4, chime: "B", up: 2, pad: true, arp: true, hats: true },
      { name: "solo",    bars: 8, up: 5, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, crash: true },
      { name: "verse",   bars: 8, lead: "C", up: 5, kick: true, snare: true, hats: true, bass: true, crash: true },
      { name: "drop",    bars: 8, lead: "D", up: 5, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, chime: "D", crash: true },
      { name: "chorus",  bars: 8, lead: "B", up: 5, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "break",   bars: 4, chime: "A", up: 5, pad: true, arp: true },
      { name: "build",   bars: 4, up: 5, kick: true, snare: true, hats: true, arp: true },
      { name: "drop",    bars: 8, lead: "D", up: 7, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, chime: "B", crash: true },
      { name: "chorus",  bars: 8, lead: "C", up: 7, kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
      { name: "break",   bars: 4, chime: "D", up: 7, pad: true, arp: true, hats: true },
    ],
  },
};
const SONG = SONGS[TRACK.song || TRACK.name];          // (your own track plays the song of the track whose look it has)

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

// ---- The parts of the song. Each part says how many bars it lasts and which instruments play. ----
//  lead: which melody part plays ("A" or "B", or none). The song loops from the verse (it skips the intro).
const PARTS = SONG.parts || [
  { name: "intro",  bars: 4, pad: true, arp: true, hats: true },
  { name: "verse",  bars: 8, lead: "A", kick: true, snare: true, hats: true, bass: true, crash: true },
  { name: "chorus", bars: 8, lead: "B", kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, crash: true },
  { name: "break",  bars: 4, chime: "A", pad: true, arp: true, hats: true },
  { name: "drop",   bars: 8, lead: "B", kick: true, snare: true, hats: true, openHats: true, bass: true, arp: true, pad: true, harmony: true, chime: "B", crash: true },
];
const LOOP_FROM = 1;                                       // (the verse)
const firstPass = PARTS.reduce((n, p) => n + p.bars, 0), loopBars = firstPass - PARTS[0].bars;
function partAt(bar) {                                     // which part, and which bar inside it
  let b = bar < firstPass ? bar : PARTS[0].bars + (bar - firstPass) % loopBars;
  for (const p of PARTS) { if (b < p.bars) return [p, b]; b -= p.bars; }
}
const chordFreqs = SONG.chords.map((c) => c.map(noteFreq));
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3];   // chord tones going up and down (3 = root an octave up)

// Play one 16th-note step of the song.
function playStep(step, t) {
  const stepLen = 60 / SONG.bpm / 4, s = step % 16, bar = Math.floor(step / 16);
  const [part, inPart] = partAt(bar), up = Math.pow(2, (part.up || 0) / 12), chord = chordFreqs[inPart % 4].map((f) => f * up);
  const lastBar = inPart === part.bars - 1;

  // Drums
  if (part.crash && inPart === 0 && s === 0) noise(t, 1.2, 0.25, "highpass", 5000);           // crash at the start of a part
  if (part.kick && s % 4 === 0) kick(t);                                                         // kick on every beat
  if (part.snare && (s === 4 || s === 12)) noise(t, 0.14, 0.35, "bandpass", 1800);               // snare on beats 2 and 4
  if (lastBar && s >= 12 && (part.snare || part.name === "break"))                              // drum fill into the next part
    noise(t, 0.1, 0.18 + (s - 12) * 0.06, "bandpass", 1400 + (s - 12) * 300);
  if (part.hats && s % 2 === 1) noise(t, 0.04, 0.12, "highpass", 7000);                          // closed hi-hat between beats
  if (part.openHats && s % 4 === 2) noise(t, 0.18, 0.09, "highpass", 6000);                      // open hi-hat on the off-beat

  // Bass: root note, low and high, in 8ths
  if (part.bass && s % 2 === 0) tone("square", noteFreq(SONG.bass[inPart % 8]) * up * (s % 4 === 2 ? 2 : 1), t, stepLen * 1.8, 0.1, 900);

  // Pad: the chord, held soft for the whole bar
  if (part.pad && s === 0) for (const f of chord) tone("sawtooth", f, t, stepLen * 16, 0.025, 1100);

  // Arpeggio: fast notes of the chord, an octave up
  if (part.arp) {
    const k = ARP[s], f = (k < 3 ? chord[k] : chord[k - 3] * 2) * 2;
    tone("square", f, t, stepLen * 0.8, 0.028, 2500);
  }

  // Lead melody, with a harmony an octave below
  const melodyBar = part.lead ? (part.lead.charCodeAt(0) - 65) * 4 + (inPart % 4) : 0;   // (tune A is bars 0-3, B 4-7, C 8-11, D 12-15)
  const n = part.lead ? melodySteps[melodyBar * 16 + s] : null;
  if (n) {
    tone(SONG.lead, n.freq * up, t, stepLen * n.steps * 0.95, SONG.lead === "sawtooth" ? 0.06 : 0.08, SONG.lead === "sawtooth" ? 3000 : 0);
    if (part.harmony) tone("triangle", n.freq * up / 2, t, stepLen * n.steps * 0.95, 0.07);
  }
  // Chime: a melody part played high and soft, like bells
  const cn = part.chime ? melodySteps[((part.chime.charCodeAt(0) - 65) * 4 + (inPart % 4)) * 16 + s] : null;
  if (cn) tone("sine", cn.freq * up * 2, t, Math.min(0.5, stepLen * cn.steps), 0.05);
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
