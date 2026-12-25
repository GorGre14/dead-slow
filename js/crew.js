// The crew: gets lines ashore, tends them, picks up lazy lines and buoys. One job at a time, like real hands.
export const RIGS = {
  alongside: [
    { id: 'bow', name: 'Bow line', from: ['bowP', 'bowS'], rule: 'ahead' },
    { id: 'stern', name: 'Stern line', from: ['sternP', 'sternS'], rule: 'astern' },
    { id: 'bspring', name: 'Bow spring', from: ['bowP', 'bowS'], rule: 'aft' },
    { id: 'sspring', name: 'Stern spring', from: ['sternP', 'sternS'], rule: 'fwd' },
    { id: 'mid', name: 'Midship line', from: ['midP', 'midS'], rule: 'abeam' },
  ],
  sternto: [
    { id: 'sternP', name: 'Stern line, port', from: ['sternP'], rule: 'quay' },
    { id: 'sternS', name: 'Stern line, starboard', from: ['sternS'], rule: 'quay' },
    { id: 'lazy', name: 'Lazy line to bow', from: ['stem'], rule: 'lazy' },
  ],
  anchor: [
    { id: 'sternP', name: 'Stern line, port', from: ['sternP'], rule: 'quay' },
    { id: 'sternS', name: 'Stern line, starboard', from: ['sternS'], rule: 'quay' },
  ],
  buoy: [{ id: 'buoy', name: 'Bow line to buoy', from: ['stem'], rule: 'buoy' }],
};

// Does the straight line a-b pass through a moored boat?
function crosses(a, b, obs, but) {
  for (const o of obs) {
    if (o.kind !== 'boat' || o === but) continue; const P = o.pts;
    for (let i = 0; i < P.length; i++) {
      const c = P[i], d = P[(i + 1) % P.length], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (Math.abs(k) < 1e-9) continue;
      const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t > 0 && t < 1 && u > 0 && u < 1) return true;
    }
  }
  return false;
}

export class Crew {
  constructor(sim, H, rig, opts = {}) { this.sim = sim; this.H = H; this.rigName = rig; this.defs = RIGS[rig]; this.job = null; this.opts = opts; this.log = []; this.cand = {}; this.scan = 0; }
  def(id) { return this.defs.find(d => d.id === id); }
  line(id) { return this.sim.lines.find(l => l.id === id); }
  get ashore() { return this.sim.lines.some(l => l.id !== 'lazy' && l.id !== 'buoy'); }

