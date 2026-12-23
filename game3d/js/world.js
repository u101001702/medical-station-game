// 場景：把 2D 版的格子地圖（map().g0）變成校舍、地面、分區地墊、床和器材。只讀取，不改任何遊戲資料。
(() => {
  const T = THREE, { part, merge, rbox, box, cyl, mat, M } = V3;
  const C = CELL_M, TH = 0.2, HB = 1.0;           // 1 格 0.5 m；牆厚、矮牆高
  const { INSIDE, OUT, OPEN, WALL, PAL } = V3.maps, of = V3.maps.of, bld = (c) => c !== '#' && !OUT(c);
  // 每張圖不同：地板高、牆高、配色、地面貼圖解析度、整理過的格子
  let FL = 0.3, HT = 3.0, P = PAL.school, PX = 44, G0 = null;
  const at0 = (m) => (x, y) => (x < Math.max(0, m.vx) || y < Math.max(0, m.vy) || x >= m.W || y >= m.H ? '#' : G0[y][x]);

  let O = [0, 0];                                 // 世界座標原點（格）：建築中心
  const X = (x) => (x - O[0]) * C, Z = (y) => (y - O[1]) * C;
  let H = null, HW = 0, HH = 0;                   // 每格的地面高度（樓梯、坡道會漸變）
  // 座標 (x,y) 是「格子左上角」基準，人站在格子中心時傳入 x+0.5、y+0.5
  function heightAt(x, y) {
    const fx = Math.max(0, Math.min(HW - 1.001, x - 0.5)), fy = Math.max(0, Math.min(HH - 1.001, y - 0.5)), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j;
    return (H[j * HW + i] * (1 - u) + H[j * HW + i + 1] * u) * (1 - v) + (H[(j + 1) * HW + i] * (1 - u) + H[(j + 1) * HW + i + 1] * u) * v;
  }

  // ---- 牆 ----
  function wallRuns(m) {
    const at = at0(m), ish = (c) => WALL(c) || OPEN(c), runs = [], cls = (c) => (INSIDE(c) ? 1 : c === '#' || OUT(c) ? 0 : null);
    const scan = (dir, L, N, get) => {
      const cr = (l, k) => (dir === 'h' ? [at(k, l - 1), at(k, l + 1)] : [at(l - 1, k), at(l + 1, k)]);
      for (let l = 0; l < L; l++) for (let i = 0; i < N;) {
        if (!ish(get(l, i))) { i++; continue; }
        let e = i; while (e + 1 < N && ish(get(l, e + 1))) e++;
        if (e > i) {
          // 兩側都是室外的那幾格是圍牆、陽台女兒牆：只做矮牆
          const lo = []; for (let k = i; k <= e; k++) { const [p, q] = cr(l, k).map(cls); lo.push(p === 0 && q === 0 ? 1 : p === 1 || q === 1 ? 0 : null); }
          for (let k = 0; k < lo.length; k++) if (lo[k] === null) lo[k] = k ? lo[k - 1] : lo.find((v) => v !== null) ?? 0;
          for (let a = i; a <= e;) { let b = a; while (b < e && lo[b + 1 - i] === lo[a - i]) b++; const low = !!lo[a - i] && b - a >= 1, codes = []; for (let k = a; k <= b; k++) codes.push(get(l, k)); if (codes.some(WALL)) runs.push({ dir, line: l, a, b, codes, low, cutA: a > i || get(l, a - 1) === 'K', cutB: b < e || get(l, b + 1) === 'K' }); a = b + 1; }
        }
        i = e + 1;
      }
    };
    scan('h', m.H, m.W, (l, i) => at(i, l));
    scan('v', m.W, m.H, (l, i) => at(l, i));
    for (const r of runs) {
      const side = (d) => { let n = 0, t = 0; for (let k = r.a; k <= r.b; k++) { const c = r.dir === 'h' ? at(k, r.line + d) : at(r.line + d, k); if (INSIDE(c)) n++; if (c !== '#' && !WALL(c) && c !== 'K') t++; } return !r.low && t > 0 && n / t > 0.5; };
      r.neg = side(-1); r.pos = side(1);          // 兩側是不是室內
      r.cross = (k) => (r.dir === 'h' ? [at(k, r.line - 1), at(k, r.line + 1)] : [at(r.line - 1, k), at(r.line + 1, k)]);
    }
    return runs;
  }
  const CAP = '#7c8791', FRAME = '#8fa3ad';

  function buildWall(r, m, group, glassMat, wallMat, base, sc) {
    const h = r.dir === 'h', top = [], glass = [], y0 = Math.min(0, FL - 0.25), lineC = (r.line + 0.5);
    // 牆分內外兩層，各自上色：室內下半截淺綠、上半截白；室外下半截磚紅、上半截米黃
    const slab = (list, u0, u1, lo, hi, neg, pos) => {
      if (u1 - u0 < 1e-4 || hi - lo < 1e-4) return;
      const c = (u0 + u1) / 2, len = (u1 - u0) * C, y = (lo + hi) / 2;
      [[-1, neg], [1, pos]].forEach(([s, col]) => {
        const off = (s * TH) / 4;
        list.push(h ? part(box(len, hi - lo, TH / 2), col, X(c), y, Z(lineC) + off) : part(box(TH / 2, hi - lo, len), col, X(lineC) + off, y, Z(c)));
      });
    };
    const col = (isIn, lo) => (isIn ? (lo ? P.inLo : P.inHi) : (lo ? P.outLo : P.outHi));
    const nl = col(r.neg, 1), pl = col(r.pos, 1), nh = col(r.neg, 0), ph = col(r.pos, 0);
    const bar = (list, u0, u1, lo, hi, t, c) => { const cu = (u0 + u1) / 2, len = (u1 - u0) * C; list.push(h ? part(box(len, hi - lo, t), c, X(cu), (lo + hi) / 2, Z(lineC)) : part(box(t, hi - lo, len), c, X(lineC), (lo + hi) / 2, Z(cu))); };
    // 實牆與開口
    const T2 = TH / 2 / C, butt = (k) => !h && r.cross(k).some((c) => WALL(c) || OPEN(c)), thru = (k) => h && r.cross(k).every((c) => WALL(c) || OPEN(c)), e0 = r.cutA ? r.a : r.a + 0.5 + (butt(r.a) || thru(r.a) ? T2 : -T2), e1 = r.cutB ? r.b + 1 : r.b + 0.5 + (butt(r.b) || thru(r.b) ? -T2 : T2), seg = [];
    for (let k = r.a; k <= r.b;) { const o = OPEN(r.codes[k - r.a]); let e = k; while (e < r.b && OPEN(r.codes[e + 1 - r.a]) === o && (!o || r.codes[e + 1 - r.a] === r.codes[k - r.a])) e++; seg.push({ o, code: r.codes[k - r.a], u0: k === r.a && !o ? e0 : k, u1: e === r.b && !o ? e1 : e + 1, k0: k, k1: e }); k = e + 1; }
    const lowTop = FL + HB, hiTop = FL + HT, face = h ? (r.neg ? 's' : 'n') : r.neg ? 'e' : 'w', exterior = r.neg !== r.pos && !(sc.noWin || '').includes(face);
    const corridorWall = h && m.corridor && Math.abs(m.corridor.y - r.line) < 5 && r.neg && r.pos;
    if (r.low) { // 圍牆：矮牆，開口就空著
      for (const s of seg) if (!s.o) { slab(base, s.u0, s.u1, 0, 1.02, P.outLo, P.outLo); bar(base, s.u0, s.u1, 1.02, 1.08, TH + 0.04, CAP); }
      return null;
    }
    for (const s of seg) {
      if (!s.o) {
        slab(base, s.u0, s.u1, y0, lowTop - 0.03, nl, pl);
        bar(base, s.u0, s.u1, lowTop - 0.03, lowTop, TH + 0.02, CAP);
        // 窗：室外牆和走廊牆；避開與隔間牆相接的地方
        const wins = [];
        if (exterior || corridorWall) {
          let a = null; const cuts = [];
          for (let k = s.k0; k <= s.k1; k++) { const solid = r.cross(k).some((c) => WALL(c) || OPEN(c)); if (!solid && a === null) a = k; if ((solid || k === s.k1) && a !== null) { cuts.push([a, solid ? k : k + 1]); a = null; } }
          cuts.forEach(([a0, a1]) => {
            const L = (a1 - a0) * C; if (L < 1.2) return;
            const wc = r.cross(Math.floor((a0 + a1) / 2)).includes('T'), n = Math.max(1, Math.floor(L / 2.1)), step = (a1 - a0) / n, w = Math.min(1.62 / C, step - 0.7);
            for (let i = 0; i < n; i++) { const c = a0 + step * (i + 0.5); wins.push([c - w / 2, c + w / 2, wc ? FL + 1.8 : lowTop + 0.02, wc ? FL + 2.3 : FL + 2.4]); }
          });
        }
        let u = s.u0;
        wins.forEach(([w0, w1, lo, hi]) => {
          slab(top, u, w0, lowTop, hiTop - 0.05, nh, ph); slab(top, w0, w1, lowTop, lo, nh, ph); slab(top, w0, w1, hi, hiTop - 0.05, nh, ph); u = w1;
          bar(top, w0, w1, lo, lo + 0.05, TH + 0.08, FRAME); bar(top, w0, w1, hi - 0.05, hi, TH + 0.03, FRAME);
          const mid = (w0 + w1) / 2, f = 0.05 / C;
          [[w0, w0 + f], [mid - f / 2, mid + f / 2], [w1 - f, w1]].forEach(([p, q]) => bar(top, p, q, lo, hi, 0.1, FRAME));
          const gw = (w1 - w0) * C, g = new T.PlaneGeometry(gw, hi - lo); if (!h) g.rotateY(Math.PI / 2);
          g.translate(h ? X(mid) : X(lineC), (lo + hi) / 2, h ? Z(lineC) : Z(mid)); glass.push(part(g, '#bfe3f2'));
        });
        slab(top, u, s.u1, lowTop, hiTop - 0.05, nh, ph);
      } else {
        const door = s.code === 'D' || s.code === 'B', hd = Math.min(hiTop - 0.14, door ? FL + 2.1 : FL + 2.45), p = 0.07 / C;
        // 門檻下的基礎、門框、門楣
        slab(base, s.u0, s.u1, y0, FL - 0.012, col(r.neg, 1), col(r.pos, 1));
        [[s.u0, s.u0 + p], [s.u1 - p, s.u1]].forEach(([a, b]) => { bar(base, a, b, FL, lowTop, TH + 0.06, FRAME); bar(top, a, b, lowTop, hd, TH + 0.06, FRAME); });
        bar(top, s.u0, s.u1, hd - 0.07, hd, TH + 0.06, FRAME); slab(top, s.u0, s.u1, hd, hiTop - 0.05, nh, ph);
        if (door) {  // 拉門：打開後靠在旁邊的牆上
          const w = s.u1 - s.u0, d = r.pos ? 1 : -1, off = d * (TH / 2 + 0.035), room = (k, q) => { let n = 0; while (WALL(r.codes[k + q * n - r.a] || '')) n++; return n; }, lw = w > 3.5 ? w / 2 : w;
          // 旁邊的牆夠長才放得下拉門；大門開很寬就左右各一扇
          const spots = w > 3.5 ? [[s.u0 - lw + p, s.u0], [s.u1, s.u1 + lw - p]] : room(s.k0 - 1, -1) >= w - 0.5 ? [[s.u0 - w + p, s.u0]] : room(s.k1 + 1, 1) >= w - 0.5 ? [[s.u1, s.u1 + w - p]] : [];
          for (const [a, b] of spots) {
          const leaf = (list, lo, hi, c) => list.push(h ? part(box((b - a) * C, hi - lo, 0.04), c, X((a + b) / 2), (lo + hi) / 2, Z(lineC) + off) : part(box(0.04, hi - lo, (b - a) * C), c, X(lineC) + off, (lo + hi) / 2, Z((a + b) / 2)));
          leaf(base, FL + 0.02, lowTop - 0.002, P.wood); leaf(top, lowTop, hd - 0.05, P.wood);
          const win = (b - a) * C * 0.6, gy = (lowTop + hd) / 2 + 0.1, gg = box(h ? win : 0.05, 0.62, h ? 0.05 : win);
          top.push(part(gg, '#cfe9f2', h ? X((a + b) / 2) : X(lineC) + off, gy, h ? Z(lineC) + off : Z((a + b) / 2)));
          }
        }
      }
      bar(top, s.u0, s.u1, hiTop - 0.05, hiTop, TH + 0.02, '#cfd6da');
    }
    // 上半截獨立一組：擋住視線時整片降下去（像模擬市民的矮牆）
    const tg = new T.Group(); tg.position.y = lowTop;
    if (top.length) { const g = merge(top); g.translate(0, -lowTop, 0); const tm = new T.Mesh(g, wallMat); tm.receiveShadow = true; tg.add(tm); }
    if (glass.length) { const g = merge(glass); g.translate(0, -lowTop, 0); tg.add(new T.Mesh(g, glassMat)); }
    group.add(tg);
    const cu = (r.a + r.b + 1) / 2;
    return { ...r, top: tg, k: 1, cx: h ? X(cu) : X(lineC), cz: h ? Z(lineC) : Z(cu), half: ((r.b - r.a + 1) * C) / 2 };
  }

  // 厚牆（自訂場地、描圖描出來的）：一塊一塊的實心牆，上半截一樣會讓開視線
  function buildBlock(q, m, group, wallMat, base) {
    const at = at0(m), h = q.w >= q.h, n = h ? q.w : q.h, side = (d) => { let i = 0, t = 0; for (let k = 0; k < n; k++) { const c = h ? at(q.x + k, d < 0 ? q.y - 1 : q.y + q.h) : at(d < 0 ? q.x - 1 : q.x + q.w, q.y + k); if (c === 'K' || WALL(c)) continue; t++; if (INSIDE(c) || OPEN(c)) i++; } return t > 0 && i / t > 0.4; };
    const neg = side(-1), pos = side(1), W = q.w * C, D = q.h * C, cx = X(q.x + q.w / 2), cz = Z(q.y + q.h / 2), lowTop = FL + HB, hiTop = FL + HT, top = [];
    const two = (l, lo, hi, a, b) => [[-1, a], [1, b]].forEach(([s, c]) => l.push(h ? part(box(W, hi - lo, D / 2), c, cx, (lo + hi) / 2, cz + (s * D) / 4) : part(box(W / 2, hi - lo, D), c, cx + (s * W) / 4, (lo + hi) / 2, cz)));
    const col = (i, lo) => (i ? (lo ? P.inLo : P.inHi) : lo ? P.outLo : P.outHi);
    two(base, Math.min(0, FL - 0.25), lowTop - 0.03, col(neg, 1), col(pos, 1)); base.push(part(box(W + 0.02, 0.03, D + 0.02), CAP, cx, lowTop - 0.015, cz)); if (!neg && !pos) return null;
    two(top, lowTop, hiTop - 0.05, col(neg, 0), col(pos, 0)); top.push(part(box(W + 0.02, 0.05, D + 0.02), '#cfd6da', cx, hiTop - 0.025, cz));
    const tg = new T.Group(), g = merge(top); tg.position.y = lowTop; g.translate(0, -lowTop, 0); const me = new T.Mesh(g, wallMat); me.receiveShadow = true; tg.add(me); group.add(tg);
    return { dir: h ? 'h' : 'v', line: h ? q.y : q.x, a: h ? q.x : q.y, b: (h ? q.x : q.y) + n - 1, neg, pos, top: tg, k: 1, cx, cz, half: (n * C) / 2 };
  }

  // ---- 地面貼圖 ----
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function grassTile() {
    const S = 512, c = canvasOf(S, S), x = c.getContext('2d'), r = mulberry32(5); x.fillStyle = '#8fab74'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { const px = r() * S, py = r() * S, l = 3 + r() * 7; x.strokeStyle = ['rgba(104,136,80,.45)', 'rgba(168,188,132,.4)', 'rgba(124,154,96,.5)'][(r() * 3) | 0]; x.lineWidth = 1 + r() * 1.4; for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (px + ox < -9 || px + ox > S + 9 || py + oy < -9 || py + oy > S + 9) continue; x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + (r() - 0.5) * 0.01 + 2, py + oy - l); x.stroke(); } }
    return c;
  }
  function paveTile() {
    const S = 512, c = canvasOf(S, S), x = c.getContext('2d'), r = mulberry32(9); x.fillStyle = '#c9c5ba'; x.fillRect(0, 0, S, S);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const a = i * 128 + (j % 2) * 64, t = r(); for (const o of [0, -S]) { x.fillStyle = t < 0.5 ? `rgba(255,250,238,${0.05 + t * 0.2})` : `rgba(120,110,92,${(t - 0.5) * 0.16})`; x.fillRect(a + o + 1, j * 64 + 1, 126, 62); x.strokeStyle = 'rgba(112,104,90,.34)'; x.lineWidth = 2; x.strokeRect(a + o, j * 64, 128, 64); } }
    return c;
  }
  const TILE = {}, groundTile = (sc) => { const k = sc.ground === 'pave' ? 'pave' : 'grass'; return TILE[k] || (TILE[k] = k === 'pave' ? paveTile() : grassTile()); };
  function paintStatic(m, sc) {
    const c = canvasOf(m.W * PX, m.H * PX), x = c.getContext('2d'), g = G0, r = mulberry32(12);
    const pat = x.createPattern(groundTile(sc), 'repeat'), k = (4 / C) * PX / 512; pat.setTransform(new DOMMatrix().scale(k)); x.fillStyle = pat; x.fillRect(0, 0, c.width, c.height);
    const rect = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a * PX, b * PX, w * PX, h * PX); };
    const pave = (a, b, w, h) => { rect(a, b, w, h, '#cfcabd'); x.strokeStyle = 'rgba(120,112,98,.28)'; x.lineWidth = 2; for (let v = b; v < b + h; v += 1) for (let u = a + (v % 2 ? 1 : 0); u < a + w; u += 2) { x.strokeRect(u * PX, v * PX, Math.min(2, a + w - u) * PX, PX); if (r() < 0.25) rect(u + 0.03, v + 0.03, Math.min(2, a + w - u) - 0.06, 0.94, `rgba(${r() < 0.5 ? '255,250,238' : '150,140,122'},.18)`); } };
    // 建築外圍一圈混凝土散水
    const bx = bounds(m); if (!sc.pit && !bx.none) { rect(bx.x0 - 2, bx.y0 - 2, bx.x1 - bx.x0 + 4, bx.y1 - bx.y0 + 4, '#c4c1b6');
    x.strokeStyle = 'rgba(90,86,76,.3)'; x.lineWidth = 3; x.strokeRect((bx.x0 - 2) * PX, (bx.y0 - 2) * PX, (bx.x1 - bx.x0 + 4) * PX, (bx.y1 - bx.y0 + 4) * PX); }
    (sc.paved || []).forEach((p) => pave(...p));
    for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) if (i >= m.vx && j >= m.vy) { if (g[j][i] === 'R') rect(i, j, 1.02, 1.02, '#70777d'); else if (g[j][i] === 'O') rect(i, j, 1.02, 1.02, '#6f7f4e'); }
    // 室內：磨石子地磚；走廊、廁所不同色
    const room = (i, j) => m.rooms.find((q) => i >= q.x && j >= q.y && i < q.x + q.w && j < q.y + q.h);
    for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) {
      if (i < m.vx || j < m.vy) continue; const ch = g[j][i]; if (!bld(ch)) continue;
      const rm = room(i, j), wc = ch === 'T' || (rm && rm.name === '廁所'), alt = ((i >> 1) + (j >> 1)) % 2;
      rect(i, j, 1.02, 1.02, ch === 'E' ? '#aeb9c0' : wc ? (((i + j) % 2) ? '#cfe2e8' : '#dcebef') : rm ? P.floor[alt ? 0 : 1] : P.hall[alt ? 0 : 1]);
      if (!wc && ch !== 'E' && P.style === 'terrazzo') for (let n = 0; n < 9; n++) rect(i + r() * 0.96, j + r() * 0.96, 0.03 + r() * 0.03, 0.03 + r() * 0.02, ['rgba(120,105,85,.35)', 'rgba(255,255,255,.7)', 'rgba(160,120,95,.35)'][(r() * 3) | 0]);
    }
    if (P.style === 'wood') for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) { // 木地板：一條一條的長板，接縫錯開
      if (!INSIDE(g[j][i]) || g[j][i] === 'T' || !room(i, j)) continue; for (const e of [0, 0.5]) { const id = j * 2 + (e ? 1 : 0), off = (id * 5) % 9, pl = Math.floor((i + off) / 9), t = mulberry32(id * 97 + pl * 13)(); rect(i, j + e, 1.02, 0.5, t < 0.5 ? `rgba(255,236,200,${0.05 + t * 0.3})` : `rgba(116,72,34,${(t - 0.5) * 0.32})`); rect(i, j + e, 1.02, 0.03, 'rgba(92,58,30,.4)'); if ((i + off) % 9 === 0) rect(i, j + e, 0.04, 0.5, 'rgba(92,58,30,.45)'); }
    }
    if (P.style === 'garage') { // 停車格線、行車箭頭、油漬
      for (let n = 0; n < 60; n++) { const u = bx.x0 + 2 + r() * (bx.x1 - bx.x0 - 4), v = bx.y0 + 2 + r() * (bx.y1 - bx.y0 - 4), q = (0.5 + r() * 1.4) * PX, gr = x.createRadialGradient(u * PX, v * PX, 0, u * PX, v * PX, q); gr.addColorStop(0, `rgba(60,62,60,${0.05 + r() * 0.1})`); gr.addColorStop(1, 'rgba(60,62,60,0)'); x.fillStyle = gr; x.fillRect(u * PX - q, v * PX - q, q * 2, q * 2); }
      const w = 'rgba(255,255,255,.62)'; for (let u = bx.x0 + 3; u <= bx.x1 - 3; u += 5) { if (G0[bx.y0 + 3][Math.floor(u)] !== 'T') rect(u, bx.y0 + 1, 0.18, 7, w); rect(u, bx.y1 - 8, 0.18, 7, w); }
      for (const u of [bx.x0 + 12, bx.x0 + 28]) { const v = (bx.y0 + bx.y1) / 2; rect(u - 1.6, v - 0.12, 2.4, 0.24, w); x.fillStyle = w; x.beginPath(); x.moveTo((u - 2.6) * PX, v * PX); x.lineTo((u - 1.5) * PX, (v - 0.6) * PX); x.lineTo((u - 1.5) * PX, (v + 0.6) * PX); x.fill(); }
    }
    if (P.style === 'terrazzo') { x.strokeStyle = 'rgba(120,108,88,.22)'; x.lineWidth = 1.5; x.beginPath();
    for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) if (i >= m.vx && j >= m.vy && INSIDE(g[j][i])) { if (i % 2 === 0) { x.moveTo(i * PX, j * PX); x.lineTo(i * PX, (j + 1) * PX); } if (j % 2 === 0) { x.moveTo(i * PX, j * PX); x.lineTo((i + 1) * PX, j * PX); } }
    x.stroke(); }
    // 牆腳陰影：讓牆看起來真的站在地上
    x.save(); x.shadowColor = 'rgba(58,48,34,.62)'; x.fillStyle = '#6d6455';
    for (const b of [PX * 0.9, PX * 0.35]) { x.shadowBlur = b; for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W;) { if (i < m.vx || j < m.vy || !WALL(g[j][i])) { i++; continue; } let e = i; while (e < m.W && WALL(g[j][e])) e++; x.fillRect((i + 0.3) * PX, (j + 0.3) * PX, (e - i - 0.6) * PX, 0.4 * PX); i = e; } }
    for (let i = 0; i < m.W; i++) for (let j = 0; j < m.H;) { if (i < m.vx || j < m.vy || !WALL(g[j][i])) { j++; continue; } let e = j; while (e < m.H && WALL(g[e][i])) e++; if (e - j > 1) x.fillRect((i + 0.3) * PX, (j + 0.3) * PX, 0.4 * PX, (e - j - 0.6) * PX); j = e; }
    x.restore();
    return c;
  }
  // 建築範圍；整張都是空地（要搭帳篷）的自訂場地就用抵達點以外的整片場地
  function bounds(m) { const b = { x0: 1e9, y0: 1e9, x1: 0, y1: 0 }, g = V3.maps.grid(m).g; for (let j = Math.max(0, m.vy); j < m.H; j++) for (let i = Math.max(0, m.vx); i < m.W; i++) if (!OUT(g[j][i])) { b.x0 = Math.min(b.x0, i); b.y0 = Math.min(b.y0, j); b.x1 = Math.max(b.x1, i + 1); b.y1 = Math.max(b.y1, j + 1); } return b.x1 ? b : { x0: 4, y0: 4, x1: m.W - 4, y1: m.H - 4, none: true }; }

  // 分區地墊、走道、封鎖線、延長線：畫在地板上
  function paintLayout(x, m) {
    const s = PX; x.save(); x.scale(s, s);
    const pathOf = (cells) => new Path2D(outlinePath(cells, m.W)), grp = zoneGroups(), seen = new Set();
    // 帳篷地布
    tents().forEach((t) => { const G = tentGeom(t); x.fillStyle = '#b9b49d'; G.ring.forEach(([a, b]) => x.fillRect(a, b, 1.02, 1.02)); x.fillStyle = '#c3cbd0'; G.inner.forEach(([a, b]) => x.fillRect(a, b, 1.02, 1.02)); x.strokeStyle = 'rgba(80,95,105,.22)'; x.lineWidth = 0.05; x.beginPath(); G.inner.forEach(([a, b]) => { if ((a - t.x) % 3 === 0) { x.moveTo(a, b); x.lineTo(a, b + 1); } if ((b - t.y) % 3 === 0) { x.moveTo(a, b); x.lineTo(a + 1, b); } }); x.stroke(); });
    // 走道
    walks().forEach((t) => { x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(t.x, t.y, t.w, t.h); });
    walks().forEach((t) => { const h = t.w >= t.h; x.strokeStyle = '#8a99a8'; x.lineWidth = 0.09; x.setLineDash([0.6, 0.45]); x.beginPath(); if (h) { x.moveTo(t.x + 0.4, t.y + t.h / 2); x.lineTo(t.x + t.w - 0.4, t.y + t.h / 2); } else { x.moveTo(t.x + t.w / 2, t.y + 0.4); x.lineTo(t.x + t.w / 2, t.y + t.h - 0.4); } x.stroke(); x.setLineDash([]); });
    zones().forEach((z) => {
      const G = grp.get(z.id); if (seen.has(G.lead.id)) return; seen.add(G.lead.id);
      const f = G.lead.funcs[0], col = new T.Color(FUNCS[f].color), hex = `#${col.clone().lerp(new T.Color('#ffffff'), 0.22).getHexString()}`;
      const cells = new Set(); G.m.forEach((q) => zoneCells(q).forEach(([a, b]) => cells.add(b * m.W + a)));
      x.save(); x.shadowColor = 'rgba(40,34,24,.55)'; x.shadowBlur = s * 0.28; x.shadowOffsetY = s * 0.06; x.fillStyle = hex; G.m.forEach((q) => x.fillRect(q.x + 0.06, q.y + 0.06, q.w - 0.12, q.h - 0.12)); x.restore();
      x.fillStyle = hex; G.m.forEach((q) => x.fillRect(q.x, q.y, q.w, q.h));
      // 帆布摺痕
      x.save(); x.beginPath(); G.m.forEach((q) => x.rect(q.x, q.y, q.w, q.h)); x.clip();
      const x0 = Math.min(...G.m.map((q) => q.x)), x1 = Math.max(...G.m.map((q) => q.x + q.w)), y0 = Math.min(...G.m.map((q) => q.y)), y1 = Math.max(...G.m.map((q) => q.y + q.h));
      for (let u = Math.ceil(x0 / 4) * 4; u < x1; u += 4) { x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(u, y0, 0.09, y1 - y0); x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(u + 0.09, y0, 0.09, y1 - y0); }
      for (let v = Math.ceil(y0 / 4) * 4; v < y1; v += 4) { x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(x0, v, x1 - x0, 0.09); x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(x0, v + 0.09, x1 - x0, 0.09); }
      if (f === 'amb') { x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 0.3; for (let d = x0 - (y1 - y0); d < x1; d += 1.8) { x.beginPath(); x.moveTo(d, y1); x.lineTo(d + (y1 - y0), y0); x.stroke(); } }
      x.lineWidth = 0.42; x.strokeStyle = 'rgba(255,255,255,.95)'; x.stroke(pathOf(cells)); x.restore();
      x.lineWidth = 0.05; x.strokeStyle = 'rgba(60,50,40,.35)'; x.stroke(pathOf(cells));
      if (G.lead.funcs.length > 1) G.lead.funcs.forEach((q, i, a) => { const w = (G.lead.w - 1) / a.length; x.fillStyle = FUNCS[q].color; x.fillRect(G.lead.x + 0.5 + i * w, G.lead.y + 0.4, w, 0.35); });
    });
    fcords().forEach((c) => { if (c.length < 2) return; x.lineJoin = x.lineCap = 'round'; for (const [w, col, dy] of [[0.2, 'rgba(40,30,20,.35)', 0.05], [0.13, '#f07d1a', 0]]) { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); c.forEach(([a, b], i) => (i ? x.lineTo(a + 0.5, b + 0.5 + dy) : x.moveTo(a + 0.5, b + 0.5 + dy))); x.stroke(); } const [tx, ty] = c[c.length - 1]; x.fillStyle = '#f07d1a'; x.fillRect(tx + 0.25, ty + 0.3, 0.5, 0.4); });
    x.restore();
  }

  // ---- 組裝 ----
  let W3 = null;
  function build(scene, maxAniso) {
    const m = map(), sc = of(m), group = new T.Group(), gd = V3.maps.grid(m); G0 = gd.g; FL = sc.fl ?? 0.3; HT = sc.ht ?? 3.0; P = PAL[sc.pal] || PAL.school; PX = Math.min(44, Math.floor((V3.small ? 2560 : 4096) / Math.max(m.W, m.H)));
    const b = bounds(m); O = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
    HW = m.W; HH = m.H; H = new Float32Array(HW * HH);
    const at = at0(m), vx = Math.max(0, m.vx), vy = Math.max(0, m.vy);
    for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) if (bld(at(i, j))) H[j * HW + i] = FL;
    const wallMat = mat({ roughness: 0.9 }), propMat = mat({ roughness: 0.62 }), glassMat = new T.MeshStandardMaterial({ color: '#cfeaf5', transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1, side: T.DoubleSide, depthWrite: false });
    const base = [], K = []; for (let j = vy; j < HH; j++) for (let i = vx; i < HW; i++) if (at(i, j) === 'K') K.push([i, j]);
    const walls = [...wallRuns(m).map((r) => buildWall(r, m, group, glassMat, wallMat, base, sc)), ...V3.maps.rects(K).map((q) => buildBlock(q, m, group, wallMat, base))].filter(Boolean);
    if (base.length) { const bm = new T.Mesh(merge(base), wallMat); bm.castShadow = bm.receiveShadow = true; group.add(bm); }
    // 挖開的剖面（地下空間）：地面在上，房間在下，四周露出土層
    const hole = sc.pit ? { x0: b.x0 + 0.3, x1: b.x1 + 10, y0: b.y0 - 10, y1: b.y1 + 10 } : null, wells = [];

    // 樓梯、坡道、後門台階：從開口往室外延伸，地面高度跟著漸變
    const outs = [], done = new Set();
    for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
      const c = at(i, j); if (!'SMB'.includes(c) || c === '#' || done.has(j * HW + i)) continue;
      const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([u, v]) => 'GR'.includes(at(i + u, j + v))); if (!d) continue;
      let n = 1; const [tu, tv] = d[0] ? [0, 1] : [1, 0]; while (at(i + tu * n, j + tv * n) === c) n++;
      for (let k = 0; k < n; k++) done.add((j + tv * k) * HW + i + tu * k);
      const L = sc.pit ? V3.maps.stairL(m) : c === 'M' ? 4 : 2;
      for (let k = 0; k < n; k++) for (let q = 1; q <= L; q++) { const x = i + tu * k + d[0] * q, y = j + tv * k + d[1] * q; if ('GR'.includes(at(x, y))) H[y * HW + x] = FL * (1 - (q - 0.5) / L); }
      // 局部座標：+z 朝外，寬 n 格
      const w = n * C, len = L * C, l = [];
      if (hole) { // 往下走的樓梯：兩側是擋土牆，地面上有欄杆
        const ns = Math.max(3, Math.round(-FL / 0.2)), dz = len / ns, y0 = FL - 0.25; for (let q = 0; q < ns; q++) { const y = FL * (1 - (q + 1) / ns) - 0.004; l.push(part(box(w, y - y0, dz), '#c3c5c0', 0, (y + y0) / 2, dz * (q + 0.5)), part(box(w, 0.014, 0.05), '#e6a419', 0, y + 0.002, dz * q + 0.03)); }
        for (const sx of [-1, 1]) { l.push(part(box(0.1, -y0 + 0.08, len + 0.2), '#a9acab', sx * (w / 2 + 0.05), (y0 + 0.08) / 2, len / 2 - 0.1)); for (let q = 0.1; q <= len - 0.1; q += (len - 0.3) / 3) l.push(part(cyl(0.022, 0.92, 8), '#e6a419', sx * (w / 2 + 0.05), 0.52, q)); l.push(part(cyl(0.026, len - 0.1, 8), '#e6a419', sx * (w / 2 + 0.05), 0.98, len / 2 - 0.05, Math.PI / 2), part(cyl(0.018, len - 0.1, 8), '#e6a419', sx * (w / 2 + 0.05), 0.56, len / 2 - 0.05, Math.PI / 2)); }
        const e = d[0] ? { x0: d[0] < 0 ? i - L : i + 1, x1: d[0] < 0 ? i : i + 1 + L, y0: j, y1: j + n } : { x0: i, x1: i + n, y0: d[1] < 0 ? j - L : j + 1, y1: d[1] < 0 ? j : j + 1 + L }; wells.push({ ...e, d });
      } else if (c === 'M') {
        const s = new T.Shape([new T.Vector2(0, 0), new T.Vector2(len, 0), new T.Vector2(0, FL)]), e = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); e.rotateY(-Math.PI / 2); e.translate(w / 2, 0, 0);
        l.push(part(e, '#c9b48a'));
        for (const sx of [-w / 2 - 0.03, w / 2 + 0.03]) { for (const zz of [0.12, len - 0.15]) l.push(part(cyl(0.022, 0.95, 8), '#e6a419', sx, FL * (1 - zz / len) + 0.45, zz)); const a = Math.atan2(FL, len); l.push(part(cyl(0.024, Math.hypot(len, FL) - 0.2, 8), '#e6a419', sx, FL / 2 + 0.93, len / 2, Math.PI / 2 + a)); }
        for (let q = 0.25; q < len - 0.1; q += 0.25) l.push(part(box(w - 0.1, 0.012, 0.03), '#a08a62', 0, FL * (1 - q / len) + 0.004, q, Math.atan2(FL, len)));
      } else {
        const ns = c === 'S' ? 3 : 2; for (let q = 0; q < ns; q++) { const hh = FL * (1 - q / ns), dz = len / ns; l.push(part(box(w, hh, dz), '#bdb7a8', 0, hh / 2, dz * (q + 0.5)), part(box(w, 0.012, 0.05), '#e6a419', 0, hh + 0.004, dz * (q + 1) - 0.035)); }
      }
      const mesh = new T.Mesh(merge(l), wallMat); mesh.castShadow = mesh.receiveShadow = true;
      const cx = i + 0.5 + (tu * (n - 1)) / 2 + d[0] * (0.5 - TH / C / 2 + TH / C / 2), cy = j + 0.5 + (tv * (n - 1)) / 2 + d[1] * 0.5;
      mesh.position.set(X(cx), 0, Z(cy)); mesh.rotation.y = Math.atan2(d[0], d[1]); group.add(mesh); outs.push(c);
    }
    // 自訂場地裡畫成一整片的樓梯、坡道
    for (const q of gd.slopes) {
      const [dx, dy] = q.d, n = dx ? q.w : q.h, w = (dx ? q.h : q.w) * C, len = n * C, up = q.from === 'up', rise = up ? (q.ramp ? 0.3 : Math.min(1.6, n * 0.2)) : 0, l = [], ht = (t) => (up ? FL + rise * t : q.from === 'in' ? FL * (1 - t) : 0);
      for (let v = 0; v < q.h; v++) for (let u = 0; u < q.w; u++) { const k = dx ? (dx > 0 ? u : q.w - 1 - u) : dy > 0 ? v : q.h - 1 - v; H[(q.y + v) * HW + q.x + u] = ht((k + 0.5) / n); }
      if (q.from === 'flat') l.push(part(box(w, 0.03, len), q.ramp ? '#c9b48a' : '#bdb7a8', 0, 0.02, len / 2)); else { const ns = q.ramp ? Math.max(8, n * 2) : Math.max(2, Math.round((up ? rise : FL) / 0.17)), dz = len / ns, y0 = up ? FL - 0.01 : 0; for (let k = 0; k < ns; k++) { const y = Math.max(y0 + 0.012, ht(up && !q.ramp ? (k + 1) / ns : q.ramp ? (k + 0.5) / ns : k / ns)); l.push(part(box(w, y - y0, dz + 0.002), q.ramp ? '#c9b48a' : '#c6c1b4', 0, (y + y0) / 2, dz * (k + 0.5))); if (!q.ramp) l.push(part(box(w, 0.012, 0.05), '#e6a419', 0, y + 0.004, up ? dz * k + 0.03 : dz * (k + 1) - 0.03)); } }
      if (q.from !== 'flat' && w > 0.9) for (const sx of [-1, 1]) { const a = Math.atan2(ht(1) - ht(0), len); l.push(part(cyl(0.022, Math.hypot(len, ht(1) - ht(0)), 8), '#e6a419', sx * (w / 2 - 0.04), (ht(0) + ht(1)) / 2 + 0.92, len / 2, Math.PI / 2 - a)); for (const t of [0.04, 0.96]) l.push(part(cyl(0.02, 0.92, 8), '#e6a419', sx * (w / 2 - 0.04), ht(t) + 0.46, len * t)); }
      const me = new T.Mesh(merge(l), wallMat); me.castShadow = me.receiveShadow = true; me.position.set(X(q.x + q.w / 2) - (dx * len) / 2, 0, Z(q.y + q.h / 2) - (dy * len) / 2); me.rotation.y = Math.atan2(dx, dy); group.add(me);
    }

    // 地面、地板共用一張貼圖
    const st = paintStatic(m, sc), cv = canvasOf(st.width, st.height), ctx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = maxAniso;
    const quad = (filter, y) => { const p = [], uv = [], nr = []; for (let j = vy; j < HH; j++) for (let i = vx; i < HW;) { if (!filter(at(i, j), i, j)) { i++; continue; } let e = i; while (e < HW && filter(at(e, j), e, j)) e++; const a = [i, j], q = [e, j + 1]; for (const [u, v] of [[a[0], a[1]], [a[0], q[1]], [q[0], q[1]], [a[0], a[1]], [q[0], q[1]], [q[0], a[1]]]) { p.push(X(u), y, Z(v)); uv.push(u / HW, 1 - v / HH); nr.push(0, 1, 0); } i = e; } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(nr, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return G; };
    const groundM = new T.MeshStandardMaterial({ map: tex, roughness: 0.95 }), floorM = new T.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const gnd = new T.Mesh(quad((c, i, j) => OUT(c) && !(hole && i >= b.x0) && !wells.some((w) => i >= w.x0 && i < w.x1 && j >= w.y0 && j < w.y1), 0.012), groundM), flo = new T.Mesh(quad(bld, FL), floorM); gnd.receiveShadow = flo.receiveShadow = true; group.add(gnd, flo);

    const pl = []; for (let j = vy; j < HH; j++) for (let i = vx; i < HW;) { if (!bld(at(i, j))) { i++; continue; } let e = i; while (e < HW && bld(at(e, j))) e++; const y0 = Math.min(0, FL - 0.25), y1 = FL - 0.006; pl.push(part(box((e - i) * C, y1 - y0, C), '#aaa495', X((i + e) / 2), (y0 + y1) / 2, Z(j + 0.5))); i = e; }
    if (pl.length) { const pm = new T.Mesh(merge(pl), wallMat); pm.receiveShadow = true; group.add(pm); }

    // 地圖外圍：草地、操場跑道、道路、樹。scenic 是鏡頭繞到後面時要隱藏的東西
    const scenic = [], hideBy = (me, nx, nz, x, z, sink) => { scenic.push({ me, nx, nz, x, z, sink, k: 1, s: me.scale.x }); };
    const gt = new T.CanvasTexture(groundTile(sc)); gt.colorSpace = T.SRGBColorSpace; gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.anisotropy = maxAniso;
    let big; if (hole) { // 地面挖一個洞，連同樓梯口
      const v2 = (x, y) => new T.Vector2(X(x), -Z(y)), sh = new T.Shape([v2(-200, -200), v2(260, -200), v2(260, 260), v2(-200, 260)]), pts = [[hole.x0, hole.y0], [hole.x1, hole.y0], [hole.x1, hole.y1], [hole.x0, hole.y1]]; wells.filter((w) => w.d[0] < 0).sort((p, q) => q.y1 - p.y1).forEach((w) => pts.push([hole.x0, w.y1], [w.x0, w.y1], [w.x0, w.y0], [hole.x0, w.y0])); sh.holes.push(new T.Path(pts.map(([x, y]) => v2(x, y)))); big = new T.ShapeGeometry(sh);
      const cl = [], y0 = FL - 0.25, lay = [[0, -0.28, '#6f6243'], [-0.28, -1.15, '#a68a60'], [-1.15, y0, '#8b7150']], cliff = (x0, z0, x1, z1) => lay.forEach(([a, c, col]) => cl.push(part(box(Math.max(0.05, (x1 - x0) * C), a - c, Math.max(0.05, (z1 - z0) * C)), col, X((x0 + x1) / 2), (a + c) / 2, Z((z0 + z1) / 2))));
      cliff(hole.x0, hole.y0, hole.x1, hole.y0); cliff(hole.x0, hole.y1, hole.x1, hole.y1); cliff(hole.x1, hole.y0, hole.x1, hole.y1); let y = hole.y0; wells.slice().sort((p, q) => p.y0 - q.y0).forEach((w) => { cliff(hole.x0, y, hole.x0, w.y0); y = w.y1; }); cliff(hole.x0, y, hole.x0, hole.y1);
      // 牆頂和人行道之間補一條水泥收邊
      { let v = b.y0; const curb = (v0, v1) => { if (v1 > v0) cl.push(part(box(0.34 * C, 0.3, (v1 - v0) * C), '#b9bcb8', X(b.x0 + 0.17), -0.12, Z((v0 + v1) / 2))); }; wells.slice().sort((p, q) => p.y0 - q.y0).forEach((w) => { curb(v, w.y0); v = w.y1; }); curb(v, b.y1); }
      const cm = new T.Mesh(merge(cl), wallMat); cm.receiveShadow = true; group.add(cm); const pit = new T.PlaneGeometry((hole.x1 - hole.x0) * C, (hole.y1 - hole.y0) * C); pit.rotateX(-Math.PI / 2); const pq = new T.Mesh(pit, new T.MeshStandardMaterial({ color: '#97805a', roughness: 1 })); pq.position.set(X((hole.x0 + hole.x1) / 2), y0, Z((hole.y0 + hole.y1) / 2)); pq.receiveShadow = true; group.add(pq);
    } else big = new T.PlaneGeometry(240, 240);
    big.rotateX(-Math.PI / 2); { const p = big.attributes.position, uv = big.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) / C + O[0]) / 8, -(p.getZ(i) / C + O[1]) / 8 + 1); }
    const bg = new T.Mesh(big, new T.MeshStandardMaterial({ map: gt, roughness: 1 })); bg.receiveShadow = true; group.add(bg);
    const flat = (geo, col, y) => { geo.rotateX(-Math.PI / 2); const q = new T.Mesh(geo, new T.MeshStandardMaterial({ color: col, roughness: 0.95 })); q.position.y = y; q.receiveShadow = true; group.add(q); return q; };
    if (sc.track) {
      const stad = (hw, R) => { const s = new T.Shape(); s.moveTo(-hw, -R); s.lineTo(hw, -R); s.absarc(hw, 0, R, -Math.PI / 2, Math.PI / 2); s.lineTo(-hw, R); s.absarc(-hw, 0, R, Math.PI / 2, Math.PI * 1.5); return s; }, cz = Z(m.H) + 1.6 + 20, cx = (sc.road ? X(sc.road.lo) : 40) - 1.8 - 42;
      const ring = (R1, R0) => { const s = stad(22, R1); s.holes.push(new T.Path(stad(22, R0).getPoints(40).reverse())); return new T.ShapeGeometry(s, 40); };
      { const q = flat(ring(20, 14.6), '#a85a45', 0.006); q.position.x = cx; q.position.z = cz; }
      for (let i = 0; i <= 4; i++) flat(ring(19.75 - i * 1.22, 19.69 - i * 1.22), '#f3e9e0', 0.012).position.set(cx, 0.012, cz);
    }
    if (sc.road) { // 馬路：直的橫的都用同一套，先在自己的座標畫好（x＝橫越馬路，+x 是對街）再轉到位
      const rd = sc.road, md = (rd.lo + rd.hi) / 2, far = md > (rd.v ? O[0] : O[1]) ? 1 : -1, rg = new T.Group(), W = (rd.hi - rd.lo) * C, add = (geo, col, y, x) => { geo.rotateX(-Math.PI / 2); const q = new T.Mesh(geo, new T.MeshStandardMaterial({ color: col, roughness: 0.95 })); q.position.set(x, y, 0); q.receiveShadow = true; rg.add(q); };
      add(new T.PlaneGeometry(W, 240), '#70777d', 0.008, 0); add(new T.PlaneGeometry(2.4, 240), '#cbc6ba', 0.02, W / 2 + 1.3);
      const dash = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.01, 2), new T.MeshStandardMaterial({ color: '#f2c641', roughness: 0.9 }), 50), mm = new T.Matrix4(); for (let i = 0; i < 50; i++) dash.setMatrixAt(i, mm.makeTranslation(0, 0.014, -100 + i * 4)); rg.add(dash);
      // 對街房子
      const r = mulberry32(3), hs = [], hx = W / 2 + 8.5; for (let i = 0; i < 12; i++) { const w = 7 + r() * 4, h = 6 + Math.floor(r() * 4) * 3, z = -58 + i * 11, cx = hx + 4; hs.push(part(box(9, h, w), ['#e2d5c3', '#d5dbd6', '#e6cfc0', '#d9d3e0', '#d2dde3'][i % 5], cx, h / 2, z), part(box(9.3, 0.35, w + 0.3), '#a59a8c', cx, h, z)); for (let y = 1.6; y < h - 1; y += 3) for (let k = -1; k <= 1; k++) hs.push(part(box(0.1, 1.3, 1.5), '#7f99a6', cx - 4.52, y + 0.5, z + k * w * 0.3)); }
      const hm = new T.Mesh(merge(hs), wallMat); hm.castShadow = rd.v ? far > 0 : far < 0; hm.receiveShadow = true; rg.add(hm); rg.rotation.y = rd.v ? (far > 0 ? 0 : Math.PI) : -far * Math.PI / 2; rg.position.set(rd.v ? X(md) : 0, 0, rd.v ? 0 : Z(md)); group.add(rg); hideBy(hm, rd.v ? far : 0, rd.v ? 0 : far, X(md) + far * 6, Z(md) + far * 6, true);
      sc.mid = md; sc.far = far;
    }
    // 緊鄰的別棟建築：不投影子，免得整個場地都在陰影裡
    (sc.near || []).forEach(([x, y, w, h, ht], i) => { const cx = x + w / 2, cy = y + h / 2, l = [part(box(w * C - 0.1, ht, h * C - 0.1), ['#cfc6b8', '#c3cacb', '#d6cbbd'][i % 3], X(cx), ht / 2, Z(cy)), part(box(w * C + 0.1, 0.25, h * C + 0.1), '#9d978c', X(cx), ht, Z(cy)), part(box(w * C - 0.5, 0.05, h * C - 0.5), '#b4b0a6', X(cx), ht + 0.13, Z(cy)), part(rbox(1.5, 0.9, 1.1, 0.04), '#a7b0b5', X(cx) + 1.2, ht + 0.55, Z(cy) - 1), part(cyl(0.7, 1.3, 16), '#c9d3d8', X(cx) - 1.8, ht + 0.8, Z(cy) + 1.4)];
      const me = new T.Mesh(merge(l), wallMat); me.receiveShadow = true; group.add(me); const e = [[b.x0 - (x + w), -1, 0, x + w, cy], [x - b.x1, 1, 0, x, cy], [b.y0 - (y + h), 0, -1, cx, y + h], [y - b.y1, 0, 1, cx, y]].sort((p, q) => q[0] - p[0])[0]; hideBy(me, e[1], e[2], X(e[3]), Z(e[4]), true); });
    (sc.trees || []).forEach(([a, bb], i) => { build.t = build.t || [1, 2, 3].map((s) => M.tree(s)); const t = new T.Mesh(build.t[i % 3], build.tm || (build.tm = mat({ roughness: 0.95 }))); const s = 0.95 + ((i * 37) % 10) / 22; t.scale.setScalar(s); t.position.set(X(a), 0, Z(bb)); t.rotation.y = i * 1.7; t.castShadow = t.receiveShadow = true; group.add(t);
      const ov = [[b.x0 - a, -1, 0], [a - b.x1, 1, 0], [b.y0 - bb, 0, -1], [bb - b.y1, 0, 1]].sort((p, q) => q[0] - p[0])[0]; hideBy(t, ov[1], ov[2], X(a), Z(bb)); });

    // 固定設施：黑板、水槽、插座、廁所隔間
    const fix = [], glow = [], put = (geo, x, y, z, ry) => { geo.rotateY(ry); geo.translate(x, y, z); fix.push(geo); };
    (sc.signs || []).forEach((q) => { // 門口招牌，立在牆頂，兩面都有字
      const w = walls.find((o) => o.dir === 'h' && o.line === q.y && q.x >= o.a && q.x <= o.b); if (!w) return; const cv = canvasOf(512, 104), x = cv.getContext('2d'); x.fillStyle = '#1f6f8b'; x.fillRect(0, 0, 512, 104); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 74px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; x.fillText(q.t.split('').join(' '), 256, 56);
      const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const sm = new T.MeshStandardMaterial({ map: t, roughness: 0.6 }); for (const f of [-1, 1]) { const me = new T.Mesh(new T.PlaneGeometry(2.6, 0.53), sm); me.position.set(X(q.x), HT - HB + 0.32, Z(q.y + 0.5) + f * 0.045); me.rotation.y = f < 0 ? Math.PI : 0; w.top.add(me); } const bk = new T.Mesh(merge([part(box(2.68, 0.6, 0.08), '#e8eef0', 0, 0, 0)]), wallMat); bk.castShadow = true; bk.position.set(X(q.x), HT - HB + 0.32, Z(q.y + 0.5)); w.top.add(bk);
    });
    if (sc.boards) m.rooms.filter((q) => q.name.startsWith('教室')).forEach((q) => {
      const w = walls.find((o) => o.dir === 'v' && o.line === q.x - 1), zc = Z(q.y + q.h / 2), xw = X(q.x - 0.5) + TH / 2, l = [part(rbox(0.05, 1.24, 4.0, 0.02), '#a87b4f', xw + 0.02, 0.75, zc), part(box(0.05, 1.12, 3.86), '#2f5d4c', xw + 0.028, 0.75, zc), part(rbox(0.1, 0.03, 3.6, 0.01), '#c9a071', xw + 0.06, 0.1, zc), part(box(0.02, 0.03, 0.09), '#ffffff', xw + 0.07, 0.13, zc - 0.5), part(box(0.02, 0.03, 0.09), '#f7d14b', xw + 0.07, 0.13, zc - 0.3)];
      if (w) { const me = new T.Mesh(merge(l), propMat); w.top.add(me); }
    });
    for (const key in m.feats) {
      const [i, j] = key.split(',').map(Number), d = [[0, -1], [-1, 0], [1, 0], [0, 1]].find(([u, v]) => WALL(at(i + u, j + v)) || at(i + u, j + v) === 'K') || [0, -1], ry = Math.atan2(-d[0], -d[1]);
      if (m.feats[key] === 'sink') put(M.sink(), X(i + 0.5) + d[0] * 0.13, FL, Z(j + 0.5) + d[1] * 0.13, ry);
      else { const wx = X(i + 0.5) + d[0] * (C - TH / 2 - 0.012), wz = Z(j + 0.5) + d[1] * (C - TH / 2 - 0.012); put(merge([part(rbox(0.2, 0.2, 0.024, 0.012), '#ffffff'), part(box(0.02, 0.07, 0.03), '#333d46', -0.035, 0, 0), part(box(0.02, 0.07, 0.03), '#333d46', 0.035, 0, 0)]), wx, FL + 0.38, wz, ry); const g2 = part(new T.RingGeometry(0.15, 0.19, 24), '#ffb300'); g2.rotateY(ry); g2.translate(wx - d[0] * 0.016, FL + 0.38, wz - d[1] * 0.016); glow.push(g2); }
    }
    const cellsOf = (c) => V3.maps.comps(G0, (q) => q === c).filter((q) => q.x1 >= vx && q.y1 >= vy);
    cellsOf('T').forEach((t) => { // 廁所：沿著有牆的那一側排一列隔間
      const cnt = (dx, dy) => { let n = 0; for (let k = 0; k < (dx ? t.h : t.w); k++) { const c = dx ? at(dx < 0 ? t.x0 - 1 : t.x1 + 1, t.y0 + k) : at(t.x0 + k, dy < 0 ? t.y0 - 1 : t.y1 + 1); if (WALL(c) || c === 'K') n++; } return n; };
      const v = t.h >= t.w, [a, c] = v ? [cnt(-1, 0), cnt(1, 0)] : [cnt(0, -1), cnt(0, 1)], s = c > a ? -1 : 1, L = v ? t.h : t.w, D = Math.min(1.5, (v ? t.w : t.h) * C), n = Math.max(1, Math.floor(L / 2.4)), st1 = L / n;
      const pos = (k, d) => (v ? [X(s > 0 ? t.x0 : t.x1 + 1) + s * d, Z(t.y0 + k)] : [X(t.x0 + k), Z(s > 0 ? t.y0 : t.y1 + 1) + s * d]), slab2 = (len, th, k, d, col) => { const [x, z] = pos(k, d); fix.push(part(v ? box(len, 1.05, th) : box(th, 1.05, len), col, x, FL + 0.62, z)); };
      for (let k = 0; k < n; k++) { const [x, z] = pos(st1 * (k + 0.5), 0.42); put(M.toilet(), x, FL, z, v ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI); if (k < n - 1 || at(...(v ? [t.x0, t.y1 + 1] : [t.x1 + 1, t.y0])) !== 'W') slab2(D, 0.03, st1 * (k + 1) - 0.04, D / 2, '#7fb0bd'); if (D > 1.2) slab2(0.03, st1 * C * 0.52, st1 * k + st1 * 0.72, D, '#93c0cb'); }
    });
    cellsOf('t').forEach((t) => { for (let j = t.y0; j + 1 <= t.y1 + 0.5; j += 2) for (let i = t.x0; i + 1 <= t.x1 + 0.5; i += 2) { const x = X(i + 1), z = Z(j + 1); fix.push(part(rbox(0.92, 2.05, 0.92, 0.04), '#3f86b8', x, 1.03, z), part(rbox(0.98, 0.1, 0.98, 0.04), '#e9eef0', x, 2.1, z), part(rbox(0.62, 1.7, 0.03, 0.01), '#e9eef0', x, 0.95, z + 0.47), part(box(0.04, 0.14, 0.03), '#4b565f', x + 0.22, 0.95, z + 0.5)); } });
    // 柱子：切到腰高，不擋視線
    cellsOf('P').forEach((c) => V3.maps.rects(c.cells).forEach((q) => { const w = q.w * C - 0.06, d = q.h * C - 0.06, x = X(q.x + q.w / 2), z = Z(q.y + q.h / 2); fix.push(part(rbox(w, 1.12, d, 0.02), sc.pit ? '#c0c4c4' : P.inHi, x, FL + 0.56, z), part(box(w + 0.02, 0.04, d + 0.02), CAP, x, FL + 1.12, z)); if (sc.pit) for (let k = 0; k < 4; k++) fix.push(part(box(w + 0.012, 0.13, d + 0.012), k % 2 ? '#2b3035' : '#f2c230', x, FL + 0.32 + k * 0.13, z)); }));
    cellsOf('p').forEach((c) => V3.maps.rects(c.cells).forEach((q) => fix.push(part(rbox(q.w * C - 0.1, 1.1, q.h * C - 0.1, 0.03), '#b9b6ac', X(q.x + q.w / 2), 0.55, Z(q.y + q.h / 2)))));
    // 固定的 X 光機：檢查床、球管立柱、胸部攝影架；格子太小就只放主機櫃
    cellsOf('X').forEach((c) => { const w = c.w * C, d = c.h * C, v = d > w, L = Math.max(w, d), S = Math.min(w, d), l = []; if (S < 1.5 || L < 2.2) l.push(part(rbox(L - 0.12, 1.3, S - 0.12, 0.04), '#dfe6ea', 0, 0.65, 0), part(rbox((L - 0.12) * 0.5, 0.3, 0.02, 0.01), '#1f3a44', 0, 1.0, S / 2 - 0.05)); else l.push(part(box(L - 0.1, 0.03, S - 0.1), '#8fa0ad', 0, 0.015, 0), part(rbox(2.0, 0.12, 0.72, 0.04), '#f3f6f7', 0, 0.74, 0.1), part(rbox(1.9, 0.05, 0.62, 0.02), '#2f3b44', 0, 0.82, 0.1), part(rbox(0.8, 0.66, 0.5, 0.05), '#cbd5db', 0, 0.36, 0.1), part(box(L - 0.5, 0.05, 0.12), '#7f8c96', 0, 0.05, -S / 2 + 0.35), part(rbox(0.2, 2.1, 0.2, 0.03), '#d5dde2', -0.25, 1.08, -S / 2 + 0.35), part(rbox(0.14, 0.14, S / 2 + 0.02, 0.03), '#d5dde2', -0.25, 1.86, -S / 4 + 0.3), part(rbox(0.36, 0.3, 0.32, 0.06), '#4f7fc0', -0.25, 1.78, 0.1), part(rbox(0.24, 0.12, 0.24, 0.02), '#3a454e', -0.25, 1.57, 0.1), part(rbox(0.5, 0.52, 0.12, 0.02), '#2f3b44', L / 2 - 0.35, 1.3, -S / 2 + 0.3), part(rbox(0.1, 1.9, 0.1, 0.02), '#d5dde2', L / 2 - 0.35, 0.98, -S / 2 + 0.2), part(rbox(0.6, 1.1, 0.5, 0.03), '#dfe6ea', -L / 2 + 0.45, 0.58, S / 2 - 0.4), part(rbox(0.36, 0.22, 0.02, 0.01), '#67c5e6', -L / 2 + 0.45, 0.92, S / 2 - 0.14)); put(merge(l), X(c.x0 + c.w / 2), FL, Z(c.y0 + c.h / 2), v ? Math.PI / 2 : 0); });
    // 電梯：門框、半開的門、沒有牆的那幾面補上廂壁
    cellsOf('E').forEach((c) => {
      const S = [[0, 1, c.w], [0, -1, c.w], [1, 0, c.h], [-1, 0, c.h]].map(([u, v, n]) => { let f = 0, w = 0; for (let k = 0; k < n; k++) { const q = at(u ? (u < 0 ? c.x0 - 1 : c.x1 + 1) : c.x0 + k, v ? (v < 0 ? c.y0 - 1 : c.y1 + 1) : c.y0 + k); if (WALL(q) || q === 'K') w++; else if (q !== '#') f++; } return { u, v, n, f, w }; }), dr = S.slice().sort((p, q) => q.f - p.f)[0];
      S.forEach((q) => { const L = q.n * C, x = X(c.x0 + c.w / 2) + (q.u * c.w * C) / 2, z = Z(c.y0 + c.h / 2) + (q.v * c.h * C) / 2, ry = q.u ? Math.PI / 2 : 0, l = []; if (q === dr) l.push(part(box(0.07, 2.15, 0.1), '#8b979f', -L / 2 + 0.03, 1.07, 0), part(box(0.07, 2.15, 0.1), '#8b979f', L / 2 - 0.03, 1.07, 0), part(box(L, 0.14, 0.1), '#8b979f', 0, 2.18, 0), part(box(0.34, 0.1, 0.12), '#2b3238', 0, 2.18, 0), part(box(0.1, 0.05, 0.13), '#ffb35c', 0, 2.18, 0), part(box(L * 0.16, 2.08, 0.03), '#b9c4cb', -L * 0.4, 1.05, 0), part(box(L * 0.16, 2.08, 0.03), '#b9c4cb', L * 0.4, 1.05, 0)); else if (q.f > q.w) l.push(part(box(L, 1.02, 0.05), '#a9b5bc', 0, 0.52, 0)); if (l.length) put(merge(l), x, FL, z, ry); });
    });
    // 障礙物：室外是樹叢，室內是堆起來的雜物
    const hr = mulberry32(77), bush = []; cellsOf('O').forEach((c) => c.cells.forEach(([i, j]) => { if (hr() < 0.62) bush.push([X(i + 0.2 + hr() * 0.6), Z(j + 0.2 + hr() * 0.6), 0.24 + hr() * 0.24, hr() * 6]); }));
    if (bush.length) { const im = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: '#6f9a4e', roughness: 1, flatShading: true }), bush.length), mm = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), cc = new T.Color(); bush.forEach(([x, z, r, a], i) => { im.setMatrixAt(i, mm.compose(new T.Vector3(x, r * 0.7, z), q.setFromAxisAngle(up, a), new T.Vector3(r * 1.15, r, r * 1.05))); im.setColorAt(i, cc.setHSL(0.26 + (i % 5) * 0.008, 0.36, 0.4 + (i % 7) * 0.02)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); }
    cellsOf('o').forEach((c) => V3.maps.rects(c.cells).forEach((q) => { for (let j = 0; j < q.h; j += 2) for (let i = 0; i < q.w; i += 2) { const w = Math.min(2, q.w - i) * C - 0.08, d = Math.min(2, q.h - j) * C - 0.08, h = 0.4 + hr() * 0.5; put(merge([part(rbox(w, h, d, 0.02), ['#b98f5e', '#a9a39a', '#8d9aa3'][(hr() * 3) | 0], 0, h / 2, 0), part(rbox(w * 0.6, 0.25, d * 0.6, 0.02), '#c9a071', 0.04, h + 0.12, -0.03)]), X(q.x + i) + w / 2 + 0.04, FL, Z(q.y + j) + d / 2 + 0.04, 0); } }));
    if (fix.length) { const f = new T.Mesh(merge(fix), propMat); f.castShadow = f.receiveShadow = true; group.add(f); }
    if (glow.length) group.add(new T.Mesh(merge(glow), new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));

    const dyn = new T.Group(); group.add(dyn); scene.add(group);
    W3 = { m, sc, group, walls, scenic, wells, dyn, ctx, st, tex, propMat, b, beds: [], labels: [], base: Math.min(0, FL), hw: ((b.x1 - b.x0) * C) / 2, hh: ((b.y1 - b.y0) * C) / 2 };
    return W3;
  }

  // ---- 會隨配置改變的東西：地墊、床、椅子、器材、陳設、封鎖線 ----
  const bedMat = () => W3.propMat, geoCache = {}, geo = (k) => geoCache[k] || (geoCache[k] = k.startsWith('shelf') ? M.shelf(k === 'shelfP' ? ['#e9f3ee', '#8fd0b4', '#f3b9b9', '#a8cdee'] : ['#c69a62', '#b98850', '#d3ab74', '#8fb0c4']) : M[k]());
  // 監視器螢幕：心電圖、血氧、血壓波形，由左往右掃
  let ecgTex = null, ecgM = null, ecgT = 0, glowM = null; const glowMat = () => glowM || (glowM = new T.MeshBasicMaterial({ vertexColors: true }), glowM.userData.noDim = true, glowM), EW = 256, EH = 168;
  M.ecg = () => { const g = new T.PlaneGeometry(0.385, 0.25); g.translate(0, 1.285, 0.068); return g; };
  function ecgMat() { if (!ecgM) { ecgTex = new T.CanvasTexture(canvasOf(EW, EH)); ecgTex.colorSpace = T.SRGBColorSpace; ecgM = new T.MeshBasicMaterial({ map: ecgTex }); ecgM.userData.noDim = true; drawEcg(0); } return ecgM; }
  const beat = (p) => (p < 0.12 ? Math.sin((p / 0.12) * Math.PI) * 0.16 : p > 0.2 && p < 0.23 ? -0.14 : p >= 0.23 && p < 0.27 ? 1 - Math.abs(p - 0.25) * 30 : p >= 0.27 && p < 0.31 ? -0.26 : p > 0.42 && p < 0.62 ? Math.sin(((p - 0.42) / 0.2) * Math.PI) * 0.28 : 0), pleth = (p) => (p < 0.3 ? Math.sin((p / 0.3) * Math.PI * 0.5) : Math.max(0, Math.cos(((p - 0.3) / 0.7) * Math.PI * 0.5)) + (p > 0.45 && p < 0.6 ? 0.08 : 0));
  function drawEcg(t) {
    const x = ecgTex.image.getContext('2d'), sw = (t * 74) % 178; x.fillStyle = '#07141a'; x.fillRect(0, 0, EW, EH);
    [['#46e08a', 38, 30, (q) => beat((q * 1.35) % 1)], ['#5bc8ff', 100, 30, (q) => pleth((q * 1.35) % 1) - 0.5], ['#ffd23f', 146, 18, (q) => Math.sin(q * 1.8)]].forEach(([c, y, a, f]) => { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); for (let i = 0; i <= 176; i += 2) { const gap = i > sw && i < sw + 14, q = t - (sw - i) / 74 - (i > sw ? 178 / 74 : 0), yy = y - f(((q % 60) + 60) % 60) * a; if (gap || i === 0) x.moveTo(6 + i, yy); else x.lineTo(6 + i, yy); } x.stroke(); });
    x.textAlign = 'right'; [['#46e08a', '81', 44], ['#5bc8ff', '98', 104], ['#ffd23f', '16', 152]].forEach(([c, n, y]) => { x.fillStyle = c; x.font = '700 40px ui-monospace,Menlo,monospace'; x.fillText(n, EW - 8, y); }); ecgTex.needsUpdate = true;
  }
  const tick3 = (t) => { if (ecgM && Math.abs(t - ecgT) > 0.066) { ecgT = t; drawEcg(t); } };

  function refresh(plan, borp) {
    const { m, dyn, ctx, st, tex } = W3; ctx.clearRect(0, 0, st.width, st.height); ctx.drawImage(st, 0, 0); paintLayout(ctx, m); tex.needsUpdate = true;
    dyn.children.slice().forEach((c) => { dyn.remove(c); if (c.own) c.geometry.dispose(); if (c.ownMat) c.material.dispose(); if (c.isInstancedMesh) c.dispose(); });
    const lampL = [], mons = [], inst = {}, add = (k, cx, cy, ry, s = 1) => (inst[k] || (inst[k] = [])).push([X(cx), heightAt(cx, cy) + 0.004, Z(cy), ry, s]);
    const zoneAt = (x, y) => zones().find((z) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h), solid = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || !WALKABLE.has(m.g[y][x]);
    const beds = [], taken = [], all = [...plan.map((r) => ({ ...r })), ...borp.map((r) => ({ ...r, bed: r.f !== 'deconG' }))], inBed = new Set();
    all.filter((r) => r.bed).forEach((r) => zoneCells(r).forEach(([x, y]) => inBed.add(y * m.W + x)));
    for (const r of all) {
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, z = zoneAt(r.x, r.y); taken.push(r);
      if (r.bed) {
        // 枕頭朝向：和遊戲留床頭空間的規則一致，優先朝沒有別張床的那端
        const v = r.h >= r.w, strip = (e) => Array.from({ length: v ? r.w : r.h }, (_, i) => (v ? [r.x + i, e ? r.y + r.h : r.y - 1] : [e ? r.x + r.w : r.x - 1, r.y + i]));
        const ok = [0, 1].filter((e) => strip(e).every(([x, y]) => !solid(x, y))), e = ok.find((q) => !strip(q).some(([x, y]) => inBed.has(y * m.W + x))) ?? ok[0] ?? 0;
        const ry = v ? (e ? Math.PI : 0) : (e ? -Math.PI / 2 : Math.PI / 2), k = r.f === 'or' ? 'ortable' : r.f === 'morgue' ? 'cot' : 'bed';
        add(k, cx, cy, ry); beds.push({ ...r, cx, cy, ry, top: k === 'bed' ? 0.6 : k === 'ortable' ? 0.86 : 0.26 });
        if (k === 'bed' && z && z.funcs.some((f) => ['major', 'borpTri', 'pacu', 'iso'].includes(f))) { const sx = Math.cos(ry) * -0.86 + Math.sin(ry) * -0.72, sz = Math.sin(ry) * 0.86 + Math.cos(ry) * -0.72; add('ivpole', cx + sx, cy + sz, ry); }
      } else if (r.f === 'deconG') add('shower', cx, cy, 0);
      else {
        const seats = r.seats || [r];
        for (const s of seats) { // 椅背朝最近的牆；沒有牆就面向區塊中央
          const sx = s.x + s.w / 2, sy = s.y + s.h / 2, wd = [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]].find(([u, v]) => solid(Math.floor(sx + u * 1.6), Math.floor(sy + v * 1.6)));
          let ry = wd ? wd[2] : 0; if (!wd && z) { const dx = z.x + z.w / 2 - sx, dy = z.y + z.h / 2 - sy; ry = z.w >= z.h ? (dy < -0.1 ? Math.PI : 0) : (dx < -0.1 ? -Math.PI / 2 : Math.PI / 2); }
          add('chair', sx, sy, ry); beds.push({ ...s, cx: sx, cy: sy, ry, seat: true });
        }
      }
    }
    // 器材正面：背靠牆、面向最近的床；長條形的只有兩個方向可選
    fitems().forEach((it) => {
      const r = itemRect(it), cx = r.x + r.w / 2, cy = r.y + r.h / 2, near = beds.filter((b) => !b.seat).map((b) => [b.cx - cx, b.cy - cy]).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0], L = near ? Math.hypot(...near) || 1 : 1;
      const dirs = r.w > r.h ? [[0, 1], [0, -1]] : r.h > r.w ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1], [1, 0], [-1, 0]], half = (u, v) => (u ? r.w : r.h) / 2, blk = (u, v, k) => { const d = half(u, v) + k; return solid(Math.floor(cx + u * d), Math.floor(cy + v * d)); };
      const score = ([u, v]) => (blk(u, v, 0.5) ? -6 : 0) + (blk(-u, -v, 0.5) ? 2.5 : 0) + (near && L < 8 ? ((near[0] * u + near[1] * v) / L) * (it.k === 'monitor' || it.k === 'light' ? 4 : 1.5) : 0) + v * 0.1, d = dirs.slice().sort((p, q) => score(q) - score(p))[0], ry = Math.atan2(d[0], d[1]);
      taken.push(r); add(it.k, cx, cy, ry); if (it.k === 'light') { add('lightG', cx, cy, ry); lampL.push({ it, cx, cy, x: X(cx), y: heightAt(cx, cy), z: Z(cy), ry }); } if (it.k === 'monitor') { add('ecg', cx, cy, ry); mons.push({ x: X(cx), z: Z(cy) }); }
    });
    fcords().forEach((c) => { if (c.length < 2) return; const [a, b] = c[c.length - 1], [p, q] = c[c.length - 2]; add('strip', a + 0.5, b + 0.5, p === a ? 0 : Math.PI / 2); });
    // 發電機：擺在區塊中央，長邊順著區塊；夠大就再放油桶
    zones().filter((z) => z.funcs.includes('gen')).forEach((z) => { const h = z.w >= z.h, cx = z.x + z.w / 2, cy = z.y + z.h / 2, L = Math.max(z.w, z.h), S = Math.min(z.w, z.h), room = L >= 5, k = Math.max(1, Math.min(1.35, S * 0.36)), sh = room ? -0.7 : 0; add('gen', cx + (h ? sh : 0), cy + (h ? 0 : sh), h ? 0 : -Math.PI / 2, k); if (L >= 3) for (const q of room ? [0, 1] : [0]) { const e = L / 2 - 0.42, o = S > 2 ? (q ? 0.5 : -0.4) : 0; if (e - (0.95 * k) / C - sh < -0.4 && !room) return; add('jerry', cx + (h ? e : o), cy + (h ? o : e), h ? 0.2 * (q ? -1 : 1) : 1.4); } });
    // 每區一兩件陳設，貼著區塊邊緣，不能壓到床、座位、器材
    const D = { triage: [['desk', 2.8, 1.4]], pharm: [['shelfP', 2.6, 1], ['desk', 2.8, 1.4]], store: [['shelf', 2.6, 1], ['shelf', 2.6, 1]], admin: [['desk', 2.8, 1.4], ['desk', 2.8, 1.4]], waste: [['bins', 2.2, 1]], rest: [['table', 2, 2]], borpTri: [['desk', 2.8, 1.4]], xray: [['xraym', 1.8, 3.4], ['screen', 2.6, 1]], or: [['anesth', 1.6, 1.4], ['cart', 2, 1]] };
    const slotAt = sim && mode === 'sim' ? Object.values(sim.R).flatMap((r) => r.slots) : [];
    groupUnits().forEach(({ L, lead }) => lead.funcs.forEach((f) => (D[f] || []).forEach(([k, w, h]) => {
      for (const z of L) for (const [u, v] of [[0, 0], [1, 0], [0.5, 0], [0, 1], [1, 1], [0.5, 1]]) {
        if (z.w < w + 0.3 || z.h < h + 0.3) continue; const r = { x: z.x + 0.25 + u * (z.w - w - 0.5), y: z.y + 0.25 + v * (z.h - h - 0.5), w, h };
        if (taken.some((q) => overlap(r, q)) || slotAt.some((s) => s.x + 1 > r.x && s.x < r.x + r.w && s.y + 1 > r.y && s.y < r.y + r.h)) continue;
        taken.push(r); add(k, r.x + w / 2, r.y + h / 2, v ? Math.PI : 0); return;
      }
    })));
    const mm = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    for (const k in inst) { const im = new T.InstancedMesh(geo(k), k === 'lightG' ? glowMat() : k === 'ecg' ? ecgMat() : bedMat(), inst[k].length); inst[k].forEach(([x, y, z, ry, s], i) => im.setMatrixAt(i, mm.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, ry), new T.Vector3(s, s, s)))); im.castShadow = im.receiveShadow = k !== 'lightG' && k !== 'ecg'; im.frustumCulled = false; dyn.add(im); if (k === 'lightG') W3.lampMesh = im; }
    W3.lamps = lampL; W3.mons = mons; if (!lampL.length) W3.lampMesh = null;
    // 封鎖線：三角錐之間拉黃黑帶
    const l = [];
    tapes().forEach((t) => { const h = t.w >= t.h, n = h ? t.w : t.h, y = heightAt(t.x + 0.5, t.y + 0.5), at2 = (d) => (h ? [X(t.x + d), Z(t.y + 0.5)] : [X(t.x + 0.5), Z(t.y + d)]); for (let i = 0; i < n * 2; i++) { const [a, b] = at2((i + 0.5) / 2); l.push(part(box(h ? C / 2 : 0.012, 0.075, h ? 0.012 : C / 2), i % 2 ? '#22272c' : '#ffd23f', a, y + 0.86, b)); } for (let d = 0.2; d <= n; d += Math.max(2, (n - 0.4) / Math.max(1, Math.round(n / 5)))) { const [a, b] = at2(d); l.push(part(cyl(0.018, 0.9, 6), '#e8edf0', a, y + 0.46, b), part(cyl(0.14, 0.34, 12, 0.04), '#f0682a', a, y + 0.18, b), part(box(0.32, 0.03, 0.32), '#d9541c', a, y + 0.016, b)); } });
    if (l.length) { const me = new T.Mesh(merge(l), W3.propMat); me.castShadow = me.receiveShadow = true; me.own = true; dyn.add(me); }
    V3.buildTents(dyn, m, tents());
    W3.beds = beds;
    W3.labels = groupUnits().map(({ z, L, lead }) => { const big = L.reduce((p, r) => (r.w * r.h > p.w * p.h ? r : p)); return { id: lead.id, area: L.reduce((n, r) => n + r.w * r.h, 0), ids: L.map((r) => r.id), text: zoneLabel(lead).join('＋'), color: FUNCS[lead.funcs[0]].color, x: X(big.x + big.w / 2), y: heightAt(big.x + big.w / 2, big.y + 0.5) + 0.1, z: Z(big.y + 0.6) }; });
  }

  // 擋在鏡頭前面的牆降成矮牆；k 會平順變化。回傳是否還在動
  function updateWalls(cam, dt) {
    let moving = false;
    for (const w of W3.walls) {
      const dx = cam.x - w.cx, dz = cam.z - w.cz, dy = Math.max(1, cam.y), n = w.dir === 'h' ? dz : dx, s = n / Math.hypot(n, dy);
      const cut = (s > 0.12 && w.neg) || (s < -0.12 && w.pos), to = cut ? 0 : 1;
      if (Math.abs(w.k - to) > 0.004) { w.k += (to - w.k) * Math.min(1, dt * 9); moving = true; } else w.k = to;
      w.top.visible = w.k > 0.01; w.top.scale.y = Math.max(0.001, w.k);
    }
    // 樹和對街房子：鏡頭跑到它們外側時會擋住急救站，縮掉
    for (const o of W3.scenic) { const f = (cam.x - o.x) * o.nx + (cam.z - o.z) * o.nz, to = f > -1.5 ? 0 : 1; if (Math.abs(o.k - to) > 0.004) { o.k += (to - o.k) * Math.min(1, dt * 10); moving = true; } else o.k = to; o.me.visible = o.k > 0.02; if (o.sink) o.me.scale.y = Math.max(0.001, o.k); else o.me.scale.setScalar(Math.max(0.001, o.s * o.k)); }
    return moving;
  }
  function dispose(scene) {
    if (!W3) return; scene.remove(W3.group); const keep = new Set([...Object.values(geoCache), ...(build.t || [])]), km = new Set([glowM, ecgM, build.tm]), ms = new Set();
    W3.group.traverse((o) => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((q) => { if (!km.has(q)) ms.add(q); }); if (o.isInstancedMesh) o.dispose(); }); ms.forEach((q) => { if (q.map) q.map.dispose(); q.dispose(); }); W3 = null;
  }

  Object.assign(V3, { X, Z, heightAt, ready: V3.maps.ready, screens: tick3, scenery: () => of(map()), grid0: () => G0, buildScene: build, refreshLayout: refresh, updateWalls, disposeScene: dispose, world: () => W3 });
})();
