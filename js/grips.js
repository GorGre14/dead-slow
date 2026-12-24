// How a hand closes around a thing. A prop from held() says in userData.grip where and how it is held; the fingers then bend until they touch it, so every hand fits every glass.
//
//   gripOf(human, 'L' | 'R', prop)   { p, q, fingers }: the prop's place and turn in the hand's own axes, and a turn for every finger joint
//
// Hand axes (human.js): fingers along -y, index to little finger along +z, and the palm looks to +x on the left hand, to -x on the right.
// grip: { how, r, y }              how: 'round' the fist around a post, 'stem' thumb and fingertips, 'cig' between index and middle finger;  r: how thick it is there;  y: how far up the prop
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Z = V(0, 0, 1), F4 = ['in', 'mi', 'ri', 'pi'], SKIN = 0.0085, cache = new WeakMap();
const turn = (from, to) => new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
// distance from the point c to the piece a-b, in the plane across the prop
const gap = (a, b, c) => { const x = b.x - a.x, y = b.y - a.y, t = Math.min(1, Math.max(0, ((c.x - a.x) * x + (c.y - a.y) * y) / (x * x + y * y || 1))); return Math.hypot(c.x - a.x - x * t, c.y - a.y - y * t); };

export function gripOf(human, side, prop) {
  const off = human.q?.off, { how = 'round', r = 0.03, y = 0 } = prop.userData.grip || {}, key = side + how + r + y; let all = cache.get(human); if (!all) cache.set(human, all = {}); if (all[key]) return all[key];
  const n = side === 'L' ? 1 : -1, up = turn(V(0, 1, 0), V(0, 0, -1)); if (!off) return all[key] = { p: V(n * 0.02, -human.dim.hand * 0.85, 0), q: up, fingers: null }; // the simple stand-in has no fingers
  const at = f => off[f + 'a' + side], bone = f => off[f + 'b' + side], fingers = {}, dir = a => V(n * Math.sin(a), -Math.cos(a), 0), Q = a => new THREE.Quaternion().setFromAxisAngle(Z, n * a), own = f => { const d = bone(f).clone().normalize(); return turn(d, V(0, -1, d.z * 0.35)); } /* fingers fan out at rest and close up around things */, kn = at('in').clone().add(at('mi')).multiplyScalar(0.5), c = V(); let q = up;
  const curl = (f, a, b) => { fingers[f] = [Q(a).multiply(own(f)), own(f).invert().multiply(Q(b)).multiply(own(f))]; };
  if (how === 'cig') { // it lies between the two fingers, just past the middle joint, the filter on the palm's side
    const a = 0.3, b = 0.42, l = bone('in').length(); for (const [f, s] of [['in', -1], ['mi', 1]]) { curl(f, a, b); fingers[f][0].premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s * 0.045)); } curl('ri', 0.75, 0.95); curl('pi', 0.95, 1.05); c.copy(kn).addScaledVector(dir(a), l).addScaledVector(dir(a + b), 0.011); q = turn(V(0, 1, 0), V(-n * Math.cos(a + b), -Math.sin(a + b), -0.08)); thumb(c.clone().add(V(n * 0.03, 0.026, 0.012)));
  } else {
    const stem = how === 'stem', R = r + SKIN; c.set(kn.x + n * (stem ? 0.034 : R + 0.004), kn.y - (stem ? 0.034 : Math.min(0.016, r * 0.45)), (at('in').z + at('pi').z) / 2);
    for (const f of F4) { const A = at(f), la = bone(f).length(), lb = la * 1.15, slack = f === 'ri' ? 0.12 : f === 'pi' ? 0.25 : 0, B = V(), T = V(); let a = 0, b = 0; const A1 = stem ? 0.75 + slack : 1.75; while (a < A1 && gap(A, B.copy(A).addScaledVector(dir(a), la), c) > R) a += 0.03; B.copy(A).addScaledVector(dir(a), la); const M = V(); while (b < 1.9 && gap(M.copy(B).addScaledVector(dir(a + b), lb * 0.55), T.copy(B).addScaledVector(dir(a + b), lb), c) > R) b += 0.03; curl(f, a, b); }
    thumb(c.clone().add(V(n * (stem ? 0.35 : 0.8), stem ? 0.95 : -0.35, 0).normalize().multiplyScalar(R)).setZ(at('in').z + 0.004));
  }
  // two bones to a point, the knuckle bowed away from the fingers
  function thumb(to) { const A = at('th'), rest = bone('th'), la = rest.length(), lb = la * 0.95, d = to.clone().sub(A), D = Math.min(la + lb - 1e-3, Math.max(0.01, d.length())); d.normalize(); const ca = Math.min(1, (la * la + D * D - lb * lb) / (2 * la * D)), p = V(n * 0.3, 0.2, -1); p.addScaledVector(d, -p.dot(d)).normalize(); const u = d.clone().multiplyScalar(ca).addScaledVector(p, Math.sqrt(1 - ca * ca)), v = d.multiplyScalar(D).addScaledVector(u, -la).normalize(), qa = turn(rest, u); fingers.th = [qa, qa.clone().invert().multiply(turn(rest, v))]; }
  c.addScaledVector(V(0, 1, 0).applyQuaternion(q), -y); return all[key] = { p: c, q, fingers };
}
