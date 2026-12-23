// 3D 零件庫：把方塊、圓柱、球拼成一個帶顏色的模型。長度單位都是公尺。
window.V3 = {};
(() => {
  const T = THREE;
  const C = (c) => new T.Color(c);

  // 一個零件：幾何形狀＋顏色＋位置。色彩寫進頂點，整個模型只要一種材質
  function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    const c = C(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  function merge(list) {
    const out = new T.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3]]) {
      const n = list.reduce((s, g) => s + g.attributes[k].array.length, 0), a = new Float32Array(n);
      let o = 0;
      for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
      out.setAttribute(k, new T.BufferAttribute(a, size));
    }
    list.forEach((g) => g.dispose());
    return out;
  }

  // 圓角方塊：邊緣有光澤，看起來才不像積木
  function rbox(w, h, d, r = 0.02, seg = r > 0.032 ? 2 : 1) {   // 小圓角切一段就夠圓，省面數
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1).toNonIndexed();
    const p = g.attributes.position, nrm = g.attributes.normal, v = new T.Vector3(), q = new T.Vector3();
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, n = seg * 2 + 1;
    // 把均勻切分的頂點推到圓角範圍內
    const snap = (t, half, inner) => {
      const i = Math.round((t / (half * 2) + 0.5) * n);
      if (i <= seg) return -half + (i / seg) * r;
      return half - ((n - i) / seg) * r;
    };
    for (let i = 0; i < p.count; i++) {
      v.set(snap(p.getX(i), w / 2), snap(p.getY(i), h / 2), snap(p.getZ(i), d / 2));
      q.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      v.sub(q);
      if (v.lengthSq() > 1e-12) v.normalize(); else v.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      nrm.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r);
    }
    return g;
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (r, h, s = 10, r2 = r) => new T.CylinderGeometry(r2, r, h, s);
  const ball = (r, s = 12) => new T.SphereGeometry(r, s, Math.max(6, Math.round(s * 0.7)));
  const cap = (r, l, s = 10) => new T.CapsuleGeometry(r, l, r > 0.12 ? 3 : 2, s);

  const mat = (o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, ...o });

  // ---- 家具與器材（原點在地板中心，長邊沿 z）----
  const STEEL = '#b9c2ca', DARK = '#3a434c', WHITE = '#f3f5f6';
  const M = {};
  // 診療床 1 × 2 m：枕頭在 -z 那端
  M.bed = () => {
    const l = [];
    for (const x of [-0.36, 0.36]) for (const z of [-0.84, 0.84]) {
      l.push(part(cyl(0.022, 0.4, 8), STEEL, x, 0.24, z), part(cyl(0.045, 0.05, 10), DARK, x, 0.04, z));
    }
    for (const x of [-0.4, 0.4]) l.push(part(rbox(0.05, 0.05, 1.86, 0.02), STEEL, x, 0.44, 0));
    for (const z of [-0.92, 0.92]) l.push(part(rbox(0.84, 0.05, 0.05, 0.02), STEEL, 0, 0.44, z));
    l.push(part(rbox(0.8, 0.13, 1.84, 0.05, 3), WHITE, 0, 0.52, 0));
    l.push(part(rbox(0.82, 0.03, 1.0, 0.015), '#8fc3d6', 0, 0.585, 0.4));
    l.push(part(rbox(0.82, 0.034, 0.16, 0.015), '#e8f3f7', 0, 0.587, -0.1));
    l.push(part(rbox(0.56, 0.11, 0.32, 0.05, 3), '#ffffff', 0, 0.62, -0.7));
    // 床頭板與兩側護欄
    l.push(part(rbox(0.82, 0.34, 0.04, 0.03), '#5f9fb5', 0, 0.62, -0.95));
    return merge(l);
  };
  // 手術台：窄、有燈架
  M.ortable = () => merge([
    part(rbox(0.5, 0.08, 0.9, 0.03), DARK, 0, 0.06, 0), part(rbox(0.24, 0.66, 0.34, 0.04), STEEL, 0, 0.42, 0),
    part(rbox(0.62, 0.1, 1.9, 0.04, 3), '#2f6f73', 0, 0.8, 0), part(rbox(0.44, 0.08, 0.26, 0.04, 3), '#3f8a8f', 0, 0.88, -0.78),
    part(cyl(0.03, 2.1, 8), STEEL, 0.85, 1.05, -0.5), part(rbox(0.9, 0.05, 0.05, 0.02), STEEL, 0.42, 2.1, -0.4),
    part(cyl(0.3, 0.08, 20, 0.22), WHITE, 0, 2.04, -0.35), part(cyl(0.24, 0.02, 20), '#fff7d6', 0, 1.99, -0.35),
    part(cyl(0.24, 0.05, 16), DARK, 0.85, 0.03, -0.5),
  ]);
  // 候診椅：塑膠椅，面向 +z
  M.chair = () => {
    const l = [part(rbox(0.46, 0.05, 0.44, 0.03, 3), '#4f9d92', 0, 0.44, 0.02), part(rbox(0.46, 0.42, 0.05, 0.03, 3), '#4f9d92', 0, 0.72, -0.22, -0.14)];
    for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.19]) l.push(part(cyl(0.016, 0.42, 6), STEEL, x, 0.21, z));
    return merge(l);
  };
  // 屍袋架：低矮的擔架床
  M.cot = () => merge([
    part(rbox(0.7, 0.05, 1.86, 0.02), '#6d7480', 0, 0.22, 0),
    ...[-0.3, 0.3].flatMap((x) => [-0.8, 0.8].map((z) => part(cyl(0.02, 0.2, 6), DARK, x, 0.1, z))),
  ]);
  // 擔架：兩根桿＋橘色帆布，原點在桿子高度
  M.stretcher = () => merge([
    ...[-0.29, 0.29].map((x) => part(cyl(0.024, 2.3, 8), STEEL, x, 0, 0, Math.PI / 2)),
    part(rbox(0.56, 0.035, 1.84, 0.015), '#f08a24', 0, -0.012, 0),
    ...[-0.6, 0.6].map((z) => part(rbox(0.6, 0.02, 0.07, 0.01), DARK, 0, 0.012, z)),
    ...[-0.29, 0.29].flatMap((x) => [-1.1, 1.1].map((z) => part(cyl(0.032, 0.18, 8), DARK, x, 0, z, Math.PI / 2))),
  ]);
  M.ivpole = () => merge([
    part(cyl(0.014, 1.75, 6), STEEL, 0, 0.9, 0), part(cyl(0.17, 0.03, 12), DARK, 0, 0.03, 0),
    part(rbox(0.3, 0.02, 0.02, 0.008), STEEL, 0, 1.76, 0), part(rbox(0.12, 0.2, 0.05, 0.02), '#dff1fb', 0.12, 1.63, 0),
  ]);
  // ---- 設備配置的器材（正面都朝 +z）----
  const wheels = (x, z, r = 0.05) => [-x, x].flatMap((a) => [-z, z].flatMap((b) => [part(cyl(r, 0.036, 12), DARK, a, r + 0.005, b, 0, 0, Math.PI / 2), part(cyl(0.012, 0.05, 6), STEEL, a, r * 2 + 0.02, b)]));
  // 外傷治療車：五層抽屜、檯面上有敷料、手套盒、針頭收集盒，側邊掛氧氣瓶
  M.cart = () => merge([
    part(rbox(0.78, 0.68, 0.42, 0.03, 3), '#eef2f4', 0, 0.5, 0), part(rbox(0.84, 0.035, 0.47, 0.015), '#e0662a', 0, 0.86, 0),
    ...[[0.24, 0.17], [0.4, 0.12], [0.53, 0.1], [0.65, 0.1], [0.77, 0.1]].flatMap(([y, h], n) => [part(rbox(0.7, h, 0.02, 0.012), n < 2 ? '#e0662a' : '#f0823f', 0, y, 0.212), part(rbox(0.2, 0.016, 0.026, 0.007), '#f7f9fa', 0, y + 0.015, 0.23)]),
    ...[-0.415, 0.415].map((x) => part(rbox(0.026, 0.026, 0.4, 0.01), STEEL, x, 0.8, 0)), ...wheels(0.32, 0.15),
    part(rbox(0.24, 0.11, 0.15, 0.015), '#ffffff', -0.24, 0.93, -0.06), part(rbox(0.12, 0.012, 0.05, 0.005), '#8fc7e8', -0.24, 0.988, -0.06), part(rbox(0.2, 0.09, 0.12, 0.012), '#5a8fd0', -0.24, 0.92, 0.11),
    part(cyl(0.045, 0.15, 12), '#6cc0de', 0.02, 0.95, -0.08), part(cyl(0.02, 0.04, 8), '#ffffff', 0.02, 1.04, -0.08), part(cyl(0.04, 0.11, 12), '#8a4a2a', 0.13, 0.93, -0.07), part(rbox(0.2, 0.03, 0.14, 0.012), '#cdd6dc', 0.06, 0.89, 0.1),
    part(rbox(0.13, 0.2, 0.13, 0.015), '#f2c52b', 0.3, 0.975, 0.02), part(rbox(0.1, 0.02, 0.1, 0.008), '#d23b32', 0.3, 1.08, 0.02),
    part(cyl(0.055, 0.5, 12), '#3f8a56', -0.47, 0.44, -0.02), part(ball(0.055, 10), '#3f8a56', -0.47, 0.69, -0.02), part(cyl(0.018, 0.08, 8), STEEL, -0.47, 0.77, -0.02),
  ]);
  // 生理監視器：螢幕波形另外畫（見 world.js 的 screen）
  M.monitor = () => merge([
    part(cyl(0.018, 1.02, 8), STEEL, 0, 0.6, 0), ...[0, 1, 2, 3, 4].flatMap((n) => { const a = (n / 5) * 6.283; return [part(rbox(0.035, 0.03, 0.22, 0.01), DARK, Math.sin(a) * 0.11, 0.085, Math.cos(a) * 0.11, 0, a), part(ball(0.03, 8), '#23282d', Math.sin(a) * 0.21, 0.032, Math.cos(a) * 0.21)]; }),
    part(rbox(0.3, 0.16, 0.2, 0.015), '#cfd8de', 0, 0.82, 0), part(rbox(0.22, 0.05, 0.14, 0.01), '#8fc3d6', 0, 0.925, 0.01),
    part(rbox(0.46, 0.34, 0.12, 0.035, 3), '#e8edf0', 0, 1.27, 0), part(rbox(0.41, 0.27, 0.02, 0.01), '#1b242c', 0, 1.285, 0.056), part(rbox(0.16, 0.035, 0.05, 0.015), DARK, 0, 1.46, -0.01),
    ...[-0.14, -0.08, -0.02].map((x) => part(cyl(0.012, 0.012, 8), '#7d8890', x, 1.125, 0.062, Math.PI / 2)), part(cyl(0.02, 0.02, 10), '#38b26b', 0.14, 1.125, 0.062, Math.PI / 2),
    // 血壓、心電導線
    part(new T.TorusGeometry(0.09, 0.009, 5, 14, Math.PI), '#4a5560', 0.24, 1.12, 0.02, 0, 0, Math.PI), part(new T.TorusGeometry(0.07, 0.008, 5, 14, Math.PI), '#c94b4b', 0.245, 1.12, -0.02, 0, 0, Math.PI),
  ]);
  M.drug = () => merge([
    part(rbox(0.42, 0.42, 0.3, 0.02), '#dfe5e8', 0, 0.23, 0), part(rbox(0.36, 0.16, 0.012, 0.006), '#c8d1d6', 0, 0.32, 0.152), part(rbox(0.36, 0.16, 0.012, 0.006), '#c8d1d6', 0, 0.13, 0.152),
    part(rbox(0.44, 0.24, 0.3, 0.035, 3), '#d8343f', 0, 0.57, 0), part(rbox(0.445, 0.02, 0.305, 0.005), '#a8242e', 0, 0.6, 0), part(box(0.045, 0.14, 0.01), '#ffffff', 0, 0.56, 0.152), part(box(0.14, 0.045, 0.01), '#ffffff', 0, 0.56, 0.153),
    ...[-0.14, 0.14].map((x) => part(rbox(0.045, 0.05, 0.02, 0.006), STEEL, x, 0.6, 0.155)), part(new T.TorusGeometry(0.075, 0.014, 6, 14, Math.PI), DARK, 0, 0.69, 0),
  ]);
  // 物資櫃：上半玻璃門看得到存貨，下半鐵門
  M.cabinet = () => {
    const l = [part(rbox(0.94, 1.78, 0.03, 0.01), '#b9c6b2', 0, 0.91, -0.205), part(rbox(0.94, 0.05, 0.44, 0.012), '#c9d4c2', 0, 1.79, 0), part(rbox(0.94, 0.1, 0.44, 0.012), '#8d9a86', 0, 0.06, 0), part(rbox(0.94, 0.74, 0.42, 0.012), '#c9d4c2', 0, 0.48, 0)];
    for (const x of [-0.455, 0.455]) l.push(part(rbox(0.03, 1.74, 0.44, 0.01), '#c9d4c2', x, 0.92, 0));
    for (const y of [0.86, 1.16, 1.46]) l.push(part(rbox(0.88, 0.02, 0.38, 0.006), '#eef2ee', 0, y, -0.01));
    [['#ffffff', '#8fc7e8', '#f2c0c8', '#ffffff'], ['#d9b27a', '#ffffff', '#9fd2b4', '#8fc7e8'], ['#f0823f', '#ffffff', '#ffffff', '#b9a5e0']].forEach((r, i) => r.forEach((c, k) => { const h = 0.12 + ((i * 3 + k * 5) % 4) * 0.03; l.push(part(rbox(0.17, h, 0.24, 0.01), c, -0.32 + k * 0.213, 0.875 + i * 0.3 + h / 2, -0.02)); }));
    for (const s of [-1, 1]) l.push(part(rbox(0.43, 0.68, 0.016, 0.008), '#b4c1ac', s * 0.222, 0.48, 0.215), part(rbox(0.018, 0.12, 0.03, 0.007), DARK, s * 0.04, 0.6, 0.232), ...[0.86, 1.755].map((y) => part(rbox(0.43, 0.035, 0.018, 0.006), '#8d9a86', s * 0.222, y, 0.215)), ...[0.02, 0.425].map((x) => part(rbox(0.026, 0.9, 0.018, 0.006), '#8d9a86', s * x, 1.31, 0.215)), part(rbox(0.018, 0.12, 0.03, 0.007), DARK, s * 0.04, 1.2, 0.232));
    return merge(l);
  };
  // 照明燈光：三腳架＋雙 LED 燈頭（發光面見 lightG）
  M.light = () => merge([
    part(cyl(0.02, 1.35, 8), DARK, 0, 1.12, 0), part(cyl(0.032, 0.1, 10), '#ffc93c', 0, 0.62, 0), part(cyl(0.032, 0.08, 10), '#ffc93c', 0, 1.2, 0),
    ...[0.5, 2.6, 4.7].map((a) => { const g = cyl(0.014, 0.72, 6); g.rotateX(-0.6); g.rotateY(a); return part(g, DARK, Math.sin(a) * 0.2, 0.33, Math.cos(a) * 0.2); }),
    part(rbox(0.62, 0.03, 0.03, 0.01), DARK, 0, 1.8, 0), ...[-0.17, 0.17].flatMap((x) => [part(rbox(0.29, 0.22, 0.07, 0.02), '#ffc93c', x, 1.8, 0.05, 0.12), ...[-0.08, -0.03, 0.02, 0.07].map((q) => part(box(0.24, 0.014, 0.05), '#5b636b', x, 1.8 + q, 0.0))]),
  ]);
  M.lightG = () => merge([-0.17, 0.17].map((x) => part(rbox(0.24, 0.17, 0.012, 0.005), '#fffdf0', x, 1.795, 0.088, 0.12)));
  // 冷氣：移動式，出風口在上方，後面有排風管
  M.fan = () => merge([
    part(rbox(0.44, 0.84, 0.36, 0.06, 3), '#f5f8f9', 0, 0.5, 0), part(rbox(0.36, 0.13, 0.03, 0.012), '#6f8794', 0, 0.8, 0.168), ...[0.765, 0.8, 0.835].map((y) => part(rbox(0.34, 0.012, 0.03, 0.005), '#dfe8ec', 0, y, 0.182, 0.35)),
    part(rbox(0.3, 0.05, 0.012, 0.005), '#2b3a44', 0, 0.68, 0.178), part(rbox(0.07, 0.022, 0.008, 0.003), '#6fe0ff', -0.08, 0.68, 0.185), part(rbox(0.3, 0.3, 0.012, 0.006), '#dde6ea', 0, 0.34, 0.178), ...[0.24, 0.29, 0.34, 0.39, 0.44].map((y) => part(box(0.26, 0.012, 0.012), '#b7c6ce', 0, y, 0.184)),
    ...[0.62, 0.68, 0.74, 0.8].map((y, i) => part(cyl(0.075, 0.04, 14), i % 2 ? '#c9d2d7' : '#e3e9ec', 0, y, -0.2 - i * 0.012)), ...wheels(0.16, 0.11, 0.035),
  ]);
  // 延長線尾端的插座
  M.strip = () => merge([part(rbox(0.34, 0.07, 0.12, 0.02), '#f07d1a', 0, 0.045, 0), ...[-0.1, 0, 0.1].map((x) => part(rbox(0.07, 0.012, 0.07, 0.006), '#2b3036', x, 0.082, 0)), part(cyl(0.01, 0.01, 8), '#ff4b3a', 0.152, 0.084, 0)]);
  // 發電機：開放式車架、油箱、引擎、排氣管、插座面板
  M.gen = () => {
    const l = [], tube = (x0, y0, z0, x1, y1, z1, c = '#2f363d', r = 0.02) => { const d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0), g = cyl(r, d.length(), 8); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); l.push(part(g, c, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
    for (const z of [-0.29, 0.29]) { tube(-0.45, 0.14, z, 0.45, 0.14, z); tube(-0.45, 0.78, z, 0.45, 0.78, z); for (const x of [-0.45, 0.45]) tube(x, 0.14, z, x, 0.78, z); }
    for (const x of [-0.45, 0.45]) { tube(x, 0.14, -0.29, x, 0.14, 0.29); tube(x, 0.78, -0.29, x, 0.78, 0.29); }
    l.push(part(rbox(0.78, 0.17, 0.5, 0.06, 3), '#f2b51d', 0, 0.68, 0), part(cyl(0.05, 0.035, 14), '#22272c', 0.18, 0.78, 0), part(rbox(0.3, 0.012, 0.18, 0.006), '#d99a10', -0.16, 0.768, 0));
    l.push(part(rbox(0.36, 0.34, 0.34, 0.03), '#5d666e', -0.18, 0.36, 0), ...[0.24, 0.29, 0.34, 0.39, 0.44].map((y) => part(rbox(0.38, 0.018, 0.37, 0.006), '#7f8a93', -0.18, y, 0)), part(cyl(0.15, 0.05, 20), '#d8343f', -0.18, 0.36, 0.2, Math.PI / 2), part(cyl(0.06, 0.06, 14), '#22272c', -0.18, 0.36, 0.215, Math.PI / 2));
    l.push(part(cyl(0.15, 0.34, 18), '#8d979f', 0.2, 0.33, -0.02, 0, 0, Math.PI / 2), part(rbox(0.34, 0.26, 0.03, 0.01), '#e9edf0', 0.22, 0.42, 0.27), ...[0.12, 0.22, 0.32].map((x) => part(rbox(0.07, 0.07, 0.014, 0.008), '#2b3036', x, 0.38, 0.29)), part(cyl(0.025, 0.014, 12), '#ffffff', 0.13, 0.5, 0.29, Math.PI / 2), part(rbox(0.08, 0.03, 0.014, 0.005), '#d8343f', 0.26, 0.5, 0.29));
    l.push(part(rbox(0.12, 0.13, 0.34, 0.03), '#9aa3aa', -0.4, 0.5, -0.03), part(cyl(0.024, 0.1, 8), '#4a5259', -0.47, 0.52, -0.17, 0, 0, Math.PI / 2));
    for (const z of [-0.35, 0.35]) l.push(part(cyl(0.13, 0.07, 18), '#23282d', -0.36, 0.13, z, Math.PI / 2), part(cyl(0.06, 0.075, 12), '#c6cdd2', -0.36, 0.13, z, Math.PI / 2));
    for (const z of [-0.24, 0.24]) { l.push(part(rbox(0.05, 0.13, 0.05, 0.01), '#23282d', 0.4, 0.065, z)); tube(0.45, 0.6, z, 0.7, 0.66, z, '#2f363d', 0.016); } tube(0.7, 0.66, -0.24, 0.7, 0.66, 0.24, '#22272c', 0.022);
    return merge(l);
  };
  M.jerry = () => merge([part(rbox(0.17, 0.42, 0.33, 0.03, 3), '#c9302f', 0, 0.22, 0), part(rbox(0.175, 0.2, 0.02, 0.006), '#a52322', 0, 0.22, 0, Math.PI / 4), part(rbox(0.175, 0.2, 0.02, 0.006), '#a52322', 0, 0.22, 0, -Math.PI / 4), part(rbox(0.04, 0.03, 0.2, 0.012), '#a52322', 0, 0.48, -0.02), part(cyl(0.03, 0.06, 10), '#f2c52b', 0, 0.45, 0.13, 0.4)]);
  // 移動式 X 光機：機身、立柱、懸臂、球管
  M.xraym = () => merge([
    part(rbox(0.56, 0.62, 0.76, 0.05, 3), '#eef2f4', 0, 0.46, -0.24), part(rbox(0.5, 0.05, 0.5, 0.02), '#4f7fc0', 0, 0.79, -0.24), part(rbox(0.36, 0.24, 0.025, 0.012), '#24313b', 0, 0.94, -0.46, -0.5), part(rbox(0.3, 0.18, 0.01, 0.004), '#8fd6ef', 0, 0.947, -0.445, -0.5),
    ...[-0.29, 0.29].flatMap((x) => [part(cyl(0.16, 0.06, 18), '#2b3238', x, 0.165, -0.4, 0, 0, Math.PI / 2), part(cyl(0.07, 0.07, 14), '#c6cdd2', x, 0.165, -0.4, 0, 0, Math.PI / 2), part(cyl(0.07, 0.05, 14), '#2b3238', x, 0.075, 0.22, 0, 0, Math.PI / 2)]),
    part(rbox(0.13, 1.75, 0.13, 0.03), '#d3dbe0', 0, 1.1, 0.08), part(rbox(0.09, 0.09, 0.95, 0.03), '#4f7fc0', 0, 1.82, 0.5), part(rbox(0.3, 0.2, 0.26, 0.05, 3), '#e3e9ec', 0, 1.74, 0.92), part(rbox(0.2, 0.14, 0.2, 0.02), '#3a454e', 0, 1.6, 0.92), part(rbox(0.13, 0.02, 0.13, 0.006), '#fff4c4', 0, 1.525, 0.92), part(cyl(0.016, 0.5, 8), '#2b3238', 0, 0.86, -0.68, 0, 0, Math.PI / 2),
  ]);
  // 鉛屏風：放射師站在後面操作
  M.screen = () => merge([part(rbox(1.1, 1.75, 0.06, 0.02), '#7fa0c4', 0, 1.0, 0), part(rbox(0.62, 0.36, 0.07, 0.015), '#d9eef5', 0, 1.52, 0), part(rbox(1.16, 0.06, 0.1, 0.02), STEEL, 0, 0.14, 0), ...[-0.48, 0.48].flatMap((x) => [part(rbox(0.06, 0.05, 0.42, 0.015), DARK, x, 0.09, 0), ...[-0.18, 0.18].map((z) => part(cyl(0.035, 0.03, 10), DARK, x, 0.036, z, 0, 0, Math.PI / 2))]), part(cyl(0.09, 0.012, 20), '#ffd23f', 0, 0.86, 0.036, Math.PI / 2), part(cyl(0.022, 0.016, 12), '#22272c', 0, 0.86, 0.04, Math.PI / 2)]);
  // 麻醉機（手術室內建）
  M.anesth = () => merge([part(rbox(0.56, 0.8, 0.46, 0.03), '#e8edf0', 0, 0.52, 0), part(rbox(0.52, 0.03, 0.5, 0.01), '#5f9fb5', 0, 0.93, 0.02), part(rbox(0.4, 0.28, 0.08, 0.02), '#cfd8de', 0, 1.24, -0.08), part(rbox(0.34, 0.21, 0.01, 0.004), '#123038', 0, 1.25, -0.035), ...[['#46e08a', 1.3], ['#ffd23f', 1.25], ['#5bc8ff', 1.2]].map(([c, y]) => part(box(0.28, 0.01, 0.006), c, 0, y, -0.028)), part(rbox(0.05, 0.3, 0.05, 0.01), STEEL, 0, 1.05, -0.12), part(cyl(0.07, 0.2, 14, 0.055), '#3b7fb0', 0.17, 1.04, 0.1), part(cyl(0.05, 0.55, 12), '#3f8a56', -0.32, 0.5, -0.1), part(cyl(0.05, 0.55, 12), '#4a7fc4', -0.32, 0.5, 0.06), ...wheels(0.23, 0.17)]);
  // 除污淋浴架
  M.shower = () => {
    const l = [], P = '#e8a41c'; for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) l.push(part(cyl(0.022, 2.15, 8), P, x, 1.08, z));
    for (const s of [-0.5, 0.5]) l.push(part(cyl(0.022, 1, 8), P, s, 2.15, 0, Math.PI / 2), part(cyl(0.022, 1, 8), P, 0, 2.15, s, 0, 0, Math.PI / 2));
    l.push(part(cyl(0.022, 1, 8), '#5fa8d8', 0, 2.15, 0, 0, 0, Math.PI / 2), part(cyl(0.09, 0.05, 16, 0.03), '#cfd8de', 0, 2.1, 0), part(rbox(1.06, 0.05, 1.06, 0.02), '#3f86b8', 0, 0.03, 0), part(rbox(0.94, 0.012, 0.94, 0.005), '#8cc4e6', 0, 0.056, 0));
    return merge(l);
  };
  // 分區的陳設（純裝飾，靠區塊邊邊放，不影響模擬）
  M.desk = () => merge([
    part(rbox(1.3, 0.04, 0.6, 0.015), '#d9b98c', 0, 0.74, 0), part(rbox(0.04, 0.72, 0.54, 0.01), STEEL, -0.6, 0.37, 0), part(rbox(0.04, 0.72, 0.54, 0.01), STEEL, 0.6, 0.37, 0),
    part(rbox(1.2, 0.36, 0.02, 0.008), '#c4a274', 0, 0.54, -0.26),
    part(rbox(0.36, 0.02, 0.25, 0.008), '#48525c', -0.1, 0.77, 0.06), part(rbox(0.36, 0.24, 0.015, 0.008), '#48525c', -0.1, 0.89, -0.09, -0.2), part(box(0.32, 0.2, 0.004), '#9fd3ea', -0.1, 0.892, -0.079, -0.2),
    part(box(0.21, 0.012, 0.29), '#ffffff', 0.34, 0.767, 0.04, 0, 0.2), part(cyl(0.035, 0.09, 10), '#d8574a', 0.52, 0.8, -0.12),
  ]);
  M.shelf = (cols) => {
    const l = [];
    for (const x of [-0.58, 0.58]) for (const z of [-0.18, 0.18]) l.push(part(box(0.035, 1.6, 0.035), STEEL, x, 0.8, z));
    [0.16, 0.62, 1.08, 1.54].forEach((y, i) => {
      l.push(part(rbox(1.2, 0.03, 0.42, 0.008), '#dde3e7', 0, y, 0));
      if (i < 3) [-0.42, -0.14, 0.15, 0.42].forEach((x, j) => {
        const h = 0.2 + ((i * 7 + j * 5) % 4) * 0.035;
        l.push(part(rbox(0.23, h, 0.3, 0.012), cols[(i * 3 + j * 2) % cols.length], x, y + 0.02 + h / 2, 0));
      });
    });
    return merge(l);
  };
  M.bins = () => merge([['#d9363e', -0.36], ['#e8c22e', 0.02], ['#4b8f5b', 0.4]].flatMap(([c, x]) => [
    part(cyl(0.15, 0.5, 14, 0.18), c, x, 0.27, 0), part(cyl(0.19, 0.05, 14, 0.17), DARK, x, 0.55, 0)]));
  M.table = () => merge([
    part(cyl(0.45, 0.04, 24), '#e8d7bd', 0, 0.72, 0), part(cyl(0.04, 0.7, 8), STEEL, 0, 0.36, 0), part(cyl(0.26, 0.03, 16), DARK, 0, 0.03, 0),
    part(cyl(0.035, 0.2, 8), '#6fc1e0', 0.12, 0.84, 0.05), part(cyl(0.035, 0.2, 8), '#6fc1e0', 0.2, 0.84, -0.08), part(rbox(0.2, 0.09, 0.14, 0.02), '#d98b4a', -0.15, 0.785, 0.02),
  ]);
  M.sink = () => merge([
    part(rbox(0.95, 0.8, 0.46, 0.02), '#cfd9d6', 0, 0.42, 0), part(rbox(1.0, 0.06, 0.5, 0.02), '#eef2f3', 0, 0.84, 0), part(rbox(0.66, 0.05, 0.3, 0.02), '#8fa9b3', 0, 0.86, 0.02),
    part(cyl(0.016, 0.22, 8), STEEL, 0, 0.98, -0.17), part(cyl(0.014, 0.16, 8), STEEL, 0, 1.08, -0.1, Math.PI / 2),
  ]);
  M.toilet = () => merge([
    part(rbox(0.36, 0.38, 0.5, 0.08, 3), '#fbfcfc', 0, 0.2, 0.08), part(rbox(0.4, 0.06, 0.52, 0.03, 3), '#ffffff', 0, 0.41, 0.08), part(rbox(0.4, 0.36, 0.17, 0.03), '#fbfcfc', 0, 0.58, -0.22),
  ]);
  M.tree = (seed) => {
    const r = mulberry32(seed), l = [part(cyl(0.13, 2.1, 8, 0.09), '#7d6148', 0, 1.05, 0)], lo = C('#4d7440'), hi = C('#8fb368'), t = new T.Color(), n = new T.Vector3();
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, d = i ? 0.5 + r() * 0.6 : 0, s = 0.7 + r() * 0.42, x = Math.cos(a) * d, y = 2.45 + r() * 1.15 + (i ? 0 : 0.75), z = Math.sin(a) * d;
      const g = part(new T.IcosahedronGeometry(1, 3), '#ffffff'), p = g.attributes.position, nr = g.attributes.normal, c = g.attributes.color;
      for (let k = 0; k < p.count; k++) {
        n.set(p.getX(k), p.getY(k), p.getZ(k)).normalize();
        const w = 1 + (Math.sin(n.x * 9 + i) * Math.sin(n.y * 8 + i * 2) * Math.sin(n.z * 9)) * 0.16, wy = y + n.y * s * 0.86 * w;
        p.setXYZ(k, x + n.x * s * w, wy, z + n.z * s * w); nr.setXYZ(k, n.x, n.y, n.z);
        t.copy(lo).lerp(hi, Math.max(0, Math.min(1, (wy - 1.7) / 2.6 + (w - 1) * 1.4))); c.setXYZ(k, t.r, t.g, t.b);
      }
      l.push(g);
    }
    return merge(l);
  };

  Object.assign(V3, { part, merge, rbox, box, cyl, ball, cap, mat, M });
})();
