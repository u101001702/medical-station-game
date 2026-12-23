// 每張地圖的 3D 外觀，以及把平面圖的格子整理成 3D 好處理的樣子。只讀地圖，不改遊戲資料。
(() => {
  V3.small = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820;   // 手機、小平板：畫質從低一級開始
  // ---- 牆面與地板配色 ----
  const PAL = {
    school: { inLo: '#a9cdbf', inHi: '#f4f1e6', outLo: '#b5715a', outHi: '#efe3c8', wood: '#3f8f86', floor: ['#ece6d8', '#e8e1d2'], hall: ['#dcd3c3', '#d8cebd'], style: 'terrazzo' },
    clinic: { inLo: '#b7d3e2', inHi: '#f7f8f5', outLo: '#8aa5b3', outHi: '#f3efe3', wood: '#5a8fae', floor: ['#e7ecea', '#e0e7e6'], hall: ['#d6e0de', '#cfdad9'], style: 'terrazzo' },
    garage: { inLo: '#e3b23c', inHi: '#c6cacb', outLo: '#9a9d9b', outHi: '#b3b6b4', wood: '#6b7a85', floor: ['#bcbebb', '#b8bab7'], hall: ['#bcbebb', '#b8bab7'], style: 'garage' },
    civic: { inLo: '#c8a27a', inHi: '#f6f0e3', outLo: '#8f9296', outHi: '#dddbd4', wood: '#8a5f42', floor: ['#d8b98c', '#d2b184'], hall: ['#d6d2c8', '#d0ccc1'], style: 'wood' },
    office: { inLo: '#c9c3da', inHi: '#f6f4ee', outLo: '#a08c7c', outHi: '#e9e1d3', wood: '#7d6b9a', floor: ['#e6e2da', '#dfdbd2'], hall: ['#d3d2cc', '#cdccc5'], style: 'terrazzo' },
  };

  // road：v＝直的（用 x 範圍）或橫的（用 y 範圍）；near：緊鄰的別棟建築 [x, y, w, h, 高]；noWin：沒有窗的方位
  const SCENERY = {
    classroom: {
      pal: 'school', paved: [[81, 2, 7, 34]], track: true, road: { v: 1, lo: 88, hi: 104 }, boards: true,
      trees: [[26, -3], [34, -4.5], [43, -3.2], [52, -5], [61, -3.4], [70, -4.6], [79, -3], [12, 2], [10, 13], [13, 24], [8, 34], [19, -5], [88, -7], [4, 6], [2, 20]],
    },
    health: {
      pal: 'clinic', paved: [[3, 2, 50, 5], [9, 35, 8, 5]], road: { v: 0, lo: -14, hi: 2 }, signs: [{ t: '衛生所', x: 28, y: 8, n: -1 }],
      trees: [[-3, 11], [-5, 21], [-3, 31], [-6, 41], [57, 9], [59, 19], [57, 29], [60, 39], [8, 45], [21, 47], [33, 45], [46, 47], [-2, 5], [56, 3.6]],
    },
    underground: {
      pal: 'garage', fl: -2, ht: 2.4, pit: true, noWin: 'nsew', paved: [[10, 3, 8, 32]], road: { v: 1, lo: -6, hi: 10 },
      trees: [[72, 6], [74, 17], [72, 28], [73, 40], [28, -9], [41, -11], [55, -9], [13, -5], [15, 41], [26, 49], [44, 50], [60, 48]],
    },
    hall: {
      pal: 'civic', ground: 'pave', road: { v: 0, lo: -14, hi: 2 }, noWin: 'sew', near: [[-21, 7, 21, 34, 5.6], [40, 6, 22, 35, 7.4], [0, 41.6, 40, 20, 6.4]],
      trees: [[-8, -17], [5, -17.4], [18, -16.8], [31, -17.4], [44, -17]],
    },
    strip: {
      pal: 'office', ground: 'pave', road: { v: 0, lo: -14, hi: 2 }, noWin: 'ew', near: [[-22, 6, 22, 25, 6.4], [37.4, 5, 22, 26, 5.2]],
      trees: [[-6, -17], [8, -17.4], [21, -16.8], [34, -17.4], [4, 36], [15, 37.5], [27, 36.5], [36, 38]],
    },
  };

  // 自訂場地：看道路畫在哪一邊、抵達點靠哪一邊，自動決定馬路和樹
  function auto(m) {
    const g = m.g0, W = m.W, H = m.H, a = m.arrive, R = (x, y) => g[y][x] === 'R';
    if (a && !'GR'.includes(g[a[1]][a[0]])) return { pal: 'office', ground: 'pave', trees: [] };   // 抵達點在樓梯、電梯：樓上或地下室的場地，沒有馬路
    const side = { n: [W, (i, d) => R(i, d)], s: [W, (i, d) => R(i, H - 1 - d)], w: [H, (i, d) => R(d, i)], e: [H, (i, d) => R(W - 1 - d, i)] }, cnt = (k, d) => { const [n, f] = side[k]; let c = 0; for (let i = 0; i < n; i++) if (f(i, d)) c++; return c / n; };
    let k = Object.keys(side).sort((p, q) => cnt(q, 0) - cnt(p, 0))[0]; if (cnt(k, 0) < 0.02) k = a ? [['n', a[1]], ['s', H - 1 - a[1]], ['w', a[0]], ['e', W - 1 - a[0]]].sort((p, q) => p[1] - q[1])[0][0] : 'n';
    let dep = 0; while (dep < 16 && cnt(k, dep) >= 0.5) dep++;
    const road = k === 'n' ? { v: 0, lo: dep - 16, hi: dep } : k === 's' ? { v: 0, lo: H - dep, hi: H - dep + 16 } : k === 'w' ? { v: 1, lo: dep - 16, hi: dep } : { v: 1, lo: W - dep, hi: W - dep + 16 };
    const trees = [], r = mulberry32(W * 131 + H), put = (x, y) => { const c = road.v ? x : y; if (c > road.lo - 3 && c < road.hi + 3) return; trees.push([x, y]); };
    for (let x = 0; x < W; x += 10) { put(x + r() * 5, -4 - r() * 4); put(x + r() * 5, H + 4 + r() * 4); } for (let y = 0; y < H; y += 10) { put(-4 - r() * 4, y + r() * 5); put(W + 4 + r() * 4, y + r() * 5); }
    return { pal: 'civic', road, trees };
  }
  const cache = new WeakMap(), of = (m) => { if (!m) return {}; if (!cache.has(m)) cache.set(m, SCENERY[m.id] || auto(m)); return cache.get(m); };

  // ---- 找相連的一片、把一片拆成長方形 ----
  function comps(g, ok) {
    const H = g.length, W = g[0].length, seen = new Uint8Array(W * H), out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (seen[y * W + x] || !ok(g[y][x])) continue; const q = [[x, y]], c = { cells: q, x0: x, y0: y, x1: x, y1: y }; seen[y * W + x] = 1;
      for (let h = 0; h < q.length; h++) { const [a, b] = q[h]; c.x0 = Math.min(c.x0, a); c.x1 = Math.max(c.x1, a); c.y0 = Math.min(c.y0, b); c.y1 = Math.max(c.y1, b); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const s = a + u, t = b + v; if (s < 0 || t < 0 || s >= W || t >= H || seen[t * W + s] || !ok(g[t][s])) continue; seen[t * W + s] = 1; q.push([s, t]); } }
      c.w = c.x1 - c.x0 + 1; c.h = c.y1 - c.y0 + 1; out.push(c);
    }
    return out;
  }
  function rects(cells) {
    const S = new Set(cells.map(([x, y]) => y * 1000 + x)), out = [], has = (x, y) => S.has(y * 1000 + x);
    for (const [x, y] of cells.slice().sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
      if (!has(x, y)) continue; let w = 1; while (has(x + w, y)) w++; let h = 1; for (;;) { let k = 0; while (k < w && has(x + k, y + h)) k++; if (k < w) break; h++; }
      // 直的比較長就改用直的拆，牆才會是一整條
      let h2 = 1; while (has(x, y + h2)) h2++; if (h2 > w) { w = 1; for (;;) { let k = 0; while (k < h2 && has(x + w, y + k)) k++; if (k < h2) break; w++; } h = h2; }
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) S.delete((y + v) * 1000 + x + u); out.push({ x, y, w, h });
    }
    return out;
  }

  // ---- 整理格子。原本的代碼之外多出：----
  // K 厚牆（2 格以上）　s 室內樓梯　u 室外的整片坡道或階梯　o 室內障礙物　O 室外障礙物　p 室外柱子　t 室外流動廁所
  const INSIDE = (c) => 'FTPXENso'.includes(c), OUT = (c) => 'GROput'.includes(c), OPEN = (c) => 'DSMB'.includes(c), WALL = (c) => c === 'W';
  const gcache = new WeakMap();
  function grid(m) {
    if (gcache.has(m)) return gcache.get(m);
    const src = m.g0, H = m.H, W = m.W, g = src.map((r) => r.slice()), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : g[y][x]), D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], slopes = [];
    if (m.custom) {
      const o = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : src[y][x]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (o(x, y) === 'W' && [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([u, v]) => o(x + u, y + v) === 'W' && o(x + u + 1, y + v) === 'W' && o(x + u, y + v + 1) === 'W' && o(x + u + 1, y + v + 1) === 'W')) g[y][x] = 'K';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'W') { const n = D4.map(([u, v]) => at(x + u, y + v)); if (!n.some((c) => WALL(c) || OPEN(c))) g[y][x] = n.includes('K') ? 'K' : 'P'; }
      // 旁邊都是室外的柱子、廁所、障礙物算室外
      const touch = (c, f) => { let n = 0; c.cells.forEach(([x, y]) => D4.forEach(([u, v]) => { if (f(at(x + u, y + v))) n++; })); return n; };
      for (const [code, out] of [['P', 'p'], ['T', 't'], ['O', 'O']]) comps(g, (c) => c === code).forEach((c) => { const i = touch(c, (q) => q !== code && (INSIDE(q) || WALL(q) || OPEN(q) || q === 'K')), e = touch(c, (q) => 'GR'.includes(q)); const v = e > i ? out : code === 'O' ? 'o' : code; c.cells.forEach(([x, y]) => { g[y][x] = v; }); });
      // 樓梯、坡道：畫成一整片（不是牆上的一道開口）時，自己做成斜面
      comps(g, (c) => 'SMB'.includes(c)).forEach((c) => {
        const thin = c.w === 1 || c.h === 1, h = c.h === 1, [a0, a1, b0, b1] = h ? [at(c.x0 - 1, c.y0), at(c.x1 + 1, c.y0), 0, 0] : [at(c.x0, c.y0 - 1), at(c.x0, c.y1 + 1), 0, 0], wallish = (q) => WALL(q) || q === 'K' || q === 'D'; if (thin && (wallish(a0) || wallish(a1))) return;
        const S = [[-1, 0, c.h], [1, 0, c.h], [0, -1, c.w], [0, 1, c.w]].map(([u, v, n]) => { let i = 0, e = 0; for (let k = 0; k < n; k++) { const q = at(u ? (u < 0 ? c.x0 - 1 : c.x1 + 1) : c.x0 + k, v ? (v < 0 ? c.y0 - 1 : c.y1 + 1) : c.y0 + k); if (INSIDE(q) || q === 'D') i++; else if ('GR'.includes(q)) e++; } return { u, v, i, e }; });
        const inn = S.slice().sort((p, q) => q.i - p.i)[0], ext = S.slice().sort((p, q) => q.e - p.e)[0], code = g[c.y0][c.x0], sl = { x: c.x0, y: c.y0, w: c.w, h: c.h, ramp: code === 'M' };
        if (inn.i && ext.e) { const op = S.find((q) => q.u === -inn.u && q.v === -inn.v), d = op.e ? op : ext; slopes.push({ ...sl, d: [d.u, d.v], from: 'in' }); c.cells.forEach(([x, y]) => { g[y][x] = 'u'; }); }
        else if (inn.i) { slopes.push({ ...sl, d: [-inn.u, -inn.v], from: 'up' }); c.cells.forEach(([x, y]) => { g[y][x] = 's'; }); }
        else { slopes.push({ ...sl, d: [0, 1], from: 'flat' }); c.cells.forEach(([x, y]) => { g[y][x] = 'u'; }); }
      });
    }
    const r = { g, slopes }; gcache.set(m, r); return r;
  }
  // 地下空間往下走的樓梯：平常 3 m 長；樓梯口前擺了東西（例如停車區）就縮短，最短 1 m
  const door = new WeakMap();
  function stairL(m) {
    const sc = of(m); if (!sc.pit) return 0; if (!door.has(m)) door.set(m, comps(m.g0, (q) => q === 'S')[0] || null); const c = door.get(m); if (!c) return 6; const list = [...zones(), ...tents()];
    for (let L = 6; L > 2; L--) if (!list.some((z) => z.x < c.x0 && z.x + z.w > c.x0 - L && z.y < c.y1 + 1.3 && z.y + z.h > c.y0 - 0.3)) return L; return 2;
  }
  const ready = (id) => !!SCENERY[id] || (id === 'custom' && !!MAPBY.custom && !(state.custom && state.custom.editing));
  V3.maps = { PAL, of, grid, comps, rects, ready, stairL, INSIDE, OUT, OPEN, WALL };
})();
