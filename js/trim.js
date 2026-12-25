// What the crew does to the cut of the sails, and what the wind does to it. No graphics here.
// shape(sim, dt) writes sim.shape = { main, jib }, each { twist, depth, draft, set }:
//   twist  degrees the head falls away to leeward of the foot
//   depth  how deep the belly is, as a share of the chord
//   draft  where it is deepest, as a share of the chord from the front edge
//   set    how the lines are: main { kicker, flat }, jib { car, flat }, all 0..1
// aero.js takes the pull from twist and depth, sails.js draws all three.
//
// How it hangs together, on any boat with a boom and a jib:
//   Mainsheet  the last bit pulls the back edge down and closes it. Eased, the boom goes out and up and the head falls open.
//   Kicker     holds the boom down once it is out over the water, where the sheet only pulls sideways.
//   Backstay, foot and front edge pulled tight: a flatter sail with the belly further forward. For wind, and for upwind.
//   Jib sheet  the same as the main, but nothing holds the clew down: eased, the foot gets round and the head opens a lot.
//   Jib car    forward pulls down on the back edge and closes the head, aft opens it.
// Nobody has to know any of this: the crew sets it. ctl.kicker and ctl.backstay, 0..1, take one over, null gives it back.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

export const newShape = () => ({ main: { twist: 10, depth: 0.115, draft: 0.45, set: { kicker: 0.5, flat: 0.3 } }, jib: { twist: 12, depth: 0.115, draft: 0.38, set: { car: 0.5, flat: 0.3 } }, cold: true });

export function shape(sim, dt) {
  const s = sim.s, c = sim.ctl, rig = sim.b.rig, h = sim.shape, M = h.main, J = h.jib, V = s.aws, A = Math.abs(s.awa) * 57.2958, off = ease(55, 110, A);
  const quick = h.cold ? 1 : Math.min(1, dt * 3), slow = h.cold ? 1 : Math.min(1, dt * 0.7), to = (o, k, v, q) => { o[k] += (v - o[k]) * q; }; h.cold = false;
  // the crew: everything tight upwind in a breeze, let go off the wind, the kicker on when the boom is out
  const tight = ease(4.5, 11, V) * (1 - 0.75 * off); to(M.set, 'kicker', c.kicker ?? 0.35 + 0.35 * off * ease(2, 6, V), c.kicker == null ? slow : quick); to(M.set, 'flat', c.backstay ?? tight, c.backstay == null ? slow : quick); to(J.set, 'car', 0.35 + 0.4 * off - 0.25 * ease(8, 13, V), slow); to(J.set, 'flat', c.backstay ?? tight, c.backstay == null ? slow : quick);
  const load = V * V / (V * V + 90), out = 1 - c.sheet, jout = 1 - (c.jibSheet ?? c.sheet), calm = 1 - ease(1.5, 4, V);
  const mOpen = 1 - Math.exp(-out * 6), jOpen = 1 - Math.exp(-jout * 3); // how far the back edge has been let go
  to(M, 'twist', 4 + 4 * load + 3 * calm + mOpen * 17 * (1 - 0.65 * M.set.kicker), quick); to(M, 'depth', clamp(0.135 - 0.05 * M.set.flat + 0.012 * mOpen - 0.02 * calm - (rig?.storm ? 0.03 : 0), 0.06, 0.16), quick); to(M, 'draft', 0.48 + 0.03 * load - 0.08 * M.set.flat, quick);
  if (rig?.kite) { to(J, 'twist', 11 + 12 * jOpen, quick); to(J, 'depth', 0.2 + 0.03 * jOpen + 0.035 * ease(95, 145, A), quick); to(J, 'draft', 0.44 + 0.05 * off, quick); }
  else { to(J, 'twist', 6 + 4 * load + 2 * calm + jOpen * 20 * (1 - 0.5 * J.set.car), quick); to(J, 'depth', clamp(0.115 - 0.03 * J.set.flat + 0.045 * jOpen * (0.5 + 0.5 * J.set.car) - 0.015 * calm - (rig?.storm ? 0.03 : 0), 0.06, 0.17), quick); to(J, 'draft', 0.4 + 0.02 * load - 0.07 * J.set.flat, quick); }
  return h;
}
// A sail shakes when the wind runs along it. Held against the wind, like a backed jib, it is full again, the other way round
export const loose = (luff, aoa) => luff * (1 - ease(8, 25, -aoa));
// how hard a sail shakes, 0..1: the same luffing that sails.js draws, so that you hear what you see
export const flap = (sim, sail) => { const f = sim.flow?.[sail]; return f ? ease(0.3, 0.95, loose(f.luff, f.aoa)) : 0; };
