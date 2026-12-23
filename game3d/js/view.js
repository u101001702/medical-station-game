// 3D 檢視：鏡頭、畫面更新、按鈕。和 2D 版的接點只有這個檔案，而且都是「2D 版做完之後，再多做顯示」。
(() => {
  const T = THREE, $q = (s) => document.querySelector(s), People = V3.people;
  let on = false, want = false, rnd = null, scene, cam, sun, env, builtFor = null, builtK = 0, planRef = 1, dirty = true, need = 3, last = 0, simRef = null, follow = null, time = 0, autoSim = true;

  // ---- 畫面元件 ----
  const box = document.createElement('div'); box.className = 'v3'; box.hidden = true;
  box.innerHTML = `<canvas class="v3c" aria-label="急救站 3D 畫面"></canvas><div class="v3labels"></div>
    <div class="v3hud" hidden></div>
    <div class="v3tools"><button class="tbtn" type="button" data-v="home" title="回到整個站的視角">全景</button><button class="tbtn" type="button" data-v="top" title="從正上方看">俯視</button><button class="tbtn" type="button" data-v="snd" title="開關音效"></button><button class="tbtn" type="button" data-v="names" aria-pressed="true" title="顯示／隱藏分區名稱">分區名稱</button><button class="tbtn" type="button" data-v="max" title="把 3D 畫面放到最大">放大畫面</button></div>
    <div class="v3flash"></div><div class="v3ban" role="status" hidden><div><b></b><span></span></div><button class="tbtn" type="button" data-v="goto">看現場</button><button class="tbtn x" type="button" data-v="banx" aria-label="關閉通知">×</button></div>
    <div class="v3card" hidden></div><div class="v3tip">${V3.small ? '單指旋轉・雙指縮放和平移・點人物跟著看' : '拖曳旋轉・滾輪縮放・右鍵拖曳平移・點人物跟著看'}</div>`;
  $q('.main').appendChild(box);
  const cv = box.querySelector('canvas'), labels = box.querySelector('.v3labels'), card = box.querySelector('.v3card'), hud = box.querySelector('.v3hud'), tip = box.querySelector('.v3tip');
  const btn = document.createElement('button'); btn.className = 'tbtn v3btn'; btn.type = 'button'; btn.id = 'v3Btn'; $q('#runSim').before(btn);

  // ---- 鏡頭 ----
  const view = { az: 0.24, el: 0.86, d: 30, x: 0, y: 0, z: 0 }, goal = { ...view }, FOV = 32;
  // 全景：把整棟建築和每一塊分區名牌剛好裝進畫面（上方留按鈕、下方留操作列）
  function frame(top) {
    const w = V3.world(); if (!w) return; const list = [0.24]; if (cam.aspect < 0.85) list.push(-Math.PI / 2 + 0.16, Math.PI / 2 - 0.16);   // 直式螢幕：轉 90 度，讓長邊順著螢幕，場地才夠大
    const best = list.map((az) => fit(w, top ? (az === 0.24 ? 0 : Math.sign(az) * Math.PI / 2) : az, top ? 1.5 : 0.86)).sort((p, q) => (Math.abs(p.d - q.d) < 1.5 ? 0 : p.d - q.d))[0];
    maxD = Math.max(75, best.d * 1.25); Object.assign(goal, best); follow = null; need = 3;
  }
  let maxD = 75;
  function fit(w, az, el) {
    const b = w.b, by = w.base, P3 = [];
    for (const i of [b.x0, b.x1]) for (const j of [b.y0, b.y1]) for (const y of [by, by + 3]) P3.push([V3.X(i), y, V3.Z(j)]);
    for (const l of w.labels) P3.push([l.x, l.y + 1.95, l.z]);
    const full = document.body.classList.contains('v3max'), hh = cv.clientHeight || 800, ww = cv.clientWidth || 800, low = hh < 480, nar = ww < 700, mT = 1 - (2 * (low ? 46 : nar && full ? 92 : 74)) / hh, mB = -1 + (2 * (low ? (full ? 58 : 20) : full ? 104 : 40)) / hh, mL = -1 + (2 * (nar ? 14 : 34)) / ww, mR = 1 - (2 * (nar ? 20 : 62)) / ww;
    const c = new T.PerspectiveCamera(FOV, cam.aspect, 0.1, 500), q = new T.Vector3(), t = Math.tan((FOV * Math.PI) / 360); let x = 0, z = 0, d = 40;
    for (let n = 0; n < 40; n++) {
      const k = Math.cos(el); c.position.set(x + Math.sin(az) * k * d, by + Math.sin(el) * d, z + Math.cos(az) * k * d); c.lookAt(x, by, z); c.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P3) { q.set(...p).project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      const sx = ((x0 + x1) / 2 - (mL + mR) / 2) * t * cam.aspect * d, sy = (((y0 + y1) / 2 - (mT + mB) / 2) * t * d) / Math.sin(el), ca = Math.cos(az), sa = Math.sin(az);
      x += (sx * ca - sy * sa) * 0.8; z += (-sx * sa - sy * ca) * 0.8; d *= 1 + (Math.max((x1 - x0) / (mR - mL), (y1 - y0) / (mT - mB)) - 1) * 0.8;
    }
    return { el, az, x, y: by, z, d };
  }
  function applyCam(dt) {
    const cine = V3.cine && V3.cine(dt);
    if (follow) { const f = follow; if (!People.actors().has(f.o)) { follow = null; showCard(); } else if (f.wx !== undefined) { goal.x = f.wx; goal.y = f.wy + 0.8; goal.z = f.wz; } }
    const k = 1 - Math.exp(-dt * 8); let m = 0; for (const q in view) { const d = goal[q] - view[q]; view[q] += d * k; m = Math.max(m, Math.abs(d)); }
    const c = Math.cos(view.el); cam.position.set(view.x + Math.sin(view.az) * c * view.d, view.y + Math.sin(view.el) * view.d, view.z + Math.cos(view.az) * c * view.d); cam.lookAt(view.x, view.y, view.z);
    scene.fog.near = Math.max(70, view.d * 1.3); scene.fog.far = scene.fog.near + 100;   // 直式螢幕鏡頭要退很遠，霧也跟著退
    return m > 0.002 || !!cine;
  }
  const pts = new Map(); let moved = 0, pinch = 0, mid = null;
  const pan = (dx, dy) => { const s = (2 * view.d * Math.tan((FOV * Math.PI) / 360)) / cv.clientHeight, ca = Math.cos(view.az), sa = Math.sin(view.az), f = dy * s / Math.max(0.35, Math.sin(view.el)); const w = V3.world(), lx = (w ? w.hw : 14) + 14, lz = (w ? w.hh : 6) + 14; goal.x = Math.max(-lx, Math.min(lx, goal.x - dx * s * ca - f * sa)); goal.z = Math.max(-lz, Math.min(lz, goal.z + dx * s * sa - f * ca)); goal.y = w ? w.base : 0; if (follow) { follow = null; showCard(); } };
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (pts.size === 1) moved = 0; else { moved = 99; pinch = 0; } tip.classList.add('off'); });
  const hideTip = () => setTimeout(() => tip.classList.add('off'), 7000);
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); need = 3;
    if (pts.size === 1) { if (p.b === 2 || p.b === 1 || e.shiftKey) pan(dx, dy); else if (moved > 4) { goal.az -= dx * 0.006; goal.el = Math.max(0.16, Math.min(1.5, goal.el + dy * 0.005)); } return; }
    const [a, b] = [...pts.values()], D = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pinch) { goal.d = zoomTo(goal.d * (pinch / D)); pan(c.x - mid.x, c.y - mid.y); } pinch = D; mid = c;
  });
  const up = (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = 0; if (e.type === 'pointerup' && p && moved < 6 && p.b === 0) { const r = cv.getBoundingClientRect(); follow = People.hit(cam, e.clientX - r.left, e.clientY - r.top, r.width, r.height); if (follow) goal.d = Math.min(goal.d, 13); showCard(); need = 3; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const zoomTo = (d) => Math.max(4, Math.min(maxD, d));
  cv.addEventListener('wheel', (e) => { e.preventDefault(); goal.d = zoomTo(goal.d * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); need = 3; }, { passive: false });

  // ---- 建立 3D 環境 ----
  function setup() {
    rnd = new T.WebGLRenderer({ canvas: cv, antialias: !(V3.small && devicePixelRatio >= 2), powerPreference: 'high-performance' }); rnd.setPixelRatio(Math.min(devicePixelRatio || 1, V3.small ? 1.75 : 2)); rnd.shadowMap.enabled = true; rnd.shadowMap.type = T.PCFSoftShadowMap; rnd.toneMapping = T.NeutralToneMapping; rnd.toneMappingExposure = 0.92;
    scene = new T.Scene(); scene.fog = new T.Fog('#dcebf2', 70, 170); cam = new T.PerspectiveCamera(FOV, 1, 0.5, 400);
    // 天空：上藍下淡的漸層球
    const sg = new T.SphereGeometry(190, 24, 16), p = sg.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color('#79b7e3'), b = new T.Color('#e6f1f5'), q = new T.Color(); for (let i = 0; i < p.count; i++) { q.copy(b).lerp(a, Math.max(0, Math.min(1, p.getY(i) / 120))); c.set([q.r, q.g, q.b], i * 3); } sg.setAttribute('color', new T.BufferAttribute(c, 3)); const dome = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })); dome.material.userData.noDim = true; scene.add(dome);
    const hemi = new T.HemisphereLight('#e4efff', '#a89c84', 1.05); scene.add(hemi);
    sun = new T.DirectionalLight('#ffedcf', 2.35); sun.position.set(-16, 30, 17); sun.castShadow = true; sun.shadow.mapSize.set(V3.small ? 2048 : 4096, V3.small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 4, far: 80 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3; scene.add(sun, sun.target);
    const fill = new T.DirectionalLight('#cfe3ff', 0.45); fill.position.set(18, 14, -12); scene.add(fill);
    // 簡單的環境反射，金屬和地板才有光澤
    const es = new T.Scene(), eb = (col, w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(col === '#fff' ? 5 : 1), side: T.DoubleSide })); m.position.set(x, y, z); es.add(m); }; eb('#cfdde6', 20, 12, 20, 0, 4, 0); eb('#fff', 5, 0.1, 5, 0, 9.5, 0); eb('#fff', 0.1, 3, 6, -9.5, 5, 0); eb('#b8ab92', 20, 0.1, 20, 0, -1.9, 0);
    const pm = new T.PMREMGenerator(rnd); scene.environment = pm.fromScene(es, 0.04).texture; scene.environmentIntensity = 0.42; pm.dispose();
    env = { sun, hemi, fill, dome, fog: scene.fog };
    People.init(scene);
    new ResizeObserver(size).observe(box); size();
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('3D 畫面中斷，已切回平面圖'); set(false); });
  }
  let VW = 800, VH = 800;   // 畫面尺寸記下來；每格去問瀏覽器會逼它重排版面，很慢
  function size() { const w = box.clientWidth, h = box.clientHeight; if (!rnd || !w || !h) return; VW = w; VH = h; rnd.setSize(w, h, false); const first = cam.aspect === 1; cam.aspect = w / h; cam.updateProjectionMatrix(); need = 3; if (first && builtFor) { frame(); Object.assign(view, goal); } }

  // ---- 分區名牌 ----
  let tags = [], names = true;
  function makeTags() { labels.innerHTML = ''; evs.length = 0; tags = V3.world().labels.map((l) => { const e = document.createElement('div'); e.className = 'v3tag'; e.style.setProperty('--c', l.color); e.innerHTML = `<b></b><em hidden></em>`; e.firstChild.textContent = l.text; labels.appendChild(e); return { ...l, e, em: e.lastChild }; }); }
  const v = new T.Vector3(); let tagT = 0; const v2 = (t) => (t.sx / VW) * 2 - 1;
  function placeTags() {
    const w = VW, h = VH, live = sim && mode === 'sim' && !sim.ended, chk = live && time > tagT; if (chk) tagT = time + 0.5;
    const by = new Map(); if (chk) liveAlerts().forEach((o) => { const z = firstZone(o.f) || zones().find((q) => q.funcs.some(isTreat)); if (z) (by.get(z.id) || by.set(z.id, []).get(z.id)).push(o); });
    const put = [];
    for (const t of tags) {
      v.set(t.x, t.y + 1.95, t.z).project(cam); const vis = names && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; t.e.style.display = vis ? '' : 'none';
      if (chk || !live) { const l = t.ids.flatMap((i) => by.get(i) || []), s = [...new Set(l.map((o) => ALERT_TAG[o.key]))].slice(0, 2).join('、'); t.em.hidden = !s; if (t.em.textContent !== s) t.em.textContent = s; t.e.classList.toggle('bad', l.some((o) => o.level === 'bad')); }
      if (vis) { t.sx = ((v.x + 1) / 2) * w; t.sy = ((1 - v.y) / 2) * h; put.push(t); }
    }
    // 名牌擠在一起時往上錯開（用 24.9 判斷：小數誤差會讓剛好 25 變成 24.999…，不留餘裕會無限迴圈）
    if (w < 700 || h < 480) { // 小螢幕：名牌一擠就先收起來，有警示的和大區優先；放大之後會再出現
      const keep = []; put.sort((a, b) => (b.em.hidden ? 0 : 1) - (a.em.hidden ? 0 : 1) || b.area - a.area).forEach((t) => { const tw = [...t.text].length * 12 + 26 + (t.em.hidden ? 0 : t.em.textContent.length * 11 + 10), x = Math.max(tw / 2 + 4, Math.min(w - tw / 2 - 4, t.sx)); if (keep.some((o) => Math.abs(o.x - x) < (o.tw + tw) / 2 + 3 && Math.abs(o.y - t.sy) < 24)) { t.e.style.display = 'none'; return; } keep.push({ x, y: t.sy, tw }); t.e.style.transform = `translate(${x.toFixed(1)}px,${t.sy.toFixed(1)}px) translate(-50%,-100%)`; }); return;
    }
    put.sort((a, b) => b.sy - a.sy); put.forEach((t, i) => { const tw = (s) => [...s.text].length * 13 + 30 + (s.em.hidden ? 0 : s.em.textContent.length * 12 + 10); t.w = tw(t); if (Math.abs(v2(t)) < 1) t.sx = Math.max(t.w / 2 + 6, Math.min(w - t.w / 2 - 6, t.sx)); for (let k = 0, n = 0; k < i && n < 60; k++) { const o = put[k]; if (Math.abs(o.sx - t.sx) < (o.w + t.w) / 2 && Math.abs(o.sy - t.sy) < 24.9) { t.sy = o.sy - 25; k = -1; n++; } } t.e.style.transform = `translate(${t.sx.toFixed(1)}px,${t.sy.toFixed(1)}px) translate(-50%,-100%)`; });
  }

  // 事件標籤（小偷、家屬崩潰、受傷下線…）
  const evs = [];
  function placeMarks(live) {
    const l = V3.fx.labels(live); while (evs.length < l.length) { const e = document.createElement('div'); e.className = 'v3ev'; labels.appendChild(e); evs.push(e); }
    evs.forEach((e, i) => { const o = l[i]; if (o) v.set(o.x, o.y, o.z).project(cam); const vis = o && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; e.style.display = vis ? '' : 'none'; if (!vis) return; if (e.textContent !== o.text) { e.textContent = o.text; e.style.setProperty('--c', o.col); } e.style.transform = `translate(${(((v.x + 1) / 2) * VW).toFixed(1)}px,${(((1 - v.y) / 2) * VH).toFixed(1)}px) translate(-50%,-100%)`; });
  }

  // ---- 跟隨卡片、放大畫面時的數字 ----
  const NM = { doc: '醫師', dn: '醫師或護理師', nurse: '護理師', pharm: '藥師', rad: '放射師', helper: '協助人員', surg: '外科醫師', ortho: '骨科醫師', anes: '麻醉醫師' };
  function status(a) {
    const o = a.o; if (a.kind === 'x') return [o.name, o.say]; if (a.kind === 's' && o.state === 'out') return [ROLES[o.role].name, '受傷下線，直到本輪結束']; if (a.kind === 'f') return ['家屬', o.ask === 'wait' ? '有問題想問，等人回答' : o.ask ? '工作人員回答中' : o.mode === 'wait' ? '在等候區等' : '陪同患者'];
    if (a.kind === 's') { const c = useCat(o), l = (USE_CAT.find((q) => q[0] === c) || [])[1] || ''; return [ROLES[o.role].name + (o.borp ? '（BORP）' : ''), (o.goal ? '移動中・' : '') + l]; }
    const n = `${o.triaged ? CAT[o.exposure ? 'i' : o.cat].name : '尚未檢傷'}患者 ${o.id} 號`; let s = '';
    if (o.stage === 'body') return [`罹難者 ${o.id} 號`, '安置在遺體區']; const u = o.useF && FNAME[o.useF];
    if (o.carried) s = '擔架搬運中'; else if (o.cs != null) s = `等人抬擔架，${Math.round((sim.t - o.cs) / 60)} 分`; else if (o.goal) s = '移動中'; else if (o.await && o.await.length) s = `等${[...new Set(o.await.map((r) => NM[r] || r))].join('、')}，${Math.round((sim.t - o.ss) / 60)} 分`; else if (o.await) s = '人員正走過來'; else if (o.noStock != null) s = '物資斷貨，處置暫停'; else if (o.timer > 0) s = `${u ? u + '：' : ''}處置中，約剩 ${Math.ceil(o.timer / 60)} 分`; else if (o.waitFor) s = `等${FNAME[o.waitFor] || ''}空位，${Math.round((sim.t - (o.waitSince ?? sim.t)) / 60)} 分`; else s = '等候中';
    return [n, s];
  }
  function showCard() { card.hidden = !follow; if (!follow) return; const [n, s] = status(follow), h = `<b>${n}</b><span>${s}</span><button class="tbtn" type="button" data-v="unfollow">停止跟隨</button>`; if (card._h !== h) { card.innerHTML = h; card._h = h; } }
  function showHud() { const full = document.body.classList.contains('v3max'); hud.hidden = !(full && sim && mode === 'sim'); if (hud.hidden) return; const live = sim.agents.filter((a) => !a.gone), w = live.filter((a) => a.waitFor != null || a.await || a.cs != null || a.noStock != null).length, h = [['站內', live.length], ['等候中', w], ['完成處置', sim.stats.treated], ['出院', sim.stats.discharged], ['轉出', sim.stats.transferred]].map(([k, n]) => `<span>${k}<b>${n}</b></span>`).join(''); if (hud._h !== h) { hud.innerHTML = h; hud._h = h; } }

  // ---- 事件通知：上方橫幅，可以直接飛到現場 ----
  const ban = box.querySelector('.v3ban'), flash = box.querySelector('.v3flash'), sndB = box.querySelector('[data-v=snd]'); let banT = 0, banAt = null;
  const sndLabel = () => { sndB.textContent = V3.snd.isOn() ? '音效：開' : '音效：關'; sndB.setAttribute('aria-pressed', V3.snd.isOn()); };
  function banner(o) { ban.hidden = !o; banT = o ? (o.text ? 9 : 4) : 0; if (!o) return; banAt = o.at; ban.className = 'v3ban' + (o.bad ? ' bad' : ''); ban.querySelector('b').textContent = o.title; ban.querySelector('span').textContent = o.text || ''; ban.querySelector('[data-v=goto]').hidden = !o.at; }
  V3.fx.onNews = (o) => { if (!o.bad && banT > 0 && ban.classList.contains('bad')) return;   // 事件和「恢復供電」常在同一刻發生，重要的優先
    banner(o); $q('#toast').hidden = true; if (!o.bad) { if (o.k === 'amb') V3.snd.play('good'); return; } if (o.k !== 'outage') V3.snd.play(o.k === 'death' ? 'sad' : 'alarm'); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); };

  // ---- 主迴圈 ----
  const NONE = [];
  function layoutPlan() { if (mode === 'sim' && sim) return [sim.plan, sim.borpBeds || NONE]; return lastCheck ? [lastCheck.plan, lastCheck.borp] : [NONE, NONE]; }
  let hudT = 0, wallsMoving = true;
  // 自動調節畫質：連續一段時間不到 45 fps 就降一級（陰影圖縮小、隔格更新，再降解析度）；只影響畫面，不影響模擬
  let ql = V3.small ? 1 : 0, qn = 0, qt = 0, tick2 = 0;
  function quality(raw) {
    if (raw > 0.25) { qn = qt = 0; return; } qn++; qt += raw; if (qn < 90) return; const slow = qt / qn > 1 / 45; qn = qt = 0; if (!slow || ql >= 4) return; ql++;
    if (ql === 1) { sun.shadow.mapSize.set(2048, 2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    const pr = Math.min(devicePixelRatio || 1, 2); if (ql === 2) rnd.setPixelRatio(Math.min(pr, 1.5)); if (ql === 3) rnd.setPixelRatio(1); if (ql === 4) sun.shadow.mapSize.set(1024, 1024), sun.shadow.map && (sun.shadow.map.dispose(), sun.shadow.map = null); size();
  }
  // 陰影範圍跟著場地大小；場地越大越粗，但不會有一半沒影子
  function shadowFit() { const w = V3.world(), r = Math.max(24, Math.min(52, Math.hypot(w.hw, w.hh) + 9)), c = sun.shadow.camera; env.sd = r * 1.35 + 6; Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: 1, far: env.sd * 2 + 10 }); c.updateProjectionMatrix(); sun.shadow.needsUpdate = true; }
  function step(t) {
    if (!on) return; requestAnimationFrame(step); if (document.hidden) { last = t; return; } const raw = (t - last) / 1000 || 0.016, dt = Math.min(0.06, raw); last = t; time += dt;
    const m = map(); if (!V3.ready(m.id) || isEditing()) { set(false); return; }
    const bk = V3.maps.stairL(m); if (builtFor !== m || bk !== builtK) { const same = builtFor === m; builtK = bk; if (builtFor) V3.disposeScene(scene); V3.buildScene(scene, Math.min(8, rnd.capabilities.getMaxAnisotropy())); builtFor = m; shadowFit(); V3.amb.attach(scene); V3.fx.attach(scene, env); dirty = true; if (!same) { frame(); Object.assign(view, goal); } }
    const live = mode === 'sim' ? sim : null; if (live !== simRef) { simRef = live; dirty = true; follow = null; showCard(); V3.amb.reset(live); V3.fx.reset(live); banner(null); if (live) { People.snap(live); if (V3.small && !live.ended) { max(true); frame(); } } else { People.clear(); document.body.classList.remove('v3max'); size(); } }
    const [pl, bo] = layoutPlan(); if (pl !== planRef) { planRef = pl; dirty = true; }
    if (dirty) { V3.refreshLayout(pl, bo); V3.amb.layout(); V3.fx.layout(); makeTags(); dirty = false; need = 3; }
    const cm = applyCam(dt); wallsMoving = V3.updateWalls(cam.position, dt) | V3.updateTents(cam.position, view, dt); if (live) { V3.amb.update(dt, live); People.update(dt, live, time); V3.screens(time); need = 2; }
    if (V3.fx.update(dt, live, view)) need = Math.max(need, 1); V3.snd.update(dt, live, view, V3.intro && V3.intro.state() === 'fly' && V3.intro.time() > 3.4 && V3.intro.time() < 9); if (banT > 0 && (banT -= dt) <= 0) banner(null);
    if (cm || wallsMoving) need = 2; if (need <= 0) { qn = qt = 0; return; } need--; if (live && live.running) quality(raw);
    rnd.shadowMap.autoUpdate = ql === 0 || !(live && live.running); if (!rnd.shadowMap.autoUpdate) rnd.shadowMap.needsUpdate = (tick2 = (tick2 + 1) % (ql >= 3 ? 4 : 2)) === 0;
    rnd.render(scene, cam); placeTags(); placeMarks(live); if (time > hudT) { hudT = time + 0.25; showHud(); if (follow) showCard(); }
  }

  // ---- 開關 ----
  function sync() { const ok = V3.ready(state.mapId) && !isEditing(); btn.disabled = !ok; btn.textContent = on ? '平面圖' : '3D 檢視'; btn.classList.toggle('on', on); btn.title = ok ? (on ? '切回平面圖，可以擺放、看動線圖' : '用 3D 看目前的配置') : '畫完場地、按「開始佈置」後才能看 3D'; }
  function set(v1) {
    if (v1 && !V3.ready(state.mapId)) { toast('畫完場地、按「開始佈置」後才能看 3D'); return; }
    if (v1 && !rnd) { box.hidden = false; try { setup(); } catch (e) { console.error(e); box.hidden = true; toast('這台裝置或瀏覽器打不開 3D，先用平面圖'); return; } }
    if (v1 === on) return; on = v1; box.hidden = !on; document.body.classList.toggle('v3on', on); if (!on) { document.body.classList.remove('v3max'); follow = null; card.hidden = true; V3.snd.quiet(); }
    sync(); if (on) { hideTip(); size(); simRef = null; dirty = true; planRef = 1; need = 3; if (mode !== 'sim') People.clear(); last = performance.now(); requestAnimationFrame(step); }
  }
  btn.onclick = () => { autoSim = !on; set(!on); if (on && V3.small && innerHeight < 480) { max(true); frame(); } };   // 手機橫拿時地圖區很矮，直接放到全螢幕
  box.addEventListener('click', (e) => {
    const k = e.target.closest('[data-v]')?.dataset.v; if (!k) return;
    if (k === 'home') { frame(); showCard(); } if (k === 'top') { frame(true); showCard(); } if (k === 'unfollow') { follow = null; goal.y = V3.world().base; showCard(); need = 3; }
    if (k === 'goto' && banAt) { if (banAt.who) { follow = People.actors().get(banAt.who) || null; goal.d = banAt.d; showCard(); } else { follow = null; showCard(); Object.assign(goal, { x: banAt.x, z: banAt.z, y: 0.5, d: banAt.d, el: Math.min(goal.el, 0.75) }); } banner(null); need = 3; } if (k === 'banx') banner(null);
    if (k === 'snd') { V3.snd.toggle(); }
    if (k === 'names') { names = !names; e.target.setAttribute('aria-pressed', names); need = 3; }
    if (k === 'max') max(!document.body.classList.contains('v3max'));
  });
  function max(v1) { document.body.classList.toggle('v3max', v1); box.querySelector('[data-v=max]').textContent = v1 ? '縮小畫面' : '放大畫面'; size(); need = 3; showHud(); }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('v3max')) max(false); });

  // ---- 和 2D 版的接點：原函式照跑，跑完再通知 3D ----
  const after = (name, fn) => { const f0 = window[name]; window[name] = function (...a) { const r = f0.apply(this, a); fn(...a); return r; }; };
  after('tick', () => { if (on && simRef === sim && !sim.skipping) People.record(sim); });
  after('drawZones', () => { dirty = true; sync(); });
  after('drawBase', () => { dirty = true; sync(); });
  after('startSim', () => { if (mode !== 'sim' || !V3.ready(state.mapId)) return; if (autoSim) set(true); if (on) { sim.speed = 1; renderSimBar(); } });   // 3D 預設 1×，人物才看得清楚；播放速度不影響模擬結果
  after('endSim', () => { if (!on) return; People.snap(sim); max(false); frame(); showCard(); toast('模擬結束，結果在說明欄；要看動線圖請按「平面圖」'); });
  // 多一個慢速鈕：1× 是現實的 40 倍速，近看人物時太快
  after('renderSimBar', () => { const b = $q('#simbar [data-sim="speed"]'); if (!b || !sim) return; [[0.25, '¼×'], [0.05, '慢看']].forEach(([s, t]) => $q('#simbar [data-sim="speed"]').insertAdjacentHTML('beforebegin', `<button class="tbtn${sim.speed === s ? ' on' : ''}" type="button" data-sim="speed" data-v="${s}"${s === 0.05 ? ' title="約現實的 2 倍速，適合近看人物"' : ''}>${t}</button>`)); });
  sndLabel(); V3.snd.onToggle = sndLabel; Object.assign(V3, { resize: () => { size(); need = 3; }, set, max, view, goal, frame, status, info: () => rnd && rnd.info, quality: () => ql, isOn: () => on });
  sync();
})();
