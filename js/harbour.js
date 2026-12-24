// The places you dock in. The real shoreline, piers and moored boats become obstacles in a local frame (metres, quay along x),
// and each venue adds the detailed pontoons, berths and bollards around the exercise. No graphics here.
import { hullOutline } from './boats.js';
import { rng } from './env.js';
import { COASTS, ISLES, PIERS, JETTIES, TOWNS, BUOYS, FRAMES, Frame, shore, depth, openness } from './geo.js';
import { fleet, WIDTH } from './fleet.js';
import { SHIPS, outline } from './shipping.js';
export { openness };

export const D = Math.PI / 180;
export const QUAY_Z = -70; // in every quay venue the quay face is this line
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const quay = (p, q, x) => new Frame([x, QUAY_Z], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], Math.atan2(q[1] - p[1], q[0] - p[0]) / D);

// sites: [x, z, r] in world metres, where bollards and pier cleats are worth having. quay: local x range of the stone face at z = -70.
export const VENUES = {
  marina: { name: 'Marina Izola', frame: FRAMES.marina, sites: [[150, 20, 330], [447, -475, 120]] },
  pierS: { name: 'Izola, town pier', frame: FRAMES.pierS, quay: [0.4, 89.8], sites: [[470, -440, 160]] },
  pierN: { name: 'Izola, town pier', frame: FRAMES.pierN, sites: [[470, -440, 160]] },
  piran: { name: 'Piran harbour', frame: FRAMES.piran, quay: [-90.6, -1.5], sites: [[-6430, 940, 200]] },
  customs: { name: 'Piran, customs pier', frame: FRAMES.customs, quay: [13, 77], sites: [[-6430, 940, 200]] },
  terminal: { name: 'Koper, passenger quay', frame: quay([5829.4, -1629.3], [5717.6, -1573.8], 45), quay: [-16, 107], sites: [[5790, -1550, 230]] },
  koperPier: { name: 'Koper, customs pier', frame: FRAMES.koperPier, sites: [[5790, -1500, 200]] },
  moon: { name: 'Moon Bay', frame: new Frame([40, 20], [-3105, -412], 150), sites: [] },
  portoroz: { name: 'Marina Portorož', frame: new Frame([0, 0], [-4205, 3280], 0), sites: [[-4170, 3350, 90]] },
  race: { name: 'Off Piran', frame: FRAMES.race, sites: [[-6430, 940, 200]] },
};

export function outlineAt(spec, x, z, hdeg, n = 5) {
  const h = hdeg * D, S = Math.sin(h), C = Math.cos(h);
  return hullOutline(spec, n).map(([a, b]) => [x + S * a + C * b, z - C * a + S * b]);
}
export const genericSpec = (loa, beam) => ({ loa, beam, sternW: 0.85, maxAt: 0.42, bowPow: 2.2 });

// ---- buckets of 32 m, so that thousands of rocks cost nothing until you are close to them
class Grid {
  constructor() { this.m = new Map(); this.stamp = 0; }
  put(o, x0, z0, x1, z1) { for (let i = Math.floor(x0 / 32); i <= Math.floor(x1 / 32); i++) for (let j = Math.floor(z0 / 32); j <= Math.floor(z1 / 32); j++) { const k = (i + 5000) * 10000 + j + 5000, c = this.m.get(k); if (c) c.push(o); else this.m.set(k, [o]); } }
  get(x, z, r, f, out = []) { const n = ++this.stamp; for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) { const c = this.m.get((i + 5000) * 10000 + j + 5000); if (c) for (const o of c) if (o._n !== n) { o._n = n; if (f(o)) out.push(o); } } return out; }
}

