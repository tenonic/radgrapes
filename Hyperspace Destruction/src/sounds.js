// Sounds made in code with WebAudio (no sound files needed).

const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null;
  const S = { on: true };

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    const squash = ctx.createDynamicsCompressor();
    master.connect(squash).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function env(gain, t, attack, peak, length) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  }
  function tone(type, f1, f2, length, peak, delay = 0, out = master, attack = 0.005) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + length);
    env(g, t, attack, peak, length);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + length + 0.05);
  }
  function noise(length, peak, filterType, f1, f2, delay = 0, out = master, attack = 0.004) {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    src.loopStart = Math.random() * 0.5;                              // (so no two booms sound the same)
    f.type = filterType;
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + length);
    env(g, t, attack, peak, length);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random() * 0.9); src.stop(t + length + 0.05);
  }
  // A real-sounding explosion: a sharp crack, a heavy boom, a deep thump you feel, a long rolling
  // rumble, and bits of debris crackling and falling. Far away it is quieter, duller, and comes a bit
  // late (sound is slower than light).
  let lastBoom = 0;
  function boom(size = 1, dist = 0) {
    const now = ctx.currentTime;
    if (now - lastBoom < 0.05 && size < 2.5) return;                 // lots at once: they blend together
    lastBoom = now;
    const big = Math.min(4, size), near = 1 / (1 + Math.pow(dist / (25 + big * 15), 1.4));
    if (near < 0.03) return;
    const out = ctx.createGain(), dull = ctx.createBiquadFilter();
    dull.type = "lowpass"; dull.frequency.value = 600 + 18000 * near * near;
    out.gain.value = Math.min(1.2, 0.5 + big * 0.25) * near;
    out.connect(dull).connect(master);
    const late = Math.min(0.35, dist / 343), L = 0.8 + big * 0.35;
    noise(0.09, 0.9, "highpass", 3500, 900, late, out, 0.001);                       // crack
    noise(0.5 * L, 1.0, "lowpass", 2600, 140, late, out, 0.003);                       // boom
    tone("sine", 95 - big * 8, 26, 0.9 * L, 1.0, late, out, 0.004);                      // thump
    tone("triangle", 60, 22, 1.2 * L, 0.5, late + 0.02, out, 0.01);
    noise(2.6 * L, 0.55, "lowpass", 420, 35, late + 0.05, out, 0.12);                  // rumble
    for (let i = 0; i < 4 + big * 3; i++) {                                           // debris crackle
      const d = late + 0.15 + Math.random() * (0.6 + big * 0.4);
      noise(0.03 + Math.random() * 0.05, 0.12 + Math.random() * 0.18, "bandpass", 1500 + Math.random() * 3500, 800, d, out, 0.001);
    }
    setTimeout(() => out.disconnect(), (late + 4 * L) * 1000 + 500);
  }

  const kinds = {
    shoot_pulse() { tone("sawtooth", 1300, 180, 0.09, 0.12); noise(0.06, 0.15, "highpass", 3000, 1200); },
    shoot_storm() { tone("square", 1700, 400, 0.05, 0.07); noise(0.04, 0.12, "highpass", 4000, 2000); },
    shoot_scatter() { noise(0.35, 0.55, "lowpass", 4000, 200); tone("sawtooth", 300, 50, 0.25, 0.25); tone("square", 2200, 1800, 0.05, 0.05, 0.5); },
    shoot_rail() { tone("sawtooth", 200, 3200, 0.12, 0.12); tone("sine", 3000, 300, 0.6, 0.18, 0.05); noise(0.4, 0.2, "bandpass", 6000, 800, 0.05); },
    shoot_nova() { noise(0.6, 0.35, "bandpass", 300, 2400); tone("sine", 90, 50, 0.3, 0.3); },
    pickupGun() { tone("square", 400, 400, 0.05, 0.08); tone("square", 600, 600, 0.05, 0.08, 0.06); tone("triangle", 1200, 1200, 0.18, 0.12, 0.12); },
    shipLaser() { tone("square", 1100, 260, 0.1, 0.06); tone("sawtooth", 2200, 600, 0.08, 0.04); },
    shipEnter() { tone("sawtooth", 80, 320, 0.8, 0.12); noise(0.8, 0.15, "bandpass", 300, 1500); },
    shipExit() { tone("sawtooth", 320, 90, 0.6, 0.1); noise(0.3, 0.1, "bandpass", 1200, 400); },
    bossAlarm() { for (let i = 0; i < 4; i++) { tone("sawtooth", 440, 330, 0.35, 0.12, i * 0.45); tone("square", 220, 165, 0.35, 0.06, i * 0.45); } },
    bossShot() { tone("sawtooth", 700, 120, 0.3, 0.1); noise(0.25, 0.15, "bandpass", 2500, 400); },
    bossDown() { [262, 330, 392, 523, 659].forEach((f, i) => tone("triangle", f, f, 0.3, 0.12, 1.2 + i * 0.12)); },   // (the boom comes from the explosion)
    treeThrow() { noise(0.5, 0.3, "lowpass", 900, 150); tone("sine", 70, 40, 0.4, 0.25); },
    treeCrash() { noise(0.35, 0.25, "bandpass", 2200, 500); tone("triangle", 180, 70, 0.25, 0.12); },
    coin() { tone("square", 988, 988, 0.06, 0.06); tone("square", 1319, 1319, 0.18, 0.06, 0.06); },
    buy() { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.15, 0.12, i * 0.07)); },
    alienShot() { tone("sine", 1400, 500, 0.12, 0.07); tone("triangle", 2100, 900, 0.1, 0.04, 0.02); },
    alienWarp() { tone("sine", 300, 2400, 0.35, 0.15); tone("triangle", 600, 3600, 0.3, 0.06, 0.05); noise(0.3, 0.08, "highpass", 3000, 8000); },
    iceShot() { noise(0.4, 0.25, "highpass", 3000, 7000); tone("sine", 1800, 900, 0.3, 0.08); },
    iceCrack() { noise(0.15, 0.2, "highpass", 5000, 2500); tone("triangle", 2600, 1400, 0.1, 0.05); },
    beamCharge() { tone("sawtooth", 120, 900, 1.2, 0.08); tone("sine", 240, 1800, 1.2, 0.05); },
    bigLaser() { noise(2.0, 0.35, "lowpass", 1200, 300); tone("sawtooth", 70, 60, 2.0, 0.2); tone("square", 140, 130, 2.0, 0.06); },
    fireball() { noise(0.6, 0.3, "lowpass", 1400, 200); tone("sawtooth", 160, 60, 0.5, 0.1); },
    splash() { noise(0.3, 0.25, "bandpass", 1200, 300); tone("sine", 200, 60, 0.25, 0.15); },
    buzz() { tone("sawtooth", 180, 200, 0.7, 0.07); tone("sawtooth", 186, 212, 0.7, 0.06); },
    spit() { noise(0.25, 0.2, "bandpass", 2500, 900); tone("sine", 500, 200, 0.2, 0.08); },
    missile() { noise(0.5, 0.2, "bandpass", 3000, 800); tone("square", 300, 900, 0.3, 0.05); },
    thunder() { noise(2.5, 0.5, "lowpass", 600, 60); noise(0.4, 0.25, "bandpass", 2000, 300); tone("sine", 60, 30, 2.0, 0.3); },
    hangar() { tone("sine", 200, 600, 0.5, 0.1); noise(0.4, 0.1, "bandpass", 800, 2000); },
    swap() { noise(0.08, 0.15, "bandpass", 1500, 800); tone("square", 500, 500, 0.03, 0.05, 0.08); },
    enemyShot() { tone("square", 520, 140, 0.18, 0.05); },
    police() { for (let i = 0; i < 2; i++) { tone("square", 700, 1050, 0.25, 0.035, i * 0.5); tone("square", 1050, 700, 0.25, 0.035, i * 0.5 + 0.25); } },   // a police car
    siren() { for (let i = 0; i < 3; i++) { tone("sawtooth", 480, 900, 0.6, 0.07, i * 1.2); tone("sawtooth", 900, 480, 0.6, 0.07, i * 1.2 + 0.6); } },   // a robot invasion
    trainHorn() { tone("sawtooth", 330, 330, 0.9, 0.07); tone("sawtooth", 415, 415, 0.9, 0.05); tone("sawtooth", 330, 330, 0.5, 0.06, 1.1); tone("sawtooth", 415, 415, 0.5, 0.04, 1.1); },
    hit() { tone("triangle", 1800, 1500, 0.05, 0.1); },
    crit() { tone("triangle", 2400, 2200, 0.06, 0.13); tone("triangle", 3200, 3000, 0.08, 0.1, 0.04); },
    explode(dist) { boom(1, dist); },
    reentry() {                                                       // hitting a planet's air: a roar that builds, with rattling
      noise(3.4, 0.5, "lowpass", 250, 2200, 0, master, 1.4); noise(3.4, 0.3, "bandpass", 600, 3000, 0.3, master, 1.2);
      tone("sawtooth", 45, 70, 3.2, 0.12, 0, master, 1.0);
      for (let i = 0; i < 14; i++) noise(0.06, 0.1, "bandpass", 2000 + Math.random() * 2000, 900, 0.8 + Math.random() * 2.2);
    },
    hyper() {                                                         // hyperspace: a rising whine, then a deep whoosh
      tone("sawtooth", 80, 900, 1.4, 0.07, 0, master, 1.2); tone("sine", 160, 1800, 1.4, 0.06, 0, master, 1.2);
      noise(1.2, 0.3, "bandpass", 300, 3000, 0, master, 1.0);
      boom(1.6, 0); noise(4, 0.35, "lowpass", 1800, 200, 1.4, master, 0.05); tone("sine", 70, 40, 4, 0.3, 1.4, master, 0.05);
    },
    hyperOut() { noise(1.2, 0.3, "lowpass", 2500, 150, 0, master, 0.01); tone("sine", 400, 60, 0.9, 0.18); },
    hurt() { tone("sawtooth", 220, 90, 0.22, 0.18); noise(0.15, 0.2, "lowpass", 900, 200); },
    shieldHit() { tone("sine", 900, 400, 0.18, 0.15); tone("sine", 1350, 600, 0.18, 0.08); },
    jump() { noise(0.12, 0.08, "bandpass", 500, 1400); },
    land() { noise(0.15, 0.2, "lowpass", 500, 80); },
    reload() { tone("square", 300, 300, 0.04, 0.06); tone("square", 450, 450, 0.04, 0.06, 0.6); tone("square", 700, 700, 0.05, 0.07, 1.3); },
    pickup() { tone("sine", 600, 600, 0.08, 0.15); tone("sine", 900, 900, 0.08, 0.15, 0.08); tone("sine", 1350, 1350, 0.14, 0.15, 0.16); },
    wave() { tone("sawtooth", 110, 110, 0.6, 0.12); tone("sawtooth", 165, 165, 0.6, 0.08, 0.2); },
    clear() { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.25, 0.14, i * 0.1)); },
    win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone("triangle", f, f, i === 6 ? 0.8 : 0.22, 0.15, i * 0.13)); },
    over() { [392, 330, 262, 196].forEach((f, i) => tone("sawtooth", f, f * 0.98, 0.4, 0.1, i * 0.25)); }
  };

  // The engine hum while flying: `level` 0 is silent.
  let engine = null;
  S.engine = (level) => {
    if (!ctx) return;
    if (!S.on) level = 0;
    if (!engine) {
      if (level <= 0) return;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = "sawtooth"; o2.type = "sine"; src.buffer = noiseBuf; src.loop = true;
      f.type = "lowpass"; f.frequency.value = 400; g.gain.value = 0;
      o.connect(f); o2.connect(f); src.connect(f); f.connect(g).connect(master);
      o.start(); o2.start(); src.start();
      engine = { o, o2, f, g };
    }
    const t = ctx.currentTime;
    engine.g.gain.setTargetAtTime(level * 0.09, t, 0.1);
    engine.o.frequency.setTargetAtTime(45 + level * 55, t, 0.2);
    engine.o2.frequency.setTargetAtTime(90 + level * 110, t, 0.2);
    engine.f.frequency.setTargetAtTime(250 + level * 900, t, 0.2);
  };
  // Boss music: "Metal Crusher" plays from SoundCloud (so it needs the internet) and loops during boss fights.
  // If it can't play (no internet, or the browser blocks it), a heavy beat made in code plays instead.
  const SONGS = {
    boss: "https://soundcloud.com/angrysausage/toby-fox-undertale-50",                          // Metal Crusher
    tree: "https://soundcloud.com/vgam3rzbro/its-tv-time-deltarune-metal-cover-by-richaadeb"    // IT'S TV TIME! (metal cover), for the Elder Tree
  };
  const cloud = {
    widget: null, ready: false, playing: false, wanted: false, frame: null, url: SONGS.boss,
    load() {
      if (this.frame) return;
      const SONG = this.url;
      const f = this.frame = document.createElement("iframe");
      f.allow = "autoplay";
      f.title = "Boss song";
      f.style.cssText = "position:fixed;left:-20px;top:-20px;width:10px;height:10px;border:0;opacity:0;pointer-events:none";
      f.src = "https://w.soundcloud.com/player/?url=" + encodeURIComponent(SONG) + "&auto_play=false&visual=false";
      document.body.append(f);
      const api = document.createElement("script");
      api.src = "https://w.soundcloud.com/player/api.js";
      api.onload = () => {
        const w = this.widget = SC.Widget(f), E = SC.Widget.Events;
        w.bind(E.READY, () => { this.ready = true; w.setVolume(70); if (this.wanted) w.play(); });
        w.bind(E.PLAY, () => { this.playing = true; if (!this.wanted) w.pause(); });
        w.bind(E.PAUSE, () => { this.playing = false; });
        w.bind(E.FINISH, () => { if (this.wanted) { w.seekTo(0); w.play(); } });   // it loops
      };
      document.head.append(api);
    },
    play(fromStart, url) {
      this.wanted = true;
      if (url && url !== this.url) {                   // a different song: load it into the player
        this.url = url;
        if (!this.frame) return this.load();
        if (!this.ready) { this.frame.src = "https://w.soundcloud.com/player/?url=" + encodeURIComponent(url) + "&auto_play=false&visual=false"; return; }
        this.ready = false;
        this.widget.load(url, { auto_play: false, visual: false, callback: () => { this.ready = true; this.widget.setVolume(70); if (this.wanted) this.widget.play(); } });
        return;
      }
      if (!this.ready) return;
      if (fromStart) this.widget.seekTo(0);
      this.widget.play();
    },
    pause() { this.wanted = false; if (this.ready) this.widget.pause(); }
  };
  let songOn = false, beat = null, step = 0, backupTimer = null;
  function backupBeat(on) {
    if (on && !beat && ctx) {
      const bass = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49];
      beat = setInterval(() => {
        const i = step++ % 16;
        if (i % 4 === 0) { tone("sine", 120, 40, 0.18, 0.35); }                              // kick drum
        if (i % 8 === 4) noise(0.12, 0.25, "bandpass", 1800, 900);                            // snare
        if (i % 2 === 1) noise(0.03, 0.05, "highpass", 7000, 6000);                           // hi-hat
        if (i % 2 === 0) tone("sawtooth", bass[(i / 2) % 8 | 0], bass[(i / 2) % 8 | 0], 0.2, 0.07);
        if (i === 0 || i === 6 || i === 12) tone("square", 220 * (step % 64 < 32 ? 1 : 1.19), 220, 0.25, 0.03);
      }, 125);
    } else if (!on && beat) { clearInterval(beat); beat = null; }
  }
  // `fromStart` starts the song over (a new boss); otherwise it carries on (after a pause).
  S.bossMusic = (on, fromStart, which = "boss") => {
    on = on && S.on;
    if (on === songOn) return;
    songOn = on;
    clearTimeout(backupTimer);
    if (on) {
      cloud.load();
      cloud.play(fromStart, SONGS[which]);
      backupTimer = setTimeout(() => { if (songOn && !cloud.playing) { cloud.pause(); backupBeat(true); } }, 6000);
    } else { cloud.pause(); backupBeat(false); }
  };
  S.loadSong = () => cloud.load();
  S.musicState = () => (songOn ? (cloud.playing ? "song" : beat ? "beat" : "waiting") : "off");   // (for testing)
  S.start = start;
  S.play = (name, dist = 0) => { if (!S.on || !ctx || !kinds[name]) return; try { kinds[name](dist); } catch (e) { /* ignore */ } };
  S.boom = (size, dist) => { if (!S.on || !ctx) return; try { boom(size, dist); } catch (e) { /* ignore */ } };
  return S;
})();
