// Which big ships lie where, and which vessels are under way. Pure data and motion in world metres, no graphics here,
// so the physics bumps into the same ships the scene shows.
// Berths, quay lengths and anchorages follow the Port Information Guide of the Slovenian Maritime Administration. Ship names are invented.

const K = Math.PI / 180;
// heading: the way the bow points, degrees from east towards south, as everywhere in the town. L, B: length and beam. free: height of the deck.
const q = (kind, name, x, z, deg, L, B, o = {}) => ({ kind, name, x, z, deg, L, B, ...o });
export const BERTHED = [
  // Basin I, north side: the container terminal, berths 7 to 7D
  q('container', 'NEVER GIVEN UP', 6352, -1997.5, 177, 334, 46, { free: 12, hull: '#1f3f38', tiers: 7, bridge: 0.2, big: true }),
  q('container', 'ADRIA FEEDER', 6716, -2023.5, 177, 170, 27, { free: 7.5, hull: '#8c2f28', tiers: 4 }),
  // Basin I, south side: the cruise quay under the old town, berths 1 and 1A
  q('cruise', 'HANGOVER OF THE SEAS', 6325, -1726.5, 178.2, 294, 32, { free: 9 }),
  // Basin I, the slanting quay: fruit and general cargo, berths 3 to 5
  q('cargo', 'BANANA REPUBLIC', 6694, -1810.6, -29.2, 142, 21, { free: 6.5, hull: '#e9e7df', reefer: true }),
  q('cargo', 'MOO-RING LINE', 6830.6, -1883.7, -29.6, 112, 17, { free: 5.5, hull: '#2f5d50' }),
  // Basin II: car carriers to the south, grain at the silo and the tanker at the T-jetty to the north
  q('cars', 'BUMPER TO BUMPER', 6902, -2531.5, -3, 200, 32.3, { free: 8, hull: '#23466b', upper: '#e9e8e2' }),
  q('cars', 'PARALLEL PARKER', 7136, -2539.5, 178.6, 180, 30, { free: 8, hull: '#7d2a27', upper: '#ecebe5' }),
  q('bulk', 'DAILY BREAD', 6900, -2669.5, 177, 178, 28, { free: 7, hull: '#2d4a3b', gear: true }),
  q('tanker', 'SLICK MOVE', 6543, -2659, 176.8, 183, 32, { free: 7, hull: '#7a2f2a' }),
  // Basin III: ore and coal
  q('bulk', 'HEAVY METAL', 6900, -3316.5, -3, 278, 44, { free: 12, hull: '#22272c' }),
  q('bulk', 'BLACK LUNG', 7190, -3322.5, 178.2, 215, 32, { free: 9, hull: '#6d2b26', gear: true }),
];
// Waiting at anchor in the official anchorages, all lying to the same wind
export const ANCHORED = [
  q('container', 'LATE AGAIN', 3606, -4057, -48, 262, 32, { free: 9, hull: '#27405e', tiers: 5, spot: 'B3' }),
  q('bulk', 'SLOW POKE', 4426, -4816, -44, 190, 30, { free: 9, hull: '#2e3a34', gear: true, spot: 'B1' }),
  q('tanker', 'CRUDE HUMOUR', 2603, -3982, -51, 244, 42, { free: 10, hull: '#2b2e33', spot: 'C4' }),
  q('cars', 'TRAFFIC JAM', 2603, -5002, -46, 199, 32, { free: 8, hull: '#3f6b4c', upper: '#e6e4da', spot: 'C1' }),
  q('cargo', 'RUST IN PEACE', 3579, -2593, -52, 108, 16.5, { free: 5, hull: '#34506f', spot: 'E1' }),
  q('cargo', 'SEA-NILE', 5207, -3909, -49, 90, 14, { free: 4.5, hull: '#8a4a2a', spot: 'A2' }),
  q('cruise', 'BUFFET OF THE SEAS', -7680, 370, -50, 238, 30, { free: 8.5, spot: 'P1' }),
  q('yacht', 'TAX HAVEN', -6120, 2720, -40, 48, 9, { free: 3.6 }),
];
// The harbour's own craft on their usual berths
export const RESIDENT = [
  q('tug', 'ZEUS', 6152, -1711, 177, 34.5, 12, { free: 3 }), q('tug', 'MERCUR', 6868, -1968, 180, 32.5, 12, { free: 3 }),
  q('trawler', 'SARDELA', 1139, -690.4, 88.4, 23, 6.4, { free: 2, hull: '#2c5f94' }), q('trawler', 'BRANCIN', 1140, -640.3, 88.4, 19, 5.6, { free: 1.8, hull: '#f0efe8' }),
];
export const SHIPS = [...BERTHED, ...ANCHORED, ...RESIDENT];

// Outline of a ship on the plan, for collisions: [x, z] corners in world metres
export function outline(s) { const c = Math.cos(s.deg * K), n = Math.sin(s.deg * K), L = s.L / 2, B = s.B / 2; return [[-L, -B * 0.86], [L * 0.62, -B], [L * 0.88, -B * 0.55], [L, 0], [L * 0.88, B * 0.55], [L * 0.62, B], [-L, B * 0.86]].map(([a, b]) => [s.x + a * c - b * n, s.z + a * n + b * c]); }

