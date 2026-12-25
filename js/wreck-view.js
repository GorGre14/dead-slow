// What damage looks like: scratches and holes in the skin, a mast over the side, sails in ribbons, water over the cockpit sole, a keel left on the rocks,
// and everything that floated off when she went. wreck.js decides what breaks; this only draws it, and puts the model back together for the next round.
import * as THREE from 'three';
import { Builder, std } from './kit.js';
import { hullAt, bottom, sheer } from './pi702.js';
import { crate, bottle, speaker } from './party-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
let M = null; const mat = () => M ||= {
  dark: std({ color: '#07090b', roughness: 1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6 }), torn: std({ color: '#d8d0b4', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5 }),
  scar: std({ color: '#c9ccc6', roughness: 0.95, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }), wet: std({ color: '#2b6f7c', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.72, side: THREE.DoubleSide, envMapIntensity: 1.5 }), plug: std({ color: '#e8742a', roughness: 0.9 }),
};

// A hull upside down with nobody's name on it any more, for people to sit on. Returns { group, slots }
export function upturned(L = 7) {
  const G = new THREE.Group(), B = new Builder(), rows = [], H = L / 2; for (let i = 0; i <= 24; i++) { const t = i / 24, x = H - L * t, w = 1.3 * Math.pow(Math.sin(Math.PI * Math.min(0.5, t * 0.62 + 0.02)), 0.8) * (1 - 0.12 * t), h = 0.62 * Math.pow(Math.sin(Math.PI * clamp(t * 0.8 + 0.09, 0, 1)), 0.6), r = []; for (let j = 0; j <= 14; j++) { const a = Math.PI * j / 14; r.push([w * Math.cos(a), -0.35 + (h + 0.35) * Math.pow(Math.sin(a), 0.55), -x]); } rows.push(r); }
  B.sheet('gloss', '#8d2a26', rows, [0, -3, 0]); B.box('matte', '#3b4046', 0, 0.66, 0.1, 0.09, 0.34, 1.3); B.box('matte', '#c7bfa4', 0.0, 0.85, 0.1, 0.07, 0.08, 1.1, 0, 0.06); B.box('gloss', '#e9ebe8', 0, 0.3, H - 0.1, 0.06, 0.7, 0.3); G.add(B.mesh()); // the stump of a centreboard
  return { group: G, slots: [[0.32, 0.62, -1.3], [-0.34, 0.62, -0.7], [0.34, 0.62, 1.15], [-0.32, 0.6, 1.7]] };
}
const bits = {
  cooler() { const B = new Builder(); B.box('gloss', '#1f6fb8', 0, 0.02, 0, 0.56, 0.3, 0.34); B.box('gloss', '#f4f5f3', 0, 0.2, 0, 0.58, 0.07, 0.36); B.tube('matte', '#f4f5f3', [[-0.29, 0.1, 0], [-0.3, 0.34, 0], [0.3, 0.34, 0], [0.29, 0.1, 0]], 0.012, 16, 6); return B.mesh(); },
  cushion(c = '#e06a4b') { const B = new Builder(); B.box('matte', c, 0, 0.02, 0, 0.5, 0.1, 0.42); B.box('matte', '#fbe9d6', 0, 0.02, 0, 0.504, 0.018, 0.424); return B.mesh(); },
  ball() { const B = new Builder(); B.ball('gloss', '#1553b5', 0, 0.06, 0, 0.17, 1.04, 20); B.tube('rope', '#e9e8e0', [[0, 0.23, 0], [0.1, 0.12, 0.2], [0.35, 0.0, 0.3], [0.5, 0.02, 0.1]], 0.008, 14, 5); return B.mesh(); },
  plank() { const B = new Builder(); B.box('gloss', '#0b7fcb', 0, 0, 0, 0.9, 0.04, 0.26, 0, 0.05); B.box('matte', '#d8d0b4', 0.47, 0, 0.04, 0.1, 0.034, 0.12, 0.6); B.box('matte', '#d8d0b4', -0.46, 0, -0.05, 0.12, 0.034, 0.1, 0.4); return B.mesh(); },
  hat() { const B = new Builder(); B.disc('matte', '#e2c88f', [0, 0.02, 0], [0, 0.03, 0], 0.2, 24); B.bar('matte', '#e2c88f', [0, 0.03, 0], [0, 0.14, 0], 0.1, 0.085, 18); B.bar('matte', '#c8372d', [0, 0.035, 0], [0, 0.06, 0], 0.102, 0.099, 18); return B.mesh(); },
  flop() { const B = new Builder(); B.box('matte', '#19a7a0', 0, 0.01, 0, 0.1, 0.025, 0.26); B.tube('gloss', '#f2c14e', [[-0.045, 0.02, 0], [0, 0.06, -0.05], [0.045, 0.02, 0]], 0.007, 8, 5); return B.mesh(); },
  crate() { return crate(); }, vodka() { const b = bottle('vodka'); b.rotation.z = 1.3; const g = new THREE.Group(); g.add(b); return g; }, wine() { const b = bottle('bottle'); b.rotation.z = 1.2; const g = new THREE.Group(); g.add(b); return g; },
  speaker() { const s = speaker(), g = new THREE.Group(); s.rotation.x = -1.2; s.position.set(0, -0.12, 0.35); g.add(s); g.userData = s.userData; return g; },
};
export const ring = () => { const G = new THREE.Group(), a = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.085, 10, 28), std({ color: '#f2571d', roughness: 0.6 })); a.rotation.x = Math.PI / 2; G.add(a); const w = std({ color: '#f6f7f5', roughness: 0.6 }); for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.088, 10, 8, 0.42), w); b.rotation.set(Math.PI / 2, 0, i * Math.PI / 2); G.add(b); } return G; };

