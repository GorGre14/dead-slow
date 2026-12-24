// Recorded music. It takes the place of the synthesised tune as soon as a track is there, follows the beat that people dance to, and hands over from one track to the next.
import { BPM } from './tunes.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Score {
  constructor(sound) { this.s = sound; this.cur = null; this.at = {}; this.turn = 0; this.key = ''; this.held = 0; this.synth = false; }
  // names: the tracks that suit the moment, played in turn. v: loudness, out: where to. beat: the beat of the dance, which counts at BPM.
  // Returns true when the synthesiser has to keep quiet: a track is playing, or is about to
  play(dt, names, v, out, beat) {
    const C = this.s.clips; if (!v) { this.rest(); this.held = 0; this.synth = false; return true; }
    names = names.filter(n => C.has(n)); if (!C.done || !names.length) { if (!C.done && C.asked && !this.synth && (this.held += dt) < 2.5) return true; this.rest(); this.synth = true; return false; }
    const key = names.join(); if (key !== this.key) { this.key = key; this.turn = Math.max(0, names.indexOf(this.cur?.name)); } const name = names[this.turn % names.length], q = this.cur;
    if (!q || q.name !== name || q.out !== out) { const e = C.get(C.find(name)[0]); if (e) { this.rest(1); this.begin(e, name, v, out, beat); this.synth = false; } else if (!q) { if (this.synth || (this.held += dt) > 7) { this.synth = true; return false; } return true; } } // a moment of silence is better than two bars of something else
    this.follow(v, beat); if (names.length > 1 && this.cur.name === name && this.cur.t > this.cur.e.len) this.turn++; return true;
  }
  skip() { this.turn++; }
  begin(e, name, v, out, beat) {
    const c = this.s.c, T = c.currentTime, sync = e.bpm && Math.abs(BPM / e.bpm - 1) < 0.09, rate = sync ? BPM / e.bpm : 1, bar = 240 / (e.bpm || BPM), n = sync ? Math.ceil(beat / 4) * 4 : beat, wait = sync ? (n - beat) * 60 / BPM : 0; let off = this.at[name] || 0; if (sync) off = Math.round(off / bar) * bar; if (off > e.len - 1) off = 0;
    this.cur = { e, name, out, sync, rate, n, go: T + wait, was: T + wait, b: 0, t: off, ...this.s.clips.source(e, out, 0, true, T + wait, off, rate) };
  }
  follow(v, beat) {
    const q = this.cur, T = this.s.c.currentTime; if (T > q.go) { const d = T - q.was; q.was = T; q.t += d * q.rate; if (q.sync) { q.b += d * (q.now || q.rate) * q.e.bpm / 60; let x = q.b - (beat - q.n); x -= Math.round(x); q.now = q.rate * (1 - clamp(x * 0.06, -0.015, 0.015)); q.src.playbackRate.setTargetAtTime(q.now, T, 0.1); } } // the picture skips a beat now and then, the music never does: it leans towards it
    q.g.gain.setTargetAtTime(v * q.e.norm, T, 0.25);
  }
  rest(tau = 0.25) { const q = this.cur; if (!q) return; const T = this.s.c.currentTime; this.cur = null; this.at[q.name] = q.t % q.e.len; q.g.gain.setTargetAtTime(0, T, tau / 2.5); q.src.stop(Math.max(T, q.go) + tau * 2.5); }
}
