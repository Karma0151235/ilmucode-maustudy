// MauStudy sound: everything synthesised with Web Audio, no sound files.
// No continuous engine drone: it read as a tractor hum under every question, so play is quiet between effects.
const Sound = (() => {
  let ac = null, master = null, noiseBuf = null, muted = false;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    try {
      ac = new AudioContext();
      master = ac.createGain(); master.gain.value = muted ? 0 : .5;
      const comp = ac.createDynamicsCompressor();
      master.connect(comp).connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch { return false; }
  }
  const now = () => ac.currentTime;
  function tone(f, dur, { type = 'square', vol = .15, to = 0, at = 0, attack = .005 } = {}) {
    if (!init()) return;
    const t0 = now() + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(dur, { vol = .2, from = 1000, to = 1000, type = 'lowpass', q = 1, at = 0 } = {}) {
    if (!init()) return;
    const t0 = now() + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    s.connect(f).connect(g).connect(master); s.start(t0); s.stop(t0 + dur + .05);
  }
  const C = [523.25, 659.25, 783.99, 1046.5];

  return {
    unlock: init,
    get muted() { return muted; },
    set muted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : .5, now(), .05); },
    click() { tone(700, .03, { vol: .05 }); },
    correct(streak = 0) { // arpeggio climbs a semitone per streak step
      const up = Math.pow(2, Math.min(streak, 7) / 12);
      C.forEach((f, i) => tone(f * up, .2, { type: 'triangle', vol: .2, at: i * .055 }));
      tone(C[3] * up * 1.5, .35, { type: 'square', vol: .05, at: .22 });
      noise(.5, { vol: .14, from: 300, to: 5000, type: 'bandpass', q: .7 });
    },
    upgrade() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .24, { vol: .09, at: i * .08 }));
      tone(1567.98, .6, { type: 'triangle', vol: .14, at: .42 });
      noise(.8, { vol: .18, from: 150, to: 7000, type: 'bandpass', q: .5 });
      tone(90, .5, { type: 'sine', vol: .5, to: 40, at: .42 });
    },
    // game-show buzzer: two detuned square waves beating against each other, plus a thump
    wrong() {
      tone(150, .45, { vol: .32 }); tone(157, .45, { vol: .32 }); tone(75, .45, { type: 'sawtooth', vol: .22 });
      noise(.2, { vol: .3, from: 1200, to: 150 }); tone(90, .2, { type: 'sine', vol: .6, to: 40 });
    },
    downgrade() { [523.25, 440, 349.23, 261.63].forEach((f, i) => tone(f, .2, { vol: .14, at: i * .1 })); tone(200, .7, { type: 'sawtooth', vol: .12, to: 50, at: .1 }); },
    hint() { tone(880, .08, { type: 'sine', vol: .16 }); tone(1174.66, .12, { type: 'sine', vol: .13, at: .08 }); },
    tick(i) { tone(950 + 700 * i, .045, { vol: .07 + .12 * i }); },
    heart() { tone(68, .13, { type: 'sine', vol: .55, to: 44 }); tone(62, .13, { type: 'sine', vol: .38, to: 40, at: .17 }); },
    stall() { tone(240, .7, { type: 'sawtooth', vol: .12, to: 35 }); noise(.6, { vol: .18, from: 1800, to: 150 }); },
    boom() { noise(1.5, { vol: .7, from: 3500, to: 50 }); tone(110, 1, { type: 'sine', vol: .7, to: 26 }); tone(55, 1.3, { type: 'triangle', vol: .35, to: 24 }); },
    // rotan: air whoosh, sharp crack, small thud
    swat() {
      noise(.17, { vol: .3, from: 500, to: 5000, type: 'bandpass', q: 1.4 });
      noise(.05, { vol: 1, from: 7000, to: 2500, type: 'highpass', at: .16 });
      tone(2200, .025, { vol: .35, at: .16 }); tone(150, .16, { type: 'sine', vol: .55, to: 60, at: .16 });
    },
    ouch() { tone(620, .18, { type: 'triangle', vol: .14, to: 420 }); tone(520, .22, { type: 'triangle', vol: .12, to: 300, at: .14 }); },
    chalk() { for (let i = 0; i < 6; i++) noise(.04 + Math.random() * .04, { vol: .07, from: 3800, to: 2600, type: 'bandpass', q: 4, at: i * .08 }); },
    bell() { for (let r = 0; r < 8; r++) { tone(1318.5, .2, { type: 'triangle', vol: .11, at: r * .12 }); tone(2637, .15, { type: 'sine', vol: .04, at: r * .12 }); } },
    merit() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, .16, { type: 'triangle', vol: .16, at: i * .07 })); },
    growl() { tone(110, .35, { type: 'sawtooth', vol: .08, to: 80 }); },
    win() { [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, .22, { vol: .1, at: i * .11 })); },
  };
})();
