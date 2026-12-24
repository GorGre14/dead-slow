// Clothes cut from the body itself: a piece of the skin is copied, lifted off it, smoothed until it hangs like cloth, and trimmed to a clean hem. So everything fits every body, and moves with it.
//
//   sew(kind, ctx)      kind: 'tee' | 'shirt' (white linen, worn open) | 'shorts' (down to the thighs). ctx: the body from human.js, one entry per vertex: P, N, si, sw, idx, bones, J (joints)
//                       returns { P, N, si, sw, edge, idx, deep }: a mesh, and deep[v], how far below the cloth's edge every body vertex is. What is deep enough needs no skin
const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

export function sew(kind, { P, N, si, sw, idx, bones, J }) {
  const n = P.length / 3, id = k => bones.indexOf(k), arms = {}, ARM = new Map(), LEG = new Map(), shorts = kind === 'shorts', open = kind === 'shirt'; for (const s of 'LR') { for (const b of ['sh', 'el', 'tw', 'ha', 'tha', 'thb', 'ina', 'inb', 'mia', 'mib', 'ria', 'rib', 'pia', 'pib']) ARM.set(id(b + s), s); for (const b of ['hp', 'kn', 'ft', 'to']) LEG.set(id(b + s), s); const a = J['sh' + s], e = J['el' + s], l = a.distanceTo(e); arms[s] = { a, d: e.clone().sub(a).divideScalar(l), l }; }
  const head = new Set([id('head'), id('jaw')]), D = new Float32Array(n), lift = new Float32Array(n), hem = J.hpR.y - (open ? 0.03 : 0.05), waist = J.hips.y + 0.1;
  for (let i = 0; i < n; i++) { // D: metres inside the hem, negative outside
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let arm = 0, sd = null, hd = 0; for (let c = 0; c < 4; c++) { const b = si[i * 4 + c], w = sw[i * 4 + c] / 255; if (w > 0 && ARM.has(b)) { arm += w; sd = ARM.get(b); } if (head.has(b)) hd += w; } let d;
    if (shorts) { if (arm > 0.4) { D[i] = -1; continue; } const kn = J.knR.y, cut = J.hpR.y + (kn - J.hpR.y) * 0.72; d = Math.min(waist + 0.035 * S(-0.03, 0.05, z - J.hips.z) - y, y - cut); lift[i] = 0.007 + 0.02 * S(J.hpR.y, cut, y); }
    else {
      if (hd > 0.6) { D[i] = -1; continue; } const nk = J.neck.y + (open ? 0.028 : 0.012) + (z - J.neck.z) * (open ? 0.5 : 0.62); d = nk - y; const A = sd && arms[sd]; let t = 0; if (A) t = ((x - A.a.x) * A.d.x + (y - A.a.y) * A.d.y + (z - A.a.z) * A.d.z) / A.l;
      if (arm > 0.5) d = Math.min(d, ((open ? 1.0 : 0.62) - t) * A.l); else d = Math.min(d, y - hem); const down = S(J.chest.y + 0.12, hem, y); lift[i] = arm > 0.5 ? 0.009 + 0.012 * S(0.1, 0.7, t) : (open ? 0.019 : 0.01) + (open ? 0.012 : 0.02) * down;
      if (open && arm < 0.5) { const gap = 0.028 + 0.075 * S(J.neck.y, hem, y); if (N[i * 3 + 2] < -0.05) d = Math.min(d, Math.abs(x) - gap); }
    }
    D[i] = d;
  }
  // the neighbourhood of the piece, lifted and smoothed
  const near = v => D[v] > -0.05, F = []; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (near(a) && near(b) && near(c)) F.push(a, b, c); }
  const nb = new Map(), link = (a, b) => (nb.get(a) || nb.set(a, new Set()).get(a)).add(b); for (let t = 0; t < F.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { link(F[t + a], F[t + b]); link(F[t + b], F[t + a]); }
  const Q = new Float32Array(P); for (const v of nb.keys()) for (let c = 0; c < 3; c++) Q[v * 3 + c] += N[v * 3 + c] * lift[v];
  for (let k = 0; k < (shorts ? 14 : 22); k++) { const R = Q.slice(); for (const [v, L] of nb) { let x = 0, y = 0, z = 0; for (const w of L) { x += R[w * 3]; y += R[w * 3 + 1]; z += R[w * 3 + 2]; } const m = L.size, p = [x / m, y / m, z / m]; for (let c = 0; c < 3; c++) p[c] = R[v * 3 + c] + (p[c] - R[v * 3 + c]) * 0.6; let o = 0; for (let c = 0; c < 3; c++) o += (p[c] - P[v * 3 + c]) * N[v * 3 + c]; const min = lift[v] * 0.8; for (let c = 0; c < 3; c++) Q[v * 3 + c] = p[c] + (o < min ? (min - o) * N[v * 3 + c] : 0); } }
  // cut along D = 0
  const o = { P: [], si: [], sw: [], edge: [], idx: [] }, at = new Map(), cut = new Map(), put = (x, y, z, v, e) => { o.P.push(x, y, z); for (let c = 0; c < 4; c++) { o.si.push(si[v * 4 + c]); o.sw.push(sw[v * 4 + c]); } o.edge.push(Math.round(255 * Math.min(1, Math.max(0, e / 0.025)))); return o.P.length / 3 - 1; };
  const whole = v => { let i = at.get(v); if (i === undefined) at.set(v, i = put(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2], v, D[v])); return i; }, mid = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; let i = cut.get(k); if (i === undefined) { const u = D[a] / (D[a] - D[b]), m = c => Q[a * 3 + c] + (Q[b * 3 + c] - Q[a * 3 + c]) * u; cut.set(k, i = put(m(0), m(1), m(2), u < 0.5 ? a : b, 0)); } return i; };
  for (let t = 0; t < F.length; t += 3) { const v = [F[t], F[t + 1], F[t + 2]], g = []; for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3]; if (D[a] > 0) g.push(whole(a)); if (D[a] > 0 !== D[b] > 0) g.push(mid(a, b)); } for (let i = 2; i < g.length; i++) o.idx.push(g[0], g[i - 1], g[i]); }
  return { P: new Float32Array(o.P), si: new Uint8Array(o.si), sw: new Uint8Array(o.sw), edge: new Uint8Array(o.edge), idx: new Uint16Array(o.idx), deep: D };
}
