// 音效：全部用瀏覽器即時合成，沒有音檔。只在 3D 畫面開著時有聲音，可以關掉。
(() => {
  const KEY = 'mrs3d-sound'; let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* 無痕模式 */ }
  let ac = null, bus = null, meter = null, nz = null, loops = null, tBeep = 0, tBird = 3, tCough = 6;

  function boot() {
    if (ac || !on) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; bus = ac.createGain(); bus.gain.value = 0.75; meter = ac.createAnalyser(); meter.fftSize = 2048; bus.connect(comp); comp.connect(meter); meter.connect(ac.destination);
    nz = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; makeLoops();
  }
  const G = (v = 0, to = bus) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const F = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const O = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); return o; };
  const NZ = (to, off = 0) => { const s = ac.createBufferSource(); s.buffer = nz; s.loop = true; s.connect(to); s.start(0, off); return s; };

  // ---- 單次音 ----
  function tone(f0, f1, dur, { type = 'sine', g = 0.2, at = 0, a = 0.008, lp = 0 } = {}) {
    const t = ac.currentTime + at, e = G(0, bus), o = O(type, f0, lp ? F('lowpass', lp, 0.7, e) : e); o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o.stop(t + dur + 0.05); o.onended = () => e.disconnect();
  }
  function hiss(dur, { f0 = 800, f1 = f0, q = 1, g = 0.2, at = 0, a = 0.02, type = 'bandpass' } = {}) {
    const t = ac.currentTime + at, e = G(0, bus), b = F(type, f0, q, e), s = ac.createBufferSource(); s.buffer = nz; s.loop = true; s.connect(b); b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05); s.onended = () => e.disconnect();
  }
  const PLAY = {
    alarm() { for (let i = 0; i < 3; i++) { tone(740, 740, 0.2, { type: 'triangle', g: 0.26, at: i * 0.46 }); tone(988, 988, 0.22, { type: 'triangle', g: 0.26, at: i * 0.46 + 0.2 }); } },
    down() { tone(190, 34, 1.3, { type: 'sawtooth', g: 0.24, lp: 700 }); tone(74, 30, 0.5, { g: 0.32 }); for (const t of [0.05, 0.22, 0.4]) hiss(0.06, { f0: 3800, g: 0.16, at: t, a: 0.004 }); },
    up() { tone(58, 176, 0.9, { type: 'sawtooth', g: 0.16, lp: 900, a: 0.2 }); tone(660, 660, 0.35, { g: 0.12, at: 0.75 }); },
    good() { [523, 659, 784].forEach((f, i) => tone(f, f, 0.45, { type: 'triangle', g: 0.17, at: i * 0.11 })); },
    grab() { hiss(0.22, { f0: 500, f1: 1500, g: 0.24 }); [196, 185, 175].forEach((f, i) => tone(f, f, 0.2, { type: 'triangle', g: 0.24, at: 0.15 + i * 0.17 })); },
    caught() { tone(2300, 2150, 0.55, { type: 'square', g: 0.07, lp: 3600 }); tone(2380, 2230, 0.5, { type: 'square', g: 0.05, at: 0.6, lp: 3600 }); },
    sad() { [392, 349, 311, 262].forEach((f, i) => tone(f, f, 1.3, { g: 0.15, at: i * 0.5, a: 0.12 })); },
    stars(n) { [523, 659, 784, 1047].slice(0, n + 1).forEach((f, i) => { tone(f, f, 0.9, { type: 'triangle', g: 0.2, at: i * 0.2 }); tone(f * 2, f * 2, 0.5, { g: 0.06, at: i * 0.2 }); }); },
    door() { hiss(0.14, { f0: 260, f1: 120, q: 0.8, g: 0.42, a: 0.004 }); tone(96, 60, 0.16, { g: 0.3 }); },
    intro() { [[196, 0], [294, 0.05], [392, 1.6], [440, 3.4], [587, 5.2], [392, 7.4], [494, 7.45], [587, 7.5]].forEach(([f, t]) => { tone(f, f, 4.2, { type: 'triangle', g: 0.09, at: t, a: 0.7, lp: 1500 }); tone(f / 2, f / 2, 4.2, { g: 0.09, at: t, a: 0.8 }); }); },
  };

  // ---- 持續音：每一種有自己的音量，依距離和狀態調 ----
  function makeLoops() {
    const L = {}; const add = (k) => (L[k] = { g: G(0), v: 0 }).g;
    { const g = add('wind'); NZ(F('lowpass', 420, 0.4, g)); }
    { const g = add('crowd'); [[330, 0.31, 1], [520, 0.43, 0.8], [860, 0.27, 0.45]].forEach(([f, r, v], i) => { const e = G(v * 2.2, g), m = O('sine', r * 6.1, G(v * 1.3, e.gain)); m.start(); const m2 = O('sine', r * 2.3, G(v * 0.8, e.gain)); m2.start(); NZ(F('bandpass', f, 3.2, e), i * 0.9); }); }   // 很多人低聲說話的悶響
    { const g = add('gen'), e = G(0.55, F('lowpass', 520, 0.8, g)); O('sawtooth', 51, e).start(); O('square', 25.5, G(0.4, e)).start(); const n = G(0.35, e); O('square', 25.5, G(0.3, n.gain)).start(); NZ(F('bandpass', 300, 1, n)); }
    { const g = add('water'); NZ(F('bandpass', 2600, 0.6, g)); }
    { const g = add('siren'), o = O('triangle', 850, F('lowpass', 1900, 0.5, g)); O('square', 0.72, G(105, o.frequency)).start(); o.start(); }
    { const g = add('engine'), e = F('lowpass', 210, 1, g); O('sawtooth', 43, e).start(); NZ(G(0.4, e)); }
    loops = L;
  }
  const set = (k, v) => { const l = loops[k]; if (Math.abs(l.v - v) < 0.0008) return; l.v = v; l.g.gain.setTargetAtTime(v, ac.currentTime, 0.18); };
  const quiet = () => { if (loops) for (const k in loops) set(k, 0); };

  // 每個畫面：看鏡頭離聲源多遠，決定多大聲
  function update(dt, live, view, intro) {
    if (!ac || !on) return; if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {});
    const near = (x, z, r = 9) => { const d = Math.hypot(view.x - x, view.z - z) + view.d * 0.45; return 1 / (1 + (d / r) * (d / r)); }, s = V3.fx.state || {}, run = live && live.running && !live.ended, amb = V3.amb.info(), sp = live ? live.speed : 1;
    set('wind', 0.035); set('crowd', run ? Math.min(0.16, 0.022 * Math.sqrt(s.people || 0)) * (0.45 + 0.9 * near(0, 0, 14)) : 0);
    set('gen', run && s.gen ? 0.05 + 0.3 * near(V3.X(s.gen.x + s.gen.w / 2), V3.Z(s.gen.y + s.gen.h / 2)) : 0); set('water', run && s.wet ? 0.16 * near(s.wet.wx, s.wet.wz) : 0);
    const mv = amb.R && (amb.st === 'in' || amb.st === 'out') || intro, ax = amb.pos ? V3.X(amb.pos[0]) : 0, az = amb.pos ? V3.Z(amb.pos[1]) : 0; set('siren', mv && (run || intro) && sp <= 4 ? 0.03 + 0.12 * near(ax, az, 16) : 0); set('engine', mv && (run || intro) ? 0.05 + 0.2 * near(ax, az) : 0);
    if (!run) { if (!live && (tBird -= dt) <= 0) { tBird = 3 + Math.random() * 6; bird(); } return; }
    if ((tBird -= dt) <= 0) { tBird = 5 + Math.random() * 8; if (!s.out) bird(); }
    // 監視器：最近的那一台，跟著螢幕上的 81 下
    if ((tBeep -= dt) <= 0) { tBeep = 60 / 81; const w = V3.world(), m = ((w && w.mons) || []).reduce((b, q) => Math.max(b, near(q.x, q.z, 5)), 0); if (m > 0.12 && sp <= 2) tone(960, 960, 0.07, { g: 0.11 * m }); }
    if ((tCough -= dt) <= 0) { tCough = 5 + Math.random() * 9; if ((s.people || 0) > 12 && sp <= 2) for (const t of [0, 0.24]) hiss(0.15, { f0: 700, f1: 380, q: 1.4, g: 0.045, at: t, a: 0.01 }); }
  }
  function bird() { const b = 2500 + Math.random() * 1300, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(b * (1 + Math.random() * 0.15), b * (0.8 + Math.random() * 0.4), 0.09, { g: 0.02, at: i * 0.13 }); }

  const last = {}; function play(k, arg) { if (!on || !ac || ac.state !== 'running' || !V3.isOn() || !PLAY[k]) return; const t = performance.now(); if (t - (last[k] || 0) < 350) return; last[k] = t; try { PLAY[k](arg); } catch (e) { console.warn('音效', e); } }
  function toggle(v = !on) { on = v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* 無痕模式 */ } if (on) { boot(); if (ac) ac.resume(); } else if (ac) { quiet(); ac.suspend(); } if (V3.snd.onToggle) V3.snd.onToggle(); return on; }
  // 瀏覽器規定要先點一下畫面才能出聲
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => { if (!on) return; boot(); if (ac && ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (on) ac.resume(); });
  const level = () => { if (!meter) return 0; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let s = 0, m = 0; for (const v of b) { s += v * v; m = Math.max(m, Math.abs(v)); } return { rms: Math.sqrt(s / b.length), peak: m }; };
  V3.snd = { update, play, toggle, quiet, level, isOn: () => on, state: () => (ac ? ac.state : 'none'), loops: () => (loops ? Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, +l.v.toFixed(3)])) : {}), names: Object.keys(PLAY) };
})();