// ---- the whole shoreline once, in world metres: thin convex slabs behind the waterline, and where a bollard can stand
let world = null;
function shoreline() {
  if (world) return world; const slabs = [], bollards = [], inTown = (x, z) => TOWNS.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r * 0.92) ** 2);
  const armour = ISLES.filter(i => i.kind !== 'pier').map(i => i.pts), onIsle = (x, z) => armour.some(q => q.some((a, i) => { const b = q[(i + 1) % q.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.abs(x - a[0] - dx * t) + Math.abs(z - a[1] - dz * t) < 1.2; }));
  const line = (pts, closed, isle) => { const n = pts.length, m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      if (!isle && inTown(ax, az) && onIsle((ax + bx) / 2, (az + bz) / 2)) continue; // the breakwaters are on the map twice
      const nx = (bz - az) / L, nz = -(bx - ax) / L, built = isle ? isle === 'pier' : inTown((ax + bx) / 2, (az + bz) / 2), kind = built ? 'quay' : 'rock', K = Math.ceil(L / 40); let t = 3;
      if (built || isle) for (t of [4, 2.5, 1.5, 0.8, 0.4]) if ([0.02, 0.5, 0.98].every(k => shore(ax + (bx - ax) * k + nx * t, az + (bz - az) * k + nz * t) > -0.05)) break; // stay inside narrow moles
      for (let k = 0; k < K; k++) { const p = [ax + (bx - ax) * k / K, az + (bz - az) * k / K], q = [ax + (bx - ax) * (k + 1) / K, az + (bz - az) * (k + 1) / K]; slabs.push({ pts: [p, q, [q[0] + nx * t, q[1] + nz * t], [p[0] + nx * t, p[1] + nz * t]], kind, h: built ? 1.3 : 0.9 }); }
      if (built && L > 3.4 && t > 1) { const N = Math.max(1, Math.round(L / 4.9)); for (let k = 0; k < N; k++) { const u = (k + 0.5) / N; bollards.push([ax + (bx - ax) * u + nx * 0.55, az + (bz - az) * u + nz * 0.55]); } } } };
  COASTS.forEach(c => line(c, false, null)); ISLES.forEach(i => line(i.pts, true, i.kind));
  // real jetties and pontoons that stand clear of the land outline
  // Piran's inner pontoon runs 35 m off the stern-to quay; it is left out so that there is room to practise.
  const piers = [], pier = (p, o) => { let run = null; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[i + 1]; if (i === 0) run = [a]; if (b && (shore((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < -1.2)) run.push(b); else { if (run.length > 1) piers.push({ ...o, pts: run }); run = [b]; } } };
  for (const p of PIERS) if (Math.hypot(p.pts[0][0] + 6406.6, p.pts[0][1] - 895.7) > 2) pier(p.pts, { name: p.name, floating: !!p.floating, w: WIDTH(p) });
  for (const q of JETTIES) pier(q, { name: '', floating: false, w: 1.6, far: true });
  return world = { slabs, bollards, piers };
}

