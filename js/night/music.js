// What the DJ plays: slower to build than the tune on the boat, a rolling bass, a break that empties the floor of air, and a drop that fills it again.
import { Tunes, BPM } from '../tunes.js';
const hz = n => 440 * 2 ** ((n - 69) / 12), ROOT = [29, 29, 32, 27], CH = [[53, 56, 60, 63], [53, 56, 60, 63], [56, 60, 63, 67], [51, 55, 58, 62]], ROLL = [0, 3, 6, 7, 10, 11, 14], HOOK = [[0, 72], [3, 75], [6, 77], [8, 75], [11, 72], [14, 70], [16, 72], [22, 68], [24, 70], [27, 72], [30, 75]];
export { BPM };
export class ClubMusic extends Tunes {
  constructor(sound) { super(sound); this.from = 0; this.at = 0; }
  bus() { const had = this.g, g = super.bus(); if (!had && g) { g.disconnect(); this.lp.disconnect(); /* the boat plays from its own speakers */ const c = this.s.c, lo = c.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 110; lo.gain.value = 5; g.connect(lo).connect(this.lp).connect(this.s.master); } return g; }
  tracks(party, scene) {
    const tracks = ['club/club_1_loop', 'club/club_2_loop', 'club/club_3_loop'];
    if (scene?.phase === 'club') tracks.push('club/club_4_loop');
    return tracks;
  }
  // jump to the bar where everything comes back in; with recordings, to the next track
  drop() { this.from = 'drop'; this.score.skip(); }
  part(n) { const bar = Math.floor((n - this.from) / 16) % 40; return bar < 8 ? 'drop' : bar < 16 ? 'roll' : bar < 24 ? 'hook' : bar < 32 ? 'roll' : bar < 36 ? 'air' : 'rise'; }
  play(n, T) {
    if (this.from === 'drop') this.from = n - n % 16; if (n < this.from) this.from = 0; const p = this.part(n), i = n % 16, bar = Math.floor(n / 16), b4 = Math.floor(bar / 2) % 4, full = p !== 'air' && p !== 'rise', ch = CH[b4]; this.at = n;
    if (full && i % 4 === 0) { this.note('sine', 165, T, 0.3, 1.0, 0, 43); this.hiss(T, 3200, 0.012, 0.12); } if (full && i % 8 === 4) { this.hiss(T, 1400, 0.15, 0.36, 'bandpass'); this.hiss(T + 0.014, 1900, 0.1, 0.2, 'bandpass'); } if (i % 4 === 2 && p !== 'air') this.hiss(T, 8200, 0.09, 0.17); if (full && i % 2) this.hiss(T, 10000, 0.03, 0.05 + (i % 4 === 3 ? 0.04 : 0));
    if (full && ROLL.includes(i)) { const f = hz(ROOT[b4] + 12 + (i === 11 ? 12 : i === 14 ? 7 : 0)); this.note('sawtooth', f, T, 0.17, 0.42, p === 'drop' ? 1300 : 620); this.note('sine', f / 2 * (f < 60 ? 2 : 1), T, 0.18, 0.4); }
    if (p === 'air' || p === 'rise') { if (i % 8 === 0) for (const k of ch) this.note('sawtooth', hz(k), T, 0.95, 0.05, 900 + 2600 * ((n - this.from) % 640) / 640); if (p === 'rise') { const u = ((n - this.from) % 64) / 64; if (u < 0.5 ? i % 4 === 0 : u < 0.8 ? i % 2 === 0 : true) this.hiss(T, 1500 + 900 * u, 0.07, 0.1 + 0.24 * u, 'bandpass'); this.note('sawtooth', hz(41 + 24 * u), T, 0.12, 0.05 + 0.05 * u, 3000); } }
    if ((p === 'drop' || p === 'hook') && [0, 3, 6, 10, 13].includes(i)) for (const k of ch) this.note('sawtooth', hz(k + 12), T, 0.15, 0.05, p === 'drop' ? 3400 : 1900); if (p === 'drop' || p === 'hook' || p === 'air') for (const [k, m] of HOOK) if (k === n % 32) { this.note('square', hz(m), T, 0.2, 0.05, 2800); this.note('triangle', hz(m + 12), T, 0.26, 0.09); }
  }
}