// ---- under way. pts: a closed round trip through open water; kn: speed; keep: metres of room she gives a sailing boat before she slows down (big ships only sound the horn)
export const TRAFFIC = [
  { kind: 'party', name: 'BLACK PURR-L', L: 27, B: 7, free: 2.6, kn: 4.5, keep: 45, pts: [[-150, -760], [380, -960], [1050, -1080], [1700, -1180], [1500, -1560], [500, -1500], [-500, -1240], [-620, -900]] },
  { kind: 'excursion', name: 'SOLINARKA', L: 27, B: 6.6, free: 1.9, kn: 9, keep: 45, pts: [[-700, -420], [-1700, -640], [-2700, -1000], [-3900, -760], [-4600, 420], [-5400, 560], [-6300, 60], [-5200, -500], [-3700, -1300], [-1900, -1200], [-700, -760]] },
  { kind: 'trawler', name: 'JEŽ', L: 21, B: 6, free: 1.9, hull: '#3a7a6a', kn: 7, keep: 45, gulls: true, pts: [[900, -1500], [-600, -1750], [-2600, -1900], [-3600, -2700], [-1800, -3100], [600, -2700], [1500, -2000]] },
  { kind: 'catamaran', name: 'PRINCE OF VENICE', L: 40, B: 11, free: 3, kn: 24, keep: 110, pts: [[4900, -2150], [3300, -2150], [600, -2200], [-2600, -2450], [-6400, -2200], [-9000, -1700], [-9000, -2700], [-5600, -3150], [-1000, -3250], [3000, -3050], [4900, -2650]] },
  { kind: 'pilot', name: 'PILOT', L: 14, B: 4.4, free: 1.5, kn: 19, keep: 70, pts: [[5700, -1950], [4900, -2350], [3000, -3100], [1700, -3300], [1500, -3700], [2700, -3600], [4700, -2800], [5800, -2150]] },
  { kind: 'tug', name: 'ARES', L: 32.5, B: 12, free: 3, kn: 8, keep: 70, pts: [[5850, -2050], [5300, -2450], [4500, -3300], [4600, -3700], [5400, -3500], [6000, -2700], [6050, -2150]] },
  { kind: 'container', name: 'WIDE TURN', L: 222, B: 30, free: 8, hull: '#355c86', tiers: 5, kn: 10, keep: 0, pts: [[4700, -3350], [3500, -3050], [1300, -3500], [-600, -4600], [-300, -6000], [1500, -6400], [3400, -6200], [4850, -5350], [5500, -4150]] },
];

// a smooth closed track through the points, cut into even steps
export function track(pts, step = 12) {
  const n = pts.length, raw = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => pts[(i + k + n) % n]), m = 24; for (let j = 0; j < m; j++) { const t = j / m, f = k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); raw.push([f(0), f(1)]); } }
  const out = []; let left = 0, len = 0; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = left; for (; d < l; d += step) out.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]); left = d - l; len += l; }
  return { pts: out, step, len: out.length * step };
}
export class Traffic {
  constructor() { this.list = TRAFFIC.map((t, i) => ({ ...t, id: i, tr: track(t.pts), s: 0, v: t.kn * 0.5144, deg: 0, x: 0, z: 0, horn: 0, turn: 0 })); this.list.forEach((v, i) => { v.s = v.tr.len * ((i * 0.37 + 0.03) % 1); this.put(v); }); }
  put(v) {
    const { pts, step } = v.tr, n = pts.length, f = v.s / step, i = Math.floor(f), t = f - i, a = pts[i % n], b = pts[(i + 1) % n], look = Math.max(1, Math.round(v.L * 0.5 / step)), p = pts[(i - look + n) % n], r = pts[(i + look + 1) % n];
    v.x = a[0] + (b[0] - a[0]) * t; v.z = a[1] + (b[1] - a[1]) * t; v.deg = Math.atan2(r[1] - p[1], r[0] - p[0]) / K;
  }
  // me: your boat in world metres, or null. Returns the vessels that sounded the horn in this step.
  step(dt, me) {
    const out = []; for (const v of this.list) { const full = v.kn * 0.5144; let want = full; v.horn -= dt;
      if (me) { const c = Math.cos(v.deg * K), s = Math.sin(v.deg * K), dx = me.x - v.x, dz = me.z - v.z, ahead = dx * c + dz * s, side = Math.abs(-dx * s + dz * c), room = v.keep || v.L; v.dist = Math.hypot(dx, dz); if (ahead > -v.L * 0.2 && ahead < v.L / 2 + room && side < v.B / 2 + Math.max(9, room * 0.22)) { if (v.keep) want = ahead < v.L / 2 + room * 0.4 ? 0 : full * 0.3; if (v.horn <= 0) { v.horn = 14; out.push(v); } } }
      v.v += Math.max(-dt * (v.keep ? 1.1 : 0.05), Math.min(dt * 0.35, want - v.v)); v.s = (v.s + v.v * dt) % v.tr.len; this.put(v); } return out;
  }
}
