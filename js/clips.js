// The recorded sounds: files under audio/, listed in audio/manifest.json. Nothing here is needed to play. Whatever is not in the list, has not
// arrived yet or will not decode is simply absent, and the synthesised sound it would replace goes on in its place.
//
//   has(name)               is it in the list. Names are paths without 'audio/', number and ending: 'sea/calm_loop', 'crew/cheer'
//   shot(name, v, o)        play it once, one of its variations; seconds, or 0 when it cannot be played now
//   layer(name, out).set(v) a loop that comes and goes; returns how much of the sound it has taken over, 0 or 1
//   warm(groups)            fetch the short sounds of these folders, one after the other, when nothing else is on its way
//   frame()                 once a frame, after everybody has set their layers
//
// The files are only asked for after the first click, two at a time, and only when something wants to sound. Decoded sound is big (a minute of
// music is 20 MB), so what has not been heard for longest is let go again, short sounds last, and a phone decodes at 32 kHz and its loops at 24.
import { DEV } from './device.js';

const ROOT = new URL('../audio/', import.meta.url), BUDGET = (DEV.phone ? 110 : 300) * 1e6, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// TEXTURE: sounds without a rhythm of their own. The recordings are short, so these run twice at once, at two speeds: the same moment does not come round again for minutes.
// all files are brought to one loudness, so that the levels in mix.js and score.js mean the same for each: loops and music over their whole length, short sounds at their loudest moment
const TEXTURE = /^(sea\/(?!hull)|wind\/(?!rigging)|coast\/(harbour|marina|cicadas|beach)|crew\/party|club\/crowd)/, LEVEL = { loop: 0.063, music: 0.15, shot: 0.22 };
// where the name of the file was not settled beforehand
const ALIAS = { 'crew/help': /^crew\/.*(help|upomo)/, 'crew/na_zdravje': /^crew\/.*zdravj/ };

