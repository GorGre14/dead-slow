// Hands on the boat. Keyboard, on-screen controls and gamepad all end up here, and from here in the lever, the helm and the lines.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const IDLE = 0.1; // lever position where the gear engages
const FAST = [1, 4, 10], HOLD = 0.22; // seconds before a tap on a line becomes hauling

export class Input {
  constructor(el) {
    this.el = el; this.enabled = false; this.round = null; this.act = () => {}; this.report = null; this.centre = false; this.keep = false; this.swing = false; this.course = null; this.swung = 0; this.alive = 0;
    this.state = { fast: 1, canFast: false, held: {}, pad: false }; this.keys = new Map(); this.held = this.state.held; this.press = {}; this.mid = false; this.scan = 0; this.quiet = 0; this.pads = false; this.was = [];
    addEventListener('keydown', e => this.down(e)); addEventListener('keyup', e => this.up(e)); addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    addEventListener('gamepadconnected', () => { this.pads = true; }); addEventListener('gamepaddisconnected', () => { this.pads = false; this.state.pad = false; });
  }
  attach(round, act) { this.release(); this.round = round; this.act = act || (() => {}); this.state.fast = 1; this.mid = false; this.moved = false; this.course = null; this.swung = 0; }
  release() { this.pov?.keys.clear(); for (const id in this.press) this.lineUp(id); this.keys.clear(); for (const k in this.held) delete this.held[k]; const s = this.round && this.round.sim; if (s) { if (this.enabled) s.ctl.thruster = 0; if (s.anchor) s.anchor.haul = 0; } }
  get c() { return this.round.sim.ctl; }
  tell(n, v) { this.report && this.report(n, v); }

  // ---- things the on-screen controls call too
  lever(v) { if (!this.enabled) return; this.c.lever = Math.abs(v) < 0.07 ? 0 : clamp(v, -1, 1); this.moved = true; }
  wheel(v) { if (!this.enabled) return; this.mid = false; this.c.wheel = clamp(v, -1, 1); this.moved = true; }
  neutral() { this.lever(0); }
  midships() { if (this.enabled) this.mid = true; }
  hold(name, on) { if (on && !this.enabled) return; if (on) this.held[name] = true; else delete this.held[name]; if (name === 'heave') { const a = this.round?.sim.anchor; if (a) { a.haul = on ? 1 : 0; if (on) a.mode = 'brake'; } } }
  lineId(n) { return this.round.crew.defs[n - 1]?.id; }
  // press and release on a line: a tap throws it or takes it in, holding hauls
  lineDown(id, how = 'haul') { if (!this.enabled || !id || this.press[id]) return; const crew = this.round.crew; if (!crew.line(id)) { if (how === 'haul') this.tell('line', { id, result: crew.request(id) }); return; } this.press[id] = { t: 0, how }; if (how === 'ease') crew.haul(id, -1); }
  lineUp(id) { const p = this.press[id]; if (!p) return; delete this.press[id]; const crew = this.round.crew; if (p.how === 'haul' && p.t < HOLD) { crew.tighten(id); this.tell('line', { id, result: 'tighten' }); } else crew.haul(id, 0); }
  letGo(id) { if (!this.enabled) return; const crew = this.round.crew; if (id === '*') { if (this.round.sim.lines.length) { crew.letGoAll(); this.tell('line', { id: '*', result: 'letgo' }); } } else if (crew.line(id) || crew.job?.id === id) { crew.letGo(id); this.tell('line', { id, result: 'letgo' }); } }
  anchor() { if (!this.enabled) return; if (this.round.mate) return this.round.mate.toggle(); const s = this.round.sim, a = s.anchor; if (!a) { s.dropAnchor(); this.tell('anchor', 'drop'); } else { a.mode = a.mode === 'free' ? 'brake' : 'free'; this.tell('anchor', a.mode); } }
  sail(which) { if (!this.enabled) return; if (this.round.mate) return this.round.mate.sail(); const k = which === 'main' ? 'mainUp' : 'jibOut'; this.c[k] = !this.c[k]; this.c[which + 'At'] = null; this.tell(which, this.c[k]); }
  sheet(v) { if (!this.enabled) return; this.c.sheet = clamp(v, 0, 1); this.c.jibSheet = null; if (this.round.autoTrim) { this.round.autoTrim = false; this.tell('trim', false); } }
  trim() { if (!this.enabled) return; if (this.round.mate) return this.act('travel'); this.round.autoTrim = !this.round.autoTrim; if (this.round.autoTrim) this.c.kicker = this.c.backstay = null; this.tell('trim', this.round.autoTrim); }
  fast(v) { const i = FAST.indexOf(this.state.fast); this.state.fast = v ?? (this.state.canFast || i > 0 ? FAST[(i + 1) % FAST.length] : 1); if (v == null && !this.state.canFast && i === 0) this.tell('fast', 'near'); }

