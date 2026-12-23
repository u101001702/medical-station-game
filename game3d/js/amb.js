// 救護車：停在「救護車停車」區。擔架患者由它載來、轉出的患者由它載走。只是畫面，不影響模擬時間與結果。
(() => {
  const T = THREE, { part, merge, rbox, box, cyl, mat, X, Z } = V3, C = CELL_M;
  const LEN = 5.4, WID = 1.96, RED = '#dd3b2c', GLASS = '#26343e', BODY = '#fbfcfc', HLEN = LEN / 2 / C, HWID = WID / 2 / C;
  let grp = null, doors = [], lens = null, halo = null, parent = null, tour = false;

  // ---- 車體（車頭朝 +z，原點在車子中央的地面）----
  function label(txt, w, h, size, col, flip) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const draw = () => { x.clearRect(0, 0, w, h); x.save(); if (flip) { x.translate(w, 0); x.scale(-1, 1); } x.fillStyle = col; x.font = `900 ${size}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + size * 0.05); x.restore(); t.needsUpdate = true; }; draw(); if (document.fonts) document.fonts.load(`900 ${size}px "Noto Sans TC"`, txt).then(draw, () => {}); return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }); }
  function make() {
    grp = new T.Group(); const l = [], paint = mat({ roughness: 0.32, metalness: 0.02 });
    for (const s of [-1, 1]) l.push(part(rbox(0.07, 1.74, 3.5, 0.03), BODY, s * 0.945, 1.31, -0.95));
    l.push(part(rbox(1.96, 0.12, 3.54, 0.055, 3), BODY, 0, 2.2, -0.94), part(rbox(1.66, 0.1, 3.0, 0.05, 3), '#eef2f3', 0, 2.29, -1.0), part(rbox(1.86, 0.1, 3.5, 0.02), '#9aa5ad', 0, 0.49, -0.95), part(box(1.82, 1.66, 0.05), '#e3eaed', 0, 1.33, 0.76), part(box(1.7, 0.16, 5.0), '#2b3238', 0, 0.36, 0));
    // 車內：座椅、櫃子
    l.push(part(rbox(0.42, 0.34, 1.8, 0.04), '#3e7f8c', 0.66, 0.72, -1.0), part(rbox(0.1, 0.45, 1.8, 0.04), '#3e7f8c', 0.86, 1.1, -1.0), part(rbox(0.26, 0.62, 2.0, 0.02), '#f7f9fa', -0.77, 1.75, -0.9), part(box(0.01, 0.5, 1.86), '#a9cfe0', -0.636, 1.75, -0.9), part(rbox(0.26, 0.5, 1.2, 0.02), '#dfe6e9', -0.77, 0.8, -0.4), part(box(1.0, 0.02, 0.2), '#ffffff', 0.1, 2.13, -1.1));
    for (const s of [-1, 1]) l.push(part(rbox(0.24, 0.36, 0.98, 0.04), '#8f9aa2', s * 0.8, 0.7, -1.72));
    // 車頭
    const sh = new T.Shape([[0.79, 0.44], [0.79, 2.18], [1.05, 2.21], [1.36, 2.13], [2.08, 1.33], [2.56, 1.14], [2.66, 0.98], [2.68, 0.52], [2.6, 0.44]].map(([a, b]) => new T.Vector2(a, b))), cab = new T.ExtrudeGeometry(sh, { depth: 1.82, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 4 }); cab.rotateY(-Math.PI / 2); cab.translate(0.91, 0, 0); l.push(part(cab, BODY));
    const ws = -0.733; l.push(part(rbox(1.62, 0.96, 0.02, 0.008), GLASS, 0, 1.765, 1.765, ws), part(box(0.6, 0.02, 0.02), '#11181d', -0.35, 1.4, 2.09, 0, 0, 0.25), part(box(0.6, 0.02, 0.02), '#11181d', 0.3, 1.4, 2.09, 0, 0, 0.25));
    for (const s of [-1, 1]) {
      const w = new T.Shape([[1.0, 1.42], [1.0, 2.04], [1.36, 2.04], [1.9, 1.42]].map(([a, b]) => new T.Vector2(a, b))), g = new T.ExtrudeGeometry(w, { depth: 0.012, bevelEnabled: false }); g.rotateY(-Math.PI / 2); l.push(part(g, GLASS, s * 0.984 + 0.006, 0, 0));
      l.push(part(rbox(0.012, 0.44, 1.0, 0.005), GLASS, s * 0.981, 1.72, 0.1), part(box(0.014, 0.24, 5.14), RED, s * 0.981, 1.14, -0.13), part(box(0.014, 0.05, 5.14), '#f0a52a', s * 0.981, 0.97, -0.13), part(box(0.012, 1.55, 0.012), '#c4cdd2', s * 0.982, 1.3, 0.72), part(box(0.012, 1.55, 0.012), '#c4cdd2', s * 0.982, 1.3, 1.98 - 1.02), part(rbox(0.02, 0.03, 0.16, 0.008), '#8b969d', s * 0.99, 1.3, 1.12));
      for (const z of [-1.72, 1.78]) { const a = new T.CircleGeometry(0.45, 24, 0, Math.PI); a.rotateY((s * Math.PI) / 2); l.push(part(a, '#1d2226', s * 0.989, 0.42, z), part(cyl(0.36, 0.24, 24), '#23282c', s * 0.885, 0.36, z, 0, 0, Math.PI / 2), part(cyl(0.21, 0.25, 18), '#cfd6db', s * 0.888, 0.36, z, 0, 0, Math.PI / 2), part(cyl(0.07, 0.262, 10), '#8b969d', s * 0.89, 0.36, z, 0, 0, Math.PI / 2)); }
      l.push(part(rbox(0.36, 0.2, 0.08, 0.03), '#fdf9e2', s * 0.7, 0.86, 2.7), part(rbox(0.1, 0.09, 0.05, 0.02), '#f0a52a', s * 0.92, 0.84, 2.66), part(rbox(0.1, 0.27, 0.17, 0.03), '#2b3238', s * 1.09, 1.5, 1.78), part(box(0.1, 0.03, 0.03), '#2b3238', s * 1.0, 1.42, 1.8), part(rbox(0.13, 0.5, 0.04, 0.015), '#c22d22', s * 0.9, 1.35, -2.705), part(rbox(0.13, 0.14, 0.04, 0.015), '#f0a52a', s * 0.9, 1.02, -2.705));
    }
    l.push(part(rbox(0.86, 0.15, 0.04, 0.02), '#2b3238', 0, 0.88, 2.725), part(rbox(1.92, 0.22, 0.16, 0.06, 3), '#3a434a', 0, 0.52, 2.68), part(rbox(0.36, 0.13, 0.02, 0.008), '#ffffff', 0, 0.56, 2.768), part(rbox(1.7, 0.08, 0.26, 0.02), '#4a545c', 0, 0.42, -2.8), part(rbox(1.36, 0.07, 0.34, 0.03), '#2b3238', 0, 2.31, 0.98));
    const body = new T.Mesh(merge(l), paint); body.castShadow = body.receiveShadow = true; grp.add(body);
    // 車身字樣；車頭的字左右相反，前車從後照鏡看才是正的
    const side = label('救護車', 512, 150, 128, RED), n119 = label('119', 256, 150, 128, RED), front = label('救護車', 512, 150, 128, RED, true);
    const plane = (m, w, h, x, y, z, rx, ry) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); p.receiveShadow = true; grp.add(p); };
    for (const s of [-1, 1]) { plane(side, 1.3, 0.38, s * 0.986, 1.66, -1.72, 0, (s * Math.PI) / 2); plane(n119, 0.62, 0.36, s * 0.986, 1.68, -0.76, 0, (s * Math.PI) / 2); } plane(front, 0.92, 0.27, 0, 1.3, 2.36, -1.19, 0);
    // 後門兩扇，鉸鏈在外側
    doors = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 0.93, 0, -2.71); const d = [part(rbox(0.92, 1.62, 0.05, 0.02), BODY, -s * 0.46, 1.31, 0), part(rbox(0.6, 0.46, 0.06, 0.01), GLASS, -s * 0.47, 1.72, 0), part(box(0.9, 0.24, 0.056), RED, -s * 0.46, 1.14, 0), part(box(0.9, 0.05, 0.056), '#f0a52a', -s * 0.46, 0.97, 0), part(rbox(0.03, 0.2, 0.09, 0.01), '#8b969d', -s * 0.86, 1.36, 0)], me = new T.Mesh(merge(d), paint); me.castShadow = true; g.add(me); g.userData.s = s; grp.add(g); return g; });
    lens = [-0.42, 0.42].map((x) => { const me = new T.Mesh(rbox(0.46, 0.13, 0.28, 0.04, 3), new T.MeshBasicMaterial({ color: '#c9281c' })); me.material.userData.noDim = true; me.position.set(x, 2.4, 0.98); grp.add(me); return me; });
    halo = [-0.42, 0.42].map((x) => { const s = V3.fx.glow('#ff3b22', 2.4, 0.9); s.position.set(x, 2.52, 0.98); s.visible = false; grp.add(s); return s; });
  }

  // ---- 停車位置與進出路線：避開建築、帳篷、其他分區，在馬路上靠右走 ----
  let R = null, key = '';
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const along = (t, s) => { s = Math.max(0, Math.min(t.L, s)); let a = 0, b = t.s.length - 1; while (b - a > 1) { const k = (a + b) >> 1; if (t.s[k] <= s) a = k; else b = k; } const f = (s - t.s[a]) / Math.max(1e-6, t.s[b] - t.s[a]); return [t.pts[a][0] + (t.pts[b][0] - t.pts[a][0]) * f, t.pts[a][1] + (t.pts[b][1] - t.pts[a][1]) * f]; };
  function plan() {
    const m = map(), z = zones().find((q) => q.funcs.includes('amb')), k = JSON.stringify([m.id, z && [z.x, z.y, z.w, z.h], tents().map((t) => [t.x, t.y, t.w, t.h]), zones().map((q) => [q.x, q.y, q.w, q.h])]); if (k === key) return; key = k; if (!z) { R = null; return; }
    const sc = V3.scenery() || {}, b = V3.world().b, vert = z.h >= z.w, cx = z.x + z.w / 2, cy = z.y + z.h / 2, away = vert ? (cx > (b.x0 + b.x1) / 2 ? 1 : -1) : (cy > (b.y0 + b.y1) / 2 ? 1 : -1), side = Math.max(0, (vert ? z.w : z.h) / 2 - HWID - 0.15) * away, slack = Math.max(0, (vert ? z.h : z.w) / 2 - HLEN - 0.2);
    const rd = sc.road, rv = rd && rd.v, la = rd && rd.lo + 4, lb = rd && rd.hi - 4, x0 = rd && !rv ? -44 : Math.min(-10, rd ? rd.lo - 2 : 0), y0 = rd && !rv ? Math.min(-10, rd.lo - 2) : -44, W = (rd && !rv ? m.W + 44 : Math.max(m.W + 10, rd ? rd.hi + 2 : 0)) - x0, H = (rd && !rv ? Math.max(m.H + 10, rd.hi + 2) : m.H + 40) - y0, xe = x0 + W, ye = y0 + H, cost = new Float32Array(W * H), hard = new Uint8Array(W * H), at = (x, y) => (y - y0) * W + x - x0, cell = (x, y) => (x < Math.max(0, m.vx) || y < Math.max(0, m.vy) || x >= m.W || y >= m.H ? '#' : m.g[y][x]);
    const zc = new Uint8Array(W * H); zones().forEach((q) => { if (q !== z && !q.funcs.includes('amb')) for (let y = q.y - 2; y < q.y + q.h + 2; y++) for (let x = q.x - 2; x < q.x + q.w + 2; x++) zc[at(x, y)] = 1; });
    V3.world().wells.forEach((q) => { for (let y = q.y0 - 2; y < q.y1 + 2; y++) for (let x = q.x0 - 2; x < q.x1 + 2; x++) hard[at(x, y)] = 1; }); (sc.near || []).forEach(([a, c, w, h]) => { for (let y = Math.floor(c) - 2; y < c + h + 2; y++) for (let x = Math.floor(a) - 2; x < a + w + 2; x++) if (x >= x0 && x < xe && y >= y0 && y < ye) hard[at(x, y)] = 1; });
    for (let y = Math.max(0, m.vy); y < m.H; y++) for (let x = Math.max(0, m.vx); x < m.W; x++) if (!'GR#'.includes(cell(x, y))) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) hard[at(x + u, y + v)] = 1;
    (sc.trees || []).forEach(([a, c]) => { for (let v = -2; v <= 1; v++) for (let u = -2; u <= 1; u++) { const X1 = Math.round(a) + u, Y1 = Math.round(c) + v; if (X1 >= x0 && X1 < x0 + W && Y1 >= y0 && Y1 < y0 + H) hard[at(X1, Y1)] = 1; } });
    const road = (x, y) => !!rd && (rv ? x : y) >= rd.lo && (rv ? x : y) < rd.hi, paved = (x, y) => (sc.paved || []).some(([a, c, w, h]) => x >= a && y >= c && x < a + w && y < c + h);
    const field = (lane, far) => { // 從馬路遠端往外擴散，得到每格的距離與來向
      for (let y = y0; y < y0 + H; y++) for (let x = x0; x < x0 + W; x++) cost[at(x, y)] = hard[at(x, y)] ? Infinity : (road(x, y) ? (Math.abs((rv ? x : y) + 0.5 - lane) < 2 ? 1 : 1.5) : paved(x, y) ? 1.7 : 2.6) + (zc[at(x, y)] ? 7 : 0);
      const D = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), bk = [[rv ? at(Math.round(lane), far) : at(far, Math.round(lane))]]; D[bk[0][0]] = 0;
      for (let d = 0; d < bk.length; d++) for (const i of bk[d] || []) { if (Math.floor(D[i] * 2) !== d) continue; const cxx = i % W, cyy = (i / W) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const nx = cxx + u, ny = cyy + v; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx, nd = D[i] + cost[j] * (u && v ? 1.414 : 1); if (nd < D[j] - 1e-4) { D[j] = nd; from[j] = i; const q = Math.floor(nd * 2); (bk[q] || (bk[q] = [])).push(j); } } }
      return { D, from };
    };
    // 靠右走：直的馬路往下開走左線、往上開走右線；橫的往右開走下線、往左開走上線
    const ends = !rd ? [] : rv ? [field(la, y0 + 1), field(lb, ye - 2)] : [field(lb, x0 + 1), field(la, xe - 2)], outs = !rd ? [] : rv ? [field(lb, y0 + 1), field(la, ye - 2)] : [field(la, x0 + 1), field(lb, xe - 2)];
    const route = (f, p, h, out) => { // p 是車頭前（或車尾後）的接點，回傳從遠端到接點的路線與代價
      const i0 = at(Math.floor(p[0]), Math.floor(p[1])); if (!(f.D[i0] < Infinity)) return null; const c = []; for (let i = i0; i >= 0; i = f.from[i]) c.push([(i % W) + x0 + 0.5, ((i / W) | 0) + y0 + 0.5]);
      const q = c[Math.min(8, c.length - 1)], L = near(q, p) || 1, dot = ((out ? 1 : -1) * ((q[0] - p[0]) * h[0] + (q[1] - p[1]) * h[1])) / L; return { pts: c, cost: f.D[i0] + (1 - dot) * 16 };
    };
    const pick2 = (l) => l.filter(Boolean).sort((a, c) => a.cost - c.cost)[0]; let best = null;
    for (const s of [1, -1]) {
      const h = vert ? [0, s] : [s, 0], bay = vert ? [cx + side, cy + slack * s] : [cx + slack * s, cy + side], back = [bay[0] - h[0] * 9, bay[1] - h[1] * 9], fore = [bay[0] + h[0] * 9, bay[1] + h[1] * 9];
      const pick = (l) => l.filter(Boolean).sort((a, c) => a.cost - c.cost)[0], inn = pick(ends.map((f) => route(f, back, h, false))), out = pick(outs.map((f) => route(f, fore, h, true))), total = (inn ? inn.cost : 9e3) + (out ? out.cost : inn ? inn.cost * 1.3 : 9e3); if (!best || total < best.total) best = { total, h, bay, back, fore, inn, out };
    }
    const smooth = (pts) => { // 抽稀後磨圓轉角
      const rdp = (a) => { if (a.length < 3) return a; let k = 0, md = 0; const p = a[0], q = a[a.length - 1], L = near(p, q) || 1; for (let i = 1; i < a.length - 1; i++) { const d = Math.abs((q[0] - p[0]) * (p[1] - a[i][1]) - (p[0] - a[i][0]) * (q[1] - p[1])) / L; if (d > md) { md = d; k = i; } } return md < 1.1 ? [p, q] : [...rdp(a.slice(0, k + 1)).slice(0, -1), ...rdp(a.slice(k))]; };
      let r = rdp(pts); for (let n = 0; n < 4; n++) { const o = [r[0]]; for (let i = 0; i < r.length - 1; i++) { const [a, c] = r[i], [d, e] = r[i + 1]; o.push([a * 0.75 + d * 0.25, c * 0.75 + e * 0.25], [a * 0.25 + d * 0.75, c * 0.25 + e * 0.75]); } o.push(r[r.length - 1]); r = o; } return r;
    };
    const track = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + near(pts[i], pts[i - 1])); return { pts, s, L: s[s.length - 1] }; }, B = best;
    R = { z, h: B.h, bay: B.bay, ry: Math.atan2(B.h[0], B.h[1]), inT: B.inn && track(smooth([...B.inn.pts.slice().reverse(), B.back, B.bay])) }; R.outT = B.out ? track(smooth([B.bay, B.fore, ...B.out.pts])) : null; R.rev = 0;
    // 前方出不去、或會擦到別的分區：先倒車回馬路，再往前開走
    const scrape = (t) => { let n = 0; for (let s = 0; s < Math.min(t.L, 40); s++) { const p = along(t, s), h = along(t, s + 1), dx = h[0] - p[0], dy = h[1] - p[1], L = Math.hypot(dx, dy) || 1; for (const e of [-1.6, 0, 1.6]) { const x = Math.floor(p[0] - (dy / L) * e), y = Math.floor(p[1] + (dx / L) * e); if (zones().some((q) => q !== z && !q.funcs.includes('amb') && x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h) || (cell(x, y) !== '#' && !'GR'.includes(cell(x, y)))) n++; } } return n; };
    if (R.inT && (!R.outT || scrape(R.outT) > 0)) {
      const t = R.inT; let s0 = t.L - 9; for (let s = t.L - 9; s > Math.max(0, t.L - 70); s -= 0.5) { const p = along(t, s); s0 = s; const c = rv ? p[0] : p[1]; if (road(p[0], p[1]) && Math.min(Math.abs(c - la), Math.abs(c - lb)) < 0.7) break; }
      const P1 = along(t, s0), q1 = along(t, s0 + 1), hd = [q1[0] - P1[0], q1[1] - P1[1]], back = [P1]; for (let s = s0 + 1; s < t.L; s++) back.push(along(t, s)); back.push(B.bay); const f = pick2(outs.map((o) => route(o, P1, hd, true)));
      if (f) { const a = track(back.reverse()), c = track(smooth([P1, ...f.pts])); if (!R.outT || scrape(a) < scrape(R.outT)) { R.rev = a.L; R.outT = track([...a.pts, ...c.pts.slice(1)]); } }
    }
  }

  // ---- 狀態：停好 parked、開進來 in、開走 out、不在 away ----
  let st = 'parked', u = 0, since = 0, used = false, boarding = 0, unT = 0, door = 0, doorTo = 0, pax = [], clock = 0, pos = [0, 0], blocked = false;
  const show = (x, y, ry) => { pos = [x, y]; grp.position.set(X(x), 0, Z(y)); grp.rotation.y = ry; };
  function reset(live) { pax.forEach((a) => { a.hold = false; }); pax = []; st = live && live.noAmb ? 'away' : 'parked'; since = 0; used = false; door = doorTo = 0; layout(); }
  function layout() { if (!grp) return; plan(); grp.visible = !!R && st !== 'away'; if (R && st === 'parked') show(R.bay[0], R.bay[1], R.ry); pose(0); }
  function pose() { for (const d of doors) d.rotation.y = d.userData.s * door * 1.75; const go = st === 'in' || st === 'out' || tour, on = go && Math.floor(clock * 7) % 2; if (halo) { halo[0].visible = go && !on; halo[1].visible = !!on; } if (lens) { lens[0].material.color.set(!go || !on ? '#a82318' : '#ff6a4d'); lens[1].material.color.set(!go || on ? '#a82318' : '#ff6a4d'); } }
  function attach(scene) { if (!grp) make(); if (parent) parent.remove(grp); parent = scene; scene.add(grp); key = ''; }

  // 新的擔架患者：先在車上，等車停好、後門打開才出現
  function arrive(a) { if (!R || !grp || (sim && sim.noAmb)) return; a.hold = true; a.holdT = 0; pax.push(a); }
  function unload(a) { a.hold = false; a.age = 1; const k = HLEN - 1.2, dx = R.bay[0] - R.h[0] * k, dy = R.bay[1] - R.h[1] * k; a.off = [dx - a.x, dy - a.y]; a.hd = a.want = R.ry + Math.PI; a.sh = 0.62; }
  const inZone = (p) => R && p[0] >= R.z.x - 0.6 && p[1] >= R.z.y - 0.6 && p[0] < R.z.x + R.z.w + 0.6 && p[1] < R.z.y + R.z.h + 0.6;
  // 轉出的患者到了：送上車。回傳 null＝不用救護車、'wait'＝等車、否則是現在該在的位置
  function board(a, dt) {
    if (a.kind !== 'p' || !R || !grp || !inZone(a.tail)) return null;
    if (st !== 'parked' || pax.length) { a.bw = (a.bw || 0) + dt; return a.bw < 6 && !(sim && sim.noAmb) ? 'wait' : null; }
    boarding = 3; doorTo = 1; if (door < 0.6) return 'wait';
    if (!a.b0) a.b0 = [a.x + a.off[0], a.y + a.off[1]]; a.bp = (a.bp || 0) + dt / 1.5; const p1 = [R.bay[0] - R.h[0] * (HLEN + 2.7), R.bay[1] - R.h[1] * (HLEN + 2.7)], p2 = [R.bay[0] - R.h[0] * 1.9, R.bay[1] - R.h[1] * 1.9], k = a.bp, q = k < 0.5 ? k * 2 : (k - 0.5) * 2, [A, B] = k < 0.5 ? [a.b0, p1] : [p1, p2];
    if (k >= 1) { used = true; since = 0; return { done: true }; } return { x: A[0] + (B[0] - A[0]) * q, y: A[1] + (B[1] - A[1]) * q, hd: R.ry + Math.PI, up: k < 0.5 ? 0.2 + 0.42 * q : 0.62 };
  }
  function update(dt, live) {
    if (!grp) return; clock += dt; if (!R) { pax.forEach((a) => { a.hold = false; }); pax = []; grp.visible = false; return; }
    const spd = live.speed, go = (k) => { st = k; u = 0; since = 0; used = false; doorTo = 0; }, dur = (spd > 2 ? 1.5 : spd < 0.5 ? 4 : 2.4) * (st === 'out' && R.rev ? 1.35 : 1); since += dt;
    pax = pax.filter((a) => { a.holdT += dt; if (a.holdT < 6.5 && !a.o.gone) return true; a.hold = false; a.age = 0; return false; });
    if (st === 'parked') {
      if (boarding > 0) boarding--;
      else if (pax.length) { doorTo = 1; unT -= dt; if (door > 0.7 && unT <= 0) { unload(pax.shift()); unT = 0.5; since = 0; used = true; } }
      else if (door > 0.05 && since > 1.4) doorTo = 0;
      else if (door <= 0.05 && R.outT && (live.noAmb || used && since > 2.2 && (since > 9 || !live.agents.some((a) => !a.gone && a.goalKind === 'transfer')))) go('out');
      if (st === 'parked' && live.noAmb && !R.outT) { st = 'away'; }
    } else if (st === 'away') { if (!live.noAmb && (pax.length || since > 1.6)) { if (R.inT) go('in'); else { st = 'parked'; since = 0; layout(); } } }
    else {
      u += (dt / dur) * (st === 'out' && door > 0.1 ? 0 : 1); const t = st === 'in' ? R.inT : R.outT, far = 96, L = Math.min(t.L, far), e = st === 'in' ? 1 - Math.pow(1 - Math.min(1, u), 2.1) : Math.pow(Math.min(1, u), 1.9), s = st === 'in' ? t.L - L + L * e : L * e, rev = st === 'out' && s < R.rev, lo = st === 'out' && !rev ? R.rev : 0, hi = rev ? R.rev : t.L, p = along(t, s), q0 = along(t, Math.max(lo, s - 2.4)), q1 = along(t, Math.min(hi, s + 2.4));
      const dx = q1[0] - q0[0], dy = q1[1] - q0[1]; if (Math.hypot(dx, dy) > 0.05) show(p[0], p[1], Math.atan2(rev ? -dx : dx, rev ? -dy : dy));
      if (u >= 1) { if (st === 'in') { st = 'parked'; since = 0; show(R.bay[0], R.bay[1], R.ry); } else { st = 'away'; since = 0; } }
    }
    if (door > 0.25 && doorTo === 0 && door - dt * 3.2 <= 0.25 && V3.snd && Math.hypot(V3.view.x - X(pos[0]), V3.view.z - Z(pos[1])) < 16) V3.snd.play('door');
    door += Math.max(-dt * 3.2, Math.min(dt * 3.2, doorTo - door)); grp.visible = st !== 'away'; pose();
  }
  // 片頭：沿著馬路開（直接給位置與方向）；傳 null 結束
  function drive(x, y, ry, dt) { if (!grp) return; tour = x !== null; if (!tour) { pose(); layout(); return; } clock += dt; grp.visible = true; door = doorTo = 0; show(x, y, ry); pose(); }
  // 停著的車是障礙物：人要繞過去，擔架不能放在車底下
  const solid = () => (R && grp && grp.visible && (st === 'parked' || near(pos, R.bay) < 3) ? { x: 0, y: 0, w: 0, h: 0, cx: R.bay[0], cy: R.bay[1], ry: R.ry, hw: HWID + 0.4, hl: HLEN + 0.3 } : null);
  Object.assign(V3, { amb: { attach, layout, reset, arrive, board, update, solid, drive, info: () => ({ st, door, pax: pax.length, R, pos }) } });
})();
