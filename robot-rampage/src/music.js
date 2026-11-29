// Music: plays the songs in songs.js, made in code with the Web Audio API (no music file).
//
// It works like a tiny drum machine and synthesizer: a timer looks a little bit ahead
// and schedules the notes of the next few 16th-note steps. The lead synth goes through
// an echo (delay) for a bigger sound.
//
// play("main"), play("ufo") or play("boss") starts a song from the top (if it isn't playing already),
// stop() stops it, and toggleMute() turns music on or off (the M key).
import { getAudio } from "./sounds.js";
import { MAIN_SONG, BOSS_SONG, UFO_SONG } from "./songs.js";

const SONGS = { main: MAIN_SONG, boss: BOSS_SONG, ufo: UFO_SONG };
const VOLUME = 0.32;
const LOOKAHEAD = 0.15;     // seconds of notes scheduled ahead
const SECTION_STEPS = 64;

const hz = (note) => 440 * Math.pow(2, (note - 69) / 12);
const WAVES = { saw: "sawtooth", square: "square", sine: "sine", triangle: "triangle" };

export function createMusic() {
  let audio = null;
  let bus = null;        // all music goes through here (volume, mute)
  let leadBus = null;    // the lead synth, with echo
  let song = null;
  let songName = null;
  let timer = null;
  let step = 0;
  let nextTime = 0;
  let muted = false;

  function setup() {
    if (bus) return true;
    audio = getAudio();
    if (!audio) return false;
    const { ctx, master } = audio;
    bus = ctx.createGain();
    bus.gain.value = muted ? 0 : VOLUME;
    bus.connect(master);

    leadBus = ctx.createGain();
    leadBus.connect(bus);
    const echo = ctx.createDelay(1);
    const feedback = ctx.createGain();
    const echoLevel = ctx.createGain();
    feedback.gain.value = 0.32;
    echoLevel.gain.value = 0.35;
    leadBus.connect(echo);
    echo.connect(feedback).connect(echo);
    echo.connect(echoLevel).connect(bus);
    leadBus.echo = echo;
    return true;
  }

  // ---- Instruments ----

  function synth(wave, freq, t, dur, vol, { cutoff = 4000, cutoffEnd = cutoff, detune = 0, out = bus, attack = 0.005 } = {}) {
    const { ctx } = audio;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 2;
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(cutoffEnd, 50), t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + attack);
    gain.gain.setValueAtTime(vol, t + Math.max(attack, dur * 0.6));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filter.connect(gain).connect(out);
    for (const d of detune ? [-detune, detune] : [0]) {
      const osc = ctx.createOscillator();
      osc.type = WAVES[wave];
      osc.frequency.value = freq;
      osc.detune.value = d;
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  function kick(t) {
    const { ctx } = audio;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    gain.gain.setValueAtTime(1.0, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(bus);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  function noiseHit(t, dur, vol, type, freq, q = 1) {
    const { ctx, noiseBuffer } = audio;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  function snare(t, vol = 0.5) {
    noiseHit(t, 0.16, vol, "bandpass", 1900, 0.8);
    synth("triangle", 190, t, 0.1, vol * 0.5, { cutoff: 2000 });
  }

  // ---- Scheduling ----

  function scheduleStep(n, t) {
    const sec = song.arrangement[Math.floor(n / SECTION_STEPS) % song.arrangement.length];
    const s = n % SECTION_STEPS;
    const bar = Math.floor(s / 16);
    const b = s % 16;
    const stepTime = 60 / song.bpm / 4;
    const [root, kind] = song.chords[bar];
    const triad = kind === "m" ? [0, 3, 7, 12] : [0, 4, 7, 12];
    const plays = (name) => sec.play.includes(name);
    const fillTime = sec.fill && bar === 3 && b >= 8;

    // Drums
    if (plays("kick") && song.drums.kick[b] === "x" && !(fillTime && b >= 12)) kick(t);
    if (plays("snare") && song.drums.snare[b] === "x") snare(t);
    if (fillTime && (b >= 12 || b % 2 === 0)) snare(t, 0.2 + (b - 8) * 0.04);
    if (plays("hat") && song.drums.hat[b] === "x") noiseHit(t, 0.07, 0.22, "highpass", 7000);
    if (plays("tick") && song.drums.tick[b] === "x") noiseHit(t, 0.025, 0.08, "highpass", 9000);

    // Bass: the chord's root, low.
    if (plays("bass") && song.bass.includes(b)) {
      synth(song.sounds.bass, hz(root - 12), t, stepTime * 0.9, 0.22, { cutoff: 1600, cutoffEnd: 250, detune: 6 });
    }

    // Arpeggio: chord notes going up, one per step.
    if (plays("arp")) {
      const note = root + 12 + triad[b % 4] + (b % 8 >= 4 ? 12 : 0);
      synth(song.sounds.arp, hz(note), t, stepTime * 0.8, 0.045, { cutoff: 3200, cutoffEnd: 900 });
    }

    // Lead melody
    if (sec.melody) {
      for (const [at, note, len] of song.melodies[sec.melody]) {
        if (at === s) {
          synth(song.sounds.lead, hz(note), t, len * stepTime, 0.07, { cutoff: 5000, cutoffEnd: 2000, detune: 9, out: leadBus });
        }
      }
    }
  }

  function tick() {
    const { ctx } = audio;
    const stepTime = 60 / song.bpm / 4;
    if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.05;   // fell behind (tab was hidden)
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      scheduleStep(step, nextTime);
      nextTime += stepTime;
      step++;
    }
  }

  function play(name) {
    if (timer && songName === name) return;
    stop();
    if (!setup()) return;
    song = SONGS[name];
    songName = name;
    leadBus.echo.delayTime.value = (60 / song.bpm / 4) * 3;   // echo every 3 steps
    step = 0;
    nextTime = audio.ctx.currentTime + 0.08;
    tick();
    timer = setInterval(tick, 25);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    songName = null;
  }

  function toggleMute() {
    muted = !muted;
    if (bus) bus.gain.setTargetAtTime(muted ? 0 : VOLUME, audio.ctx.currentTime, 0.05);
  }

  return { play, stop, toggleMute };
}