export class Clips {
  constructor(sound) { this.s = sound; this.all = new Map(); this.kin = new Map(); this.queue = []; this.busy = 0; this.bytes = 0; this.layers = new Map(); this.asked = this.done = false; this.warmed = new Set(); this.idle = []; }
  async open() {
    if (this.asked) return; this.asked = true;
    try { const r = await fetch(new URL('manifest.json', ROOT)); if (r.ok) this.read(await r.json()); } catch { /* no list, no files */ } this.done = true; this.pump();
  }
  read(list) {
    const rows = Array.isArray(list) ? list : Object.values(list || {}).find(Array.isArray) || [];
    for (const q of rows) {
      const m = /^(?:\.?\/)?(?:audio\/)?((?:[\w-]+\/)+[\w-]+)(\.\w+)$/.exec(q?.path || q?.file || ''); if (!m) continue; const id = m[1], base = id.replace(/_\d+$/, '');
      const music = id.startsWith('music/') || /^club\/club_\d/.test(id), bpm = +q.bpm || +(/(\d{2,3}(?:\.\d+)?)\s*bpm/i.exec(`${q.description || ''} ${q.prompt || ''}`)?.[1] || 0);
      const e = { id, url: new URL(m[1] + m[2], ROOT), kind: music ? 'music' : q.loop ?? /_loop$/.test(id) ? 'loop' : 'shot', bpm, buf: null, state: '', used: 0, live: 0 }; this.all.set(id, e); const k = this.kin.get(base); k ? k.push(e) : this.kin.set(base, [e]);
    }
    for (const k in ALIAS) if (!this.kin.has(k)) { const e = [...this.all.values()].filter(q => ALIAS[k].test(q.id)); if (e.length) this.kin.set(k, e); }
  }
  find(name) { const e = this.all.get(name); return e ? [e] : this.kin.get(name) || []; }
  has(name) { return this.find(name).some(e => e.state !== 'bad'); }
  // the decoded sound, or nothing for now; asking for it sends for it
  get(e) { if (!e || e.state === 'bad') return null; e.used = performance.now(); if (e.buf) return e; if (!e.state) { e.state = 'wait'; this.queue.push(e); } this.pump(); return null; }
  pump() {
    while (this.busy < 2 && this.queue.length) this.load(this.queue.shift());
    if (!this.busy && this.idle.length && this.bytes < BUDGET * 0.6) { const e = this.idle.shift(); if (e.state) this.pump(); else { e.used = performance.now(); this.load(e); } }
  }
  async load(e) {
    this.busy++; e.state = 'load';
    try { const r = await fetch(e.url); if (!r.ok) throw r.status; const b = await this.decode(await r.arrayBuffer(), e.kind === 'loop' ? 24000 : 32000); this.prepare(e, b); e.buf = b; e.size = b.length * b.numberOfChannels * 4; this.bytes += e.size; e.state = 'here'; this.trim(e); }
    catch { e.tries = (e.tries || 0) + 1; e.state = 'bad'; if (e.tries < 3) setTimeout(() => { e.state = ''; }, 15000); } // a bad connection gets two more chances
    this.busy--; this.pump();
  }
  decode(data, rate) { let c = this.s.c; if (DEV.phone) try { c = new OfflineAudioContext(2, 1, rate); } catch { /* then at the full rate */ } return new Promise((ok, no) => { const p = c.decodeAudioData(data, ok, no); p?.then?.(ok, no); }); }
  // The coder leaves a little silence at both ends, which would tick in a loop. Find where the sound really is, and lay the end of a loop over its beginning.
  prepare(e, b) {
    const ch = Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), n = b.length, r = b.sampleRate, lim = Math.min(n >> 2, Math.round(r * (e.kind === 'shot' ? 1 : 0.07))), loud = i => ch.some(d => Math.abs(d[i]) > 0.0015); let a = 0, z = n;
    while (a < lim && !loud(a)) a++; while (n - z < lim && !loud(z - 1)) z--; if (a >= lim) a = 0; if (n - z >= lim) z = n;
    if (e.kind === 'loop') { // a recording that swells up or dies away would breathe at every round: begin and end where it has reached its usual strength
      const w = Math.round(r * 0.05), k = Math.floor((z - a) / w), p = Array.from({ length: k }, (_, i) => { let s = 0; for (let j = a + i * w, end = j + w; j < end; j += 5) s += ch[0][j] ** 2; return s; }), usual = [...p].sort((x, y) => x - y)[k >> 1] * 0.18, most = Math.floor(k * 0.16); let i = 0, o = 0; while (i < most && p[i] < usual) i++; while (o < most && p[k - 1 - o] < usual) o++; z = a + (k - o) * w; a += i * w;
    } else if (e.kind === 'music' && e.bpm) { // whole bars, or it would stumble
      const bar = r * 240 / e.bpm, m = Math.round((n - r * 0.004) / bar) * bar + r * 0.004; if (Math.abs(n - m) < r * 0.03) { a = 0; z = Math.min(n, Math.round(m)); }
    }
    if (e.kind !== 'shot') { // equal power, and for music only long enough not to click, or it would lose the beat
      const x = Math.min((z - a) >> 2, Math.round(r * (e.kind === 'music' ? 0.004 : 0.35))); for (const d of ch) for (let i = 0; i < x; i++) { const u = i / x * Math.PI / 2; d[a + i] = d[a + i] * Math.sin(u) + d[z - x + i] * Math.cos(u); } z -= x;
    }
    e.from = a / r; e.to = z / r; e.len = e.to - e.from;
    const win = e.kind === 'shot' ? Math.round(r * 0.06) : z - a, step = e.kind === 'shot' ? 3 : 11; let best = 0, top = 0; for (let i = a; i < z; i += win) { let s = 0, m = 0; const end = Math.min(z, i + win); for (let j = i; j < end; j += step) for (const d of ch) { const v = d[j]; s += v * v; m++; if (v > top) top = v; else if (-v > top) top = -v; } if (m) best = Math.max(best, s / m); }
    e.norm = Math.min(clamp(LEVEL[e.kind] / Math.sqrt(best || 1), 0.2, 5), (e.kind === 'loop' ? 0.6 : 1.4) / (top || 1)); // a loop of quiet with knocks in it must not become a loop of loud knocks
  }
  // let go of what has been silent for longest
  trim(keep) { if (this.bytes <= BUDGET) return; for (const e of [...this.all.values()].filter(q => q.buf && q !== keep && !q.live).sort((p, q) => (p.kind === 'shot') - (q.kind === 'shot') || p.used - q.used)) { if (this.bytes <= BUDGET) break; e.buf = null; e.state = ''; this.bytes -= e.size; } }
  warm(...groups) { if (!this.done) return; for (const g of groups) if (!this.warmed.has(g)) { this.warmed.add(g); for (const e of this.all.values()) if (e.kind === 'shot' && !e.state && e.id.startsWith(g + '/')) this.idle.push(e); } this.pump(); }

  // a source on its way through a gain of its own. It counts as in use until it ends
  source(e, out, v, loop, at = 0, offset = 0, rate = 1) {
    const c = this.s.c, src = c.createBufferSource(), g = c.createGain(); src.buffer = e.buf; src.playbackRate.value = rate; g.gain.value = v; if (loop) { src.loop = true; src.loopStart = e.from; src.loopEnd = e.to; } src.connect(g).connect(out); e.live++; src.onended = () => { e.live--; e.used = performance.now(); g.disconnect(); };
    if (loop) src.start(at, e.from + offset); else src.start(at, e.from, e.len); return { src, g };
  }
  // v: 1 is as loud as a short sound gets. rate: pitch and speed. vary: how far that may differ from time to time. gap: the same again within so many seconds is not played, and counts as played
  shot(name, v = 1, { rate = 1, vary = 0.05, delay = 0, gap = 0, out = null } = {}) {
    const S = this.s, c = S.c; if (!c || !S.on) return 0; const kin = this.find(name).filter(e => e.state !== 'bad'); if (!kin.length) return 0; const T = c.currentTime, was = this.last ||= {}, l = was[name]; if (gap && l && T - l.t < gap) return 0.01;
    const here = kin.filter(e => e.buf); for (const e of kin) if (!e.buf) this.get(e); if (!here.length) return 0; const free = here.length > 1 ? here.filter(e => e !== l?.e) : here, e = free[Math.floor(Math.random() * free.length)], r = rate * (1 + (Math.random() * 2 - 1) * vary), to = out || S.to || S.master;
    e.used = performance.now(); was[name] = { t: T, e }; this.source(e, to, v * e.norm, false, T + delay, 0, r); const len = delay + e.len / r; S.hear?.keep(to, len + 0.2); return len;
  }
  layer(name, out) { const k = name + '>' + (out.id_ ||= ++uid); let l = this.layers.get(k); if (!l) this.layers.set(k, l = new Layer(this, name, out)); return l; }
  // several loops that shade into one another: [[name, share], ...]. Returns the part that the files have taken over
  blend(out, v, parts, tau, rate) { let got = 0, sum = 0; for (const [name, w, r = rate] of parts) { sum += w; got += w * this.layer(name, out).set(v * Math.sqrt(w), r, tau); } return sum ? got / sum : 0; }
  frame() { for (const l of this.layers.values()) { if (!l.seen) l.set(0); l.seen = false; } }
}
let uid = 0;

