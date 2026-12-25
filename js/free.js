// Free mode on screen: five plain buttons, a helm and a lever. The work behind the buttons is done by the mate (mate.js).
// game.goFree() starts it. game.free is this object, made once; it looks after itself in every round whose scenario says easy: true.
import { PLACES, SKIES } from './mate.js';
import { put, hide, attr, cls, ICON } from './ui-kit.js';
import { DEV } from './device.js';

const btn = (id, key, text, ic = '', c = '') => `<button id="${id}" type="button"${c && ` class="${c}"`}><kbd>${key}</kbd>${ic}<span>${text}</span></button>`; // the pictures show on a phone only
const HTML = `${btn('e-off', 'R', 'Push her off', '', 'go')}${btn('e-stop', 'G', 'Stop here', ICON.anchor + ICON.play)}${btn('e-sails', 'U', 'Sails down', ICON.furl + ICON.sails)}${btn('e-jump', 'K', 'Jump in', ICON.jump)}${btn('e-music', 'M', 'Music', ICON.music)}${btn('e-trip', 'T', DEV.phone ? 'Travel' : 'Go somewhere', ICON.travel)}`;

export class Free {
  constructor(game) {
    this.game = game; this.t = 0; this.far = {}; const box = this.box = document.createElement('div'); box.id = 'easy'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'On board'); box.innerHTML = HTML; document.getElementById('play').append(box);
    const e = this.e = {}; for (const b of box.children) e[b.id.slice(2)] = b; const on = (k, f) => e[k].addEventListener('click', ev => { f(); this.t = 0; if (ev.detail) e[k].blur(); }); // or Space would press it again
    on('off', () => this.off()); on('stop', () => this.mate?.toggle()); on('sails', () => this.mate?.sail()); on('jump', () => this.jump()); on('music', () => game.act('music')); on('trip', () => this.open());
    const d = this.trip = document.createElement('div'); d.id = 'trip'; d.className = 'dlg'; d.hidden = true; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'trip-h'); const row = (n, S) => `<div class="opt" role="group" aria-label="${n}">${Object.entries(S).map(([k, v]) => `<button type="button" data-${n}="${k}">${v.name}</button>`).join('')}</div>`;
    d.innerHTML = `<div class="card"><h2 id="trip-h">Go somewhere</h2>${row('place', PLACES)}<h3>Or change the weather here</h3>${row('sky', SKIES)}<button id="trip-x" type="button">Stay here</button></div>`; document.getElementById('ui').append(d);
    d.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b && ev.target !== d) return; const { place, sky } = b?.dataset || {}; this.close(); if (place) this.go(place, this.sc.sky); else if (sky && sky !== this.sc.sky) this.go(this.sc.spot, sky, true); });
    d.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Escape') { ev.preventDefault(); this.close(); } if (ev.key !== 'Tab') return; const f = [...d.querySelectorAll('button')], a = f[0], z = f[f.length - 1]; if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); } });
  }
  get mate() { return this.game.round?.mate; }
  get sc() { return this.game.round.sc; }

  // a new round is ready
  begin() {
    const G = this.game, on = !!this.mate; document.documentElement.classList.toggle('easy', on); this.close(); this.far = {}; this.t = 0; this.leap = 0; if (!on) return; const I = G.input;
    this.mate.busy = () => I.steering || G.pov.on && !!G.hands.rmb && !G.hands.g; this.mate.away = () => !!G.swimmer.wet && (G.swimmer.fetch || !G.round.sim.anchor);
    if (!this.told) { this.told = true; G.ui.toast(DEV.phone ? 'Left thumb steers. Let go and she sails on' : 'A and D steer, W and S are the motor'); }
  }
  // another place, or other weather right where she is. Whoever looks through their own eyes keeps doing so
  go(place, sky, here = false) {
    const G = this.game, s = G.round.sim.s, m = this.mate, still = here && m.idle, sails = m.sails, music = G.party.on, cam = G.cams.mode, w = G.round.H.frame.world(s.x, s.z), was = m.marks[0] && G.round.sim.depth < 4 ? m.marks[0] : null, at = here ? was ? [...G.round.H.frame.world(was[0], was[1]), was[2] * 57.29578 + G.round.H.frame.rot] : [...w, G.round.heading] : null;
    G.goFree(place, sky, at); if (G.cams.mode !== cam) G.cams.set(cam); if (still) this.mate.stop(); else if (here && !sails) this.mate.sail(false); if (music && !G.party.on) G.party.toggle(true, true); if (!here) G.ui.toast(PLACES[place].name);
  }
  open() { if (!this.mate || this.game.paused || this.game.mode !== 'play') return; this.game.pov.unlock?.(); const d = this.trip; for (const b of d.querySelectorAll('[data-place],[data-sky]')) attr(b, 'aria-pressed', String(b.dataset.sky === this.sc.sky && !!b.dataset.sky)); hide(d, false); this.game.input.release(); this.game.input.enabled = false; d.querySelector('button').focus({ preventScroll: true }); }
  close() { if (this.trip.hidden) return; hide(this.trip, true); document.activeElement?.blur?.(); const G = this.game; if (G.mode === 'play' && !G.paused) G.input.enabled = true; }
  off() { const G = this.game; if (!this.mate?.stuck) return; this.mate.free(); G.cams.cut = true; G.ui.toast('Off we go'); }
  // nobody jumps from a moving boat: stop her first, then in they go
  jump() { const G = this.game, P = G.party, n = P.swimmers.length; if (G.pov.on) return G.act('jump'); if (n) return P.back(); if (G.round.sim.sog > 1.5) { if (!this.mate.stopped) this.mate.stop(); this.leap = 25; } else P.jump(); }

  // the helm and the lever come from ui-play.js, so all that is left is what the buttons say
  frame(dt) {
    const m = this.mate, G = this.game; if (!m || G.mode !== 'play') return; if (G.paused) return this.close(); this.lost(dt);
    if (this.leap > 0) { this.leap -= dt; if (G.round.sim.sog < 1.4) { this.leap = 0; G.party.jump(); } }
    if (m.weigh && !m.called) G.party.back(); m.called = m.weigh; // all aboard before she leaves
    if ((this.t -= dt) > 0) return; this.t = 0.15; const e = this.e, n = G.party.swimmers.length, say = (k, v) => put(e[k].lastChild, v); hide(e.off, !m.stuck);
    say('stop', m.weigh ? 'Leaving…' : m.idle ? 'Let’s go' : 'Stop here'); cls(e.stop, 'go', m.idle && !m.weigh); cls(e.stop, 'alt', m.idle && !m.weigh); cls(e.sails, 'alt', !m.sails); say('sails', m.sails ? 'Sails down' : 'Sails up'); hide(e.sails, m.stopped || m.weigh);
    say('jump', this.leap > 0 ? 'Stopping…' : n ? 'Everybody back' : 'Jump in'); attr(e.music, 'aria-pressed', String(!!G.party.on));
  }
  // free mode leaves nobody behind: who is far off for a while turns up on deck again
  lost(dt) { const G = this.game, P = G.party; for (const id in P.sw) { const w = P.sw[id]; if (w.mine || w.ph !== 'in' || !(w.far > 30)) { delete this.far[id]; continue; } if ((this.far[id] = (this.far[id] || 0) + dt) > 5) { delete this.far[id]; G.sos.aboard(id); } } }
}
