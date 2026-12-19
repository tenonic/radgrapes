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
  function tone(type, f1, f2, length, peak, delay = 0) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + length);
    env(g, t, 0.005, peak, length);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + length + 0.05);
  }
  function noise(length, peak, filterType, f1, f2, delay = 0) {
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = filterType;
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + length);
    env(g, t, 0.004, peak, length);
    src.connect(f).connect(g).connect(master);
    src.start(t); src.stop(t + length + 0.05);
  }

  const kinds = {
    shoot() { tone("sawtooth", 1300, 180, 0.09, 0.12); noise(0.06, 0.15, "highpass", 3000, 1200); },
    enemyShot() { tone("square", 520, 140, 0.18, 0.05); },
    hit() { tone("triangle", 1800, 1500, 0.05, 0.1); },
    crit() { tone("triangle", 2400, 2200, 0.06, 0.13); tone("triangle", 3200, 3000, 0.08, 0.1, 0.04); },
    explode() { noise(0.9, 0.6, "lowpass", 1800, 60); tone("sine", 120, 30, 0.7, 0.5); },
    hurt() { tone("sawtooth", 220, 90, 0.22, 0.18); noise(0.15, 0.2, "lowpass", 900, 200); },
    shieldHit() { tone("sine", 900, 400, 0.18, 0.15); tone("sine", 1350, 600, 0.18, 0.08); },
    jump() { noise(0.12, 0.08, "bandpass", 500, 1400); },
    land() { noise(0.15, 0.2, "lowpass", 500, 80); },
    reload() { tone("square", 300, 300, 0.04, 0.06); tone("square", 450, 450, 0.04, 0.06, 0.6); tone("square", 700, 700, 0.05, 0.07, 1.3); },
    pickup() { tone("sine", 600, 600, 0.08, 0.15); tone("sine", 900, 900, 0.08, 0.15, 0.08); tone("sine", 1350, 1350, 0.14, 0.15, 0.16); },
    wave() { tone("sawtooth", 110, 110, 0.6, 0.12); tone("sawtooth", 165, 165, 0.6, 0.08, 0.2); },
    clear() { [523, 659, 784, 1046].forEach((f, i) => tone("triangle", f, f, 0.25, 0.14, i * 0.1)); },
    over() { [392, 330, 262, 196].forEach((f, i) => tone("sawtooth", f, f * 0.98, 0.4, 0.1, i * 0.25)); }
  };

  S.start = start;
  S.play = (name) => { if (!S.on || !ctx || !kinds[name]) return; try { kinds[name](); } catch (e) { /* ignore */ } };
  return S;
})();
