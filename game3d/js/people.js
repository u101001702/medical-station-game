// 人物：每個模擬中的患者、家屬、工作人員對應一個 3D 人。
// 模擬 1× 就是現實的 40 倍速，直接照座標擺人會瞬間移動；所以記下每個人走過的路線，讓 3D 人沿路線走（會晚一兩秒到，數據不受影響）。
(() => {
  const T = THREE, { part, merge, rbox, box, cyl, ball, cap, mat, M, X, Z, heightAt } = V3;
  const CAP = 280, C = CELL_M;
  const W = '#ffffff', SHOE = '#3c4148';
  // ---- 身體零件（白色部分會染成衣服、皮膚的顏色）----
  const HIP = 0.86, SEG = 0.41, SHX = 0.205, SHY = 0.47;
  const scaleG = (g, x, y, z) => { g.scale(x, y, z); return g; };
  const PARTS = {
    torso: () => merge([part(scaleG(cap(0.165, 0.24, 12), 1.16, 1, 0.78), W, 0, 0.29, 0), part(scaleG(cap(0.15, 0.06, 12), 1.1, 1, 0.82), W, 0, 0.06, 0)]),
    head: () => merge([part(scaleG(ball(0.135, 16), 0.93, 1.08, 0.97), W, 0, 0.2, 0.01), part(cyl(0.055, 0.12, 10), W, 0, 0.05, 0), part(ball(0.017, 6), '#2b2b30', -0.05, 0.21, 0.134), part(ball(0.017, 6), '#2b2b30', 0.05, 0.21, 0.134), part(ball(0.02, 6), '#f0d0bd', 0, 0.175, 0.145)]),
    hair: () => { const g = new T.SphereGeometry(0.152, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.5); g.rotateX(-0.42); return merge([part(scaleG(g, 0.95, 1.08, 1), W, 0, 0.215, -0.004)]); },
    bob: () => { const g = new T.SphereGeometry(0.158, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62); g.rotateX(-0.62); return merge([part(scaleG(g, 1, 1.1, 1), W, 0, 0.205, -0.008), part(scaleG(cap(0.09, 0.1, 10), 1.3, 1, 0.6), W, 0, 0.1, -0.09)]); },
    mask: () => { const g = new T.SphereGeometry(0.142, 12, 6, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.5, Math.PI * 0.3); return merge([part(scaleG(g, 0.93, 1.08, 1), W, 0, 0.19, 0.012)]); },
    coat: () => merge([part(scaleG(new T.CylinderGeometry(0.17, 0.24, 0.5, 14, 1, true), 1.15, 1, 0.95), W, 0, -0.12, 0), part(box(0.012, 0.3, 0.01), '#c9d3d8', 0, 0.3, 0.13), part(rbox(0.09, 0.07, 0.012, 0.005), '#dfe8ec', 0.1, 0.33, 0.128)]),
    thigh: () => merge([part(cap(0.078, 0.29, 10), W, 0, -0.2, 0)]),
    shin: () => merge([part(cap(0.062, 0.28, 10), W, 0, -0.18, 0), part(rbox(0.1, 0.085, 0.24, 0.035, 1), SHOE, 0, -0.4, 0.045)]),
    uarm: () => merge([part(cap(0.056, 0.2, 10), W, 0, -0.12, 0)]),
    farm: () => merge([part(cap(0.045, 0.17, 10), W, 0, -0.11, 0)]),
    hand: () => merge([part(scaleG(ball(0.05, 8), 0.85, 1.15, 0.7), W, 0, -0.26, 0)]),
    sheet: () => merge([part(scaleG(cap(0.23, 1.3, 14), 1.05, 1, 0.62), W, 0, 0.92, 0.0)]),
  };
  const TWO = ['thigh', 'shin', 'uarm', 'farm', 'hand'];
  const SKIN = ['#f1cba9', '#e9bd97', '#ddab84', '#f5d5b8'], HAIR = ['#2a2523', '#3a2f2a', '#1f1f22', '#54453a', '#8c8782'];
  const SHIRT = ['#6d9bc9', '#cf7d6b', '#8fae76', '#d9b25f', '#9a86bd', '#5fa3a0', '#c98aa5', '#e4e0d6', '#7a8794', '#b56b4e'], PANTS = ['#46546a', '#5b5148', '#2f3a4a', '#7d7566', '#3f4d46'];
  // ---- 職類服裝：top 上衣、arm 袖子、leg 褲子、coat 白袍；其餘是配件 ----
  const DRESS = {
    doc: { top: '#eaf2f6', arm: '#fbfdfe', leg: '#3f5f72', coat: '#fbfdfe', steth: 1, badge: 1 }, nurse: { top: '#f08fb4', leg: '#f3a8c4', badge: 1 }, pharm: { top: '#d9efe2', arm: '#e6f8ec', leg: '#5d7468', coat: '#dcf3e4', badge: 1 },
    admin: { top: '#f1eefb', arm: '#f1eefb', leg: '#3a3f55', vest: '#7d68d6', badge: 1 }, vol: { top: '#f4f1e8', leg: '#4a5a72', vest: '#f5b81f', strip: 1 }, sub: { top: '#2f4468', arm: '#2f4468', leg: '#2b3850', vest: '#ef7424', strip: 1, cap: '#22365a' }, rad: { top: '#7fa0ea', leg: '#47557a', apron: '#24427e', badge: 1 },
    surg: { top: '#2f8f83', arm: '#2f8f83', leg: '#2f7f75', hat: '#25766b', gown: '#36a294', glove: '#e9e2c8' }, ortho: { top: '#2f8f83', arm: '#2f8f83', leg: '#2f7f75', hat: '#25766b', gown: '#36a294', glove: '#e9e2c8' }, anes: { top: '#3f78b0', leg: '#3f78b0', hat: '#2f6090', steth: 1, glove: '#9fc4e6' },
    aide: { top: '#6d7a45', arm: '#6d7a45', leg: '#525b36', cap: '#525b36', band: 1 },
    thief: { top: '#2c3138', arm: '#2c3138', leg: '#22262b', cap: '#1a1d21', mask: '#15181b', glove: '#3a3f45' },
  };
  const PPE = '#f3d64a', KIN = [['#a8a29a', '#5f646b'], ['#9aa7ad', '#6b6258'], ['#b3a8ae', '#4f5661'], ['#a3ab9c', '#625a55'], ['#b5ab98', '#565e69']];
  // 配件：掛在軀幹、頭或擔架上；每個畫面只畫有用到的
  const strap = ([z, h, w]) => { const a = Math.atan2(h, 0.29 - w), L = Math.hypot(h, 0.29 - w); return [part(rbox(w * 2 + 0.02, 0.014, 0.065, 0.006), '#2d3740', 0, h, z), ...[-1, 1].map((s) => part(box(L, 0.012, 0.06), '#2d3740', s * (0.29 + w) / 2, h / 2, z, 0, 0, -s * a)), part(rbox(0.07, 0.022, 0.075, 0.006), '#d8343f', 0.05, h + 0.006, z)]; };
  const ACC = {
    steth: () => { const g = new T.TorusGeometry(0.082, 0.012, 6, 16, Math.PI * 1.25); g.rotateX(-Math.PI / 2); g.rotateY(-Math.PI * 1.625 + Math.PI / 2); return merge([part(g, '#27323b', 0, 0.5, -0.01, 0.28), part(cyl(0.01, 0.17, 6), '#27323b', -0.052, 0.4, 0.13, -0.1, 0, 0.12), part(cyl(0.01, 0.2, 6), '#27323b', 0.055, 0.385, 0.133, -0.08, 0, -0.1), part(cyl(0.027, 0.016, 12), '#c6ced4', 0.066, 0.28, 0.15, Math.PI / 2)]); },
    badge: () => merge([part(box(0.01, 0.19, 0.006), '#3f78b5', -0.03, 0.41, 0.133, -0.1, 0, 0.2), part(box(0.01, 0.19, 0.006), '#3f78b5', 0.03, 0.41, 0.133, -0.1, 0, -0.2), part(rbox(0.066, 0.09, 0.008, 0.003), W, 0, 0.275, 0.148), part(box(0.05, 0.02, 0.002), '#3f78b5', 0, 0.3, 0.153), part(box(0.024, 0.03, 0.002), '#c9a184', -0.012, 0.27, 0.153)]),
    vest: () => merge([part(scaleG(cap(0.175, 0.24, 14), 1.18, 1, 0.84), W, 0, 0.29, 0), part(box(0.012, 0.3, 0.012), '#55606a', 0, 0.26, 0.143), part(new T.ConeGeometry(0.075, 0.12, 3), '#f7f4ec', 0, 0.42, 0.122, Math.PI - 0.12)]),
    strip: () => merge([0.17, 0.3].flatMap((y) => [part(scaleG(new T.CylinderGeometry(0.178, 0.178, 0.036, 20, 1, true), 1.18, 1, 0.83), '#f6f9e6', 0, y, 0)]).concat([-1, 1].map((s) => part(box(0.03, 0.2, 0.008), '#f6f9e6', s * 0.095, 0.38, 0.128, -0.14)))),
    cap: () => { const g = new T.SphereGeometry(0.172, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.5); return merge([part(scaleG(g, 0.97, 0.98, 1.02), W, 0, 0.228, -0.006), part(scaleG(cyl(0.11, 0.012, 18), 1.05, 1, 1), W, 0, 0.232, 0.13, 0.12), part(ball(0.016, 6), W, 0, 0.397, -0.006)]); },
    gown: () => merge([part(scaleG(cap(0.177, 0.24, 14), 1.18, 1, 0.85), W, 0, 0.29, 0), part(scaleG(new T.CylinderGeometry(0.18, 0.245, 0.62, 16, 1, true), 1.15, 1, 0.88), W, 0, -0.09, 0), part(scaleG(new T.CylinderGeometry(0.186, 0.189, 0.03, 16, 1, true), 1.16, 1, 0.88), '#d9dfe3', 0, 0.13, 0)]),
    apron: () => { const g = new T.CylinderGeometry(0.18, 0.235, 0.66, 16, 1, true, -1.25, 2.5); return merge([part(scaleG(g, 1.16, 1, 0.9), W, 0, 0.02, 0.012), part(scaleG(new T.CylinderGeometry(0.183, 0.189, 0.045, 18, 1, true), 1.16, 1, 0.9), '#e8c63a', 0, 0.12, 0.004), ...[-1, 1].map((s) => part(rbox(0.05, 0.03, 0.27, 0.012), W, s * 0.1, 0.475, 0.0))]); },
    band: () => merge([part(cyl(0.0625, 0.075, 12), '#f7f9fa', 0, -0.13, 0), part(box(0.004, 0.045, 0.014), '#d8343f', -0.062, -0.13, 0), part(box(0.004, 0.014, 0.045), '#d8343f', -0.062, -0.13, 0)]),
    tag: () => merge([part(box(0.006, 0.17, 0.005), '#5c6670', -0.05, 0.4, 0.134, -0.1, 0, 0.25), part(rbox(0.092, 0.135, 0.01, 0.004), W, -0.075, 0.265, 0.147), part(box(0.07, 0.05, 0.003), '#ffffff', -0.075, 0.298, 0.153)]),
    wrap: () => merge([part(scaleG(new T.CylinderGeometry(0.157, 0.16, 0.062, 18, 1, true), 0.97, 1, 1.03), '#fbfaf5', 0, 0.272, -0.003, -0.06), part(scaleG(ball(0.03, 8), 1, 0.9, 0.35), '#c4453a', 0.055, 0.274, 0.152)]),
    legw: () => merge([part(cyl(0.071, 0.17, 12, 0.077), '#fbfaf5', 0, -0.16, 0), part(scaleG(ball(0.03, 8), 1, 1.3, 0.4), '#c4453a', 0.01, -0.15, 0.072)]),
    straps: () => merge([[-0.28, 0.285, 0.2], [0.14, 0.235, 0.17], [0.58, 0.205, 0.15]].flatMap(strap)),
    quilt: () => merge([part(rbox(0.7, 0.3, 1.08, 0.11, 3), W, 0, 0.16, 0.4), part(rbox(0.705, 0.305, 0.14, 0.07, 2), '#ffffff', 0, 0.16, -0.11)]),
    bag: () => merge([part(rbox(0.09, 0.2, 0.24, 0.03, 3), W, 0.27, 0.02, 0.01), part(new T.TorusGeometry(0.21, 0.01, 5, 16, Math.PI), '#4a4038', 0.13, 0.13, 0.0, 0, 0.12, -0.95)]),
    crate: () => merge([part(rbox(0.36, 0.23, 0.26, 0.012), '#c99a5e', 0, 0.17, 0.36), part(box(0.05, 0.232, 0.262), '#e8d2a4', 0, 0.17, 0.36), part(box(0.1, 0.08, 0.003), '#ffffff', -0.1, 0.18, 0.4915), part(box(0.05, 0.016, 0.003), '#d8343f', -0.1, 0.18, 0.493), part(box(0.016, 0.05, 0.003), '#d8343f', -0.1, 0.18, 0.493)]),
    trash: () => merge([part(scaleG(ball(0.17, 14), 1, 1.15, 0.9), '#d5303a', 0.33, -0.28, 0.07), part(cyl(0.03, 0.1, 8, 0.055), '#b3242d', 0.33, -0.06, 0.07), part(box(0.09, 0.07, 0.004), '#ffd23f', 0.33, -0.26, 0.222)]),
    mop: () => merge([part(cyl(0.014, 1.35, 8), '#c9a071', 0, 0.66, 0.5, 0.42), part(rbox(0.36, 0.05, 0.13, 0.02), '#5d7f95', 0, 0.045, 0.77), part(rbox(0.34, 0.03, 0.12, 0.01), '#e9f1f4', 0, 0.018, 0.77)]),
    clip: () => merge([part(rbox(0.2, 0.27, 0.012, 0.005), '#8a5a34', -0.05, 0.26, 0.3, -0.75), part(box(0.17, 0.22, 0.006), '#ffffff', -0.05, 0.268, 0.306, -0.75), part(rbox(0.07, 0.025, 0.02, 0.006), '#aab4bb', -0.05, 0.352, 0.216, -0.75)]),
  };

  let inst = null, ai = null, an = {}, stretch = null, marks = null, atlas = null, actors = new Map(), free = [], scene = null, toks = [];
  const ZERO = new T.Matrix4().makeScale(0, 0, 0), col = new T.Color();

  function init(sc) {
    scene = sc; inst = {}; const m = mat({ roughness: 0.82 });
    for (const k in PARTS) { const n = CAP * (TWO.includes(k) ? 2 : 1), im = new T.InstancedMesh(PARTS[k](), k === 'coat' ? mat({ roughness: 0.82, side: T.DoubleSide }) : m, n); im.castShadow = k !== 'mask' && k !== 'hand'; im.receiveShadow = true; im.frustumCulled = false; for (let i = 0; i < n; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, col.set('#fff')); } im.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(im); inst[k] = im; }
    ai = {}; const am = mat({ roughness: 0.8, side: T.DoubleSide }); for (const k in ACC) { const im = new T.InstancedMesh(ACC[k](), am, CAP); im.castShadow = ['gown', 'crate', 'trash', 'quilt', 'cap'].includes(k); im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.setColorAt(0, col.set(W)); im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.instanceColor.setUsage(T.DynamicDrawUsage); scene.add(im); ai[k] = im; }
    stretch = new T.InstancedMesh(M.stretcher(), mat({ roughness: 0.6 }), 64); stretch.castShadow = stretch.receiveShadow = true; stretch.frustumCulled = false; stretch.count = 0; scene.add(stretch);
    makeMarks(); free = Array.from({ length: CAP }, (_, i) => CAP - 1 - i);
  }

  // ---- 頭上的標記：患者看顏色，工作人員看職稱 ----
  const TILE = {}, GRID = 8, TS = 128;
  function drawAtlas() {
    const cv = atlas.image, x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); let n = 0;
    const next = (key, fn) => { const i = TILE[key] ?? (TILE[key] = n); n = i + 1; x.save(); x.translate((i % GRID) * TS + TS / 2, Math.floor(i / GRID) * TS + TS / 2); fn(); x.restore(); };
    const F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    for (const r in ROLES) next('r' + r, () => { x.fillStyle = 'rgba(15,28,40,.92)'; x.beginPath(); x.roundRect(-52, -52, 104, 104, 26); x.fill(); x.fillStyle = ROLES[r].color; x.beginPath(); x.roundRect(-45, -45, 90, 90, 20); x.fill(); x.fillStyle = '#0b1d30'; x.font = `900 62px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ROLES[r].ch, 0, 4); });
    const cats = { g: CAT.g.color, y: CAT.y.color, r: CAT.r.color, i: CAT.i.color, b: CAT.b.color, u: '#f4f8ff', c: CONTAM_COL };
    for (const k in cats) for (const v of ['', 'w', 't']) next('c' + k + v, () => {
      const lt = ['y', 'u', 'g'].includes(k); x.fillStyle = '#0b1d30'; x.beginPath(); x.arc(0, 0, 47, 0, 7); x.fill(); x.fillStyle = k === 'b' ? '#fff' : cats[k]; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill(); if (k === 'b') { x.fillStyle = cats.b; x.beginPath(); x.arc(0, 0, 33, 0, 7); x.fill(); }
      x.fillStyle = lt ? '#0b1d30' : '#fff'; if (v === 'w') for (const d of [-20, 0, 20]) { x.beginPath(); x.arc(d, 0, 7.5, 0, 7); x.fill(); } if (v === 't') { x.fillRect(-7, -23, 14, 46); x.fillRect(-23, -7, 46, 14); }
    });
    for (const [k, t] of [['ask', '?'], ['talk', '…']]) next(k, () => { x.fillStyle = '#0b1d30'; x.beginPath(); x.roundRect(-50, -46, 100, 74, 24); x.moveTo(-12, 20); x.lineTo(0, 50); x.lineTo(18, 20); x.fill(); x.fillStyle = k === 'ask' ? '#ffd23f' : '#fff'; x.beginPath(); x.roundRect(-43, -39, 86, 60, 18); x.fill(); x.fillStyle = '#0b1d30'; x.font = `900 54px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 0, k === 'ask' ? -6 : -18); });
    atlas.needsUpdate = true;
  }
  function makeMarks() {
    const cv = document.createElement('canvas'); cv.width = cv.height = GRID * TS; atlas = new T.CanvasTexture(cv); atlas.colorSpace = T.SRGBColorSpace; atlas.generateMipmaps = true; atlas.minFilter = T.LinearMipmapLinearFilter; atlas.anisotropy = 4; drawAtlas();
    if (document.fonts) document.fonts.load('900 62px "Noto Sans TC"', '醫護').then(drawAtlas, () => {});
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', new T.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('iTile', new T.InstancedBufferAttribute(new Float32Array(CAP * 2), 2).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
    const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: atlas } },
      vertexShader: `attribute vec4 iPos; attribute vec2 iTile; varying vec2 vUv; varying float vA; void main(){ vec4 p = viewMatrix * vec4(iPos.xyz, 1.); float s = .46 * max(1., -p.z / 24.); p.xy += position.xy * s; vUv = (vec2(mod(iTile.x, ${GRID}.), ${GRID - 1}. - floor(iTile.x / ${GRID}.)) + uv) / ${GRID}.; vA = iTile.y; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vA; void main(){ vec4 c = texture2D(map, vUv); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb, c.a * vA);
#include <colorspace_fragment>
}` });
    marks = new T.Mesh(g, m); marks.frustumCulled = false; marks.renderOrder = 50; scene.add(marks);
  }

  const acc = (k, m, c) => { const n = an[k]; if (n >= CAP) return; ai[k].setMatrixAt(n, m); ai[k].setColorAt(n, col.set(c || W)); an[k] = n + 1; };

  // ---- 建立、移除 ----
  const pick = (l, r) => l[Math.floor(r() * l.length)];
  const tint = (a, k, c) => { const n = TWO.includes(k) ? 2 : 1; for (let j = 0; j < n; j++) inst[k].setColorAt(a.i * n + j, col.set(c)); inst[k].instanceColor.needsUpdate = true; };
  const ppe = (a, on) => { if (!!a.ppe === on) return; a.ppe = on; tint(a, 'uarm', on ? PPE : a.look.uarm); tint(a, 'farm', on ? PPE : a.look.farm); tint(a, 'hand', on ? '#8fb7de' : a.look.hand); };
  function make(o, kind) {
    if (!free.length) return null; const i = free.pop(), r = mulberry32((kind === 's' ? 9000 : kind === 'f' ? 5000 : 100) + (o.id ?? 0) * 17 + actors.size * 3), d = kind === 's' ? DRESS[o.role] || DRESS.vol : kind === 'x' && o.role ? DRESS[o.role] : null, fam = kind === 'f' || (kind === 'x' && !d);
    const a = { o, kind, i, x: o.x + 0.5, y: o.y + 0.5, tail: [o.x + 0.5, o.y + 0.5], anchor: [o.x + 0.5, o.y + 0.5], q: [], hd: 0, v: 0, ph: r() * 6, pose: null, sh: 0.2, off: [0, 0], scale: 1.04 + (r() - 0.5) * 0.1, age: 0, wait: 0, tok: null, att: null, crewRef: null, long: kind === 's' ? (o.role === 'nurse' ? r() < 0.8 : r() < 0.3) : r() < 0.5, dress: d };
    const skin = pick(SKIN, r), kin = pick(KIN, r), top = d ? d.top : fam ? kin[0] : pick(SHIRT, r), leg = d ? d.leg : fam ? kin[1] : pick(PANTS, r), hair = d && d.hat ? d.hat : pick(HAIR, r), sleeve = d && d.arm ? d.arm : skin; if (kind === 'p') { const q = r(); a.hurt = o.cat === 'i' ? 0 : q < 0.24 ? 1 : q < 0.44 ? 2 : 0; } if (kind === 'f') a.bagC = r() < 0.6 ? pick(['#7a4a3a', '#38485a', '#8c6a3c', '#5a3f5c'], r) : null;
    const set = (k, c) => tint(a, k, c); a.look = { uarm: top, farm: sleeve, hand: d && d.glove ? d.glove : skin };
    set('torso', top); set('head', skin); set('hair', hair); set('bob', hair); set('mask', d && d.mask ? d.mask : '#a9d8ea'); if (o.face !== undefined) a.hd = a.want = o.face; set('coat', d && d.coat ? d.coat : W); set('thigh', leg); set('shin', leg); set('uarm', top); set('farm', sleeve); set('hand', a.look.hand); set('sheet', '#e9ecef');
    actors.set(o, a); return a;
  }
  function hide(a) { for (const k in inst) { const n = TWO.includes(k) ? 2 : 1; for (let j = 0; j < n; j++) inst[k].setMatrixAt(a.i * n + j, ZERO); } }
  function kill(a) { hide(a); free.push(a.i); actors.delete(a.o); }
  function clear() { [...actors.values()].forEach(kill); toks = []; if (stretch) stretch.count = 0; if (ai) for (const k in ai) ai[k].count = 0; if (marks) marks.geometry.instanceCount = 0; flush(); }
  const flush = () => { let n = 0; for (const a of actors.values()) n = Math.max(n, a.i + 1); for (const k in inst) { inst[k].count = n * (TWO.includes(k) ? 2 : 1); inst[k].instanceMatrix.needsUpdate = true; } };

  // ---- 記錄路線：每個模擬時間步之後呼叫，只讀不寫 ----
  const now = () => performance.now();
  const flushTail = (a) => { if (a.tail[0] !== a.anchor[0] || a.tail[1] !== a.anchor[1]) { a.q.push({ x: a.tail[0], y: a.tail[1], t: now() }); a.anchor = a.tail.slice(); } };
  function track(a, o) { const x = o.x + 0.5, y = o.y + 0.5; if (x === a.tail[0] && y === a.tail[1]) return; a.tail = [x, y]; if (Math.hypot(x - a.anchor[0], y - a.anchor[1]) >= 0.45) { a.q.push({ x, y, t: now() }); a.anchor = [x, y]; } }
  function record(sim) {
    for (const o of sim.agents) {
      let a = actors.get(o); if (o.gone) { if (a && !a.leaving) { track(a, o); endCarry(a); a.leaving = true; } continue; }
      if (!a) { if (!(a = make(o, 'p'))) continue; if (o.str && V3.amb) V3.amb.arrive(a); } const c = o.carried && o.carry ? o.carry : null;
      if (a.crewRef && a.crewRef !== c) { track(a, o); endCarry(a); }
      if (c && !a.crewRef) { flushTail(a); const crew = c.crew.concat(c.fam ? [c.fam] : []).map((s) => actors.get(s) || make(s, s.fam ? 'f' : 's')).filter(Boolean), tok = { n: crew.length, joined: 0, crew, p: a, on: false, done: false }; a.q.push({ ev: 'pick', tok, t: now() }); crew.forEach((s) => { flushTail(s); s.q.push({ ev: 'join', tok, t: now() }); }); a.crewRef = c; a.crewTok = tok; }
      track(a, o);
    }
    for (const s of sim.staff) { const a = actors.get(s) || make(s, 's'); if (!a) continue; const h = holding(s); if (h !== a.hq) { a.hq = h; flushTail(a); a.q.push({ ev: 'hold', v: h, t: now() }); } if (!s.follow) track(a, s); }
    for (const f of sim.fams) { let a = actors.get(f); if (f.gone) { if (a) a.leaving = true; continue; } if (!a && !(a = make(f, 'f'))) continue; track(a, f); }
  }
  // 手上搬的東西：物資箱、垃圾袋
  const holding = (s) => { const t = s.state === 'busy' ? s.task : null; return !t ? null : (t.k === 'fetch' && t.back) || (t.k === 'restock' && t.got) ? 'crate' : t.k === 'waste' && t.got ? 'trash' : null; };
  function endCarry(a) { if (!a.crewRef) return; flushTail(a); a.q.push({ ev: 'drop', tok: a.crewTok, t: now() }); a.crewRef = null; a.crewTok = null; }
  // 直接對齊到目前位置（剛切到 3D、跳到結束時用）
  function snap(sim) { clear(); for (const o of sim.agents) if (!o.gone) { const a = make(o, 'p'); if (a && o.carried && o.carry) { const crew = o.carry.crew.concat(o.carry.fam ? [o.carry.fam] : []).map((s) => actors.get(s) || make(s, s.fam ? 'f' : 's')).filter(Boolean), tok = { n: crew.length, joined: crew.length, crew, p: a, on: true, done: false }; a.tok = tok; a.crewRef = o.carry; a.crewTok = tok; crew.forEach((s, i) => { s.att = tok; s.ai = i; }); } } sim.staff.forEach((s) => { const a = actors.get(s) || make(s, 's'); if (a) a.held = a.hq = holding(s); }); sim.fams.forEach((f) => f.gone || actors.has(f) || make(f, 'f')); }

  // ---- 每個畫面更新 ----
  const P0 = { hip: HIP, lean: 0, head: 0, tl: 0, tr: 0, kl: 0, kr: 0, al: 0.06, ar: 0.06, el: 0.18, er: 0.18, lie: 0, out: 0.09 }, KEYS = Object.keys(P0);
  const POSE = {
    stand: P0, sit: { ...P0, hip: 0.53, tl: 1.42, tr: 1.42, kl: 1.4, kr: 1.4, al: 0.42, ar: 0.42, el: 0.75, er: 0.75, lean: -0.04 },
    sitbed: { ...P0, hip: 0.7, tl: 1.35, tr: 1.35, kl: 1.1, kr: 1.1, al: 0.3, ar: 0.3, el: 0.5, er: 0.5, lean: 0.06 },
    hold: { ...P0, al: 0.62, ar: 0.62, el: 0.95, er: 0.95, out: -0.06 }, bagR: { ...P0, ar: 0.05, er: 0.1, out: 0.16 },
    lie: { ...P0, lie: 1, out: 0.16, al: -0.15, ar: -0.15, el: 0.1, er: 0.1, tl: -0.11, tr: -0.11, kl: -0.09, kr: -0.09 },
    floor: { ...P0, hip: 0.13, tl: 1.5, tr: 1.62, kl: 0.06, kr: 0.5, al: -0.35, ar: 0.55, el: 0.15, er: 0.9, lean: -0.12, head: 0.25, out: 0.2 }, kneel: { ...P0, hip: 0.5, tl: 0.12, tr: 0.12, kl: 1.62, kr: 1.62, lean: 0.42, head: 0.4, al: 1.25, ar: 1.25, el: 2.1, er: 2.1, out: 0.62 },
    weep: { ...P0, lean: 0.12, head: 0.42, al: 1.25, ar: 1.25, el: 2.1, er: 2.1, out: 0.62 }, comfort: { ...P0, lean: 0.5, head: 0.2, al: 0.75, ar: 1.0, el: 0.3, er: 0.4 }, hands: { ...P0, al: 2.75, ar: 2.75, el: 0.35, er: 0.35, out: -0.25 }, grab: { ...P0, lean: 0.55, al: 1.1, ar: 1.1, el: 0.3, er: 0.3 }, carry: { ...P0, al: 0.12, ar: 0.12, el: 0.2, er: 0.2, out: 0.2 },
  };
  const angTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  const inBed = (b, x, y) => x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;
  const at = (a) => a.q.length === 0 && Math.abs(a.x - a.tail[0]) < 0.03 && Math.abs(a.y - a.tail[1]) < 0.03;

  const MAXLAG = 7000;
  function catchUp(a) { a.held = a.hq; for (const q of a.q) if (q.ev === 'drop' || q.ev === 'pick') endTok(q.tok, q.ev === 'drop' || a.crewTok !== q.tok); if (a.tok && a.tok !== a.crewTok) { endTok(a.tok, true); a.tok = null; } if (a.crewTok) { a.tok = a.crewTok; a.tok.on = true; } a.q = a.q.filter((q) => q.ev === 'join' && !q.tok.done).slice(-1); a.x = a.tail[0]; a.y = a.tail[1]; a.anchor = a.tail.slice(); a.wait = 0; V3.caught = (V3.caught || 0) + 1; }
  function endTok(tok, done) { if (!done) return; tok.done = true; tok.crew.forEach((s) => { if (s.att === tok) s.att = null; }); }
  // 只在畫面上出現的人（小偷、崩潰的家屬）：照 fx.js 給的路線自己走
  function walkX(a, dt, spd) {
    const o = a.o; if (sim && !sim.running) dt = 0; let left = (o.v * dt * Math.max(1, Math.min(3, spd))) / C, went = 0;
    while (o.path.length && left > 0) { const [tx, ty] = o.path[0], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); if (d > 0.02) a.want = Math.atan2(dx, dy); if (d <= left) { a.x = tx; a.y = ty; o.path.shift(); left -= d; went += d; } else { a.x += (dx / d) * left; a.y += (dy / d) * left; went += left; left = 0; } }
    a.tail = [a.x, a.y]; a.held = o.held; a.v = went > 1e-4 ? (went * C) / dt : 0;
  }
  function move(a, dt, spd) {
    if (a.kind === 'x') { walkX(a, dt, spd); return; }
    if (a.hold) { a.v = 0; return; }
    if (a.att) { if (a.att.done) a.att = null; else return; }
    if (a.q.length && now() - a.q[0].t > MAXLAG) catchUp(a); let L = 0, px = a.x, py = a.y; for (const q of a.q) if (!q.ev) { L += Math.hypot(q.x - px, q.y - py); px = q.x; py = q.y; } L += Math.hypot(a.tail[0] - px, a.tail[1] - py);
    const lag = a.q.length ? now() - a.q[0].t : 0; let v = Math.min(Math.max((L * C) / 0.8, 1.15), 6.5 + 3 * spd); if (lag > 2600) v *= 1 + (lag - 2600) / 900;
    let left = (v * dt) / C, went = 0;
    for (let guard = 0; guard < 4000 && left > 1e-5; guard++) {
      const q = a.q[0];
      if (q && q.ev) {
        if (q.ev === 'hold') { a.held = q.v; a.q.shift(); continue; }
        if (q.ev === 'join') { a.q.shift(); if (q.tok.done) continue; a.att = q.tok; a.ai = q.tok.crew.indexOf(a); q.tok.joined++; break; }
        if (q.ev === 'pick') { a.wait += dt; if (q.tok.joined < q.tok.n && a.wait < 3) break; a.wait = 0; a.q.shift(); a.tok = q.tok; q.tok.on = true; continue; }
        a.q.shift(); q.tok.done = true; a.tok = null; q.tok.crew.forEach((s) => { if (s.att === q.tok) { s.att = null; if (s.kind === 'f') { s.q = []; s.anchor = s.tail.slice(); } } }); continue;
      }
      const tx = q ? q.x : a.tail[0], ty = q ? q.y : a.tail[1], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
      if (d > 0.02) a.want = Math.atan2(dx, dy);
      if (d <= left) { a.x = tx; a.y = ty; left -= d; went += d; if (q) a.q.shift(); else break; } else { a.x += (dx / d) * left; a.y += (dy / d) * left; went += left; left = 0; }
    }
    a.v = went > 1e-4 ? (went * C) / dt : 0;
  }

  // 等候的擔架放哪裡：離原地最近、不壓到床／車／別的擔架、中間沒有牆隔著的位置
  const hits = (x, y, v, boxes) => { const w = v ? 0.62 : 2.35, h = v ? 2.35 : 0.62; return boxes.some((b) => Math.abs(b.cx - x) < b.a + w - 0.04 && Math.abs(b.cy - y) < b.b + h - 0.04); };
  const road = (x, y) => ((map().g[Math.floor(y)] || [])[Math.floor(x)]) === 'R';
  function findSpot(a, boxes, okc, n) {
    const v0 = Math.abs(Math.cos(a.hd)) > 0.7; let best = null, bs = 1e9;
    for (let r = 0; r <= 9; r += 0.75) { if (r > bs) break; const N = r ? Math.max(8, Math.round(r * 5)) : 1; for (let i = 0; i < N; i++) { const g = (i / N) * Math.PI * 2, dx = Math.sin(g) * r, dy = Math.cos(g) * r, x = a.x + dx, y = a.y + dy; for (const v of [v0, !v0]) { const sc = r + (v === v0 ? 0 : 0.5) + (road(x, y) ? 3.5 : 0); if (sc >= bs || hits(x, y, v, boxes)) continue; let ok = true; for (let q = -2.2; q <= 2.21 && ok; q += 0.55) for (const e of [-0.5, 0.5]) if (!okc(x + (v ? e : q), y + (v ? q : e))) { ok = false; break; } for (let q = 0.5; q < r && ok; q += 0.5) if (!okc(a.x + (dx * q) / r, a.y + (dy * q) / r)) ok = false; if (ok) { bs = sc; best = { dx, dy, v }; } } } }
    return { ...(best || { dx: 0, dy: 0, v: v0 }), x: a.x, y: a.y, n };
  }

  const mR = new T.Matrix4(), mL = new T.Matrix4(), mP = new T.Matrix4(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), mt = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3(1, 1, 1);
  const rx = (m, a) => m.multiply(mt.makeRotationX(a)), tr = (m, x, y, z) => m.multiply(mt.makeTranslation(x, y, z));
  function update(dt, sim, time) {
    const beds = V3.world() ? V3.world().beds : [], spd = sim ? sim.speed : 1, groups = new Map(); let ns = 0, nm = 0; const mp = marks.geometry.attributes.iPos, mk = marks.geometry.attributes.iTile;
    for (const a of actors.values()) move(a, dt, spd);
    for (const k in ACC) an[k] = 0;
    // 床、停著的救護車、放在地上的擔架：站著的人要讓開；擔架彼此也不能疊
    const vh = V3.amb && V3.amb.solid(), m0 = map(), okc = (x, y) => { const g = (m0.g[Math.floor(y)] || [])[Math.floor(x)]; return g !== undefined && WALKABLE.has(g); };
    const solids = beds.filter((b) => !b.seat).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, cx: b.cx, cy: b.cy, ry: b.ry, hw: Math.min(b.w, b.h) / 2 + 0.35, hl: Math.max(b.w, b.h) / 2 + 0.1 })); if (vh) solids.push(vh);
    const boxes = solids.map((b) => { const v = Math.abs(Math.cos(b.ry)) > 0.7, w = b === vh ? b.hw - 0.3 : b.hw - 0.35, l = b === vh ? b.hl - 0.2 : b.hl - 0.1; return { cx: b.cx, cy: b.cy, a: v ? w : l, b: v ? l : w }; });
    for (const a of actors.values()) {
      if (!(a.kind === 'p' && a.o.str && a.rest && !a.tok && !a.hold && !a.bp) || beds.some((b) => !b.seat && inBed(b, a.x, a.y))) { a.spot = null; continue; }
      if (!a.spot || a.spot.x !== a.x || a.spot.y !== a.y || a.spot.n !== solids.length && hits(a.x + a.spot.dx, a.y + a.spot.dy, a.spot.v, boxes)) a.spot = findSpot(a, boxes, okc, solids.length);
      const p = a.spot, cx = a.x + p.dx, cy = a.y + p.dy; boxes.push({ cx, cy, a: p.v ? 0.62 : 2.35, b: p.v ? 2.35 : 0.62 }); solids.push({ who: a, x: a.x, y: a.y, w: 0, h: 0, cx, cy, ry: p.v ? 0 : Math.PI / 2, hw: 1, hl: 2.3 });
    }
    const clearAt = (x, y, me) => okc(x, y) && !solids.some((b) => { if (b === me) return false; const px = x - b.cx, py = y - b.cy, s = Math.sin(b.ry), c = Math.cos(b.ry); return Math.abs(px * c - py * s) < b.hw - 0.1 && Math.abs(px * s + py * c) < b.hl; });
    // 抬擔架的人固定在擔架兩端
    for (const a of actors.values()) if (a.att) { const p = a.att.p, two = a.att.crew.length > 1, s = a.ai === 0 ? 1 : -1, d = (1.24 / C) * (two ? s : 1), tx = p.x + p.off[0] + Math.sin(p.hd) * d, ty = p.y + p.off[1] + Math.cos(p.hd) * d, k = Math.min(1, dt * 14); a.v = Math.max(p.v, Math.hypot(tx - a.x, ty - a.y) > 0.3 ? 2 : 0); a.x += (tx - a.x) * k; a.y += (ty - a.y) * k; a.want = p.hd; }
    for (const a of actors.values()) { a.rest = !a.att && at(a); if (a.rest && a.v < 0.05) { const lyingP = a.kind === 'p' && a.o.str; if (!lyingP) { const k = Math.round(a.x) + ',' + Math.round(a.y); (groups.get(k) || groups.set(k, []).get(k)).push(a); } } }
    for (const a of [...actors.values()]) {
      if (a.hold) { hide(a); continue; }
      const o = a.o; a.age += dt; let pose = P0, face = a.want, surf = 0, bed = null, onStr = false, tx = a.x, ty = a.y, sheet = false, markY = 2.12;
      let moving = a.v > 0.05, ride = null;
      if (a.leaving && a.rest) { ride = V3.amb ? V3.amb.board(a, dt) : null; if (ride && ride.done) { kill(a); continue; } }
      if (a.leaving && a.rest && !ride) { a.fade = (a.fade ?? 1) - dt * 3; if (a.fade <= 0) { kill(a); continue; } }
      if (a.kind === 'p' && o.str) {
        pose = POSE.lie; if (a.rest && !a.tok) bed = beds.find((b) => !b.seat && inBed(b, a.x, a.y)); onStr = !bed; surf = bed ? bed.top : a.tok ? 0.76 : 0.2; if (bed) { tx = bed.cx; ty = bed.cy; face = bed.ry; } else if (a.spot) { tx = a.x + a.spot.dx; ty = a.y + a.spot.dy; face = a.spot.v ? (Math.cos(a.hd) < 0 ? Math.PI : 0) : (Math.sin(a.hd) < 0 ? -1 : 1) * (Math.PI / 2); } sheet = o.stage === 'body'; markY = surf + 0.78;
      } else if (a.att) pose = POSE.carry;
      else if (!moving && a.kind !== 's' && a.rest) {
        const seated = a.kind === 'f' ? o.sat : o.inFp;
        if (seated) { const lying = a.kind === 'p' && o.lying, ch = !lying && beds.find((b) => b.seat && inBed(b, a.x, a.y)); bed = beds.find((b) => !b.seat && inBed(b, a.x, a.y));
          if (lying && bed) { pose = POSE.lie; surf = bed.top; tx = bed.cx; ty = bed.cy; face = bed.ry; markY = surf + 0.78; }
          else if (ch) { pose = POSE.sit; tx = ch.cx; ty = ch.cy; face = ch.ry; markY = 1.82; }
          else if (bed) { pose = POSE.sitbed; face = bed.ry + Math.PI / 2; tx = a.x + Math.sin(face) * 0.42; ty = a.y + Math.cos(face) * 0.42; markY = 2; } }
        else if (o.contam && o.svc === 'deconG') pose = { ...P0, al: 1.9 + Math.sin(time * 6) * 0.3, ar: 1.9 - Math.sin(time * 6) * 0.3, el: 1, er: 1 };
      }
      if (a.kind === 's' && !moving && !a.att && o.task && !o.goal && o.state === 'busy') {
        const k = o.task.k, who = k === 'bedside' || k === 'round' ? actors.get(o.task.a) : k === 'ask' ? actors.get(o.task.f) : null;
        if (who) { face = Math.atan2(who.x + who.off[0] - a.x - a.off[0], who.y + who.off[1] - a.y - a.off[1]); if (k === 'ask') pose = { ...P0, al: 0.5 + Math.sin(time * 3 + a.i) * 0.25, el: 1.1 }; else { const s = Math.sin(time * 4.2 + a.i * 2), low = who.o.str || who.o.inFp; pose = { ...P0, lean: low ? 0.42 : 0.14, head: 0.2, al: 0.95 + s * 0.16, ar: 0.95 - s * 0.16, el: 0.55 - s * 0.2, er: 0.55 + s * 0.2, out: 0.03 }; } }
        else if (k === 'clean') { const s = Math.sin(time * 3 + a.i); pose = { ...P0, lean: 0.38, al: 0.7 + s * 0.35, ar: 0.95 + s * 0.35, el: 0.5, er: 0.4 }; }
        else if (k === 'reg') pose = { ...P0, head: 0.3, al: 0.75, ar: 0.8 + Math.sin(time * 7) * 0.07, el: 1, er: 1.05 };
      }
      if (a.kind === 'x' && o.fx && !moving) { const s = Math.sin(time * 9 + a.i) * 0.05; pose = { ...POSE[o.fx] }; if (o.fx === 'kneel' || o.fx === 'weep') { pose.lean += s; pose.head += s; } markY = 1.5; }
      if (a.kind === 's' && o.state === 'out' && a.rest && !moving) { pose = POSE.floor; markY = 1.4; }
      if (ride && ride !== 'wait') { tx = ride.x; ty = ride.y; face = ride.hd; if (o.str) surf = ride.up; else moving = true; }
      if (a.held && !moving && !a.att) pose = a.held === 'crate' ? POSE.hold : POSE.bagR;
      if (moving) { // 走路：步頻有上限，高倍速時改成小跑
        const run = Math.min(1, Math.max(0, (a.v - 1.6) / 4)), A = 0.42 + run * 0.42; a.ph += dt * Math.min(15, 4.6 + a.v * 2.3); const s = Math.sin(a.ph), c = Math.cos(a.ph);
        if (!(a.kind === 'p' && o.str)) { const arm = a.att ? 0 : 1; pose = { ...(a.att ? POSE.carry : P0), hip: HIP - 0.02 + Math.abs(c) * 0.03, lean: a.att ? 0.05 : 0.04 + run * 0.16, tl: s * A, tr: -s * A, kl: Math.max(0, c) * (0.75 + run * 0.6) + 0.06, kr: Math.max(0, -c) * (0.75 + run * 0.6) + 0.06, al: a.att ? 0.12 : -s * A * 0.85 * arm, ar: a.att ? 0.12 : s * A * 0.85 * arm, el: a.att ? 0.2 : 0.25 + run * 0.9, er: a.att ? 0.2 : 0.25 + run * 0.9 }; if (a.held === 'crate' && !a.att) Object.assign(pose, { al: 0.62, ar: 0.62, el: 0.95, er: 0.95, out: -0.06 }); if (a.held === 'trash' && !a.att) Object.assign(pose, { ar: 0.05, er: 0.1, out: 0.16 }); }
      }
      // 同一格站好幾個人時左右錯開
      const gk = Math.round(a.x) + ',' + Math.round(a.y), gl = a.rest && !moving && pose.lie === 0 && pose !== POSE.sit && pose !== POSE.sitbed ? groups.get(gk) : null; let ox = 0, oy = 0;
      if (gl && gl.length > 1) { const n = gl.indexOf(a), ang = (n / gl.length) * Math.PI * 2 + 0.6; ox = Math.sin(ang) * 0.55; oy = Math.cos(ang) * 0.55; }
      // 不要穿過床和放在地上的擔架：往旁邊讓（自己要去的那張床除外）。選定哪一側就走到底，才不會左右跳
      let near = null;
      if (!a.att && !bed && !a.spot && !ride && pose !== POSE.sit && pose !== POSE.sitbed) for (const b of solids) {
        if (b.who === a || inBed(b, a.tail[0], a.tail[1]) && a.kind === 'p' && (o.str || o.inFp)) continue;
        const hw = b.hw + (onStr ? 0.45 : 0), hl = b.hl + (onStr ? 0.9 : 0), px = a.x + ox - b.cx, py = a.y + oy - b.cy, s = Math.sin(b.ry), c = Math.cos(b.ry), lx = px * c - py * s, lz = px * s + py * c;
        if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
        const key = b.cx + ',' + b.cy; let side = a.side && a.side[0] === key ? a.side[1] : 0;
        if (!side) { const f = lx < 0 ? -1 : 1; side = [f, -f].find((q) => clearAt(b.cx + q * hw * c + lz * s, b.cy - q * hw * s + lz * c, b)) ?? f; }
        near = [key, side]; const d = side * hw - lx; ox += d * c; oy -= d * s; break;
      }
      a.side = near;
      if (ride && ride !== 'wait') { a.off[0] = ride.x - a.x; a.off[1] = ride.y - a.y; ox = oy = 0; }
      const k9 = Math.min(1, dt * (near && moving ? 7 + a.v * 1.5 : 9)); a.off[0] += (ox + (tx - a.x) - a.off[0]) * (bed || pose === POSE.sit ? Math.min(1, dt * 7) : k9); a.off[1] += (oy + (ty - a.y) - a.off[1]) * (bed || pose === POSE.sit ? Math.min(1, dt * 7) : k9);
      if (face !== undefined) a.hd = angTo(a.hd, face, Math.min(1, dt * (onStr ? 6 : 11)));
      if (!a.pose) { a.pose = { ...pose }; a.sh = surf; } else { const k = Math.min(1, dt * (moving ? 16 : 8)); for (const q of KEYS) a.pose[q] += (pose[q] - a.pose[q]) * k; a.sh += (surf - a.sh) * Math.min(1, dt * 7); }
      // 組骨架
      const p = a.pose, wx = X(a.x + a.off[0]), wz = Z(a.y + a.off[1]), gy = heightAt(a.x + a.off[0], a.y + a.off[1]), sc = a.scale * (a.fade ?? 1) * Math.min(1, 0.3 + a.age * 4); a.wx = wx; a.wy = gy; a.wz = wz; a.h = markY;
      mR.compose(V.set(wx, gy + p.lie * (a.sh + 0.128), wz), Q.setFromEuler(E.set(0, a.hd, 0)), S1.set(sc, sc, sc)); if (p.lie > 0.001) { rx(mR, (-Math.PI / 2) * p.lie); tr(mR, 0, -0.88 * p.lie, 0); }
      const set = (k, m, j = 0) => inst[k].setMatrixAt(TWO.includes(k) ? a.i * 2 + j : a.i, m);
      mP.copy(mR); tr(mP, 0, p.hip, 0); rx(mP, p.lean); set('torso', mP); const d = a.dress, st = pose.lie ? null : o.task, gownP = a.kind === 's' && o.state === 'busy' && st && st.k === 'bedside' && !!(st.a.contam || st.a.useF === 'deconT' || st.a.useF === 'iso' || st.a.exposure); if (a.kind === 's') ppe(a, gownP); set('coat', d && d.coat && !gownP ? mP : ZERO); if (sheet) set('sheet', mR); else set('sheet', ZERO);
      m1.copy(mP); tr(m1, 0, 0.545, 0); rx(m1, p.head); set('head', m1); set('hair', a.long ? ZERO : m1); set('bob', a.long ? m1 : ZERO); set('mask', a.kind === 's' || (d && d.mask) || (a.kind === 'p' && o.triaged && !sheet && (o.exposure || o.cat === 'i')) ? m1 : ZERO);
      for (const [j, s, th, kn, sh, el] of [[0, -1, p.tl, p.kl, p.al, p.el], [1, 1, p.tr, p.kr, p.ar, p.er]]) {
        m1.copy(mR); tr(m1, s * 0.092, p.hip, 0); rx(m1, -th); set('thigh', m1, j); tr(m1, 0, -SEG, 0); rx(m1, kn); set('shin', m1, j);
        m2.copy(mP); tr(m2, s * SHX, SHY, 0); m2.multiply(mt.makeRotationZ(s * p.out)); rx(m2, -sh); set('uarm', m2, j); tr(m2, 0, -0.255, 0); rx(m2, -el); set('farm', m2, j); set('hand', m2, j);
      }
      
      if (d) { if (gownP) acc('gown', mP, PPE); else if (d.gown) acc('gown', mP, d.gown); if (d.vest && !gownP) acc('vest', mP, d.vest); if (d.strip && !gownP) acc('strip', mP); if (d.apron && !gownP) acc('apron', mP, d.apron); if (d.steth && !gownP) acc('steth', mP); if (d.badge && !gownP) acc('badge', mP); if (a.held) acc(a.held, mP); else if (st && st.k === 'reg' && !moving && a.rest) acc('clip', mP); }
      else if (a.kind === 'f') { if (a.bagC && p.hip > 0.75) acc('bag', mP, a.bagC); }
      else if (!sheet) { if (o.triaged) acc('tag', mP, CAT[o.exposure ? 'i' : o.cat] ? CAT[o.exposure ? 'i' : o.cat].color : W); }
      const cut = a.kind === 's' && o.state === 'out'; if (d && d.cap || cut || a.hurt === 1 && !sheet) { m1.copy(mP); tr(m1, 0, 0.545, 0); rx(m1, p.head); if (d && d.cap && !cut) acc('cap', m1, d.cap); else acc('wrap', m1); }
      if (st && st.k === 'clean' && o.state === 'busy' && !moving && a.rest) { mL.compose(V.set(wx, gy, wz), Q.setFromEuler(E.set(0, a.hd + Math.sin(time * 3 + a.i) * 0.28, 0)), S1.set(1, 1, 1)); acc('mop', mL); }
      if (a.hurt === 2 && !sheet) { m1.copy(mR); tr(m1, 0.092, p.hip, 0); rx(m1, -p.tr); tr(m1, 0, -SEG, 0); rx(m1, p.kr); acc('legw', m1); }
      if (d && d.band && !gownP) { m2.copy(mP); tr(m2, -SHX, SHY, 0); m2.multiply(mt.makeRotationZ(-p.out)); rx(m2, -p.al); acc('band', m2); }
      if (p.lie > 0.97 && !sheet && !moving && bed && (o.useF === 'obs' || o.useF === 'pacu')) { mL.compose(V.set(wx, gy + a.sh - 0.02, wz), Q.setFromEuler(E.set(0, a.hd, 0)), S1.set(1, 1, 1)); acc('quilt', mL, a.i % 2 ? '#9fc6dc' : '#b9d3b4'); }
      if (onStr && ns < 64) { mR.compose(V.set(wx, gy + a.sh - 0.01, wz), Q.setFromEuler(E.set(0, a.hd, 0)), S1.set(1, 1, 1)); stretch.setMatrixAt(ns++, mR); if (p.lie > 0.9) acc('straps', mR); }
      // 標記
      let t = null, al = 1; if (a.kind === 's') { t = TILE['r' + o.role]; if ((o.task && o.task.k === 'need') || o.state === 'out') al = 0.4; } else if (a.kind === 'x') t = null; else if (a.kind === 'f') t = o.ask ? TILE[o.ask === 'wait' ? 'ask' : 'talk'] : null;
      else { const c = o.contam ? 'c' : !o.triaged ? 'u' : o.stage === 'body' ? 'b' : o.exposure ? 'i' : o.cat, w = (o.waitFor != null || !!o.await || o.noStock != null) && !o.goal; t = TILE['c' + c + (w ? 'w' : o.timer > 0 && !o.goal ? 't' : '')]; if (w) al = 0.72 + 0.28 * Math.sin(time * 4); }
      if (t !== null && t !== undefined && nm < CAP && !a.leaving) { const b = a.kind === 'f' ? Math.abs(Math.sin(time * 5)) * 0.12 : 0; mp.setXYZW(nm, wx, gy + markY + b, wz, 1); mk.setXY(nm, t, al); nm++; }
    }
    for (const k in ai) { ai[k].count = an[k]; ai[k].instanceMatrix.needsUpdate = ai[k].instanceColor.needsUpdate = true; }
    stretch.count = ns; stretch.instanceMatrix.needsUpdate = true; marks.geometry.instanceCount = nm; mp.needsUpdate = mk.needsUpdate = true; flush();
  }

  // 點畫面選人：找離游標最近的
  function hit(cam, px, py, w, h) { let best = null, bd = 30; for (const a of actors.values()) { if (a.wx === undefined || a.hold) continue; for (const f of [0.35, 0.95]) { V.set(a.wx, a.wy + a.h * f, a.wz).project(cam); if (V.z > 1) continue; const d = Math.hypot(((V.x + 1) / 2) * w - px, ((1 - V.y) / 2) * h - py); if (d < bd) { bd = d; best = a; } } } return best; }

  Object.assign(V3, { people: { extra: (o) => make(o, 'x'), init, record, snap, clear, update, hit, actors: () => actors } });
})();
