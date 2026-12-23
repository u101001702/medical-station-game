// 片頭：天剛亮的學校、救護車開來、鏡頭最後停在正上方，接到平面圖。第一次開啟時出現，之後可按「片頭」重看。
(() => {
  const KEY = 'mrs3d-intro-v1', $q = (s) => document.querySelector(s), { X, Z } = V3, LEN = 15.5;
  // [秒, 方位角, 仰角, 距離, 看的點 x, y, z]
  const SHOTS = [[0, -0.95, 0.15, 30, 4, 1.4, 2], [3.6, -0.35, 0.2, 25, 8, 1.2, 0], [7.2, 0.5, 0.34, 25, 9, 0.8, 0], [10.8, 0.3, 0.72, 30, 2, 0, 0], [15, 0, 1.5, 44, 0, 0, 0]];
  const LINES = [[0.5, 4.3, '一場災害之後，這所學校要改成急救站'], [4.9, 8.7, '第一批患者已經在路上'], [9.3, 13.2, '床擺哪裡、通道留多寬，由你決定']];
  let el = null, st = '', t = 0, was3d = false;
  const ready = () => mode === 'layout' && state.mapId === 'classroom';

  const ease = (k) => k * k * (3 - 2 * k), at = (s) => { let i = 0; while (i < SHOTS.length - 2 && s > SHOTS[i + 1][0]) i++; const a = SHOTS[i], b = SHOTS[i + 1], h = b[0] - a[0], k = Math.max(0, Math.min(1, (s - a[0]) / h)), p = SHOTS[i - 1] || a, n = SHOTS[i + 2] || b; // 三次曲線，換鏡頭時不頓一下
    return a.map((_, j) => { if (!j) return 0; const m0 = i ? ((b[j] - p[j]) / (b[0] - p[0])) * h : 0, m1 = n !== b ? ((n[j] - a[j]) / (n[0] - a[0])) * h : 0, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[j] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * b[j] + (k3 - k2) * m1; }); };
  const cam = (c) => { const v = V3.view; [v.az, v.el, v.d, v.x, v.y, v.z] = c.slice(1); Object.assign(V3.goal, v); };

  function build() {
    el = document.createElement('div'); el.className = 'v3intro'; el.innerHTML = '<div class="v3title"><h2>急救站佈局挑戰</h2><p>擺好分區、床位和動線，撐過災後 4 小時</p><div><button type="button" class="tbtn go" data-i="go">開始</button><button type="button" class="tbtn" data-i="snd"></button></div></div><p class="v3line" aria-live="polite"></p><button type="button" class="tbtn v3skip" data-i="skip">略過</button>';
    document.body.appendChild(el);
    el.addEventListener('click', (e) => { const k = e.target.closest('[data-i]')?.dataset.i; if (k === 'go') fly(); if (k === 'skip') stop(); if (k === 'snd') { V3.snd.toggle(); label(); } });
  }
  const label = () => { el.querySelector('[data-i=snd]').textContent = V3.snd.isOn() ? '音效：開' : '音效：關'; };
  const seen = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* 無痕模式 */ } };
  function open() {
    if (st || !ready()) return false; was3d = V3.isOn(); V3.set(true); if (!V3.isOn()) return false; if (!el) build();
    label(); st = 'title'; t = 0; document.body.classList.add('v3introon', 'v3max'); el.className = 'v3intro title'; V3.resize(); V3.fx.hour = -0.4; V3.cine = tick3; el.querySelector('[data-i=go]').focus({ preventScroll: true }); return true;
  }
  function fly() { if (st !== 'title') return; st = 'fly'; t = 0; el.className = 'v3intro fly'; el.querySelector('.v3skip').focus({ preventScroll: true }); setTimeout(() => V3.snd.play('intro'), 60); }
  function tick3(dt) {
    t += dt;
    if (st === 'title') { cam([0, -0.95 + Math.sin(t * 0.11) * 0.28, 0.15, 30, 4, 1.4, 2]); return true; }
    cam(at(t)); V3.fx.hour = -0.4 + 0.75 * ease(Math.min(1, t / 13));
    // 救護車沿著校門口的馬路開來
    const sc = V3.scenery(), k = (t - 3.4) / 5.4; if (sc && sc.road && k > 0 && k < 1.25) V3.amb.drive(sc.road.lo + 4, -62 + 100 * (k < 1 ? 1 - Math.pow(1 - k, 1.7) : 1 + (k - 1) * 0.05), 0, dt);
    const l = LINES.find(([a, b]) => t >= a && t < b), p = el.querySelector('.v3line'), s = l ? l[2] : ''; if (p.textContent !== s && s) p.textContent = s; p.classList.toggle('on', !!l);
    if (t > LEN - 0.9) el.classList.add('out'); if (t >= LEN) stop(); return true;
  }
  function stop() {
    if (!st) return; st = ''; seen(); V3.cine = null; V3.fx.hour = null; V3.amb.drive(null); document.body.classList.remove('v3introon', 'v3max'); el.className = 'v3intro off'; el.querySelector('.v3line').classList.remove('on'); V3.snd.quiet(); V3.resize(); if (!was3d) V3.set(false); else V3.frame();
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st) { e.stopPropagation(); stop(); } }, true);

  const b = document.createElement('button'); b.className = 'tbtn'; b.type = 'button'; b.id = 'v3IntroBtn'; b.textContent = '片頭'; b.title = '重看 3D 片頭'; b.onclick = () => { if (!open()) toast('片頭目前只有「教室型」有'); }; $q('#tutBtn').before(b);
  V3.intro = { open, fly, stop, state: () => st, time: () => t };
  // 第一次開啟才自動播；嵌在比對測試頁、或系統設定減少動態時不播
  let first = false; try { first = !localStorage.getItem(KEY); } catch (e) { /* 無痕模式 */ }
  if (first && window.self === window.top && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(open, 30);
})();