const EVERYWHERE = Object.values(VENUES).flatMap(v => v.sites);
export function buildHarbour(boat, seed = 5, venue = 'marina', far = false) {
  const V = VENUES[venue], F = V.frame, R = rng(seed), W = shoreline(), og = new Grid(), cg = new Grid();
  const H = { venue, name: V.name, frame: F, quayZ: QUAY_Z, obstacles: [], cleats: [], pontoons: [], fingers: [], boats: [], buoys: [], piles: [], slots: {}, marks: [], fleet: [], piers: [], boat };
  F.use(); H.L = (x, z) => F.local(x, z); // world to local
  const add = o => { if (o.pts) { let x = 0, z = 0; for (const p of o.pts) { x += p[0]; z += p[1]; } o.cx = x / o.pts.length; o.cz = z / o.pts.length; o.R = Math.max(...o.pts.map(p => Math.hypot(p[0] - o.cx, p[1] - o.cz))); } else { o.cx = o.x; o.cz = o.z; o.R = o.r; } H.obstacles.push(o); og.put(o, o.cx - o.R, o.cz - o.R, o.cx + o.R, o.cz + o.R); return o; };
  const cleat = (x, z, y, group, kind = 'cleat', on = null) => { const c = { x, z, y, group, kind }; if (on) c.on = on; H.cleats.push(c); cg.put(c, x, z, x, z); return c; };
  H.add = add;
  H.near = (x, z, r) => og.get(x, z, r, o => (o.cx - x) ** 2 + (o.cz - z) ** 2 < (o.R + r) ** 2);
  H.cleatsNear = (x, z, r) => cg.get(x, z, r, c => Math.abs(c.x - x) <= r && Math.abs(c.z - z) <= r);
  H.depth = (x, z) => { const [X, Z] = F.world(x, z), d = shore(X, Z); return d >= 0 ? 0 : -depth(X, Z, d); }; // metres of water, positive
  H.offshore = (x, z) => { const [X, Z] = F.world(x, z); return -shore(X, Z); };
  const sites = far ? EVERYWHERE : V.sites, inSite = (X, Z) => sites.some(([a, b, r]) => (X - a) ** 2 + (Z - b) ** 2 < r * r);

  // ---- the real shore
  for (const s of W.slabs) add({ pts: s.pts.map(p => F.local(p[0], p[1])), kind: s.kind, h: s.h });
  for (const s of SHIPS) add({ pts: outline(s).map(p => F.local(p[0], p[1])), kind: 'ship', h: 3, name: s.name }); // the big ones at their quays and anchorages
  for (const [X, Z] of W.bollards) if (inSite(X, Z)) { const p = F.local(X, Z); cleat(p[0], p[1], 1.35, 'quay', 'bollard'); }

  // ---- Marina Izola, pier B with finger berths near its T-head and pier C across the fairway. The T-heads are where the real ones are.
  const slotW = Math.max(2.7, boat.beam) + 1.05, FW = 0.6, FL = boat.loa * 0.92, pitch = slotW * 2 + FW; H.pitch = pitch; H.slotW = slotW;
  const replaced = new Set();
  if (venue === 'marina') {
    const zA = -18, [xB, zB] = F.local(135.4, 31.1); H.zA = zA; H.zB = zB; H.headX = -35.4; H.headXB = xB + 1.3; const WEST = -112;
    for (const p of W.piers) { const m = F.local((p.pts[0][0] + p.pts.at(-1)[0]) / 2, (p.pts[0][1] + p.pts.at(-1)[1]) / 2); if (p.name === 'Pomol B' || p.name === 'Pomol C' || !p.name && Math.abs(m[0] + 37) < 4 && (Math.abs(m[1] - zA) < 5 || Math.abs(m[1] - zB) < 5)) replaced.add(p); }
    const deck = (name, zc, hx, len, x0) => {
      H.pontoons.push({ x0, z0: zc - 1.2, x1: hx - 2.6, z1: zc + 1.2 }); for (let x = x0; x < hx - 2.7; x += 30) add({ pts: rect(x, zc - 1.2, Math.min(hx - 2.6, x + 30), zc + 1.2), kind: 'pontoon', h: 0.5 });
      H.pontoons.push({ x0: hx - 2.6, z0: zc - len, x1: hx, z1: zc + len, head: true }); add({ pts: rect(hx - 2.6, zc - len, hx, zc + len), kind: 'pontoon', h: 0.5 });
      for (let i = 0; i <= 8; i++) { const z = zc - len + 0.7 + (len * 2 - 1.4) * i / 8; cleat(hx - 0.25, z, 0.6, name + 'head'); cleat(hx - 2.35, z, 0.6, name + 'back'); }
      for (const z of [-len + 0.5, len - 0.5]) H.piles.push({ x: hx - 1.3, z: zc + z, r: 0.2, onPontoon: true });
    };
    deck('A', zA, H.headX, 14.7, F.local(-8, -27.4)[0]); deck('B', zB, H.headXB, 13.7, F.local(-5.5, 34.5)[0]);
    for (let x = -170; x < -42; x += 5.5) for (const s of [-1, 1]) { cleat(x, zB + s * 0.95, 0.6, 'B'); if (x < WEST - 2) cleat(x, zA + s * 0.95, 0.6, 'A'); }
    // fingers from the T-head westwards; slot W lies east of a finger (finger to port of a bow-in boat on the south side), slot E lies west of one
    const f0 = -38.5 - slotW - FW / 2, n = Math.floor((f0 - WEST) / pitch); H.A = { n, z: zA, headLen: 14.7 };
    for (const s of [1, -1]) { const edge = zA + s * 1.2, zc = edge + s * FL / 2;
      for (let i = 0; i <= n; i++) { const fx = f0 - i * pitch, z0 = Math.min(edge, edge + s * FL), z1 = Math.max(edge, edge + s * FL);
        H.fingers.push({ x: fx, z0, z1, w: FW, s }); add({ pts: rect(fx - FW / 2, z0, fx + FW / 2, z1), kind: 'pontoon', h: 0.45 }); for (const k of [0.35, 0.95]) for (const e of [-1, 1]) cleat(fx + e * 0.2, edge + s * FL * k, 0.55, `A${s > 0 ? 'S' : 'N'}f${i}`);
        for (const e of ['E', 'W']) { if (e === 'E' && i === n) continue; const x = fx + (e === 'W' ? 1 : -1) * (FW + slotW) / 2, id = `A${s > 0 ? 'S' : 'N'}${i}${e}`; // bow towards the pontoon
          H.slots[id] = { id, x, z: edge + s * (boat.loa / 2 + 0.75), edge, s, h: s > 0 ? 0 : 180, finger: e === 'W' ? -1 : 1, kind: 'finger' }; cleat(x - 0.9, edge - s * 0.25, 0.6, id); cleat(x + 0.9, edge - s * 0.25, 0.6, id); } } }
    H.fairZ = Math.max(H.slots.AS0W.z + boat.loa * 1.45, zA + 14.7 + boat.beam / 2 + 4.6); // the lane you use, clear of the T-head
    H.cut = b => b.pier === 'Pomol B' && F.local(b.x, b.z)[0] > f0 - n * pitch - b.beam / 2 - 0.8;
  }

  // ---- stern-to berths along Piran's south-east quay, bows to the harbour
  if (venue === 'piran') { const mp = Math.max(boat.beam, 2.9) + 1.15; H.medPitch = mp; for (let i = 0, x = V.quay[0] + 4.5; x < V.quay[1] - 3; x += mp, i++) H.slots['M' + i] = { id: 'M' + i, x, z: QUAY_Z + 1.3 + boat.loa / 2 + (boat.rudOver || 0), h: 180, kind: 'med' }; H.cut = b => b.pier === 'Piran quay'; }
  if (venue === 'customs') H.cut = b => b.pier === 'Piran customs';

  // ---- Marina Portorož: a guest pontoon in the open corner of the basin, close to the car park. Invented; the real one has berths all round.
  if (venue === 'portoroz') {
    const [x0, z] = F.local(-4152, 3352), x1 = F.local(-4109, 3352)[0]; H.guest = { x: x0 + 11, z: z + 1.2 }; H.pontoons.push({ x0, z0: z - 1.2, x1, z1: z + 1.2 }); add({ pts: rect(x0, z - 1.2, x1, z + 1.2), kind: 'pontoon', h: 0.5 });
    for (let x = x0 + 0.8; x < x1 - 3; x += 3.2) for (const s of [-1, 1]) cleat(x, z + s * 0.95, 0.6, 'guest');
  }

  // ---- the rest of the real piers, and who lies on them
  for (const p of W.piers) { if (replaced.has(p)) continue; H.piers.push(p); const w = p.w / 2, near = inSite(...p.pts[0]);
    for (let i = 0; i < p.pts.length - 1; i++) { const a = F.local(...p.pts[i]), b = F.local(...p.pts[i + 1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, K = Math.ceil(L / 30);
      for (let k = 0; k < K; k++) { const s = L * k / K, e = L * (k + 1) / K, c = (d, o) => [a[0] + ux * d - uz * o, a[1] + uz * d + ux * o]; add({ pts: [c(s, -w), c(e, -w), c(e, w), c(s, w)], kind: 'pontoon', h: p.floating ? 0.5 : 0.8 }); }
      if (near) for (let d = 1; d < L; d += 5.5) for (const s of [-1, 1]) cleat(a[0] + ux * d - uz * s * (w - 0.25), a[1] + uz * d + ux * s * (w - 0.25), p.floating ? 0.6 : 0.9, 'pier'); } }

  H.addBoat = (x, z, h, loa, o = {}) => {
    const beam = o.beam || Math.min(4.4, 0.9 + loa * 0.245), b = { x, z, h, loa, beam, tint: o.tint ?? R(), kind: o.kind || 'sail', seed: Math.floor(R() * 1e6), buoy: o.buoy, anchored: o.anchored };
    H.boats.push(b); b.ob = add({ pts: outlineAt(genericSpec(loa, beam), x, z, h), kind: 'boat', h: 0.8, boat: b }); return b;
  };
  // Cleats along the deck edge of a boat you may tie up to
  H.raftCleats = b => { const S = Math.sin(b.h * D), C = Math.cos(b.h * D); for (const [k, w] of [[0.4, 0.62], [0.12, 0.95], [-0.16, 0.95], [-0.42, 0.86]]) for (const s of [-1, 1]) { const a = k * b.loa, q = s * (b.beam / 2 * w - 0.12); cleat(b.x + S * a + C * q, b.z - C * a + S * q, 1.0, 'raft', 'cleat', b.ob); } };
  // Fill everything the scenario did not reserve
  H.populate = (keep = [], density = 0.86) => {
    const K = new Set(keep);
    for (const id in H.slots) {
      const s = H.slots[id]; const r = R(), r2 = R(), r3 = R(); if (K.has(id) || r > density) continue;
      if (s.kind === 'finger') {
        const loa = Math.min(boat.loa * (0.82 + r2 * 0.3), 14.5), beam = Math.min(H.slotW - 0.85, 0.85 + loa * 0.24), rev = r3 > 0.6;
        H.addBoat(s.x, s.edge + s.s * (loa / 2 + 0.7), rev ? s.h + 180 : s.h, loa, { beam, kind: r3 < 0.14 ? 'motor' : 'sail' });
      } else {
        const loa = Math.min(boat.loa * (0.85 + r2 * 0.4), 15); H.addBoat(s.x + (r3 - 0.5) * 0.15, QUAY_Z + 1.2 + loa / 2, 180, loa, { beam: Math.min(H.medPitch - 0.95, 0.9 + loa * 0.24), kind: r3 < 0.18 ? 'fishing' : 'sail' });
      }
    }
  };
  // Mooring buoys with boats lying to the wind. free: indices left empty
  H.moorings = (list, free = [], from = 0) => list.forEach(([x, z], i) => { const b = { x, z, r: 0.38 }; H.buoys.push(b); add({ x, z, r: 0.38, kind: 'buoy', h: 0.4, soft: 0.02 }); if (free.includes(i)) { b.free = true; return; } const loa = 7.5 + R() * 3, k = loa / 2 + 3.2; H.addBoat(x - Math.sin(from * D) * k, z + Math.cos(from * D) * k, from, loa, { buoy: b }); b.taken = true; });
  H.anchored = (x, z, loa, from, o = {}) => H.addBoat(x, z, from, loa, { ...o, anchored: true }); // lies head to wind on her own chain
  H.mark = (name, x, z, color, o = {}) => { const m = { name, x, z, color, r: 0.75, ...o }; H.marks.push(m); add({ x, z, r: m.r, kind: 'buoy', h: 0.6, soft: 0.02 }); return m; };

  // Called once the scenario has placed its own boats: the real fleet settles around them. The closest ones get the detailed models.
  H.finish = (pts, { max = 36, far = false } = {}) => {
    const free = b => { const [x, z] = F.local(b.x, b.z); if (H.cut && H.cut(b)) return false; for (const o of H.boats) if (Math.hypot(o.x - x, o.z - z) < (o.loa + b.loa) / 2 && (Math.abs(((o.h - (b.h - F.rot)) % 180 + 180) % 180 - 90) < 60 || Math.hypot(o.x - x, o.z - z) < (o.beam + b.beam) / 2 + 0.4)) return false; for (const [px, pz, r] of pts) if (r && Math.hypot(px - x, pz - z) < r + b.loa / 2) return false; return true; };
    const lim = far ? 1e9 : 2600, all = fleet().filter(b => { const [x, z] = F.local(b.x, b.z); return Math.abs(x) < lim && Math.abs(z) < lim; }).filter(free).map(b => { const [x, z] = F.local(b.x, b.z); let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return { b, x, z, d }; }), close = new Set(all.filter(q => q.d < 48).sort((a, b) => a.d - b.d).slice(0, max));
    for (const q of all) { const h = ((q.b.h - F.rot) % 360 + 360) % 360; if (close.has(q)) H.addBoat(q.x, q.z, h, q.b.loa, { beam: q.b.beam, kind: q.b.kind, tint: q.b.tint }); else { H.fleet.push(q.b); add({ pts: outlineAt(genericSpec(q.b.loa, q.b.beam), q.x, q.z, h, 4), kind: 'boat', h: 0.8 }); } }
    for (const [X, Z, color] of BUOYS) { const [x, z] = F.local(X, Z); H.mark(color === 'yellow' ? 'Special mark' : color === 'red' ? 'Port-hand buoy' : 'Starboard-hand buoy', x, z, { red: '#d5302a', green: '#1f8a4c', yellow: '#f2b01e' }[color], { r: 0.6, lateral: color }); }
  };
  return H;
}