export class WreckView {
  // height(x, z): the sea there;  world: where the flotsam goes
  constructor(R, model, world, height, flow) {
    Object.assign(this, { R, m: model, world, height, flow }); this.w = R.sim.wreck; this.on = new THREE.Group(); model.body.add(this.on); this.undo = []; this.holes = []; this.scars = 0; this.adrift = []; this.fall = null; this.rips = { main: 0, jib: 0 };
    const c = model.q; this.pit = c ? { a: c.c0, b: c.c1, w: c.CW - 0.03, y: c.sole + 0.01, top: c.sole + 0.55 } : { a: -3.52, b: -1.3, w: 0.645, y: 0.25, top: 0.78 }; const P = this.pit, g = this.poolG = new THREE.PlaneGeometry(P.w * 2, P.b - P.a, 6, 10); g.rotateX(-Math.PI / 2); g.translate(0, 0, -(P.a + P.b) / 2); this.pool = new THREE.Mesh(g, mat().wet); this.pool.visible = false; this.pool.frustumCulled = false; this.on.add(this.pool);
  }
  // a point on the skin, dy out from it
  skin(x, y, side, out = 0) { const q = this.m.q, b = this.R.b; x = clamp(x, -b.loa / 2 + 0.02, b.loa / 2 - 0.06); return q ? [side * (q.at(x, clamp(y, q.bottom(x) + 0.01, q.sheer(x))) + out), y, -x] : hullAt(b, x, clamp(y, bottom(x) + 0.01, sheer(x) - 0.005), side, out); }
  tri(P, I, m, layer = 1) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.layers.set(layer); this.on.add(o); return o; }
  hole(h) { // splintered edges round a black gap. Bigger than life, so that it can be seen from the camera
    const r = 0.13 + Math.sqrt(h.a) * 1.5, n = 17, x = h.x, y = h.keel ? 0.02 : 0.2 + (h.a * 1e4 % 1) * 0.12, E = Array.from({ length: n }, (_, i) => r * (0.72 + 0.5 * Math.abs(Math.sin(i * 2.7 + h.x * 9)))), at = (k, i, o) => { const a = i / n * 2 * Math.PI, q = E[i % n] * k; return this.skin(x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q * 0.8, h.side, o); }; const I = [], P = [this.skin(x, y, h.side, 0.01)], J = [], Q = []; for (let i = 0; i < n; i++) { P.push(at(1, i, 0.01)); I.push(0, 1 + i, 1 + (i + 1) % n); Q.push(at(0.93, i, 0.012), at(i % 2 ? 1.55 : 1.16, i, i % 3 ? 0.012 : 0.05)); const a = i * 2, b = (i + 1) % n * 2; J.push(a, a + 1, b, b, a + 1, b + 1); }
    const G = [this.tri(P, I, mat().dark), this.tri(Q, J, mat().torn)]; const o = { h, G, a: h.a }; if (h.plug) { const p = this.skin(x, y, h.side, 0.03), c = new THREE.Mesh(new THREE.SphereGeometry(r * 0.95, 12, 8), mat().plug); c.scale.set(0.35, 0.8, 1.25); c.position.set(...p); c.layers.set(1); this.on.add(c); G.push(c); } return o;
  }
  scar(at, v) { if (this.scars > 26) return; this.scars++; const p = this.R.sim.toBody(at[0], at[1]), s = p[1] < 0 ? -1 : 1, L = 0.25 + v * 0.5; for (let k = 0; k < 3; k++) { const x = p[0] + rnd(-0.3, 0.3), y = rnd(0.22, 0.62), l = L * rnd(0.5, 1.2), t = rnd(0.008, 0.022), P = [], I = [], sl = rnd(-0.1, 0.1); for (let i = 0; i <= 8; i++) { const u = i / 8, e = t * Math.sin(Math.PI * u) + 0.002; P.push(this.skin(x + (u - 0.5) * l, y + sl * u - e, s, 0.006), this.skin(x + (u - 0.5) * l, y + sl * u + e, s, 0.006)); if (i < 8) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } this.tri(P, I, mat().scar); } }

  // take the triangles for which test(max y, min y) holds out of the fixed parts of the boat; answers them as a new group
  cut(test, keep = true) {
    const G = new THREE.Group(); for (const g of this.m.still || []) if (g.isGroup) for (const o of g.children) { if (!o.isMesh || !o.geometry.attributes.color || o.geometry.index) continue; const A = o.geometry.attributes, p = A.position.array, I = [], O = []; for (let i = 0; i < p.length; i += 9) (test(Math.max(p[i + 1], p[i + 4], p[i + 7]), Math.min(p[i + 1], p[i + 4], p[i + 7])) ? O : I).push(i); if (!O.length) continue;
      const part = L => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const s = A[k].array, d = new Float32Array(L.length * 9); L.forEach((i, n) => d.set(s.subarray(i, i + 9), n * 9)); q.setAttribute(k, new THREE.BufferAttribute(d, 3)); } return q; }; const old = o.geometry; this.undo.push(() => { o.geometry.dispose(); o.geometry = old; }); o.geometry = part(I); if (keep) { const c = new THREE.Mesh(part(O), o.material); c.castShadow = c.receiveShadow = true; G.add(c); } }
    return G;
  }
  // the whole rig goes over the side, held by its own wires
  mast(side) {
    if (this.fall) return; const m = this.m, body = m.body, mx = m.mx ?? this.R.b.mastX, y0 = m.boomY - 0.45, F = this.fallG = new THREE.Group(); F.position.set(0, y0, -mx); F.rotation.order = 'YZX'; body.add(F); const move = (o, k = 1) => { const p = o.parent, at = o.position.clone(), r = o.rotation.clone(); F.add(o); o.position.sub(F.position); this.undo.push(() => { p.add(o); o.position.copy(at); o.rotation.copy(r); }); };
    if (m.rigG) move(m.rigG); else { const g = this.cut(hi => hi > m.boomY + 0.3); g.position.set(0, -y0, mx); F.add(g); } for (const k of ['vane', 'boom']) if (m[k] && m[k].parent === body) move(m[k]); for (const s of [...m.sheets || [], m.trim?.ensign]) if (s) { s.visible = false; this.undo.push(() => { s.visible = true; }); } // the flag flies from the backstay, so it goes too
    const B = new Builder(), R = []; for (let i = 0; i <= 3; i++) R.push(Array.from({ length: 11 }, (_, j) => { const a = j / 10 * 2 * Math.PI, w = 0.06; return [w * 0.75 * Math.cos(a), (i / 3) * (0.42 + (i === 3 ? 0.13 * Math.sin(j * 2.4) : 0)), w * 1.2 * Math.sin(a)]; })); B.sheet('metal', '#dfe3e6', R, 'ring'); const st = B.mesh(); st.position.set(0, y0 - 0.5, -mx); this.on.add(st);
    // the mainsail comes along, spread over the water behind the mast
    const P = [], I = [], U = [], nu = 9, nv = 16, T = (m.main?.P || 8); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, w = 2.3 * (1 - v * 0.8); P.push(side * (0.1 * Math.sin(u * 9 + v * 13) * u + 0.07 * Math.sin(v * 31 + u * 4) - 0.1 * u), 1.4 + v * (T - 1), 0.08 + u * w + 0.18 * Math.sin(v * 17) * u); U.push(u, v); if (j < nv && i < nu && !((i + j * 3) % 11 === 0 && i > 4)) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const cl = new THREE.Mesh(g, m.main?.mesh.material || mat().scar); cl.castShadow = true; if (this.R.sim.parts.main > 0.1) F.add(cl); this.fall = { side, a: 0.02, v: 0.35 };
  }
  keel() { this.cut(hi => hi < -(this.R.b.canoe - 0.03), false); const B = new Builder(), y = -this.R.b.canoe; B.box('matte', '#d8d0b4', 0, y - 0.02, -0.33, 0.11, 0.1, 0.5, 0, 0.12); B.box('matte', '#2a2d30', 0.02, y - 0.09, -0.24, 0.05, 0.14, 0.22, 0, -0.3); for (let i = 0; i < 4; i++) B.bar('metal', '#8a6a4c', [0.02 * (i % 2 ? 1 : -1), y - 0.02, -0.14 - i * 0.12], [0.05 * (i % 2 ? 1 : -1), y - 0.22, -0.12 - i * 0.12], 0.012); this.on.add(B.mesh()); } // four bent keel bolts
  // things that float off. from: body point
  spill(names, from = [0, 0]) { for (const n of names) { if (this.adrift.length > 15) return; const [k, c] = n.split(':'), g = bits[k](c), p = this.R.sim.toWorld(from[0] + rnd(-1.6, 1.6), from[1] + rnd(-1.4, 1.4)); g.traverse(o => { if (o.isMesh) o.layers.set(1); }); g.position.set(p[0], this.height(p[0], p[1]), p[1]); g.rotation.y = rnd(0, 6); this.world.add(g); this.adrift.push({ g, k, v: [rnd(-0.4, 0.4), rnd(-0.4, 0.4)], p: rnd(0, 6), sink: k === 'speaker' ? 0.1 : 0 }); } }
  everything() { if (this.spilt) return; this.spilt = true; this.spill(['cooler', 'cushion', 'cushion:#2d8a7b', 'ball', 'ball', 'speaker', 'crate', 'vodka', 'wine', 'hat', 'flop', 'plank', 'plank']); }

  events(ev) {
    for (const e of ev) { if (e.t === 'hull' && e.at && e.v > 0.35) this.scar(e.at, e.v); else if (e.t === 'crash') { if (e.at) this.scar(e.at, e.v); if (e.v > 2.6) this.spill(['plank', e.v > 4 ? 'hat' : 'cushion', 'flop'], this.R.sim.toBody(e.at[0], e.at[1])); } else if (e.t === 'mast') this.mast(e.side || 1); else if (e.t === 'keel') this.keel(); else if (e.t === 'capsize' || e.t === 'sunk') this.everything(); }
  }
  update(dt, t, wind) {
    const { w, m } = this, sim = this.R.sim, s = sim.s, p = sim.parts; for (const h of w.holes) { let o = this.holes.find(q => q.h === h); if (o && (h.a > o.a * 1.3 || h.plug && !o.plug)) { for (const g of o.G) { g.geometry.dispose(); g.removeFromParent(); } this.holes.splice(this.holes.indexOf(o), 1); o = null; } if (!o) { o = this.hole(h); o.plug = h.plug; this.holes.push(o); } }
    for (const k of ['main', 'jib']) { const l = p[k] > 0.8 ? 0 : p[k] > 0.5 ? 1 : p[k] > 0.2 ? 2 : 3; if (l !== this.rips[k]) { this.rips[k] = l; m[k].rip(l); } }
    if (this.fall) { const f = this.fall, end = 1.77 - f.side * clamp(s.roll, -0.5, 0.5) * 0.6; if (w.state === 'afloat' || f.a < end) { f.v += (1.5 * Math.sin(f.a) + 0.15) * dt * 1.6; f.a += f.v * dt; if (f.a > end) { if (f.v > 1) this.slap = [f.side, f.v]; f.a = end; f.v *= -0.22; } } this.fallG.rotation.set(0, -f.side * 0.45 * clamp(f.a / 1.6, 0, 1), -f.side * f.a); m.boom.rotation.x = 0.27 * clamp(f.a - 0.6, 0, 1); for (const q of m.sheets || []) q.visible = false; }
    // water in the cockpit lies level while the boat does not
    { const P = this.pit, k = clamp(sim.water / w.full, 0, 1), on = k > 0.03 && !w.over && w.state === 'afloat'; this.pool.visible = on; if (on) { const lv = P.y + (P.top - P.y) * Math.pow(k, 0.7), a = this.poolG.attributes.position, tz = Math.tan(clamp(s.roll, -0.8, 0.8)), tx = Math.tan(clamp(s.pitch, -0.6, 0.6)), zc = -(P.a + P.b) / 2; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, clamp(lv + x * tz + (z - zc) * tx + 0.012 * Math.sin(t * 3.1 + x * 5 + z * 4), P.y - 0.03, P.top + 0.12)); } a.needsUpdate = true; this.poolG.computeVertexNormals(); } }
    for (const o of this.adrift) { const q = o.g.position, f = Math.exp(-dt * 0.5); o.v[0] = o.v[0] * f + wind[0] * 0.03 * (1 - f); o.v[1] = o.v[1] * f + wind[1] * 0.03 * (1 - f); q.x += (o.v[0] + this.flow()[0]) * dt; q.z += (o.v[1] + this.flow()[1]) * dt; const y = this.height(q.x, q.z), e = 0.35; q.y = y - o.sink + 0.02 * Math.sin(t * 2.3 + o.p); o.g.rotation.x = Math.atan((this.height(q.x, q.z + e) - y) / -e) * 0.8 + 0.08 * Math.sin(t * 1.7 + o.p); o.g.rotation.z = Math.atan((this.height(q.x + e, q.z) - y) / e) * 0.8 + 0.08 * Math.sin(t * 1.3 + o.p * 2); o.g.rotation.y += dt * 0.06 * Math.sin(o.p); }
  }
  dispose() { for (const f of this.undo.reverse()) f(); this.undo = []; this.m.main.rip(0); this.m.jib.rip(0); if (this.m.boom) this.m.boom.rotation.x = 0; this.fallG?.traverse(o => o.geometry?.dispose()); this.fallG?.removeFromParent(); this.on.traverse(o => o.geometry?.dispose()); this.on.removeFromParent(); for (const o of this.adrift) o.g.removeFromParent(); this.adrift = []; }
}
