import * as THREE from 'three';
import { patch, Builder } from './kit.js';

// Everything on board that shows the wind: yarns on the sails, ribbons on the back edge of the main, yarns on the shrouds, the vane at the masthead.
// How well the air sticks to a sail comes from sim.flow (js/aero.js), so the indicators, the cloth and the speed always tell the same story. Here it only gets a look.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, S = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, D = 57.2958;
const SEG = 6, RED = '#c4303a', NAVY = '#1c2f63', ORANGE = '#f0452a', PORT = '#d8302c', STARBOARD = '#1f9a55';

// Where the real boat carries them, from photos: [u from the front edge, v from the foot]. Starboard ones sit a little higher, so that each can be told from its twin shining through the cloth
const JIB = [[0.1, 0.212], [0.3, 0.208], [0.46, 0.204], [0.12, 0.178], [0.1, 0.455], [0.13, 0.715]], MAIN = [0.238, 0.496, 0.728].flatMap(v => [0.2, 0.47, 0.7].map(u => [u, v])), LEECH = [0.17, 0.35, 0.56, 0.7, 0.85], UP = 0.006;
// the round stickers that hold them, painted on the cloth
export function stickers(c, W, H, main) { c.fillStyle = main ? '#b3202c' : '#23408f'; for (const [u, v] of main ? MAIN : JIB) for (const s of main ? [0] : [1, -1]) { c.beginPath(); c.ellipse(u * W, (1 - v - s * UP) * H, main ? 11 : 8, 6, 0, 0, 7); c.fill(); } }

// The wind that a thing on the rig feels, y metres above the water, in the boat's leaning axes. The speed and direction aloft come from js/aero.js, the swing of the mast included
export function airAt(sim, y, out = {}) {
  const s = sim.s; if (sim.flow?.aloft) sim.flow.aloft(y, out); else { out.V = s.aws || 0; out.awa = s.awa || 0; }
  const ahead = out.V * Math.cos(out.awa) - (s.vPitch || 0) * y, right = out.V * Math.sin(out.awa) * Math.cos(s.roll || 0); out.V = Math.hypot(ahead, right); out.a = Math.atan2(right, ahead); return out; // a: where it comes from, positive from starboard
}

// The vane: an arrow that turns freely, over two fixed red tabs. Close-hauled, its tail stands over one of them
export const TAB = 28 / D; // her best angle to windward in a breeze, felt on board
export function masthead(k = 1) {
  const g = new THREE.Group(), F = new Builder(), A = new Builder(), arm = g.arm = new THREE.Group(); F.bar('matte', '#111', [0, -0.12 * k, 0], [0, 0.02 * k, 0], 0.005 * k);
  for (const s of [1, -1]) { const x = s * Math.sin(TAB) * 0.21 * k, z = Math.cos(TAB) * 0.21 * k; F.bar('matte', '#111', [0, -0.03 * k, 0], [x, -0.03 * k, z], 0.0035 * k); F.box('matte', '#e0242c', x, -0.03 * k, z, 0.045 * k, 0.006 * k, 0.045 * k, -s * TAB); }
  A.bar('matte', '#111', [0, 0.03 * k, -0.2 * k], [0, 0.03 * k, 0.2 * k], 0.005 * k); A.bar('matte', '#111', [0, 0.03 * k, -0.27 * k], [0, 0.03 * k, -0.18 * k], 0.0005, 0.02 * k); A.box('matte', '#e0242c', 0, 0.035 * k, 0.19 * k, 0.005 * k, 0.06 * k, 0.1 * k);
  arm.add(A.mesh({ cast: false })); g.add(F.mesh({ cast: false }), arm); g.w = 0; g.air = {}; g.first = true; return g;
}
export function turnVane(g, sim, dt, y) { // it has some weight: it overshoots a little in a gust and hardly cares when there is no wind
  const { V, a } = airAt(sim, y, g.air), r = g.arm.rotation; if (g.first) { g.first = false; r.y = -a; return; }
  const f = Math.min(13, 1.5 * V), n = Math.max(1, Math.ceil(dt * 60)), h = Math.min(dt, 0.25) / n; for (let i = 0; i < n; i++) { g.w += (-f * f * Math.sin(r.y + a) - (0.8 * f + 0.15) * g.w) * h; r.y += g.w * h; }
}

