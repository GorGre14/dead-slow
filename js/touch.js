// Thumbs instead of keys. Everything the keyboard can do is a button here, and a button simply presses the key, so nothing else has to know about phones.
//
// To give a new action a button, once, anywhere after the game has started (every round keeps it):
//
//   game.touch.add({ id: 'bail', label: 'Bail out water', key: 'KeyB', when: g => g.wreck?.water > 0 })
//
//   label   text, or a function (game) => text. Short: two or three words
//   key     the key it presses for as long as the thumb is down: 'KeyB', 'Shift+KeyL', or a function (game) => key. Holding works by itself
//   press   (down, game) => {} instead of key, for something that has no key
//   when    (game) => true while it is of any use. Left out: always
//   group   'deck' (default): at the right thumb. 'party': the row of drinks and smokes, folded away behind More unless main: true
//   view    'eyes' (default): first person only. 'all': also with the camera outside the boat. 'out': only outside
//   on      (game) => true shows it as switched on
//   touch.remove(id) takes it away again
//
// The stick under the left thumb and the look with the right one are in pov.js and cams.js; the helm, the lever and the panels in ui-play.js.
import { DEV } from './device.js';

const MOVED = 24; // px a finger may wander and still be a tap
const send = (type, spec) => { const p = spec.split('+'), code = p.pop(); dispatchEvent(new KeyboardEvent(type, { code, key: code.replace(/^(Key|Digit)/, '').toLowerCase(), shiftKey: p.includes('Shift'), altKey: p.includes('Alt'), cancelable: true })); };

export class Touch {
  constructor(game) {
    this.game = game; this.on = DEV.phone; this.list = []; this.live = new Map(); this.t = 0; this.more = false; if (!this.on) return;
    document.documentElement.classList.add('touch'); const el = this.el = document.createElement('div'); el.id = 'touch'; el.hidden = true; el.innerHTML = '<div id="t-party" role="group" aria-label="Party"></div><div id="t-deck" role="group" aria-label="On deck"></div>'; document.getElementById('app').append(el);
    this.party = el.children[0]; this.deck = el.children[1]; this.out = document.getElementById('quick'); this.taps(); this.own();
  }
  add(o) { this.remove(o.id); const q = { group: 'deck', view: 'eyes', ...o }; if (!this.on) return q; this.list.push(q); this.make(q); return q; }
  remove(id) { const q = this.list.find(b => b.id === id); if (!q) return; this.lift(q); q.el.remove(); this.list = this.list.filter(b => b !== q); }

