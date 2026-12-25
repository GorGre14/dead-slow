// The music on board and the noises of people having fun, synthesised, for as long as there is no recording (score.js, mix.js). The tune is our own.
export const BPM = 122;
const FILE = 0.8; // a recording through the speakers on board, against the synthesised tune
const hz = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// eight bars: A minor, F, C, G, twice, the second time with a turn at the end
const CH = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62], [57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 65]], ROOT = [33, 29, 36, 31, 33, 29, 36, 31];
const LEAD = [[0, 76, 2], [3, 74, 1], [4, 72, 2], [6, 74, 2], [10, 76, 2], [13, 79, 3], [16, 77, 3], [19, 76, 1], [20, 72, 4], [26, 69, 2], [29, 72, 3], [32, 76, 2], [35, 74, 1], [36, 72, 2], [38, 67, 2], [42, 72, 2], [45, 74, 3], [48, 74, 3], [51, 71, 1], [52, 67, 4], [58, 71, 2], [61, 74, 3]]; // [sixteenth, note, length] over four bars
const STAB = new Set([0, 3, 6, 10, 13]), BASS = [[2, 0], [3, 0], [6, 12], [8, 0], [10, 0], [11, 12], [14, 7]];

const WEEP = [[0, 0, 76, 8], [0, 12, 74, 4], [0, 16, 72, 14], [1, 8, 71, 8], [1, 20, 67, 10], [2, 0, 69, 10], [2, 16, 72, 6], [2, 24, 69, 6], [3, 0, 67, 26], [4, 0, 77, 8], [4, 12, 76, 4], [4, 16, 74, 14], [5, 4, 72, 8], [5, 16, 69, 14], [6, 0, 71, 10], [6, 16, 68, 14], [7, 0, 64, 28]]; // [slow bar, step, note, length]