const STILL = { wind: 1, lee: 1, leech: 1, luff: 0, stall: 0, V: 4 }, V3 = () => new THREE.Vector3();
export class Tales {
  // up: the group the sails hang in. sails: { main, jib }. shrouds: [[x, y, z, side], ..], own: her own sails, with everything the photos show
  constructor({ up, main, jib, shrouds = [], own = false }) {
    this.up = up; this.L = []; this.t = 0; this.dist = 5; const add = (o, col, len = 0.21, wd = 0.009) => this.L.push({ ...o, col, len, wd, phi: Math.random() * 0.4, psi: 0.05, curl: 0, on: true, hold: 0, seed: Math.random() * 60, bend: new Float32Array(SEG).fill(0), out: new Float32Array(SEG).fill(0.05) });
    if (jib && !jib.kite) for (const [u, v] of own ? JIB : [[0.12, 0.25], [0.16, 0.5], [0.22, 0.74]]) for (const s of [1, -1]) for (const ghost of [false, true]) add({ sail: 'jib', cloth: jib, at: 'luff', u, v: v + s * UP, s, ghost }, own ? NAVY : s > 0 ? STARBOARD : PORT); // a ghost is the shadow of a yarn on the far side, seen through the cloth: how the helmsman reads the leeward one
    if (main && own) for (const [u, v] of MAIN) for (const s of [1, -1]) add({ sail: 'main', cloth: main, at: 'luff', u, v, s }, RED, 0.19);
    if (main) for (const v of LEECH) add({ sail: 'main', cloth: main, at: 'leech', u: 1, v }, ORANGE, 0.24, 0.02);
    for (const [x, y, z, s] of shrouds) add({ at: 'wire', p: new THREE.Vector3(x, y, z), s }, s > 0 ? STARBOARD : PORT, 0.24, 0.01);
    const n = this.L.length, per = (SEG + 1) * 2, g = this.geo = new THREE.BufferGeometry(), I = [], C = new Float32Array(n * per * 4), c = new THREE.Color(); this.pos = new Float32Array(n * per * 3); this.nor = new Float32Array(n * per * 3);
    this.L.forEach((r, k) => { c.set(r.col); for (let i = 0; i < per; i++) { const q = (k * per + i) * 4; C[q] = c.r; C[q + 1] = c.g; C[q + 2] = c.b; C[q + 3] = r.ghost ? 0.7 : 1; } for (let i = 0; i < SEG; i++) { const a = k * per + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 12); this.count = I.length;
    const m = this.mesh = new THREE.Mesh(g, patch(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide }))); m.receiveShadow = true; m.layers.set(1); m.frustumCulled = false; up.add(m); const w = V3(), c1 = V3(); m.onBeforeRender = (_, scene, cam) => { this.dist = w.setFromMatrixPosition(m.matrixWorld).distanceTo(c1.setFromMatrixPosition(cam.matrixWorld)); }; // from the boat's waterline: near enough
    this.air = {}; this.q = new THREE.Quaternion(); this.g = V3(); this.T = V3(); this.N = V3(); this.U = V3(); this.P = V3(); this.a = V3(); this.b = [0, 0, 0]; this.F = {};
  }
  // a yarn between two states does not stop halfway, it jumps from one to the other. f: share of the time in the good one
  flick(r, f, dt, pace) {
    if (f > 0.97 || f < 0.03) { r.on = f > 0.5; r.hold = 0; return r.on; }
    if ((r.hold -= dt) < 0) { r.on = !r.on; r.hold = pace * 2 * (r.on ? f : 1 - f) * (0.35 + 1.3 * Math.random()); } return r.on;
  }
  update(sim, dt) {
    const far = this.dist > 32; this.geo.setDrawRange(0, far ? 0 : this.count); if (far) return; const s = sim.s, { T, N, U, P, a, b, g } = this, wide = clamp(this.dist * 0.0014, 0, 0.02); this.t += dt; const t = this.t;
    g.set(0, -1, 0).applyQuaternion(this.up.getWorldQuaternion(this.q).invert()); let k = 0;
    for (const r of this.L) {
      const o = r.cloth; if (o ? !o.mesh.visible || s[r.sail] < 0.25 || (o.torn || 0) > (r.at === 'leech' ? 0 : 1) : false) { this.pos.fill(0, k, k + (SEG + 1) * 6); k += (SEG + 1) * 6; continue; } // no cloth there: folded into a point
      let V, good, luff = 0;
      // the place it hangs from, and three directions there: T with the flow, N off the cloth, U up along it
      if (!o) { airAt(sim, r.p.y, this.air); V = this.air.V; good = 1; P.copy(r.p); T.set(-Math.sin(this.air.a), 0, Math.cos(this.air.a)); N.set(T.z, 0, -T.x); U.set(0, 1, 0); }
      else {
        const F = sim.flow ? sim.flow.at(r.sail, r.v, this.F) : STILL, w = s.side; V = F.V; luff = F.luff;
        if (r.at === 'leech') { good = F.aoa > -25 ? Math.max(F.leech, F.luff) : F.leech; /* off a shaking edge it whips about, but nothing sucks it round */ r.chord ||= 1; P.fromArray(o.at(1, r.v, b)); a.fromArray(o.at(0.93, r.v, b)); T.copy(P).sub(a).normalize(); N.fromArray(o.normal(1, r.v, b)); N.multiplyScalar(-w); }
        else { const e = r.len / (r.chord ||= Math.max(0.4, P.fromArray(o.at(1, r.v, b)).distanceTo(a.fromArray(o.at(0, r.v, b))))); P.fromArray(o.at(r.u, r.v, b)); a.fromArray(o.at(Math.min(1, r.u + e), r.v, b)); T.copy(a).sub(P).normalize(); N.fromArray(o.normal(r.u + e / 2, r.v, b)); N.multiplyScalar(r.s);
          // further back on the cloth the leeward side lets go from the back edge forwards, and on the windward side the bubble behind the front edge closes again
          if (r.s === w) good = Math.min(1, F.wind + Math.max(0, r.u - 0.14) * 1.6) * (1 - 0.8 * F.luff); else good = r.u < 0.15 ? F.lee : Math.min(S(-0.12, 0.2, 1 - F.stall - r.u), F.lee + r.u * 0.6); }
        N.addScaledVector(T, -N.dot(T)).normalize(); U.crossVectors(T, N); if (U.y < 0) U.negate();
      }
      const n1 = Math.sin(t * 7.1 + r.seed) + 0.7 * Math.sin(t * 11.7 + r.seed * 2.3), n2 = Math.sin(t * 5.3 + r.seed * 1.7) + 0.6 * Math.sin(t * 13.9 + r.seed), on = this.flick(r, good, dt, r.at === 'leech' ? 0.8 : 0.35), windy = S(0.5, 2.6, V);
      const down = Math.atan2(g.dot(U), g.dot(T)), hang = Math.max(0.04, g.dot(N) * 0.9); let phi, psi, curl = 0;
      if (on) { phi = 0.03 * n1 + 0.05 * Math.sin(t * (6 + V)) * windy; psi = 0.05; }
      else if (r.at === 'leech') { phi = 0.25 * n1; psi = 2.45 + 0.3 * n2; curl = 0.12 * n1; } // sucked round the back edge, behind the sail
      else if (r.s === s.side || !o) { const x = 1 - good; phi = 0.35 + 0.75 * x + (0.12 + 0.45 * x) * n1; psi = 0.2 + 0.25 * x * (1 + n2 * 0.5); curl = x * x * 0.5 * n2; } // to windward it lifts, and wriggles more the less air there is
      else { const x = 1 - good; phi = down + (0.35 + 0.75 * x) * n1; psi = 0.3 + 0.2 * n2; curl = (0.15 + 0.4 * x) * n2; } // to leeward it drops and twirls in the eddy
      phi += 0.35 * luff * n1; // the cloth is shaking under it
      phi = down + (phi - down) * windy; psi = hang + (psi - hang) * windy; curl *= windy;
      const q = 1 - Math.exp(-dt * (5 + V * (on ? 3 : 1.6))); r.phi += (phi - r.phi) * q; r.psi += (psi - r.psi) * q; r.curl += (curl - r.curl) * q; const run = 1 - Math.exp(-dt * (14 + V * 7));
      const half = Math.max(r.wd, wide * (r.wd > 0.015 ? 1.5 : 1)) / 2, seg = r.len / SEG, wave = windy * (on ? 0.09 : 0.22), G = r.ghost ? -1 : 1; let x = P.x + N.x * 0.013, y = P.y + N.y * 0.013, z = P.z + N.z * 0.013, off = 0.013;
      for (let i = 0; i <= SEG; i++) {
        const j = Math.min(i, SEG - 1); if (i < SEG) { r.bend[i] += ((i ? r.bend[i - 1] : r.phi) + (i ? r.curl : 0) - r.bend[i]) * run; r.out[i] += ((i ? r.out[i - 1] : r.psi) - r.out[i]) * run; }
        const f = r.bend[j] + wave * (0.3 + j / SEG) * Math.sin(t * (9 + V * 1.6) - j * 1.1 + r.seed), p = r.out[j], cf = Math.cos(f), sf = Math.sin(f), cp = Math.cos(p), sp = Math.sin(p), h = i === SEG ? half * 0.7 : half;
        const tw = r.at === 'luff' ? 0 : 0.8 * Math.sin(i * 0.9 - t * 3 + r.seed), hn = Math.sin(tw) * h, hu = Math.cos(tw) * h, hx = (U.x * cf - T.x * sf) * hu + N.x * hn, hy = (U.y * cf - T.y * sf) * hu + N.y * hn, hz = (U.z * cf - T.z * sf) * hu + N.z * hn, /* a free ribbon turns over on its way, so it shows from behind too */ d = r.ghost ? -(off + 0.011) : 0, X = x + N.x * d, Y = y + N.y * d, Z = z + N.z * d;
        for (const e of [1, -1]) { this.nor[k] = N.x * G; this.pos[k++] = X + hx * e; this.nor[k] = N.y * G; this.pos[k++] = Y + hy * e; this.nor[k] = N.z * G; this.pos[k++] = Z + hz * e; }
        x += (T.x * cf * cp + U.x * sf * cp + N.x * sp) * seg; y += (T.y * cf * cp + U.y * sf * cp + N.y * sp) * seg; z += (T.z * cf * cp + U.z * sf * cp + N.z * sp) * seg; off += sp * seg;
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