  // ---- keyboard. Physical key positions, so it works on any layout
  down(e) {
    if (e.ctrlKey || e.metaKey || !this.round || performance.now() - this.alive > 600) return; const el = document.activeElement, tag = el && el.tagName, k = e.code; if (this.pov?.on && this.enabled && tag !== 'SELECT' && tag !== 'TEXTAREA' && !(tag === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox') && this.pov.key(e, true)) return e.preventDefault(); if (tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'INPUT' && el.type !== 'range' && el.type !== 'checkbox') return;
    const own = tag === 'INPUT' && el.type === 'range' && k.startsWith('Arrow'), click = (tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'INPUT') && (k === 'Space' || k === 'Enter'); if (own || click) return;
    if (e.repeat) { if (this.keys.has(k)) e.preventDefault(); return; }
    if (k === 'KeyH' && e.shiftKey) { e.preventDefault(); return this.act('sos'); }
    const meta = { Escape: 'pause', KeyC: 'camera', KeyI: 'eyes', KeyV: 'vectors', KeyP: 'ghost', KeyR: 'restart', KeyM: 'music', KeyK: 'jump', KeyB: 'aboard', KeyN: 'cheers', KeyZ: 'drink', KeyY: 'other', KeyL: e.shiftKey ? 'vape' : 'smoke', KeyO: e.shiftKey ? 'glasses' : 'dance' }[k]; if (meta) { e.preventDefault(); return this.act(meta); } if (k === 'KeyF') return this.fast(); if (!this.enabled) return;
    const d = /^(?:Digit|Numpad)([0-9])$/.exec(k); let hit = true;
    if (d) { const n = +d[1]; if (!n) this.letGo('*'); else { const id = this.lineId(n); if (id) { if (e.altKey) this.letGo(id); else this.lineDown(id, e.shiftKey ? 'ease' : 'haul'); } this.keys.set(k, id); return e.preventDefault(); } }
    else if (k === 'Space') this.neutral(); else if (k === 'KeyX') this.midships(); else if (k === 'KeyG') this.anchor(); else if (k === 'KeyH') this.hold('heave', true); else if (k === 'KeyU') this.sail('main'); else if (k === 'KeyJ') this.sail('jib'); else if (k === 'KeyT') this.trim();
    else if (/^(KeyW|KeyS|ArrowUp|ArrowDown|KeyA|KeyD|ArrowLeft|ArrowRight|KeyQ|KeyE|Comma|Period)$/.test(k)) { if (k === 'KeyW' || k === 'ArrowUp') this.start(1); if (k === 'KeyS' || k === 'ArrowDown') this.start(-1); } else hit = false;
    if (hit) { this.keys.set(k, true); e.preventDefault(); }
  }
  up(e) { this.pov?.key(e, false); const k = e.code, v = this.keys.get(k); if (v === undefined) return; this.keys.delete(k); if (typeof v === 'string') this.lineUp(v); if (k === 'KeyH') this.hold('heave', false); }
  start(d) { const c = this.c; this.stop = 0; c.run = true; /* whoever sits nearest pulls the cord */ if (c.lever === 0) { c.lever = d * IDLE; } this.moved = true; } // first press engages the gear
  // somebody is steering right now
  get steering() { return this.on('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight') || !!this.held.helm || !!this.padSteer; }
  on(...k) { for (const q of k) if (this.keys.has(q)) return true; return false; }

  step(dt) {
    if (!this.enabled || !this.round) return; const c = this.c, h = this.held; this.gamepad(dt); for (const id in this.press) { const p = this.press[id]; p.t += dt; if (p.how === 'haul' && p.t >= HOLD) this.round.crew.haul(id, 1); }
    const up = this.on('KeyW', 'ArrowUp') - this.on('KeyS', 'ArrowDown'); if (up && !(this.stop && this.stop === up)) { const o = c.lever, n = clamp(o + up * dt * (Math.abs(o) < 0.12 ? 0.35 : 0.62), -1, 1); if (o && Math.sign(n) !== Math.sign(o) || Math.abs(n) < IDLE * 0.98 && Math.sign(o) !== up) { c.lever = 0; this.stop = up; } else c.lever = n; } if (!up) this.stop = 0;
    const turn = this.on('KeyD', 'ArrowRight') - this.on('KeyA', 'ArrowLeft'); if (turn) { this.mid = false; this.moved = true; const back = c.wheel * turn < 0; c.wheel = clamp(c.wheel + turn * dt * (back ? 2.4 : 1.15), -1, 1); } else if (this.mid || this.centre && !h.helm && !this.round.mate) { const q = dt * 2.2; c.wheel = Math.abs(c.wheel) <= q ? 0 : c.wheel - Math.sign(c.wheel) * q; if (!c.wheel) this.mid = false; }
    const sw = (this.on('KeyE') || h.right ? 1 : 0) - (this.on('KeyQ') || h.left ? 1 : 0) + (this.padSwing || 0) + (this.handSwing || 0); c.thruster = clamp(sw, -1, 1); if (!this.round.mate) this.helper(dt, sw);
    const sh = this.on('Period') - this.on('Comma'); if (sh) this.sheet(c.sheet + sh * dt * 0.42);
  }
  // What a second pair of hands does, for thumbs above all. keep: let go of the helm and she holds her course in open water, or goes to midships near the quay.
  // swing: the outboard turns with the helm while she is slow, which is what gets her round in a marina
  helper(dt, sw) {
    const c = this.c, sim = this.round.sim, s = sim.s; if (this.swing && sim.b.outboard) { if (!sw) c.thruster = this.swung = s.gear && Math.abs(s.u) < 2.4 ? c.wheel : 0; }
    if (!this.keep || this.steering) { this.course = null; return; } if (this.mid || this.centre) return;
    const open = this.clear > 25 && s.u > 0.7 && !sim.lines.length, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); if (!open) this.course = null; else if (this.course == null) { if (Math.abs(s.r) < 0.06 || !c.wheel) this.course = s.h; }
    const want = this.course == null ? 0 : clamp(wrap(this.course - s.h) * 1.8 - s.r * 2.2, -0.7, 0.7), q = dt * (this.course == null ? 2.2 : 1.2); c.wheel += clamp(want - c.wheel, -q, q); if (this.course == null && Math.abs(c.wheel) < 0.004) c.wheel = 0;
  }
  // Fast-forward is for open water. Called every frame, also while the demo skipper drives
  watch(dt) {
    this.alive = performance.now(); this.scan -= dt; if (this.scan > 0 || !this.round) return; this.scan = 0.4; const R = this.round, s = R.sim.s; let m = 1e9; for (const o of R.H.obstacles) { const d = Math.hypot(o.cx - s.x, o.cz - s.z) - o.R; if (d < m) m = d; } const t = R.goal.target; if (t && t.x != null && !R.done) { m = Math.min(m, t.kind === 'gate' ? Math.hypot((t.x + t.to[0]) / 2 - s.x, (t.z + t.to[1]) / 2 - s.z) - 25 : m); }
    this.clear = m; this.state.canFast = m > 45 && !R.sim.lines.length && !R.swim && !R.done; if (this.state.fast > 1 && (m < 40 || R.swim || R.sim.lines.length || R.done)) { this.state.fast = 1; this.tell('fast', 'slow'); } else if (this.state.fast === 10 && m < 90) this.state.fast = 4;
  }
  gamepad(dt) {
    if (!this.pads || !navigator.getGamepads) return; const p = [...navigator.getGamepads()].find(Boolean); this.state.pad = !!p; if (!p) return; const dz = v => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86, b = i => !!p.buttons[i]?.pressed, edge = i => b(i) && !this.was[i];
    const x = dz(p.axes[0] || 0); this.padSteer = !!x; if (x) this.wheel(this.c.wheel + (x - this.c.wheel) * Math.min(1, dt * 5)); const th = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0); if (Math.abs(th) > 0.06) { const o = this.c.lever, n = clamp(o + th * dt * 0.7, -1, 1); if (!this.padStop) { if (o && Math.sign(n) !== Math.sign(o)) { this.c.lever = 0; this.padStop = true; } else this.c.lever = o ? n : Math.sign(th) * IDLE; } } else this.padStop = false;
    this.padSwing = (b(5) ? 1 : 0) - (b(4) ? 1 : 0); if (edge(1)) this.neutral(); if (edge(3)) this.act('camera'); if (edge(9)) this.act('pause'); if (edge(2)) this.midships();
    if (edge(0)) { const crew = this.round.crew, d = crew.defs.find(q => !crew.line(q.id) && crew.cand[q.id]) || crew.defs.find(q => crew.line(q.id) && !crew.line(q.id).auto); if (d) { this.lineDown(d.id); this.lineUp(d.id); } } this.was = p.buttons.map(q => q.pressed);
  }
}