  // Best shore point for a line right now, or null when nothing is in reach
  find(d) {
    const sim = this.sim, L = sim.b.loa; let best = null;
    if (d.rule === 'buoy') { const bp = sim.cl.stem; for (const b of this.H.buoys) { if (b.taken) continue; const p = sim.toBody(b.x, b.z), dd = Math.hypot(p[0] - bp[0], p[1]); if (dd < 2.6 && p[0] > bp[0] - 1.6 && (!best || dd < best.d)) best = { d: dd, bp, cleat: { x: b.x, z: b.z, y: 0.4, buoy: b } }; } return best; }
    if (d.rule === 'lazy') {
      if (!this.sim.lines.some(l => l.id.startsWith('stern'))) return null; const p = sim.toWorld(-L / 2, 0); if (this.H.quayZ == null || !this.opts.lazyX || p[1] > this.H.quayZ + 4.5) return null;
      return { d: 2, bp: sim.cl.stem, cleat: { x: this.opts.lazyX ?? sim.s.x, z: this.H.quayZ + L + 21, y: -4.5, seabed: true } };
    }
    const reach = this.ashore ? (d.rule === 'aft' || d.rule === 'fwd' ? Math.max(8.5, L * 0.8) : 5.5) : 3.7;
    for (const k of d.from) {
      const bp = sim.cl[k], sd = Math.sign(bp[1]) || 1;
      const [wx, wz] = sim.toWorld(bp[0], bp[1]);
      for (const c of this.H.cleatsNear(wx, wz, reach)) {
        const p = sim.toBody(c.x, c.z), lx = p[0] - bp[0], dd = Math.hypot(lx, p[1] - bp[1]); if (dd > reach) continue;
        const outboard = sd * p[1] > Math.abs(bp[1]) + 0.05; let cost = Math.abs(dd - 1.4);
        if (d.rule === 'ahead') { if (lx < -2 || (!outboard && p[0] < L / 2)) continue; cost += lx < -0.4 ? 1.5 : 0; }
        else if (d.rule === 'astern') { if (lx > L * 0.5 || (!outboard && p[0] > -L / 2)) continue; cost += lx > 0.4 ? 1.5 : 0; }
        else if (d.rule === 'aft') { if (!outboard || lx > -L * 0.16 || lx < -L * 0.75) continue; cost = Math.abs(lx + L * 0.42); }
        else if (d.rule === 'fwd') { if (!outboard || lx < L * 0.16 || lx > L * 0.75) continue; cost = Math.abs(lx - L * 0.42); }
        else if (d.rule === 'abeam') { if (!outboard || Math.abs(lx) > 2.4) continue; cost = Math.abs(lx) + dd * 0.3; }
        else if (d.rule === 'quay') { if (p[0] > -L / 2 + 0.6) continue; cost = Math.abs((p[1] - bp[1]) - sd * 0.8) + dd * 0.4; }
        if ((!best || cost < best.cost) && !crosses([wx, wz], [c.x, c.z], sim.near, c.on)) best = { d: dd, cost, bp, cleat: c };
      }
    }
    return best;
  }
  // Key pressed: send the line ashore if it is stowed
  request(id) {
    const d = this.def(id); if (!d) return 'none'; if (this.line(id)) return 'fast'; if (this.job) return 'busy';
    const c = this.find(d); if (!c) return 'far';
    const sp = this.sim.velAt(c.bp[0], c.bp[1]); if (Math.hypot(sp[0], sp[1]) > (d.rule === 'buoy' ? 0.75 : 1.0)) return 'fast-moving';
    const T = d.rule === 'lazy' ? 6 : d.rule === 'aft' || d.rule === 'fwd' ? 3 : 2.2; this.job = { id, d, c, t: 0, T, name: d.name }; return 'ok';
  }
  haul(id, dir) { const l = this.line(id); if (l) { l.haul = dir; l.auto = 0; } }
  // "Take it in": the crew hauls until the line is firm, then makes it fast
  tighten(id, pull = this.sim.b.mass * 0.27) { const l = this.line(id); if (l) { l.auto = pull; l.autoT = 0; } }
  letGo(id) { if (this.job && this.job.id === id) { this.job = null; return; } const l = this.line(id); if (l && l.buoyRef) l.buoyRef.taken = false; this.sim.dropLine(id); }
  letGoAll() { for (const d of this.defs) this.letGo(d.id); }
  step(dt) {
    this.scan -= dt; if (this.scan <= 0) { this.scan = 0.2; for (const d of this.defs) this.cand[d.id] = this.line(d.id) ? null : this.find(d); }
    for (const l of this.sim.lines) if (l.auto) { l.haul = 1; l.autoT += dt; if (l.tension > l.auto) l.firm = (l.firm || 0) + dt; else l.firm = Math.max(0, (l.firm || 0) - dt); if (l.firm > 1.2 || l.autoT > 18) { l.auto = 0; l.haul = 0; l.firm = 0; } }
    // while one line comes in, the others are surged so nothing goes bar-taut and levers the far end out
    const lim = this.sim.b.mass * 0.5;
    if (this.sim.lines.some(l => l.haul > 0)) for (const l of this.sim.lines) if ((l.id === 'bow' || l.id === 'stern' || l.id === 'mid') && l.tension > lim && !(l.haul > 0 && !l.auto)) l.rest += 0.2 * dt;
    const j = this.job; if (!j) return; j.t += dt;
    const p = this.sim.toWorld(j.c.bp[0], j.c.bp[1]), dd = Math.hypot(p[0] - j.c.cleat.x, p[1] - j.c.cleat.z);
    if (!j.c.cleat.seabed && dd > (j.d.rule === 'buoy' ? 3.4 : 9.5)) { this.sim.events.push({ t: 'missed', id: j.id, name: j.name }); this.job = null; return; }
    if (j.t >= j.T) {
      const c = j.c.cleat, buoy = j.d.rule === 'buoy';
      this.sim.addLine({ id: j.id, name: j.name, bp: j.c.bp, shore: [c.x, c.z], y: c.y, seabed: c.seabed, rest: buoy ? Math.max(dd + 0.3, 4.2) : c.seabed ? dd + 1.2 : dd + 0.3, EA: c.seabed ? 60000 : buoy ? 26000 : 95000, buoyRef: c.buoy });
      if (c.buoy) c.buoy.taken = true;
      this.sim.events.push({ t: 'fast', id: j.id, name: j.name }); this.job = null;
    }
  }
  setup(ids) { for (const id of ids) { const d = this.def(id), had = this.ashore; let c = this.find(d); if (!c && !had) { continue; } if (c) this.sim.addLine({ id, name: d.name, bp: c.bp, shore: [c.cleat.x, c.cleat.z], y: c.cleat.y, ...(c.cleat.buoy && { rest: 4.2, EA: 26000, buoyRef: c.cleat.buoy }) }); if (c?.cleat.buoy) c.cleat.buoy.taken = true; } }
}

