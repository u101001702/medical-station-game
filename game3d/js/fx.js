// 氣氛與事件：時間光影、停電、污染、小偷、家屬崩潰、道路中斷、煙霧水花。只讀模擬狀態，不改規則。
(() => {
  const T = THREE, { part, merge, rbox, box, cyl, mat, M, X, Z } = V3, C = CELL_M;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = Math.random;   // 只給畫面用，不碰模擬的亂數
  let scene = null, env = null, cur = null, time = 0, grp = null;

  // ================= 停電的明暗：照規則算好的「有光格子」（sim.litS）逐格變暗 =================
  const U = { uLm: { value: null }, uLr: { value: new T.Vector4() }, uOut: { value: 0 }, uDk: { value: new T.Color(0.07, 0.095, 0.16) }, uLt: { value: new T.Color(1.12, 0.98, 0.74) } };
  const VERT = `#include <project_vertex>
	vec4 vWq = vec4( transformed, 1.0 );
	#ifdef USE_INSTANCING
		vWq = instanceMatrix * vWq;
	#endif
	vWp = ( modelMatrix * vWq ).xyz;`;
  const FRAG = `#include <opaque_fragment>
	if ( uOut > 0.001 && vWp.y < 3.6 ) {
		vec3 fN = normalize( cross( dFdx( vWp ), dFdy( vWp ) ) );
		vec2 lU = vec2( ( vWp.x + fN.x * 0.34 ) * uLr.x + uLr.y, ( vWp.z + fN.z * 0.34 ) * uLr.z + uLr.w );
		if ( lU.x > 0.0 && lU.y > 0.0 && lU.x < 1.0 && lU.y < 1.0 ) {
			vec4 lM = texture2D( uLm, lU );
			float lK = uOut * ( 1.0 - smoothstep( 3.05, 3.5, vWp.y ) ) * smoothstep( 0.5, 0.8, lM.b );
			gl_FragColor.rgb *= mix( vec3( 1.0 ), uDk, lM.r * lK );
			gl_FragColor.rgb *= mix( vec3( 1.0 ), uLt * ( 0.55 + 0.6 * lM.g ), smoothstep( 0.0, 0.3, lM.g ) * lK * ( 1.0 - lM.r ) );
		}
	}`;
  // 每種材質只處理一次；自己會發光的（監視器、燈面、警示燈）標 noDim 跳過
  function dim(m) {
    const u = m.userData; if (u.dim || u.noDim || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) return; u.dim = true;
    const prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile');
    m.onBeforeCompile = (s, r) => {
      if (own) prev.call(m, s, r); Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', VERT);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nuniform sampler2D uLm;\nuniform vec4 uLr;\nuniform float uOut;\nuniform vec3 uDk;\nuniform vec3 uLt;').replace('#include <opaque_fragment>', FRAG);
    };
    const key = own ? prev.toString().length + 'x' : ''; m.customProgramCacheKey = () => 'dim' + key; m.needsUpdate = true;
  }
  const dimAll = () => scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(dim); });

  function lightmap(S) {
    const m = map(), W = m.W, H = m.H, d = new Uint8Array(W * H * 4), on = lamps(true).filter((l) => l.on), at = (x, y) => (m.g[y] || [])[x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === 'F' || at(x, y) === 'T') {
      const i = y * W + x; d[i * 4 + 2] = 255; if (!S.has(i)) d[i * 4] = 255; else d[i * 4 + 1] = Math.round(255 * (1 - 0.5 * Math.min(1, Math.min(9, ...on.map((l) => Math.hypot(l.cx - x - 0.5, l.cy - y - 0.5))) / 6.5)));
    }
    // 牆和門跟著旁邊的室內格子
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(x, y); if ('FTGR#'.includes(c)) continue; let r = 0, g = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = at(x + u, y + v); if (q === 'F' || q === 'T') { const j = ((y + v) * W + x + u) * 4; r = Math.max(r, d[j]); g = Math.max(g, d[j + 1]); } } d[(y * W + x) * 4] = g ? 0 : r * 0.85; d[(y * W + x) * 4 + 1] = g; d[(y * W + x) * 4 + 2] = r || g ? 255 : 0; }
    if (U.uLm.value) U.uLm.value.dispose(); const t = new T.DataTexture(d, W, H); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uLm.value = t;
    U.uLr.value.set(1 / (C * W), -X(0) / (C * W), 1 / (C * H), -Z(0) / (C * H));
  }

  // ---- 照明燈光：有電才亮。停電時只剩接在發電機那一路 ----
  let beams = null;
  const lamps = (outage) => ((V3.world() && V3.world().lamps) || []).map((l) => ({ ...l, on: plugOK(l.it, outage) }));
  const glowTex = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(cv); };
  let GT = null; const glow = (col, s, op = 1) => { GT = GT || glowTex(); const p = new T.Sprite(new T.SpriteMaterial({ map: GT, color: col, blending: T.AdditiveBlending, transparent: true, opacity: op, depthWrite: false })); p.scale.setScalar(s); return p; };
  function setLamps(outage) {
    const w = V3.world(), l = lamps(outage); if (!w) return; const c = new T.Color();
    if (w.lampMesh) { l.forEach((q, i) => w.lampMesh.setColorAt(i, c.set(q.on ? '#ffffff' : '#5b5d58'))); if (w.lampMesh.instanceColor) w.lampMesh.instanceColor.needsUpdate = true; }
    if (beams) { grp.remove(beams); beams.traverse((o) => { if (o.material) o.material.dispose(); }); beams = null; } if (!outage) return;
    beams = new T.Group(); GT = GT || glowTex();
    l.filter((q) => q.on).forEach((q) => {
      const s = glow('#ffe2a0', 2.6, 0.85), fx = Math.sin(q.ry), fz = Math.cos(q.ry); s.position.set(q.x + fx * 0.2, q.y + 1.82, q.z + fz * 0.2); beams.add(s);
      const g = new T.ConeGeometry(1.5, 2.6, 28, 1, true); g.translate(0, -1.3, 0); g.rotateX(-0.95); const cone = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float vH; void main(){ vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vH; void main(){ gl_FragColor = vec4(1., .86, .56, .16 * vH * vH); }' })); cone.position.set(q.x + fx * 0.12, q.y + 1.8, q.z + fz * 0.12); cone.rotation.y = q.ry; beams.add(cone);
    });
    grp.add(beams);
  }

  // ================= 時間光影：08:00 斜射的晨光 → 12:00 正午 =================
  let kNow = 0.5; const cA = new T.Color(), cB = new T.Color(), mix = (a, b, k) => cA.set(a).lerp(cB.set(b), clamp(k, 0, 1));
  function sky(k, out) { // k：0＝08:00、1＝12:00；負值是天剛亮（片頭用）
    const { sun, hemi, fill, dome, fog } = env, el = ((k < 0 ? 30 + k * 62 : lerp(30, 64, k)) * Math.PI) / 180, az = (lerp(-74, -10, k) * Math.PI) / 180, dawn = clamp(-k / 0.4, 0, 1), q = 1 - 0.3 * out;
    const R = env.sd || 38; sun.position.set(R * Math.sin(az) * Math.cos(el), R * Math.sin(el), R * Math.cos(az) * Math.cos(el));
    sun.color.copy(mix('#ffcf9a', '#fff1dc', k * 1.5)); if (dawn) sun.color.lerp(cB.set('#ff9a5c'), dawn); sun.intensity = lerp(lerp(2.1, 2.45, clamp(k, 0, 1)), 1.5, dawn) * q;
    hemi.intensity = lerp(lerp(0.95, 1.08, clamp(k, 0, 1)), 0.6, dawn) * (1 - 0.22 * out); fill.intensity = lerp(0.45, 0.3, dawn) * q;
    dome.material.color.copy(mix('#ffe9d6', '#ffffff', k * 2)); if (dawn) dome.material.color.lerp(cB.set('#e8a98c'), dawn * 0.8); dome.material.color.multiplyScalar(1 - 0.28 * out);
    fog.color.copy(mix('#efe3d8', '#dcebf2', k * 2)); if (dawn) fog.color.lerp(cB.set('#dda98f'), dawn * 0.8); fog.color.multiplyScalar(1 - 0.28 * out);
  }

  // ================= 煙霧、水花：一次畫完的小圓點 =================
  const N = 900, P = { x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), t: new Float32Array(N), L: new Float32Array(N), s0: new Float32Array(N), s1: new Float32Array(N), a: new Float32Array(N), k: new Float32Array(N), c: new Float32Array(N * 3) }; let pn = 0, pm = null;
  function puff(o) { const i = pn % N; pn++; P.x[i] = o.x; P.y[i] = o.y; P.z[i] = o.z; P.vx[i] = o.vx || 0; P.vy[i] = o.vy || 0; P.vz[i] = o.vz || 0; P.t[i] = 0; P.L[i] = o.life; P.s0[i] = o.s0; P.s1[i] = o.s1 ?? o.s0; P.a[i] = o.a; P.k[i] = o.k || 1; P.c.set(cA.set(o.c).toArray(), i * 3); }
  function makeParticles() {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('iC', new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('iK', new T.InstancedBufferAttribute(new Float32Array(N), 1).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
    pm = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iP; attribute vec4 iC; attribute float iK; varying vec4 vC; varying vec2 vQ; void main(){ vec4 p = viewMatrix * vec4(iP.xyz, 1.); p.xy += position.xy * iP.w * vec2(1., iK); vC = iC; vQ = position.xy * 2.; gl_Position = projectionMatrix * p; }', fragmentShader: `varying vec4 vC; varying vec2 vQ; void main(){ float r = dot(vQ, vQ); if (r > 1.) discard; float e = 1. - r; gl_FragColor = vec4(vC.rgb, vC.a * e * e);
#include <colorspace_fragment>
}` })); pm.frustumCulled = false; pm.renderOrder = 20;
  }
  function stepParticles(dt) {
    const a = pm.geometry.attributes, p = a.iP, c = a.iC, h = a.iK, sh = 1 - 0.45 * U.uOut.value; let n = 0;
    for (let i = 0; i < N; i++) { if (P.L[i] <= 0) continue; P.t[i] += dt; const k = P.t[i] / P.L[i]; if (k >= 1) { P.L[i] = 0; continue; } P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; p.setXYZW(n, P.x[i], P.y[i], P.z[i], lerp(P.s0[i], P.s1[i], k)); c.setXYZW(n, P.c[i * 3] * sh, P.c[i * 3 + 1] * sh, P.c[i * 3 + 2] * sh, P.a[i] * Math.min(1, k * 6) * (1 - k)); h.setX(n, P.k[i]); n++; }
    pm.geometry.instanceCount = n; p.needsUpdate = c.needsUpdate = h.needsUpdate = true; return n;
  }
  const every = {}; const emit = (key, rate, dt, fn) => { every[key] = (every[key] || 0) + rate * dt; let g = 0; while (every[key] >= 1 && g++ < 12) { every[key]--; fn(); } if (every[key] > 2) every[key] = 0; };

  // ================= 污染區：地面斜紋＋低低的綠霧，清乾淨就消失 =================
  let hatch = null; const dirty = new Map();
  function hatchTex() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = 'rgba(176,214,48,.5)'; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(74,104,12,.85)'; x.lineWidth = 11; for (const d of [-64, 0, 64]) { x.beginPath(); x.moveTo(d - 8, 72); x.lineTo(d + 72, -8); x.stroke(); } const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; }
  function syncDirty(live) {
    const now = (live && live.dirty) || new Map(); for (const [id, me] of dirty) if (!now.has(id)) { grp.remove(me); me.geometry.dispose(); dirty.delete(id); }
    for (const id of now.keys()) { if (dirty.has(id)) continue; const z = zones().find((q) => q.id === id); if (!z) continue; hatch = hatch || new T.MeshStandardMaterial({ map: hatchTex(), transparent: true, opacity: 0.6, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); const g = new T.PlaneGeometry(z.w * C, z.h * C); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * z.w) / 2, (uv.getY(i) * z.h) / 2); const me = new T.Mesh(g, hatch); me.position.set(X(z.x + z.w / 2), V3.heightAt(z.x + z.w / 2, z.y + z.h / 2) + 0.012, Z(z.y + z.h / 2)); me.receiveShadow = true; me.z = z; grp.add(me); dirty.set(id, me); dim(hatch); }
  }

  // ================= 只在畫面上出現的人：小偷、崩潰的家屬 =================
  let extras = [];
  const cellOK = (x, y) => { const W = map().W; return !!(cur && cur.walk && cur.walk[y * W + x] && !cur.fp[y * W + x]); };
  function pathTo(from, goal) { // 走道上的最短路；goal(x, y) 回傳 true 就是終點
    const m = map(), W = m.W, H = m.H, s = [Math.floor(from[0]), Math.floor(from[1])], prev = new Int32Array(W * H).fill(-2), q = [s[1] * W + s[0]]; prev[q[0]] = -1;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % W, y = (i / W) | 0; if (goal(x, y)) { const p = []; for (let j = i; j >= 0; j = prev[j]) p.push([(j % W) + 0.5, ((j / W) | 0) + 0.5]); return p.reverse().slice(1); } for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const a = x + u, b = y + v, j = b * W + a; if (a < 0 || b < 0 || a >= W || b >= H || prev[j] !== -2 || !cellOK(a, b) || (u && v && (!cellOK(x + u, y) || !cellOK(x, y + v)))) continue; prev[j] = i; q.push(j); } }
    return null;
  }
  function person(o) { Object.assign(o, { extra: true, path: o.path || [], v: o.v || 1.2, id: 700 + extras.length * 7 }); const a = V3.people.extra(o); if (!a) return null; o.a = a; extras.push(o); return o; }
  const leave = (o) => { o.fx = null; o.path = pathTo([o.a.x, o.a.y], (x, y) => cur.exits.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 2)) || []; o.then = () => { o.a.leaving = true; }; };
  function thief(live) {
    const mk = (live.evMarks || []).find((k) => k.z && k.text.startsWith('小偷')); if (!mk) return; const z = mk.z, safe = mk.text !== '小偷', ex = live.exits.map((e) => [e, Math.hypot(e[0] - z.x, e[1] - z.y)]).sort((a, b) => a[1] - b[1]).map((e) => e[0]); let p = null, s = null;
    for (const e of ex.slice(0, 40)) { p = pathTo(e, (x, y) => x >= z.x - 1 && y >= z.y - 1 && x < z.x + z.w + 1 && y < z.y + z.h + 1); if (p) { s = e; break; } } if (!p) return;
    const o = person({ x: s[0], y: s[1], role: 'thief', name: '小偷', say: safe ? '被行政人員發現' : '正在偷藥品', path: p, v: 2.4 }); if (!o) return;
    o.then = () => { V3.snd && V3.snd.play(safe ? 'caught' : 'grab'); o.fx = safe ? 'hands' : 'grab'; o.wait = safe ? 1.6 : 1.1; o.next = () => { if (!safe) { o.held = 'crate'; o.say = '抱著藥品逃走'; } leave(o); o.v = 4.6; }; };
  }
  function family(live) {
    const [ax, ay] = map().arrive, W = map().W, free = []; for (let r = 1; r <= 7 && free.length < 40; r++) for (let y = ay - r; y <= ay + r; y++) for (let x = ax - r; x <= ax + r; x++) if (Math.max(Math.abs(x - ax), Math.abs(y - ay)) === r && x > 0 && y > 0 && x < W - 1 && cellOK(x, y) && cellOK(x + 1, y) && cellOK(x - 1, y) && cellOK(x, y + 1) && cellOK(x, y - 1) && !'R'.includes(map().g[y][x])) free.push([x, y]);
    const b = free.find((q) => Math.hypot(q[0] - ax, q[1] - ay) > 2.5) || free[0] || [ax, ay], until = live.t + 1500, base = { until, name: '罹難者家屬' };
    person({ ...base, x: b[0], y: b[1], fx: 'kneel', say: '情緒崩潰，工作人員安撫中', face: 0.4 }); person({ ...base, x: b[0] + 1.3, y: b[1] - 0.5, fx: 'comfort', say: '攙扶家人', face: -1.1 }); person({ ...base, x: b[0] - 1.6, y: b[1] - 0.7, fx: 'weep', say: '掩面哭泣', face: 1.0 });
    famAt = [b[0], b[1]];
  }
  let famAt = null;
  function stepExtras(dt, live) { extras = extras.filter((o) => V3.people.actors().get(o)); for (const o of extras) { if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0 && o.next) { const f = o.next; o.next = null; f(); } } else if (!o.path.length && o.then && !o.a.leaving) { const f = o.then; o.then = null; f(); } if (o.until && live.t > o.until && !o.a.leaving) { o.until = 0; leave(o); } }
    if (famAt) for (const k of live.evMarks || []) if (k.who && k.text === '安撫家屬' && live.t < k.until) { const a = V3.people.actors().get(k.who); if (a && a.rest) a.want = Math.atan2(famAt[0] - a.x, famAt[1] - a.y); }   // 志工面向家屬
  }

  // ================= 救護車到不了：道路中斷 =================
  let road = null, blink = [];
  function makeRoad() {
    const sc = V3.scenery(), rd = sc.road; road = new T.Group(); road.k = 0; road.visible = false; blink = []; if (!rd) { grp.add(road); return; } const z = zones().find((q) => q.funcs.includes('amb')), zc = z ? (rd.v ? Z(z.y + z.h / 2) : X(z.x + z.w / 2)) : 0, l = [], md = (rd.lo + rd.hi) / 2;
    // 在馬路自己的座標裡擺（x 橫越馬路、z 沿著馬路），再轉到位
    const line = (zz) => { for (let i = 0; i < 3; i++) { const x = -2.5 + i * 2.5; for (const [y, h] of [[0.95, 0.2], [0.6, 0.16]]) for (let k = 0; k < 6; k++) l.push(part(box(0.34, h, 0.04), k % 2 ? '#ffffff' : '#e8492e', x - 0.85 + k * 0.34, y, zz)); for (const s of [-0.8, 0.8]) l.push(part(box(0.06, 1.1, 0.06), '#5b646c', x + s, 0.55, zz), part(box(0.08, 0.06, 0.6), '#5b646c', x + s, 0.03, zz)); const b = new T.Mesh(new T.SphereGeometry(0.09, 12, 8), new T.MeshBasicMaterial({ color: '#ffb020' })); b.material.userData.noDim = true; b.position.set(x, 1.16, zz); road.add(b); const g = glow('#ffa62b', 1.5, 0.8); g.position.copy(b.position); road.add(g); blink.push([b, g, i % 2]); } };
    line(-9); line(11);
    const me = new T.Mesh(merge(l), mat({ roughness: 0.7 })); me.castShadow = me.receiveShadow = true; road.add(me);
    const tr = new T.Mesh(M.tree(2), mat({ roughness: 0.95 })); tr.rotation.set(0, 0, 1.48); tr.position.set(4.6, 0.32, -11.6); tr.scale.setScalar(1.15); tr.castShadow = tr.receiveShadow = true; road.add(tr);
    road.position.set(rd.v ? X(md) : zc, 0, rd.v ? zc : Z(md)); road.rotation.y = rd.v ? 0 : Math.PI / 2; road.visible = false; road.k = 0; grp.add(road);
  }

  // ================= 事件通知：只在狀態改變的那一刻 =================
  let was = {}, flick = 9;
  const say = (o) => fx.onNews && fx.onNews(o);
  const arriveAt = () => { const [x, y] = map().arrive; return { x: X(x), z: Z(y), d: 15 }; }, zoneAtV = (z) => ({ x: X(z.x + z.w / 2), z: Z(z.y + z.h / 2), d: 13 });
  function watch(live) {
    const out = !live.ended && live.t < (live.outUntil || 0), quiet = live.skipping;
    if (live.evFired && !was.ev) {
      was.ev = true; const k = live.evKey, E = EVENTS[k]; if (E && !quiet && !live.ended) {
        let at = arriveAt(); if (k === 'death') { family(live); if (famAt) at = { x: X(famAt[0]), z: Z(famAt[1]), d: 8 }; } if (k === 'thief') { thief(live); const m = (live.evMarks || []).find((q) => q.z); if (m) at = zoneAtV(m.z); }
        if (k === 'noamb') { const z = zones().find((q) => q.funcs.includes('amb')); at = z ? { ...zoneAtV(z), d: 34 } : at; } if (k === 'nurse') { const n = live.staff.find((s) => s.state === 'out' || s.quit); at = n ? { who: n, d: 8 } : at; } if (k === 'outage') at = null;
        say({ k, title: E.name, text: live.evMsg, at, bad: true });
      }
    }
    if (out !== !!was.out) { was.out = out; if (out) { lightmap(live.litS || litSet()); flick = 0; if (!quiet) { V3.snd && V3.snd.play('down'); if (live.evKey !== 'outage' || !live.evFired) say({ k: 'outage', title: '停電 10 分鐘', text: '插座斷電，只有接發電機的照明燈光旁有光；暗處處置變慢', at: null, bad: true }); } } else if (!quiet && !live.ended) { V3.snd && V3.snd.play('up'); say({ k: 'power', title: '恢復供電', text: '', at: null }); } setLamps(out); }
    if (!!live.noAmb !== !!was.noAmb) { was.noAmb = !!live.noAmb; if (!was.noAmb && !quiet && !live.ended) say({ k: 'amb', title: '道路搶通，救護車恢復', text: '可以轉出患者了', at: null }); }
    if (live.ended && !was.ended) { was.ended = true; if (!quiet) V3.snd && V3.snd.play('stars', ((document.querySelector('.stars') || {}).getAttribute ? parseInt(document.querySelector('.stars').getAttribute('aria-label')) : 1) || 1); }
  }

  // ================= 每個畫面 =================
  const acts = () => V3.people.actors(), gens = () => zones().filter((z) => z.funcs.includes('gen'));
  function update(dt, live, view) {
    time += dt; if (!grp) return false; const run = live && live.running && !live.ended ? dt : 0, out = !!was.out && !!live; if (live) watch(live);
    // 停電：先閃幾下再全暗
    flick += dt; const to = out && was.out ? (live.speed <= 2 && live.running && flick < 1 ? [1, 0.15, 1, 0.3, 1, 1][Math.floor(flick * 6)] : 1) : 0, o0 = U.uOut.value; U.uOut.value += (to - o0) * Math.min(1, dt * (out ? 22 : 4)); if (Math.abs(U.uOut.value - to) < 0.004) U.uOut.value = to;
    const k = fx.hour !== null ? fx.hour : live ? clamp(live.t / 14400, 0, 1) : 0.5, k0 = kNow; kNow += clamp(k - kNow, -dt * 0.9, dt * 0.9); const lit = Math.abs(kNow - k0) > 1e-5 || Math.abs(o0 - U.uOut.value) > 1e-5 || !sky.done; if (lit) { sky(kNow, U.uOut.value); sky.done = true; }
    if (beams) beams.children.forEach((b) => { if (b.isSprite) b.material.opacity = 0.85 * U.uOut.value * (0.94 + 0.06 * Math.sin(time * 31)); b.visible = U.uOut.value > 0.3; });
    if (!live) return lit;
    syncDirty(live); if (hatch) hatch.opacity = 0.5 + 0.12 * Math.sin(time * 2.4); stepExtras(run, live);
    // 污染區的霧
    for (const [id, me] of dirty) { const z = me.z; emit('d' + id, Math.min(26, z.w * z.h * 0.16), run, () => puff({ x: X(z.x + rnd() * z.w), y: me.position.y + 0.1 + rnd() * 0.25, z: Z(z.y + rnd() * z.h), vx: (rnd() - 0.5) * 0.12, vy: 0.1 + rnd() * 0.1, vz: (rnd() - 0.5) * 0.12, life: 2.6 + rnd() * 1.6, s0: 0.7, s1: 1.7, a: 0.2, c: '#b7d84a' })); }
    // 患者身上的污染、除污的水、清潔噴霧、發電機的煙
    let wet = null; for (const a of acts().values()) {
      if (a.wx === undefined || a.hold) continue; const o = a.o;
      if (a.kind === 'p' && o.contam) {
        const wash = (o.useF === 'deconG' || o.useF === 'deconT' || o.svc === 'deconG' || o.svc === 'deconT') && o.timer > 0 && !o.goal, low = a.pose && a.pose.lie > 0.5, gy = a.wy;
        if (wash) { wet = wet || a; emit('w' + a.i, 90, run, () => puff({ x: a.wx + (rnd() - 0.5) * (low ? 0.8 : 0.42), y: gy + 2.0 - rnd() * 0.2, z: a.wz + (rnd() - 0.5) * (low ? 1.3 : 0.42), vy: -3.6 - rnd(), life: low ? 0.34 : 0.5, s0: 0.05, a: 1, k: 5, c: rnd() < 0.5 ? '#6fb9e6' : '#f4fbff' })); emit('m' + a.i, 9, run, () => puff({ x: a.wx + (rnd() - 0.5) * 0.7, y: gy + 0.15, z: a.wz + (rnd() - 0.5) * 0.7, vy: 0.3, life: 1, s0: 0.25, s1: 0.85, a: 0.5, c: '#dcf0fa' })); }
        else emit('c' + a.i, 5, run, () => puff({ x: a.wx + (rnd() - 0.5) * 0.4, y: gy + (low ? 0.5 : 0.9) + rnd() * 0.5, z: a.wz + (rnd() - 0.5) * 0.4, vy: 0.3 + rnd() * 0.2, vx: (rnd() - 0.5) * 0.15, life: 1.3, s0: 0.22, s1: 0.62, a: 0.34, c: rnd() < 0.5 ? '#c9e05a' : '#a78bd8' }));
      }
      if (a.kind === 's' && o.task && o.task.k === 'clean' && o.state === 'busy' && !o.goal && a.rest) emit('s' + a.i, 16, run, () => { const r = a.hd + (rnd() - 0.5) * 0.9, d = 0.5 + rnd() * 0.9; puff({ x: a.wx + Math.sin(r) * d, y: a.wy + 0.1 + rnd() * 0.25, z: a.wz + Math.cos(r) * d, vy: 0.12, life: 0.8, s0: 0.12, s1: 0.5, a: 0.5, c: '#e6f7ff' }); });
    }
    if (out) gens().forEach((z) => emit('g' + z.id, 9, run, () => puff({ x: X(z.x + z.w / 2) + 0.5, y: 0.75, z: Z(z.y + z.h / 2) + (rnd() - 0.5) * 0.2, vx: 0.18 + rnd() * 0.15, vy: 0.55 + rnd() * 0.3, vz: (rnd() - 0.5) * 0.15, life: 1.8, s0: 0.16, s1: 0.95, a: 0.3, c: '#6d7276' })));
    stepParticles(run);
    if (road) { const w = live.noAmb && !live.ended; road.k = clamp(road.k + (w ? dt * 1.6 : -dt * 1.6), 0, 1); road.visible = road.k > 0.01; road.scale.y = Math.max(0.01, road.k); blink.forEach(([b, g, p]) => { const q = (Math.floor(time * 2.4) + p) % 2; b.material.color.set(q ? '#ffc247' : '#7a4c10'); g.visible = !!q; }); }
    fx.state = { out, wet, gen: out ? gens()[0] : null, people: acts().size };
    return true;
  }

  // 事件標籤：地點、區域、人
  function labels(live) {
    if (!live || live.ended) return []; const l = [], seen = labels.seen || (labels.seen = new Map());
    (live.evMarks || []).forEach((k) => {
      if (!seen.has(k)) seen.set(k, live.t); const u = k.until ?? seen.get(k) + 1500; if (live.t > u) return;
      if (k.who) { const a = acts().get(k.who); if (a && a.wx !== undefined) l.push({ k, x: a.wx, y: a.wy + 2.55, z: a.wz, text: k.text, col: k.col }); }
      else if (k.z) l.push({ k, x: X(k.z.x + k.z.w / 2), y: V3.heightAt(k.z.x, k.z.y) + 1.5, z: Z(k.z.y + k.z.h / 2), text: k.text, col: k.col });
      else { const f = k.text === '家屬崩潰' && famAt ? famAt : [k.x, k.y]; l.push({ k, x: X(f[0] + 0.5), y: V3.heightAt(f[0], f[1]) + 2.2, z: Z(f[1] + 0.5), text: k.text, col: k.col }); }
    });
    live.staff.forEach((s) => { if (s.state !== 'out') return; const a = acts().get(s); if (a && a.wx !== undefined) l.push({ k: s, x: a.wx, y: a.wy + 1.85, z: a.wz, text: '受傷下線', col: 'var(--bad)' }); });
    if (live.noAmb && road && road.children.length) { const z = zones().find((q) => q.funcs.includes('amb')); if (z) l.push({ k: road, x: road.position.x + (V3.scenery().road.v ? 0 : 11), y: 1.9, z: road.position.z + (V3.scenery().road.v ? 11 : 0), text: '道路中斷', col: 'var(--bad)' }); }
    return l;
  }

  function attach(sc, e) { scene = sc; env = e; if (grp) grp.parent && grp.parent.remove(grp); if (!pm) makeParticles(); grp = new T.Group(); grp.add(pm); sc.add(grp); dirty.clear(); beams = null; road = null; sky.done = false; if (!U.uLm.value) { const t = new T.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; U.uLm.value = t; } }
  // 配置改了：燈的亮滅、路障位置重算，新材質接上停電效果
  function layout() { if (!grp) return; if (road) grp.remove(road); makeRoad(); setLamps(!!was.out); if (was.out && cur) lightmap(cur.litS || litSet()); dimAll(); }
  function reset(live) { cur = live; was = live ? { ev: live.evFired, ended: live.ended, noAmb: false, out: false } : {}; extras = []; famAt = null; labels.seen = new Map(); flick = 9; P.L.fill(0); if (pm) pm.geometry.instanceCount = 0; for (const [, me] of dirty) grp.remove(me); dirty.clear(); U.uOut.value = 0; setLamps(false); sky.done = false; fx.state = {}; kNow = live ? clamp(live.t / 14400, 0, 1) : 0.5; }

  const fx = { attach, layout, reset, update, labels, glow, dim: dimAll, hour: null, state: {}, onNews: null, info: () => ({ out: U.uOut.value, k: kNow, dirty: dirty.size, extras, parts: pm ? pm.geometry.instanceCount : 0, road: road ? road.k : 0, lamps: V3.world() ? lamps(!!was.out).map((l) => l.on) : [] }) };
  V3.fx = fx;
})();
