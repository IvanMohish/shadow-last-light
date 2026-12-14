/* ТІНЬ: Останнє світло — звук. Усі ефекти й музика синтезуються Web Audio API (без файлів). */
'use strict';

const Sound = (() => {
  let ac = null, master, sfxBus, musBus, reverb, revSend, delay, delayFb;
  let sfxOn = true, musOn = true;
  let curTheme = null, schedTimer = null, nextBar = 0, barIdx = 0;
  let flareNodes = null;
  const noiseBufs = {};

  function init() {
    if (ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = sfxOn ? 0.8 : 0; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = musOn ? 0.42 : 0; musBus.connect(master);
    // реверберація
    reverb = ac.createConvolver();
    const len = ac.sampleRate * 2.8, buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    reverb.buffer = buf;
    revSend = ac.createGain(); revSend.gain.value = 0.55;
    revSend.connect(reverb); reverb.connect(master);
    delay = ac.createDelay(1.5); delay.delayTime.value = 0.375;
    delayFb = ac.createGain(); delayFb.gain.value = 0.38;
    delay.connect(delayFb); delayFb.connect(delay); delay.connect(revSend); delay.connect(musBus);
    for (const k of ['white']) {
      const b = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseBufs[k] = b;
    }
  }

  function unlock() {
    init();
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
    // iOS: короткий тихий буфер «розблоковує» звук
    if (ac) { try { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); } catch (e) {} }
  }

  function setSfx(on) { sfxOn = on; if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); if (!on) flareStop(); }
  function setMusic(on) { musOn = on; if (musBus) musBus.gain.setTargetAtTime(on ? 0.42 : 0, ac.currentTime, 0.2); }

  const ok = () => ac && ac.state === 'running' && sfxOn;

  function tone(freq, dur, { type = 'sine', vol = 0.3, attack = 0.005, to = null, delayT = 0, rev = 0.25, bus = null, detune = 0 } = {}) {
    const t = ac.currentTime + delayT;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    if (rev) { const s = ac.createGain(); s.gain.value = rev; g.connect(s); s.connect(revSend); }
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, { vol = 0.3, f = 1200, q = 1, type = 'bandpass', to = null, delayT = 0, rev = 0.1, attack = 0.003 } = {}) {
    const t = ac.currentTime + delayT;
    const s = ac.createBufferSource(); s.buffer = noiseBufs.white;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(sfxBus);
    if (rev) { const r = ac.createGain(); r.gain.value = rev; g.connect(r); r.connect(revSend); }
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  let stepAlt = 0;
  const S = {
    step(world) {
      stepAlt ^= 1;
      if (world === 2) noise(0.07, { vol: 0.12, f: 3200 + stepAlt * 600, q: 0.8, rev: 0.02 });
      else if (world === 1) noise(0.05, { vol: 0.13, f: 900 + stepAlt * 200, q: 2, rev: 0.06 });
      else noise(0.06, { vol: 0.11, f: 600 + stepAlt * 150, q: 1.2, rev: 0.03 });
    },
    jump() { tone(280, 0.18, { type: 'triangle', vol: 0.16, to: 620, rev: 0.1 }); noise(0.1, { vol: 0.06, f: 2000, to: 4000 }); },
    land() { tone(120, 0.1, { type: 'sine', vol: 0.18, to: 60, rev: 0 }); noise(0.06, { vol: 0.08, f: 500 }); },
    bounce() { tone(220, 0.35, { type: 'sine', vol: 0.25, to: 880, rev: 0.3 }); tone(330, 0.3, { type: 'triangle', vol: 0.1, to: 1320, delayT: 0.03 }); },
    crystal(n = 0) {
      const b = 1046 * Math.pow(2, (n % 8) / 12);
      tone(b, 0.5, { vol: 0.13, rev: 0.5 }); tone(b * 1.5, 0.6, { vol: 0.09, delayT: 0.06, rev: 0.6 });
    },
    interact() { noise(0.04, { vol: 0.1, f: 3000 }); tone(660, 0.2, { type: 'triangle', vol: 0.12 }); },
    mirror() { noise(0.25, { vol: 0.12, f: 800, to: 2400, q: 4 }); tone(1568, 0.6, { vol: 0.08, delayT: 0.18, rev: 0.6 }); },
    gate() { tone(70, 1.2, { type: 'sawtooth', vol: 0.12, to: 50, rev: 0.4 }); noise(1.1, { vol: 0.12, f: 300, type: 'lowpass' });
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.9, { vol: 0.08, delayT: 0.4 + i * 0.09, rev: 0.7 })); },
    receiver() { [784, 988, 1175].forEach((f, i) => tone(f, 0.7, { vol: 0.09, delayT: i * 0.07, rev: 0.6 })); },
    hurt() { tone(220, 0.3, { type: 'square', vol: 0.12, to: 70, rev: 0.1 }); noise(0.2, { vol: 0.15, f: 400, type: 'lowpass' }); },
    enemyHit() { noise(0.06, { vol: 0.06, f: 4000 }); },
    enemyDie() { tone(700, 0.45, { type: 'triangle', vol: 0.12, to: 90, rev: 0.3 }); noise(0.35, { vol: 0.14, f: 1800, to: 300, q: 0.7, rev: 0.3 });
      tone(1760, 0.4, { vol: 0.05, delayT: 0.1, rev: 0.6 }); },
    stomp() { tone(180, 0.15, { type: 'square', vol: 0.1, to: 90 }); noise(0.1, { vol: 0.1, f: 800 }); },
    shoot() { tone(300, 0.3, { type: 'sawtooth', vol: 0.06, to: 120, rev: 0.2 }); },
    checkpoint() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.8, { vol: 0.08, delayT: i * 0.07, rev: 0.7 })); },
    chest() { noise(0.15, { vol: 0.1, f: 600 }); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.5, { vol: 0.07, delayT: 0.1 + i * 0.05, rev: 0.5 })); },
    artifact() { [392, 494, 587, 784, 988, 1175].forEach((f, i) => tone(f, 1.6, { vol: 0.08, delayT: i * 0.09, rev: 0.8, type: i % 2 ? 'sine' : 'triangle' })); },
    heart() { tone(523, 0.3, { vol: 0.12 }); tone(784, 0.4, { vol: 0.1, delayT: 0.08 }); },
    dash() { noise(0.22, { vol: 0.16, f: 600, to: 3600, q: 1.5, rev: 0.15 }); },
    secret() { [659, 831, 988, 1318].forEach((f, i) => tone(f, 0.9, { vol: 0.07, delayT: i * 0.12, rev: 0.8 })); },
    barrier() { noise(0.8, { vol: 0.12, f: 400, to: 2800, q: 2, rev: 0.4 }); tone(440, 0.9, { vol: 0.06, to: 880, rev: 0.6 }); },
    crumble() { noise(0.3, { vol: 0.12, f: 350, type: 'lowpass' }); },
    shatter() { noise(0.3, { vol: 0.14, f: 5000, q: 0.6, rev: 0.3 }); tone(2400, 0.2, { vol: 0.04, to: 1200 }); },
    splash() { noise(0.5, { vol: 0.16, f: 900, to: 200, type: 'lowpass', rev: 0.3 }); },
    roar() { tone(55, 1.4, { type: 'sawtooth', vol: 0.18, to: 38, rev: 0.5 }); tone(82, 1.2, { type: 'square', vol: 0.06, to: 41, rev: 0.4 });
      noise(1.2, { vol: 0.15, f: 300, type: 'lowpass', rev: 0.4 }); },
    bossHit() { tone(160, 0.18, { type: 'square', vol: 0.07, to: 100 }); },
    shield() { tone(1200, 0.12, { type: 'triangle', vol: 0.05, to: 1800 }); },
    victory() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, i === 6 ? 1.6 : 0.4, { vol: 0.1, delayT: i * 0.13, rev: 0.6, type: 'triangle' }));
      [262, 330, 392].forEach(f => tone(f, 2.2, { vol: 0.06, delayT: 0.78, rev: 0.7 })); },
    defeat() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.7, { vol: 0.1, delayT: i * 0.22, rev: 0.6, type: 'triangle' })); },
    click() { tone(880, 0.08, { type: 'triangle', vol: 0.07, rev: 0.05 }); },
    buy() { [659, 880, 1318].forEach((f, i) => tone(f, 0.5, { vol: 0.09, delayT: i * 0.06, rev: 0.5 })); },
    deny() { tone(200, 0.2, { type: 'square', vol: 0.06, to: 150 }); },
    achievement() { [784, 1046, 1318, 1568].forEach((f, i) => tone(f, 1, { vol: 0.08, delayT: i * 0.1, rev: 0.7 })); },
  };

  function play(name, arg) { if (!ok()) return; try { S[name] && S[name](arg); } catch (e) {} }

  function flareStart() {
    if (!ok() || flareNodes) return;
    const t = ac.currentTime;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.15);
    const oscs = [523.25, 659.25, 783.99, 1046.5].map((f, i) => {
      const o = ac.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 6;
      o.connect(g); o.start(); return o;
    });
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 6; lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    g.connect(sfxBus); const r = ac.createGain(); r.gain.value = 0.6; g.connect(r); r.connect(revSend);
    noise(0.3, { vol: 0.12, f: 500, to: 4000, q: 1 });
    flareNodes = { g, oscs, lfo };
  }
  function flareStop() {
    if (!flareNodes) return;
    const { g, oscs, lfo } = flareNodes; flareNodes = null;
    const t = ac.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.08);
    oscs.forEach(o => o.stop(t + 0.5)); lfo.stop(t + 0.5);
  }

  // ───────── Генеративна музика ─────────
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const THEMES = {
    menu:   { bpm: 64, chords: [[50, 57, 60, 65, 69], [46, 53, 58, 62, 65], [41, 48, 57, 60, 64], [48, 55, 59, 62, 67]], pad: 'sawtooth', cut: 900, arp: 0.35, bell: 0.2, bass: true },
    forest: { bpm: 72, chords: [[50, 57, 60, 65, 69], [46, 53, 58, 62, 65], [41, 48, 57, 60, 64], [48, 55, 59, 62, 67]], pad: 'sawtooth', cut: 1100, arp: 0.6, bell: 0.25, bass: true },
    temple: { bpm: 60, chords: [[40, 47, 52, 55, 59], [41, 48, 53, 57, 60], [38, 45, 50, 53, 57], [40, 47, 52, 55, 58]], pad: 'square', cut: 700, arp: 0.45, bell: 0.15, bass: true, drone: 28 },
    ice:    { bpm: 68, chords: [[45, 52, 56, 61, 64], [47, 54, 57, 62, 66], [42, 49, 52, 57, 61], [50, 57, 61, 64, 69]], pad: 'triangle', cut: 2200, arp: 0.55, bell: 0.5, bass: true },
    boss:   { bpm: 112, chords: [[38, 45, 50, 53], [36, 43, 48, 51], [34, 41, 46, 50], [33, 40, 45, 49]], pad: 'sawtooth', cut: 1300, arp: 0.9, bell: 0, bass: true, drums: true, drone: 26 },
  };

  function padNote(m, t, dur, th) {
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o1.type = o2.type = th.pad; o1.frequency.value = o2.frequency.value = mtof(m); o1.detune.value = -9; o2.detune.value = 9;
    f.type = 'lowpass'; f.frequency.setValueAtTime(th.cut * 0.5, t); f.frequency.linearRampToValueAtTime(th.cut, t + dur * 0.5); f.frequency.linearRampToValueAtTime(th.cut * 0.4, t + dur); f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.028, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(musBus); const r = ac.createGain(); r.gain.value = 0.6; g.connect(r); r.connect(revSend);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
  }
  function pluck(m, t, vol, type = 'triangle', dur = 0.9) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = mtof(m);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musBus); g.connect(delay);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.35);
  }
  function hat(t, v = 0.05) {
    const s = ac.createBufferSource(); s.buffer = noiseBufs.white; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
    const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f); f.connect(g); g.connect(musBus); s.start(t, Math.random()); s.stop(t + 0.06);
  }

  function scheduleBar(th, t) {
    const beat = 60 / th.bpm, bar = beat * 4, ch = th.chords[barIdx % th.chords.length];
    ch.slice(1).forEach(m => padNote(m, t, bar * 1.05, th));
    if (th.bass) pluck(ch[0] - 12 + 12, t, 0.07, 'sine', bar * 0.9);
    if (th.drone && barIdx % 2 === 0) padNote(th.drone + 12, t, bar * 2.1, { ...th, pad: 'sine', cut: 400 });
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      if (Math.random() < th.arp) pluck(ch[1 + Math.floor(Math.random() * (ch.length - 1))] + 12 + (Math.random() < 0.3 ? 12 : 0), t + i * beat / 2, 0.035, 'triangle', 0.6);
    }
    if (th.bell && Math.random() < th.bell) pluck(ch[2] + 24, t + beat * (1 + Math.floor(Math.random() * 3)), 0.03, 'sine', 2.2);
    if (th.drums) {
      for (let i = 0; i < 4; i++) { kick(t + i * beat); hat(t + i * beat + beat / 2); }
      if (barIdx % 2) hat(t + beat * 3.75, 0.08);
    }
    barIdx++;
    return bar;
  }

  function music(name) {
    if (!ac) init();
    if (!ac || curTheme === name) return;
    curTheme = name; barIdx = 0;
    if (schedTimer) clearInterval(schedTimer);
    if (!name) return;
    nextBar = ac.currentTime + 0.15;
    const th = THEMES[name];
    schedTimer = setInterval(() => {
      if (!ac || ac.state !== 'running' || !musOn) { nextBar = Math.max(nextBar, ac ? ac.currentTime + 0.1 : 0); return; }
      while (nextBar < ac.currentTime + 0.6) nextBar += scheduleBar(th, nextBar);
    }, 150);
  }

  function suspend(on) { if (!ac) return; if (on) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); }

  return { init, unlock, play, setSfx, setMusic, music, flareStart, flareStop, suspend, get ready() { return !!ac; } };
})();
