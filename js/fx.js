// Things that move with the boat, and the drawing aids laid over the water: warps, chain, fenders, berth outline, cleat numbers, forces.
import * as THREE from 'three';
import { Builder, std, canvasTex } from './kit.js';
import { hullOutline, fenderPoints } from './boats.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;

// A rope that hangs, stretches and swings, rebuilt every frame
export class Rope {
  constructor(group, color, r = 0.013) {
    this.N = 16; this.K = 5; this.r = r; const n = (this.N + 1) * this.K; this.p = new Float32Array(n * 3); this.n = new Float32Array(n * 3); const idx = []; for (let i = 0; i < this.N; i++) for (let k = 0; k < this.K; k++) { const a = i * this.K + k, b = i * this.K + (k + 1) % this.K; idx.push(a, a + this.K, b, b, a + this.K, b + this.K); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, std({ color, roughness: 0.92, side: THREE.DoubleSide })); this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; group.add(this.mesh); this.pts = Array.from({ length: this.N + 1 }, () => V3());
  }
  // a and b are the ends, len the length of rope between them, k how much of it is out so far
  set(a, b, len, { k = 1, floor = 0.02, swing = 0 } = {}) {
    this.mesh.visible = true; const D = a.distanceTo(b), sag = Math.min(2.4, Math.sqrt(Math.max(0, 0.375 * D * Math.max(0, len - D)))) + D * 0.006, N = this.N, dx = b.x - a.x, dz = b.z - a.z, h = Math.hypot(dx, dz) || 1;
    for (let i = 0; i <= N; i++) { const t = i / N * k, s = 4 * t * (1 - t), P = this.pts[i]; P.set(lerp(a.x, b.x, t) - dz / h * swing * s, lerp(a.y, b.y, t) - sag * s, lerp(a.z, b.z, t) + dx / h * swing * s); if (floor !== null && P.y < floor && a.y > floor && b.y > floor) P.y = floor - 0.02 * Math.sin(i); }
    this.skin();
  }
  path(f) { this.mesh.visible = true; for (let i = 0; i <= this.N; i++) f(i / this.N, this.pts[i]); this.skin(); }
  skin() {
    const T = V3(), U = V3(), W = V3(), Y = V3(0, 1, 0); for (let i = 0; i <= this.N; i++) { T.copy(this.pts[Math.min(this.N, i + 1)]).sub(this.pts[Math.max(0, i - 1)]).normalize(); U.crossVectors(T, Math.abs(T.y) > 0.97 ? V3(1, 0, 0) : Y).normalize(); W.crossVectors(U, T); for (let k = 0; k < this.K; k++) { const a = k / this.K * 6.2832, c = Math.cos(a), s = Math.sin(a), o = (i * this.K + k) * 3, q = this.pts[i]; const nx = U.x * c + W.x * s, ny = U.y * c + W.y * s, nz = U.z * c + W.z * s; this.p[o] = q.x + nx * this.r; this.p[o + 1] = q.y + ny * this.r; this.p[o + 2] = q.z + nz * this.r; this.n[o] = nx; this.n[o + 1] = ny; this.n[o + 2] = nz; } }
    const g = this.mesh.geometry; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  hide() { this.mesh.visible = false; }
}

// Flat strip along a path on the water, with a running length for dashes
const MARK = { vertexShader: 'attribute float len; varying float vL; void main(){ vL = len; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 color; uniform float opacity, dash, run; varying float vL; void main(){ if (dash > 0.0 && fract(vL / dash - run) > .62) discard; gl_FragColor = vec4(color, opacity); }' };
const markMat = (color, opacity, dash, top = false) => new THREE.ShaderMaterial({ ...MARK, uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity }, dash: { value: dash }, run: { value: 0 } }, transparent: true, depthWrite: false, depthTest: !top, side: THREE.DoubleSide });
function strip(P, w, closed, mat) {
  const n = P.length, pos = [], len = [], idx = []; let L = 0; const m = closed ? n + 1 : n; for (let i = 0; i < m; i++) { const p = P[i % n], a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; if (i) { const q = P[(i - 1) % n]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); } pos.push(p[0] - tz * w / 2, 0, p[1] + tx * w / 2, p[0] + tz * w / 2, 0, p[1] - tx * w / 2); len.push(L, L); if (i < m - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('len', new THREE.Float32BufferAttribute(len, 1)); g.setIndex(idx); const me = new THREE.Mesh(g, mat); me.renderOrder = 8; me.frustumCulled = false; me.layers.set(1); return me;
}
const hullPath = (b, grow = 0) => hullOutline(b, 14, grow).map(([x, y]) => [y, -x]);

export class Aids {
  constructor(round, model) {
    this.R = round; this.m = model; const g = this.group = new THREE.Group(), b = round.b; this.over = new THREE.Group(); g.add(this.over);
    this.cols = ['#f3f1e8', '#24457d', '#e4e0d2', '#a3342c', '#f3f1e8', '#2d6b57']; this.ropes = new Map(); this.chain = new Rope(g, '#6f777b', 0.022); this.thrown = new Rope(g, '#f3f1e8');
    this.fenders(b); this.target(round); this.numbers(); this.arrows(); this.ghost(b);
  }
  fenders(b) {
    const f = this.fend = new THREE.Group(), y = 0.62; const seen = []; for (const p of fenderPoints(b)) { if (p.stem || !p.side || Math.abs(p.x) > b.loa * 0.4) continue; if (seen.some(q => q.side === p.side && Math.abs(q.x - p.x) < 1.1)) continue; seen.push(p); }
    const B = new Builder(), r = 0.075 + b.loa * 0.0035; for (const p of seen) { const X = p.y + p.side * (r * 0.55), h = 0.28 + b.loa * 0.012, yy = y * 0.62 + b.loa * 0.012; B.cap('gloss', '#f0f1ee', [X, yy - h, -p.x], [X, yy + h * 0.35, -p.x], r, 12); B.bar('gloss', '#1d4f8f', [X, yy + h * 0.35 + r * 0.7, -p.x], [X, yy + h * 0.35 + r * 1.15, -p.x], r * 0.42, r * 0.3, 10); B.bar('rope', '#1d3a66', [X, yy + h * 0.35 + r, -p.x], [p.y - p.side * 0.05, b.freeStern + (b.freeBow - b.freeStern) * Math.pow(p.x / b.loa + 0.5, 1.4) + 0.03, -p.x], 0.006); }
    if (seen.length) f.add(B.mesh()); this.m.body.add(f); this.fendK = 1;
  }
  target(round) {
    const G = round.goal.g; this.tg = null; if (G.type === 'berth') { this.tg = strip(hullPath(round.b, 0.22), 0.13, true, markMat('#ffffff', 0.95, 0.9)); this.tg.position.set(G.x, 0.1, G.z); this.tg.rotation.y = -G.h * Math.PI / 180; this.over.add(this.tg); const n = [], L = round.b.loa / 2; n.push([-0.5, -L * 0.2], [0, -L * 0.2 - 0.62], [0.5, -L * 0.2]); this.tip = strip(n, 0.14, false, markMat('#ffffff', 0.95, 0)); this.tip.position.copy(this.tg.position); this.tip.rotation.y = this.tg.rotation.y; if (!G.either) this.over.add(this.tip); }
    if (G.type === 'leave') { const P = []; for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; P.push([Math.cos(a) * G.r, Math.sin(a) * G.r]); } this.tg = strip(P, 0.22, true, markMat('#ffffff', 0.9, 1.7)); this.tg.position.set(G.x, 0.1, G.z); this.over.add(this.tg); }
    this.gates = []; if (G.type === 'course') G.steps.forEach((s, i) => { if (s.kind !== 'gate' && s.kind !== 'area') return; let m; if (s.kind === 'gate') m = strip([[s.x, s.z], [s.to[0], s.to[1]]], 0.5, false, markMat('#ffffff', 0.85, 3)); else { const P = []; for (let k = 0; k < 90; k++) { const a = k / 90 * Math.PI * 2; P.push([s.x + Math.cos(a) * s.r * 0.45, s.z + Math.sin(a) * s.r * 0.45]); } m = strip(P, 0.3, true, markMat('#ffffff', 0.7, 3)); } m.position.y = 0.16; this.over.add(m); this.gates.push([i, m]); });
  }
  numbers() {
    this.num = this.R.crew.defs.map((d, i) => { const t = canvasTex(96, 96, c => { c.beginPath(); c.arc(48, 48, 40, 0, 7); c.fillStyle = '#a3246f'; c.fill(); c.lineWidth = 7; c.strokeStyle = '#fff'; c.stroke(); c.fillStyle = '#fff'; c.font = '700 54px Archivo, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 48, 52); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.renderOrder = 20; s.layers.set(1); s.visible = false; this.group.add(s); return { id: d.id, s }; });
  }
  arrows() {
    this.arr = {}; for (const [k, c] of [['wind', '#39b7e8'], ['prop', '#e2539f'], ['rudder', '#f3c53c'], ['keel', '#9fb2bd'], ['thruster', '#8c6ff0'], ['l0', '#f08a3c'], ['l1', '#f08a3c'], ['l2', '#f08a3c'], ['l3', '#f08a3c'], ['l4', '#f08a3c'], ['l5', '#f08a3c']]) { const G = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: 0.92 }), sh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.03, 1).translate(0, 0, -0.5), mt), hd = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.62, 3).rotateY(Math.PI).rotateX(-Math.PI / 2).scale(1, 0.12, 1), mt); for (const m of [sh, hd]) { m.renderOrder = 21; m.layers.set(1); m.frustumCulled = false; G.add(m); } G.visible = false; this.group.add(G); this.arr[k] = { G, sh, hd }; }
  }
  arrow(k, x, z, fx, fz) { const a = this.arr[k], f = Math.hypot(fx, fz), L = Math.min(9, 0.088 * Math.sqrt(f)); a.G.visible = L > 0.45; if (!a.G.visible) return; a.G.position.set(x, 0.9, z); a.G.rotation.y = Math.atan2(-fx, -fz); a.sh.scale.z = Math.max(0.05, L - 0.4); a.hd.position.z = -(L - 0.3); }
  ghost(b) { this.gh = [0.55, 0.38, 0.26].map(o => { const m = strip(hullPath(b), 0.09, true, markMat('#ffffff', o, 0)); m.visible = false; m.position.y = 0.09; this.over.add(m); return m; }); }

  update(dt, t, o) { // o: {vectors, ghost: [[x,z,h]…]|null, hands: fn(id) → Vector3|null, wind}
    const sim = this.R.sim, crew = this.R.crew, s = sim.s, body = this.m.body, b = this.R.b; body.updateWorldMatrix(true, false);
    const deck = (bp, dy = 0) => body.localToWorld(V3(bp[1], (bp[2] ?? b.freeStern + (bp[0] / b.loa + 0.5) * (b.freeBow - b.freeStern)) + 0.06 + dy, -bp[0])); const live = new Set();
    sim.lines.forEach((l, i) => { live.add(l.id); let r = this.ropes.get(l.id); if (!r) { r = new Rope(this.group, this.cols[(this.ropes.size) % this.cols.length], 0.011 + b.loa * 0.0004); this.ropes.set(l.id, r); } const a = deck(l.bp), sh = V3(l.shore[0], l.buoyRef ? 0.45 : l.seabed ? -5.5 : l.y + 0.05, l.shore[1]); const D3 = a.distanceTo(sh), D = sim.lineLen(l); if (l.seabed) { r.path((u, P) => { const q = Math.min(1, u * 0.5); P.set(lerp(a.x, sh.x, q), lerp(a.y, -5.2, Math.pow(q, l.tension > 500 ? 1 : 0.62)), lerp(a.z, sh.z, q)); }); } else r.set(a, sh, D3 + Math.max(0, l.rest - D), { swing: Math.sin(t * 1.3 + i) * 0.05 * o.wind / 5 }); });
    for (const [id, r] of this.ropes) if (!live.has(id)) r.hide();
    const j = crew.job; if (j && !j.c.cleat.seabed) { const k = Math.min(1, j.t / j.T), a = (o.hands && o.hands(j.id)) || deck(j.c.bp, 0.9), c = j.c.cleat, e = V3(c.x, c.y + 0.06, c.z), u = Math.min(1, Math.max(0, (k - 0.3) / 0.42)); if (u > 0) { const lift = 1.5 * (1 - Math.max(0, (k - 0.72) / 0.28)); this.thrown.path((q, P) => { const w = q * u; P.set(lerp(a.x, e.x, w), lerp(a.y, e.y, w) + lift * 4 * w * (1 - w), lerp(a.z, e.z, w)); }); } else this.thrown.hide(); } else this.thrown.hide();
    const A = sim.anchor; if (A) { const p = deck(sim.cl.stem, -0.05), dx = A.x - p.x, dz = A.z - p.z, D = Math.hypot(dx, dz) || 1, ten = Math.min(1, (A.tension || 0) / 1800); this.chain.path((u, P) => { const w = Math.min(1, 7.5 / D) * u; P.set(p.x + dx * w, p.y - (p.y + A.depth) * Math.pow(u, lerp(0.45, 1, ten)) * (A.set ? 1 : Math.min(1, -A.y / A.depth)), p.z + dz * w); }); } else this.chain.hide();
    // fenders come in once she is out sailing
    const out = o.far && sim.sog > 1; this.fendK += ((out ? 0 : 1) - this.fendK) * Math.min(1, dt * 1.5); this.fend.visible = this.fendK > 0.15; this.fend.position.y = (1 - this.fendK) * 0.7;
    const gl = this.R.goal; for (const m of [this.tg, this.tip]) if (m) { const u = m.material.uniforms, ok = gl.g.type === 'berth' ? gl.items[0]?.ok : gl.items[1]?.ok; u.run.value = t * 0.35 % 1; u.color.value.set(ok ? '#58e08c' : '#ffffff'); m.visible = !o.clean && !this.R.done; }
    for (const [i, m] of this.gates) { m.visible = !o.clean && gl.i === i; m.material.uniforms.run.value = t * 0.3 % 1; }
    for (const n of this.num) { const c = crew.cand[n.id]; n.s.visible = !!c && !o.clean && !(j && j.id === n.id) && !this.R.done && !c.cleat.seabed; if (n.s.visible) { const cl = c.cleat, clash = this.num.filter(q => q !== n && q.s.visible && crew.cand[q.id]?.cleat === cl && q.id < n.id).length, k = Math.max(0.42, o.cam.position.distanceTo(V3(cl.x, 1, cl.z)) * 0.034); n.s.position.set(cl.x, cl.y + 0.35 + k * 0.6 + clash * k * 1.05, cl.z); n.s.scale.setScalar(k); } }
    this.gh.forEach((m, i) => { const q = o.ghost && o.ghost[[3, 7, 11][i]]; m.visible = !!q && !o.clean; if (q) { m.position.x = q[0]; m.position.z = q[1]; m.rotation.y = -q[2]; } });
    for (const k in this.arr) this.arr[k].G.visible = false; if (o.vectors) { const F = sim.F, S = Math.sin(s.h), C = Math.cos(s.h), ar = (k, xb, yb, X, Y) => { const p = sim.toWorld(xb, yb); this.arrow(k, p[0], p[1], S * X + C * Y, -C * X + S * Y); }; ar('wind', F.ce || 0, 0, (F.windX || 0) + (F.sailX || 0), (F.wind || 0) + (F.sail || 0)); ar('prop', b.propX, b.propY || 0, F.thrust || 0, (F.obY || 0) + (F.walk || 0)); ar('rudder', b.rudX, 0, 0, F.rudder || 0); ar('keel', 0.35, 0, 0, F.keel || 0); if (b.thruster) ar('thruster', b.thrX, 0, 0, F.thruster || 0); sim.lines.forEach((l, i) => { const p = sim.toWorld(l.bp[0], l.bp[1]), dx = l.shore[0] - p[0], dz = l.shore[1] - p[1], d = Math.hypot(dx, dz) || 1; if (i < 6) this.arrow('l' + i, p[0], p[1], dx / d * l.tension, dz / d * l.tension); }); }
  }
  dispose() { this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.isMeshStandardMaterial) { o.material.map?.dispose(); o.material.dispose(); } }); this.m.body.remove(this.fend); }
}