function seg(a, b, c, d) { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (Math.abs(k) < 1e-12) return false; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1; }
// Goals. check() returns the live checklist and whether it is all satisfied and held.
export class Goal {
  constructor(g) { this.g = g; this.held = 0; this.items = []; }
  check(sim, crew, dt) {
    const g = this.g, s = sim.s, it = []; let ok = true; const add = (label, v) => { it.push({ label, ok: !!v }); if (!v) ok = false; };
    const slow = sim.sog < 0.12 && Math.abs(s.r) < 0.02;
    if (g.type === 'berth') {
      const h = g.h * Math.PI / 180, S = Math.sin(h), C = Math.cos(h), dx = s.x - g.x, dz = s.z - g.z, lon = dx * S - dz * C, lat = dx * C + dz * S;
      let dh = (s.h - h) % (2 * Math.PI); if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI; if (g.either) dh = Math.abs(dh) > Math.PI / 2 ? Math.PI - Math.abs(dh) : dh;
      this.lon = lon; this.lat = lat; this.dh = dh;
      add('In the berth', Math.abs(lon) < (g.tolLon || 2) && Math.abs(lat) < (g.tolLat || 0.8) && Math.abs(dh) < (g.tolH || 14) * Math.PI / 180);
      const n = g.lines.filter(q => (Array.isArray(q) ? q : [q]).some(id => crew.line(id))).length; add(g.lineLabel || `Lines ashore ${n} of ${g.lines.length}`, n === g.lines.length);
      if (g.anchor) add('Anchor holding', sim.anchor && sim.anchor.set && sim.anchor.mode !== 'free' && sim.anchor.tension > 150);
      add('Stopped', slow); if (sim.engineOk) add('Engine in neutral', s.gear === 0);
    } else if (g.type === 'leave') {
      add('All lines let go', sim.lines.length === 0); add(g.label || 'Clear and in the fairway', Math.hypot(s.x - g.x, s.z - g.z) < g.r); add('Under control, below 3 kn', sim.sog < 1.55);
    } else if (g.type === 'buoy') {
      const l = crew.line('buoy'); add('Buoy picked up', l); add('Riding to the buoy', l && sim.sog < 0.45); if (g.sailsDown) add('Sails down', s.main < 0.1 && s.jib < 0.1);
    } else if (g.type === 'anchor') { // off the beach: right depth, enough chain, dug in, and a circle to swing in
      const a = sim.anchor, H = crew.H, set = a && a.set, L = sim.b.loa; if (set && a.mode !== 'free') { a.peak = Math.max(a.peak || 0, a.tension); if ((this.lookT = (this.lookT || 0) - dt) <= 0) { this.lookT = 1; const r = Math.sqrt(Math.max(0, a.out * a.out - (a.depth + 1.3) ** 2)); this.shoreOk = H.offshore(a.x, a.z) > r + L / 2 + 8; this.boatsOk = H.boats.every(b => Math.hypot(b.x - a.x, b.z - a.z) > Math.max(r * 0.55, 12) + L / 2 + b.loa / 2 && Math.hypot(b.x - s.x, b.z - s.z) > (L + b.loa) / 2 + 6); } }
      add(`Anchor down in ${g.min} to ${g.max} m`, set && a.depth >= g.min && a.depth <= g.max); add(`Chain at least ${g.scope} times the depth`, set && a.mode !== 'free' && a.scope >= g.scope);
      add('Dug in with the engine astern', set && (a.peak || 0) > sim.b.mass * 0.3 && a.drag < 6); add('Clear of the rocks when she swings', set && a.mode !== 'free' && this.shoreOk); add('Clear of the other boats', set && a.mode !== 'free' && this.boatsOk); add('Lying quietly, engine in neutral', set && sim.sog < 0.35 && s.gear === 0);
    } else if (g.type === 'course') {
      // a list of things to do in order; each gate is a line running out from a mark, on the side you must pass
      this.i ??= 0; const st = g.steps[this.i], p = [s.x, s.z], q = this.prev || p; let hit = false;
      if (st) {
        if (st.kind === 'gate') { const a = [st.x, st.z], b = st.to; hit = seg(q, p, a, b); }
        else if (st.kind === 'area') hit = Math.hypot(s.x - st.x, s.z - st.z) < st.r && (!st.max || sim.sog < st.max) && (!st.sailsDown || s.main < 0.1 && s.jib < 0.1);
        else if (st.kind === 'moored') hit = Math.hypot(s.x - st.x, s.z - st.z) < st.r && sim.lines.length >= (st.lines || 2) && slow && s.gear === 0 && s.main < 0.1 && s.jib < 0.1;
        else if (st.kind === 'free') hit = sim.lines.length === 0;
        else if (st.kind === 'sail') hit = s.main > 0.9 && s.jib > 0.9 && s.gear === 0 && Math.abs(sim.ctl.lever) < 0.07;
        if (hit) { this.i++; sim.events.push({ t: 'step', i: this.i, label: st.done || st.label }); }
      }
      this.prev = p; g.steps.forEach((q2, i) => add(q2.label, i < this.i)); this.target = g.steps[this.i];
      if (g.sail && sim.s.gear !== 0) { this.motor = (this.motor || 0) + dt; }
    } else if (g.type === 'cheer') { // a matter of morale; party.js keeps the score
      const P = this.party, n = P?.tally || {}; add('Something happier on the speakers', n.tune); add('A toast', n.toast); add('Two of them in the water', n.jumps > 1); add(n.hell ? 'Hell yeah' : `Spirits at ${Math.round((P?.mood || 0) * 100)} percent`, n.hell);
    } else if (g.type === 'rescue' || g.type === 'survive') { if (this.sos) for (const q of this.sos.items(g.type)) add(...q); else ok = false; // sos.js counts heads
    } else ok = false;
    this.items = it; this.held = ok ? this.held + dt : 0; return this.held > (g.hold ?? 2.5);
  }
}