export class Tunes {
  constructor(sound) { this.s = sound; this.step = null; this.vol = 0; this.score = sound.mix.score; }
  bus() { const c = this.s.c; if (this.g || !c) return this.g; const g = this.g = c.createGain(), hp = c.createBiquadFilter(), pk = c.createBiquadFilter(), lp = this.lp = c.createBiquadFilter(); g.gain.value = 0; hp.type = 'highpass'; hp.frequency.value = 42; pk.type = 'peaking'; pk.frequency.value = 1500; pk.gain.value = 3; lp.type = 'lowpass'; lp.frequency.value = 9000; g.connect(hp).connect(pk).connect(lp).connect(this.s.hear.bus('music')); return g; }
  note(type, f, T, len, v, cut = 0, glide = 0) { const c = this.s.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, T); if (glide) o.frequency.exponentialRampToValueAtTime(glide, T + len); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(v, T + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, T + len); if (cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, T); q.frequency.exponentialRampToValueAtTime(cut * 0.35, T + len); o.connect(q).connect(g); } else o.connect(g); g.connect(this.g); o.start(T); o.stop(T + len + 0.03); }
  hiss(T, f, len, v, type = 'highpass') { const c = this.s.c, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.s.noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(0.0001, T + len); s.connect(q).connect(g).connect(this.g); s.start(T, Math.random() * 2, len + 0.05); }
  play(n, T) { // sixteenth number n sounds at time T
    const i = n % 16, bar = Math.floor(n / 16), b8 = bar % 8, part = Math.floor(bar / 8) % 4, ch = CH[b8], full = part !== 2 || b8 > 3; // the third time round it breaks down, then comes back
    if (full && i % 4 === 0) { this.note('sine', 150, T, 0.24, 0.9, 0, 46); this.hiss(T, 2500, 0.015, 0.12); } if (full && i % 8 === 4) { this.hiss(T, 1500, 0.13, 0.34, 'bandpass'); this.hiss(T + 0.012, 1700, 0.09, 0.2, 'bandpass'); } if (i % 4 === 2) this.hiss(T, 7500, 0.07, 0.16); else if (full) this.hiss(T, 9000, 0.025, 0.06); if (b8 === 7 && i > 11) this.hiss(T, 1600, 0.07, 0.12 + (i - 11) * 0.05, 'bandpass');
    if (full) for (const [k, o] of BASS) if (k === i) this.note('sawtooth', hz(ROOT[b8] + 12 + o), T, 0.16, 0.34, 900); if (STAB.has(i)) for (const k of ch) { this.note('sawtooth', hz(k + 12), T, 0.17, 0.062, 2600); this.note('square', hz(k + 12) * 1.006, T, 0.14, 0.03, 2200); }
    if (part & 1 || part === 2) for (const [k, m, l] of LEAD) if (k === n % 64) { this.note('triangle', hz(m), T, l * 0.115 + 0.08, 0.2); this.note('square', hz(m) * 1.003, T, l * 0.11 + 0.05, 0.035, 3200); }
  }
  // the sad one: the same clock at half speed, a slow piano over long bass notes
  weep(n, T) {
    const i = n % 32, bar = Math.floor(n / 32), b8 = bar % 8, ch = [[57, 60, 64], [52, 55, 59], [53, 57, 60], [48, 52, 55], [50, 53, 57], [57, 60, 64], [52, 56, 59], [52, 56, 62]][b8], root = [33, 28, 29, 36, 26, 33, 28, 28][b8];
    if (i === 0 || i === 20) { this.note('sine', hz(root + 12), T, 1.9, 0.5); this.note('triangle', hz(root + 24), T, 1.4, 0.12); } if (i % 4 === 0) { const k = [0, 1, 2, 1, 2, 1, 2, 1][i / 4]; this.note('triangle', hz(ch[k] + 12), T, 1.3, 0.17); this.note('sine', hz(ch[k] + 24), T, 0.7, 0.04); } if (i === 16) this.hiss(T, 2600, 0.22, 0.07, 'bandpass'); if (i === 0 || i === 14) this.note('sine', 95, T, 0.22, 0.4, 0, 44);
    if (bar % 16 > 3) for (const [b, k, m, l] of WEEP) if (b === b8 && k === i) { const d = l * 0.123 + 0.25; this.note('triangle', hz(m), T, d, 0.2); this.note('sawtooth', hz(m) * 1.004, T, d, 0.03, 1700); }
  }
  // the recordings that suit the moment. scene: { menu, storm, dusk }, see Stage.scene()
  tracks(party, scene) {
    if (scene.menu) return scene.dusk ? ['music/sunset_loop', 'music/menu_loop'] : ['music/menu_loop'];
    if (party.tune === 'blue') return ['music/sad_lads_loop'];
    if (scene.storm) return ['music/storm_loop'];
    return [scene.dusk ? 'music/sunset_loop' : 'music/terrace_loop', 'music/saltwater_loop'];
  }
  frame(dt, party, { quiet, dist = 10, stage = null, scene = {} }) { // called every frame; notes are laid out a tenth of a second ahead
    const S = this.s, sfx = party.sfx.splice(0); if (!S.c || !S.on || !this.bus()) return; if (!quiet) for (const e of sfx) { const play = () => this.sfx(e, stage?.on ? 0.8 : clamp(9 / Math.max(5, e.d ?? dist), 0.12, 1.2)); stage ? stage.voice(e, play) : play(); } const want = party.on && !quiet ? 0.44 * (this.gain ?? 1) * clamp(15 / Math.max(8, dist), 0.09, 1.1) : 0; if (Math.abs(want - this.vol) > 0.002) { this.vol = want; this.g.gain.setTargetAtTime(want, S.c.currentTime, 0.12); this.lp.frequency.setTargetAtTime(clamp(130000 / Math.max(8, dist), 1300, 10500), S.c.currentTime, 0.2); }
    const front = scene.menu; /* in the menu it is the music of the game and not that of the boat */ if (this.score.play(dt, this.tracks(party, scene), want && (front ? 0.5 * (this.gain ?? 1) : FILE), front ? S.master : this.g, party.beat) || !want) { this.step = null; return; } const bps = BPM / 60, ahead = party.beat * 4 + 0.1 * bps * 4; if (this.step === null || ahead - this.step > 12) this.step = Math.ceil(party.beat * 4); while (this.step < ahead) { (party.tune === 'blue' ? this.weep : this.play).call(this, this.step, S.c.currentTime + Math.max(0, (this.step / 4 - party.beat) / bps) + 0.01); this.step++; }
  }
  sfx({ t, k = 1, fem = false, what }, v) {
    const S = this.s; if (S.mix.person(t, v, { k, fem, what })) return; if (t === 'gulp') { for (let i = 0; i < 2; i++) { S.tone(190, 420, 0.07, 0.07 * v, 'sine', i * 0.34, 0.02); S.puff(520, 2.5, 0.08, 0.05 * v, 'bandpass', i * 0.34 + 0.03, 0.02); } S.puff(1400, 0.6, 0.35, 0.02 * v, 'bandpass', 0.85, 0.12); }
    else if (t === 'lighter') { S.puff(4200, 2, 0.03, 0.12 * v); S.puff(3000, 1.2, 0.09, 0.09 * v, 'bandpass', 0.03); S.puff(900, 0.6, 0.6, 0.035 * v, 'bandpass', 0.1, 0.06); S.tone(2600, 2200, 0.02, 0.05 * v, 'square', 0.75, 0.002); }
    else if (t === 'exhale') { S.puff(1100, 0.5, 1.3, 0.05 * v, 'bandpass', 0, 0.25); S.puff(3200, 0.4, 1.0, 0.018 * v, 'bandpass', 0.05, 0.3); }
    else if (t === 'hic') { this.voice(fem ? 330 : 190, S.c.currentTime, 0.09, 0.3 * v, fem ? [620, 1900] : [480, 1600], fem ? 470 : 280); S.puff(700, 3, 0.03, 0.08 * v, 'bandpass', 0.09); }
    else if (t === 'splash') { S.puff(420, 0.6, 0.55, 0.75 * v * k, 'lowpass', 0, 0.01); S.puff(1700, 0.5, 0.8, 0.42 * v * k, 'bandpass', 0.03, 0.05); S.puff(3800, 0.6, 1.1, 0.13 * v * k, 'highpass', 0.12, 0.2); S.tone(120, 48, 0.25, 0.35 * v * k); for (let i = 0; i < 7; i++) S.tone(500 + Math.random() * 900, 900 + Math.random() * 900, 0.05, 0.03 * v, 'sine', 0.35 + Math.random() * 0.7); }
    else if (t === 'clink') for (let i = 0; i < 4; i++) { const f = 2300 + Math.random() * 1500, d = i * 0.05 + Math.random() * 0.03; S.tone(f, f * 0.995, 0.5, 0.05 * v, 'sine', d, 0.002); S.tone(f * 2.62, f * 2.6, 0.25, 0.025 * v, 'sine', d, 0.002); } else if (t === 'dab') { S.puff(900 + Math.random() * 600, 1.5, 0.12, 0.06 * v); }
    else if (t === 'laugh') this.laugh(fem, v); else if (t === 'woo' || t === 'help' || t === 'roar') this.woo(fem, v);
  }
  // a voice: a buzz through two mouth resonances
  voice(f, T, len, v, [a, b], to = f) { const c = this.s.c, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, T); o.frequency.linearRampToValueAtTime(to, T + len); g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(v, T + 0.03); g.gain.setTargetAtTime(0.0001, T + len * 0.5, len * 0.18); for (const [q, w] of [[a, 1], [b, 0.6]]) { const F = c.createBiquadFilter(), m = c.createGain(); F.type = 'bandpass'; F.frequency.value = q; F.Q.value = 6; m.gain.value = w; o.connect(F).connect(m).connect(g); } g.connect(this.s.to || this.s.master); o.start(T); o.stop(T + len + 0.1); }
  laugh(fem, v) { const T = this.s.c.currentTime + Math.random() * 0.25, f = (fem ? 290 : 155) * (0.9 + Math.random() * 0.25), n = 4 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const d = T + i * 0.165; this.voice(f * (1.18 - i * 0.045), d, 0.12, 0.42 * v * (1 - i * 0.09), fem ? [950, 1500] : [720, 1150], f * (1.02 - i * 0.045)); } }
  woo(fem, v) { const T = this.s.c.currentTime + Math.random() * 0.2, f = (fem ? 420 : 240) * (0.92 + Math.random() * 0.2); this.voice(f, T, 0.22, 0.34 * v, [420, 900], f * 1.7); this.voice(f * 1.7, T + 0.2, 0.5, 0.36 * v, [480, 950], f * 1.25); }
}