  make(q) {
    const b = q.el = document.createElement('button'); b.type = 'button'; b.className = 'tb' + (q.big ? ' big' : ''); b.id = 't-' + q.id; b.hidden = true; let at = null;
    b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); if (this.live.has(q)) return; at = [e.pointerId, e.clientX, e.clientY]; try { b.setPointerCapture(e.pointerId); } catch { /* gone already */ } this.push(q); });
    // the thumb that presses can go on to look, or to pull a rope
    b.addEventListener('pointermove', e => { if (!at || e.pointerId !== at[0] || !q.drag) return; this.game.cams.turn(e.clientX - at[1], e.clientY - at[2]); at[1] = e.clientX; at[2] = e.clientY; });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, e => { if (at && e.pointerId === at[0]) { at = null; this.lift(q); } });
    b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (e.detail === 0 && !this.live.has(q) && !this.tapped) { this.push(q); setTimeout(() => this.lift(q), 60); } }); // VoiceOver and keyboards only click
    (q.group === 'party' ? this.party : this.deck).append(b);
  }
  push(q) { const f = typeof q.key === 'function' ? q.key(this.game) : q.key; this.live.set(q, f || ''); q.el.classList.add('held'); document.activeElement?.blur?.(); if (f) send('keydown', f); else q.press?.(true, this.game); this.t = 0; }
  lift(q) { if (!this.live.has(q)) return; const f = this.live.get(q); this.live.delete(q); q.el.classList.remove('held'); if (f) send('keyup', f); else q.press?.(false, this.game); this.t = 0; }
  release() { for (const q of [...this.live.keys()]) this.lift(q); }

  // iOS makes a click only of a finger that is alone on the glass, and mouse events out of every tap. On the water one thumb is always busy, so taps are made here
  taps() {
    const down = new Map(), ours = t => t.closest?.('#play button, #touch button');
    document.addEventListener('touchstart', e => { for (const t of e.changedTouches) { const b = ours(t.target); if (b) down.set(t.identifier, [b, t.clientX, t.clientY]); } }, { passive: true });
    document.addEventListener('touchend', e => { for (const t of e.changedTouches) { const d = down.get(t.identifier); down.delete(t.identifier); if (t.target === this.game.canvas) { if (e.cancelable) e.preventDefault(); continue; } if (!d) continue; if (e.cancelable) e.preventDefault(); if (d[0].disabled || Math.hypot(t.clientX - d[1], t.clientY - d[2]) > MOVED) continue; this.tapped = true; try { d[0].click(); } finally { this.tapped = false; } } }, { passive: false });
    document.addEventListener('touchcancel', e => { for (const t of e.changedTouches) down.delete(t.identifier); });
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault(), { passive: false }); // no zooming the page while you steer
    addEventListener('blur', () => this.release());
  }

  // ---- the game's own buttons
  own() {
    const H = g => g.hands?.g, rope = g => !!H(g)?.rope, away = g => !!g.swimmer?.wet || g.pov.place === 'away', feet = g => g.pov.place !== 'helm', party = { group: 'party' }, R = g => g.revel, up = g => !away(g) && !R(g).drunk.asleep;
    this.add({ id: 'use', big: true, drag: true, key: g => g.pov.place === 'helm' ? 'Enter' : 'KeyE', when: g => !!H(g) || !!g.pov.target, label: g => { const h = H(g), l = g.pov.target?.label; return h ? { throw: h.stuck ? 'Throw' : 'Let go to throw', anchor: 'Drop it' }[h.kind] || (h.stuck ? 'Let go' : h.kind === 'motor' ? 'Drag to drive' : h.kind === 'cord' ? 'Rip it down' : 'Drag down to pull') : typeof l === 'function' ? l(g.pov) : l; } });
    this.add({ id: 'slip', label: 'Let it slip', when: rope, press: (d, g) => g.hands.slip(d) });
    this.add({ id: 'fly', label: g => H(g)?.kind === 'motor' ? 'Stop the motor' : 'Let it fly', key: 'KeyX', when: g => rope(g) || H(g)?.kind === 'motor' });
    this.add({ id: 'hold', label: g => away(g) ? 'Up' : 'Hold on', key: 'Space', when: g => feet(g) && !H(g), on: g => !!g.pov.held });
    this.add({ id: 'duck', label: g => away(g) ? 'Dive' : 'Duck', key: 'KeyX', when: g => feet(g) && g.pov.place !== 'sit' && !H(g) });
    this.add({ id: 'drink', main: true, ...party, key: 'KeyZ', label: g => `${R(g).drinkName}, ${R(g).left} left`, when: up });
    this.add({ id: 'smoke', main: true, ...party, key: 'KeyL', label: g => R(g).cig === 'vape' ? 'Vape' : R(g).cig ? 'Smoke' : 'Light one', when: up });
    this.add({ id: 'toast', main: true, ...party, key: 'KeyN', label: g => `Toast with ${g.company.people[R(g).offer?.id]?.o.name || 'them'}`, when: g => up(g) && R(g).offer?.act === 'cheers' });
    this.add({ id: 'cheers', ...party, key: 'KeyN', label: 'Toast', when: g => up(g) && R(g).offer?.act !== 'cheers' });
    this.add({ id: 'other', ...party, key: 'KeyY', label: 'Other drink', when: up });
    this.add({ id: 'vape', ...party, key: 'Shift+KeyL', label: g => R(g).cig === 'vape' ? 'Cigarette' : 'E-cigarette', when: up });
    this.add({ id: 'dance', ...party, key: 'KeyO', label: g => R(g).dancing ? 'Next move' : 'Dance', when: up, on: g => !!R(g).dancing });
    this.add({ id: 'glasses', ...party, key: 'Shift+KeyO', label: 'Sunglasses' });
    this.add({ id: 'music', ...party, key: 'KeyM', label: 'Music', on: g => !!g.party.on });
    this.add({ id: 'jump', main: true, ...party, key: 'KeyK', label: 'Jump in', when: g => feet(g) && !g.swimmer?.phase && !away(g) });
    this.add({ id: 'back', main: true, ...party, key: 'KeyB', label: g => away(g) ? 'Call the boat' : 'All aboard', when: g => away(g) || g.party.swimmers.length > 0 });
    const m = this.toggle = document.createElement('button'); m.type = 'button'; m.className = 'tb'; m.id = 't-more'; m.addEventListener('click', () => { this.more = !this.more; this.t = 0; }); this.party.append(m);
  }

  // ---- ten times a second: which buttons there are, what they say, and how high they sit
  frame(dt) {
    if (!this.on || (this.t -= dt) > 0) return; this.t = 0.1; const g = this.game, play = g.mode === 'play' && !g.paused && !g.pilot && !g.ended, eyes = g.pov.on, root = document.documentElement, glance = root.classList.contains('glance'); if (!play) this.release(); if (this.el.hidden !== !play) this.el.hidden = !play; if (!play) return;
    if (eyes && !this.told) { this.told = true; g.ui.toast('Left thumb walks, right thumb looks'); }
    for (const q of this.list) {
      const show = (q.view === 'all' || (q.view === 'out') !== eyes) && (!q.when || !!q.when(g)) && (q.group !== 'party' || q.main || this.more) && !(eyes && q.group === 'party' && (glance || g.hands?.g)), b = q.el; if (!show) this.lift(q); if (b.hidden === show) b.hidden = !show; if (!show) continue;
      const home = q.group === 'party' ? this.party : eyes ? this.deck : this.out; if (b.parentNode !== home) home.append(b); const s = String((typeof q.label === 'function' ? q.label(g) : q.label) || ''); if (q.said !== s) { q.said = s; b.textContent = s; } if (q.on) { const v = String(!!q.on(g)); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }
    }
    const party = eyes && !glance && !g.hands?.g; this.party.hidden = !party; const s = this.more ? 'Less' : 'More'; if (this.toggle.textContent !== s) { this.toggle.textContent = s; this.toggle.setAttribute('aria-expanded', String(this.more)); } if (this.party.lastChild !== this.toggle) this.party.append(this.toggle);
    // clear of whatever the instruments have at the bottom
    const H = this.el.clientHeight, helm = eyes && g.pov.place === 'helm'; let top = H; if (helm || glance) for (const id of ['helm', 'lever', 'swing', ...(glance ? ['dock'] : [])]) { const e = document.getElementById(id), r = e && !e.hidden && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect(); if (r && r.height && (H > 520 || id === 'dock')) top = Math.min(top, r.top); }
    const low = Math.round(H - top); if (low !== this.low) { this.low = low; this.el.style.setProperty('--low', low + 'px'); } const c = `${helm ? 'helm' : 'feet'}${H > 520 ? '' : ' flat'}${party && this.more ? ' more' : ''}`; if (this.el.className !== c) this.el.className = c;
  }
}