class Layer {
  constructor(clips, name, out) { this.c = clips; this.name = name; this.out = out; this.on = null; this.quiet = 0; this.seen = false; }
  open(e, rate) {
    const C = this.c, c = C.s.c, at = Math.random() * e.len * 0.9; if (!TEXTURE.test(e.id)) return { e, ...C.source(e, this.out, 0, true, 0, at, rate) };
    const g = c.createGain(), side = x => { if (this.out !== C.s.master || !c.createStereoPanner || e.buf.numberOfChannels > 1) return g; const p = c.createStereoPanner(); p.pan.value = x; p.connect(g); return p; }; g.gain.value = 0; g.connect(this.out); // all around when it has no place of its own
    const one = C.source(e, side(-0.65), 0.71, true, 0, at, rate), two = C.source(e, side(0.65), 0.71, true, 0, (at + e.len / 2) % (e.len * 0.95), rate * 0.89); return { e, src: one.src, g, two };
  }
  set(v, rate = 1, tau = 0.25) {
    this.seen = true; const C = this.c, T = C.s.c.currentTime, q = this.on;
    if (v > (q ? 0.006 : 0.02)) { /* what nobody would hear is not worth fetching */ const e = q ? q.e : C.get(C.find(this.name)[0]); if (!e) return 0; if (!q) this.on = this.open(e, rate); this.quiet = 0; this.on.g.gain.setTargetAtTime(v * e.norm, T, tau); this.on.src.playbackRate.setTargetAtTime(rate, T, 0.1); this.on.two?.src.playbackRate.setTargetAtTime(rate * 0.89, T, 0.1); return 1; }
    if (q) { if (!this.quiet) { this.quiet = T + 5; q.g.gain.setTargetAtTime(0, T, tau); } else if (T > this.quiet) { q.src.stop(); q.two?.src.stop(); this.on = null; } } return q ? 1 : 0;
  }
}
