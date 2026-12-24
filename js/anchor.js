// The anchor, its chain and the sea bed. The chain hangs in a catenary and lifts off the bottom as the pull grows.
// The anchor has to be dragged a little to dig in, holds best when the pull is flat, and lets go when it is lifted or turned round.
import { mainland, profile } from './geo.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const W = 13; // weight of a metre of 8 mm chain under water, newtons

// hold: newtons for a well dug-in anchor of a boat the size of Blue Balls. dig: metres of dragging it takes to get there. deep: how far in it can get at all
export const BEDS = {
  mud: { name: 'mud', hold: 5200, dig: 2.2, deep: 1 },
  sand: { name: 'sand', hold: 8600, dig: 1.4, deep: 0.8 },
  weed: { name: 'weed', hold: 2600, dig: 6, deep: 0.45 },
  rock: { name: 'rock', hold: 2400, dig: 5, deep: 0.22 },
};
const patch = (x, z) => Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.043)) + Math.sin(z * 0.083 + 1.7 * Math.sin(x * 0.037)); // meadows are patchy, with bare sand between them
// What lies under the keel, world metres. A broad picture and not a survey: flysch shelves under the cliffs, sand and seagrass in the shallows, mud further out.
export function seabed(x, z, depth) {
  const d = -mainland.at(x, z).d; if (d < 70 && profile(x, z).cliff > 0.5 && d < 38) return BEDS.rock;
  if (x > 3700 && x < 4900 && d < 90) return patch(x, z) > -0.9 ? BEDS.weed : BEDS.sand; // the seagrass meadow by Zusterna, extent estimated
  if (depth > 7.5) return BEDS.mud; return patch(x, z) > 1.0 ? BEDS.weed : BEDS.sand;
}
export function bedAt(world, x, z) { if (!world.frame || !world.depth) return BEDS.mud; const [X, Z] = world.frame.world(x, z); return seabed(X, Z, world.depth(x, z)); }

export function dropAnchor(sim) {
  const p = sim.toWorld(sim.cl.stem[0] + 0.1, 0), w = sim.world;
  sim.anchor = { x: p[0], z: p[1], out: 0, y: 0, mode: 'free', depth: w.depth ? Math.max(2, w.depth(p[0], p[1])) : 6, bed: bedAt(w, p[0], p[1]), set: false, tension: 0, drag: 0, haul: 0, dig: 0, dir: null, scope: 0, lift: 0, state: 'falling', slip: 0, held: false, lookT: 0 };
  sim.events.push({ t: 'anchor' });
}

// Distance from the bow to the anchor when the chain carries a horizontal pull T
function span(T, out, H) {
  const s = Math.sqrt(H * H + 2 * H * T / W);
  return s >= out ? Math.sqrt(Math.max(0, out * out - H * H)) * (1 - 0.02 * Math.min(1, 900 / T)) + T / 60000 * out : out - s + T / W * Math.asinh(s * W / T);
}

export function stepAnchor(sim, dt) {
  const a = sim.anchor; if (!a) return; const s = sim.s, bx = sim.cl.stem[0] + 0.1, p = sim.toWorld(bx, 0), size = Math.pow(sim.b.mass / 2150, 0.6);
  if (!a.set) { a.y -= 1.6 * dt; a.out = -a.y + 1.3; a.x = p[0]; a.z = p[1]; if (a.y <= -a.depth) { a.set = true; a.state = 'running'; sim.events.push({ t: 'anchorset', bed: a.bed.name }); } return; }
  const H = Math.max(2, a.depth + 1.3 + s.heave + bx * s.pitch), dx = a.x - p[0], dz = a.z - p[1], D = Math.hypot(dx, dz) || 1e-6;
  if (a.haul > 0) a.out = Math.max(a.depth + 1.3, a.out - 0.4 * a.haul * clamp(1.15 - a.tension / 6000 / size, 0, 1) * dt);
  if (a.mode === 'free') a.out = Math.max(a.out, Math.min(60, Math.hypot(D, H) * 1.05 + 0.5));
  let T = 0; if (D > a.out - H) { let lo = 1, hi = 60000; for (let i = 0; i < 22; i++) { const m = Math.sqrt(lo * hi); if (span(m, a.out, H) < D) lo = m; else hi = m; } T = Math.sqrt(lo * hi); }
  if (a.mode === 'free') T = Math.min(T, 160);
  const vel = sim.velAt(bx, 0), rate = -(vel[0] * dx + vel[1] * dz) / D; if (T > 50 && a.mode !== 'free') T = Math.max(0, T + rate * 2200 * size);
  a.scope = a.out / (a.depth + 1.3);
  // the chain pulls upwards once none of it lies on the bottom
  const flat = Math.sqrt(H * H + 2 * H * Math.max(T, 1) / W), up = flat <= a.out ? 0 : Math.max(0, Math.atan2(H, Math.sqrt(Math.max(0.01, a.out * a.out - H * H))) - W * a.out / (2 * Math.max(T, 1))); a.lift += (up - a.lift) * Math.min(1, dt * 3);
  const grip = clamp(1 - (a.lift - 0.07) / 0.38, 0.06, 1), hold = (260 + a.bed.hold * a.dig * grip) * size; a.hold = hold;
  let slip = 0; const dir = Math.atan2(dx, dz);
  if (T > hold) { slip = Math.min(2.2, (T - hold) / (4500 * size)); a.x -= dx / D * slip * dt; a.z -= dz / D * slip * dt; a.drag += slip * dt; T = hold;
const deep = a.bed.deep * Math.min(1, grip * 1.4) * (slip > 1.2 ? 0.5 : 1); a.dig += (deep - a.dig) * Math.min(1, slip * dt / a.bed.dig); a.dir ??= dir; }
  // the wind has gone round and she pulls from behind: it capsizes and has to dig in again
  if (a.dir != null && T > 250 * size) { const turn = wrap(dir - a.dir); if (Math.abs(turn) > 1.9 && a.dig > 0.3) { a.dig *= 0.35; a.dir = dir; sim.events.push({ t: 'turned' }); } else a.dir += turn * dt * 0.02; }
  a.slip += (slip - a.slip) * Math.min(1, dt * 1.2); a.lookT -= dt; if (a.lookT < 0) { a.lookT = 1; if (slip > 0 && sim.world.depth) { a.depth = Math.max(1.5, sim.world.depth(a.x, a.z)); a.bed = bedAt(sim.world, a.x, a.z); } }
  a.tension = T; const free = a.mode === 'free';
  a.firm = !free && a.slip < 0.02 && T > 200 * size ? (a.firm || 0) + dt : 0; if (!a.held && a.firm > 1.5) { a.held = true; sim.events.push({ t: 'bite', bed: a.bed.name }); } else if (a.held && a.slip > 0.09) { a.held = false; a.drag = Math.max(a.drag, 5); sim.events.push({ t: 'dragging', v: a.slip, bed: a.bed.name }); }
  a.state = free ? 'running' : a.slip > 0.09 ? a.drag < 5 ? 'digging' : 'dragging' : T > 150 ? 'holding' : 'slack';
  if (T > 0) sim.push(T * dx / D, T * dz / D, bx, 0, 0.3);
  if (a.out <= a.depth + 1.35 && a.haul > 0) { a.breakT = (a.breakT || 0) + dt; if (a.breakT > 0.2 + a.dig * 1.6) { sim.anchor = null; sim.events.push({ t: 'anchorup' }); } }
}
