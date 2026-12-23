// 帳篷：依 2D 版畫的外框與門，搭出骨架、布牆、篷頂。擋住視線的那幾面布會自動收起來，看得到裡面。
(() => {
  const T = THREE, { part, merge, rbox, box, cyl, mat } = V3, C = CELL_M, X = (v) => V3.X(v), Z = (v) => V3.Z(v);
  const WH = 2.05, LO = 0.8, CLOTH = '#f1ecdc', TRIM = '#3f78b5', POLE = '#aeb8c0', ROPE = '#c9b684';
  let panels = [], roofs = [];
  const clothMat = () => mat({ roughness: 0.95, side: T.DoubleSide });
  const quadG = (a, b, c, d) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return g; };
  const rod = (l, a, b, r, c) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = d.length(); if (n < 0.01) return; const g = cyl(r, n, 6); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); l.push(part(g, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)); };

  // 一段布牆：a→b（世界座標），下半截固定、上半截可收
  function clothRun(low, up, a, b, win) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) return; const ry = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, P = (w, h, t, c, u, y, o = 0) => part(box(w, h, t), c, mx + (dx / L) * u - (dz / L) * o, y, mz + (dz / L) * u + (dx / L) * o, 0, ry);
    low.push(P(L, LO - 0.2, 0.035, CLOTH, 0, 0.2 + (LO - 0.2) / 2), P(L, 0.2, 0.05, TRIM, 0, 0.1), P(L, 0.03, 0.05, '#dcd5c0', 0, LO - 0.015));
    const n = win ? Math.floor(L / 1.9) : 0, ww = 0.8, hh = 0.62, y0 = 1.02;
    if (!n) up.push(P(L, WH - LO, 0.035, CLOTH, 0, (WH + LO) / 2));
    else { const s = L / n; up.push(P(L, y0 - LO, 0.035, CLOTH, 0, (y0 + LO) / 2), P(L, WH - y0 - hh, 0.035, CLOTH, 0, (WH + y0 + hh) / 2)); for (let i = 0; i < n; i++) { const c = -L / 2 + s * (i + 0.5), g = (s - ww) / 2; for (const e of [-1, 1]) up.push(P(g, hh, 0.035, CLOTH, c + e * (ww / 2 + g / 2), y0 + hh / 2)); for (let q = 1; q < 5; q++) up.push(P(0.012, hh, 0.012, '#9fb2bd', c - ww / 2 + (ww * q) / 5, y0 + hh / 2)); for (let q = 1; q < 4; q++) up.push(P(ww, 0.012, 0.012, '#9fb2bd', c, y0 + (hh * q) / 4)); up.push(P(ww + 0.08, 0.09, 0.09, '#e2dbc6', c, y0 + hh + 0.03, 0.03)); } }
    up.push(P(L, 0.17, 0.045, TRIM, 0, WH - 0.085));
  }
  function doorway(low, up, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    for (const p of [a, b]) low.push(part(cyl(0.028, LO, 8), POLE, p[0], LO / 2, p[1])), up.push(part(cyl(0.028, WH - LO, 8), POLE, p[0], (WH + LO) / 2, p[1]));
    const roll = cyl(0.085, L - 0.06, 12); roll.rotateZ(Math.PI / 2); up.push(part(roll, CLOTH, mx, WH - 0.2, mz, 0, ry)); for (const e of [-0.3, 0.3]) { const t = cyl(0.09, 0.04, 12); t.rotateZ(Math.PI / 2); up.push(part(t, TRIM, mx + (dx * e), WH - 0.2, mz + dz * e, 0, ry)); }
    up.push(part(box(L, 0.17, 0.045), TRIM, mx, WH - 0.085, mz, 0, ry));
  }
  const addMesh = (dyn, geo, m, cast = true) => { const me = new T.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; me.own = true; dyn.add(me); return me; };
  function addPanel(dyn, up, nx, nz, cx, cz) { if (!up.length) return; const g = merge(up); g.translate(0, -LO, 0); const me = addMesh(dyn, g, shared); me.position.y = LO; panels.push({ me, nx, nz, cx, cz, k: 1 }); }
  function addRoof(dyn, geo, nx, nz, cx, cz) { const m = mat({ roughness: 0.95, side: T.DoubleSide, transparent: true, depthWrite: false }); m.opacity = 0.4; const me = addMesh(dyn, geo, m, false); me.receiveShadow = false; me.renderOrder = 20; me.ownMat = true; roofs.push({ me, nx, nz, cx, cz, k: 0.4 }); }
  let shared = null;

  function buildTents(dyn, m, list) {
    panels = []; roofs = []; shared = shared || clothMat(); const base = [], g = m.g, isDoor = (x, y) => g[y] && g[y][x] === 'D';
    const freeG = (x, y) => { const c = (g[Math.floor(y)] || [])[Math.floor(x)]; return (c === 'G' || c === 'R') && !zones().some((z) => x >= z.x && y >= z.y && x < z.x + z.w && y < z.y + z.h); };
    for (const t of list) {
      const f = { x: t.x - 1, y: t.y - 1, w: t.w + 2, h: t.h + 2 }, cx = X(f.x + f.w / 2), cz = Z(f.y + f.h / 2), A = ((f.w - 1) / 2) * C, B = ((f.h - 1) / 2) * C;
      const guy = (px, pz, ux, uz) => { const ex = px + ux * 0.85, ez = pz + uz * 0.85, gx = f.x + f.w / 2 + (ex - cx) / C, gy = f.y + f.h / 2 + (ez - cz) / C; if (!freeG(gx, gy)) return; rod(base, [px, WH - 0.05, pz], [ex, 0.03, ez], 0.009, ROPE); rod(base, [ex - ux * 0.05, 0.14, ez - uz * 0.05], [ex + ux * 0.04, 0, ez + uz * 0.04], 0.02, '#4a5259'); };
      if (t.shape !== 'round') {
        // 方形：屋脊沿長邊，四面布牆＋兩片斜頂
        const alongX = f.w >= f.h, S = alongX ? B : A, RH = WH + Math.min(1.9, S * 0.45);
        const sides = [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]];
        for (const [s, nx, nz] of sides) {
          const hz = nz !== 0, len = hz ? f.w : f.h, at = (k) => (hz ? [f.x + k, nz < 0 ? f.y : f.y + f.h - 1] : [nx < 0 ? f.x : f.x + f.w - 1, f.y + k]), P = (u) => (hz ? [X(f.x + u), cz + nz * B] : [cx + nx * A, Z(f.y + u)]), up = [];
          for (let k = 0; k < len;) { const d = isDoor(...at(k)); let e = k; while (e + 1 < len && isDoor(...at(e + 1)) === d) e++; const u0 = k === 0 ? 0.5 : k, u1 = e === len - 1 ? len - 0.5 : e + 1; (d ? doorway : clothRun)(base, up, P(u0), P(u1), true); k = e + 1; }
          if (hz !== alongX) { const p0 = P(0.5), p1 = P(len - 0.5), mid = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2], tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([p0[0], WH, p0[1], p1[0], WH, p1[1], mid[0], RH, mid[1]], 3)); tri.computeVertexNormals(); up.push(part(tri, CLOTH)); }
          addPanel(dyn, up, nx, nz, cx + nx * A, cz + nz * B);
          const np = Math.max(1, Math.round(((len - 1) * C) / 2.2)); for (let i = 0; i <= np; i++) { const p = P(0.5 + ((len - 1) * i) / np), c = [Math.floor(f.x + f.w / 2 + (p[0] - cx) / C), Math.floor(f.y + f.h / 2 + (p[1] - cz) / C)]; if (!isDoor(...c)) base.push(part(cyl(0.024, WH, 8), POLE, p[0], WH / 2, p[1])); if (i > 0 && i < np || hz) guy(p[0], p[1], i === 0 || i === np ? (hz ? (i ? 0.7 : -0.7) : nx) : nx, nz || 0); }
        }
        const pt = (u, v, y) => (alongX ? [cx + u, y, cz + v] : [cx + v, y, cz + u]), LA = (alongX ? A : B) + 0.18, ov = 0.22, ey = WH - (RH - WH) * (ov / S);
        rod(base, pt(-LA, 0, RH), pt(LA, 0, RH), 0.026, POLE); const nr = Math.max(1, Math.round((LA * 2) / 2.2)); for (let i = 0; i <= nr; i++) { const u = -LA + 0.18 + ((LA - 0.18) * 2 * i) / nr; for (const s of [-1, 1]) rod(base, pt(u, s * S, WH), pt(u, 0, RH), 0.019, POLE); } for (const s of [-1, 1]) rod(base, pt(-LA, s * S, WH), pt(LA, s * S, WH), 0.021, POLE);
        for (const s of [-1, 1]) { const q = quadG(pt(-LA, 0, RH + 0.03), pt(LA, 0, RH + 0.03), pt(LA, s * (S + ov), ey + 0.03), pt(-LA, s * (S + ov), ey + 0.03)), band = quadG(pt(-LA, s * (S + ov), ey + 0.03), pt(LA, s * (S + ov), ey + 0.03), pt(LA, s * (S + ov), ey - 0.15), pt(-LA, s * (S + ov), ey - 0.15)), rb = quadG(pt(-LA, 0, RH + 0.045), pt(LA, 0, RH + 0.045), pt(LA, s * 0.22, RH + 0.045 - (0.22 * (RH - WH)) / S), pt(-LA, s * 0.22, RH + 0.045 - (0.22 * (RH - WH)) / S)); addRoof(dyn, merge([part(q, CLOTH), part(band, TRIM), part(rb, TRIM)]), alongX ? 0 : s, alongX ? s : 0, alongX ? cx : cx + (s * S) / 2, alongX ? cz + (s * S) / 2 : cz); }
      } else {
        // 圓形：八片扇形，每片各自收放
        const per = Math.PI * (3 * (A + B) - Math.sqrt((3 * A + B) * (A + 3 * B))), n = Math.max(24, Math.round(per / 0.5 / 8) * 8), RH = WH + Math.min(1.8, Math.min(A, B) * 0.5), P = (i, r = 1) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * A * r, cz + Math.sin(a) * B * r]; };
        const door = (i) => { const a = ((i + 0.5) / n) * Math.PI * 2, u = f.x + f.w / 2 + Math.cos(a) * ((f.w - 1) / 2), v = f.y + f.h / 2 + Math.sin(a) * ((f.h - 1) / 2); return isDoor(Math.floor(u), Math.floor(v)); }, per8 = n / 8, prof = [[1.05, WH - 0.04], [0.8, WH + (RH - WH) * 0.42], [0.45, WH + (RH - WH) * 0.82], [0, RH]];
        for (let s = 0; s < 8; s++) {
          const up = [], a = ((s + 0.5) / 8) * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a), roof = [];
          for (let k = 0; k < per8;) { const i = s * per8 + k, d = door(i); if (!d) { clothRun(base, up, P(i), P(i + 1), false); k++; continue; } let e = k; while (e + 1 < per8 && door(s * per8 + e + 1)) e++; doorway(base, up, P(i), P(s * per8 + e + 1)); k = e + 1; }
          addPanel(dyn, up, nx, nz, cx + nx * A, cz + nz * B);
          for (let k = 0; k < per8; k++) { const i = s * per8 + k; for (let q = 0; q < 3; q++) { const [r0, y0] = prof[q], [r1, y1] = prof[q + 1], a0 = P(i, r0), a1 = P(i + 1, r0), b0 = P(i, r1), b1 = P(i + 1, r1); roof.push(part(quadG([a0[0], y0 + 0.03, a0[1]], [a1[0], y0 + 0.03, a1[1]], [b1[0], y1 + 0.03, b1[1]], [b0[0], y1 + 0.03, b0[1]]), s % 2 && q < 3 ? CLOTH : '#e3ebf0')); if (!q) roof.push(part(quadG([a0[0], y0 + 0.03, a0[1]], [a1[0], y0 + 0.03, a1[1]], [a1[0], y0 - 0.15, a1[1]], [a0[0], y0 - 0.15, a0[1]]), TRIM)); } }
          addRoof(dyn, merge(roof), nx, nz, cx + (nx * A) / 2, cz + (nz * B) / 2);
          const p = P(s * per8); base.push(part(cyl(0.024, WH, 8), POLE, p[0], WH / 2, p[1])); for (let q = 0; q < 3; q++) { const u = P(s * per8, prof[q][0]), v = P(s * per8, prof[q + 1][0]); rod(base, [u[0], prof[q][1], u[1]], [v[0], prof[q + 1][1], v[1]], 0.02, POLE); } const L = Math.hypot(p[0] - cx, p[1] - cz); guy(p[0], p[1], (p[0] - cx) / L, (p[1] - cz) / L);
        }
      }
    }
    if (base.length) addMesh(dyn, merge(base), shared);
  }

  // 面向鏡頭的布牆降下、篷頂淡掉；鏡頭很低時（從旁邊看）整頂蓋起來
  function updateTents(cam, tgt, dt) {
    let moving = false; const dist = Math.hypot(cam.x - tgt.x, cam.y - tgt.y, cam.z - tgt.z), flat = (cam.y - tgt.y) / Math.max(1, dist) < 0.33;
    const near = (p, to) => { if (Math.abs(p.k - to) > 0.004) { p.k += (to - p.k) * Math.min(1, dt * 9); moving = true; } else p.k = to; };
    const face = (p) => ((cam.x - p.cx) * p.nx + (cam.z - p.cz) * p.nz) / Math.max(0.1, Math.hypot(cam.x - p.cx, cam.z - p.cz));
    for (const p of panels) { near(p, !flat && face(p) > 0.12 ? 0 : 1); p.me.visible = p.k > 0.01; p.me.scale.y = Math.max(0.001, p.k); }
    for (const p of roofs) { near(p, flat ? 1 : face(p) > -0.05 ? 0 : 0.42); p.me.visible = p.k > 0.02; p.me.material.opacity = p.k; const solid = p.k > 0.97; if (p.me.material.depthWrite !== solid) p.me.material.depthWrite = solid; }
    return moving;
  }
  Object.assign(V3, { buildTents, updateTents });
})();
