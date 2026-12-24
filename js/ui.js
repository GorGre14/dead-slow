// The pages around the sailing: title, adventures, getting ready, boat and crew, settings, pause and debrief. What you see on the water is in ui-play.js.
// All pages but the debrief live on one blue hull that covers part of the picture; the sea goes on behind it. go(name) turns to a page, back() leaves it.
import { Chart, DAY, NIGHT, isDark } from './chart.js';
import { hullOutline } from './boats.js';
import { VENUES } from './harbour.js';
import { Play } from './ui-play.js';
import { SAILS, CLOTHS, MASTS, FOILS, WAVES, PLAIN, MOST, LEAST, kitOf, tuned, fitOut, liftOff } from './workshop.js';
import { usual } from './people.js';
import { USUAL, TABS, settingsHtml, wire } from './settings.js';
import { DEV } from './device.js';
import { $, put, esc, clamp, deg, point, three, clock, ICON, STAR, stars, boatName, TIME, hide } from './ui-kit.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const rotOf = (sc, from) => VENUES[(from && sc.startVenue?.[from]) || sc.venue]?.frame.rot ?? 0, trueOf = sc => deg(sc.wind.true ?? sc.wind.from + rotOf(sc)); // rounds run in a turned frame, players see true directions
// The adventures, by what you are in the mood for. A new scenario that is not named here lands on the last shelf. 'club' is no scenario: it goes straight ashore
const SHELVES = [
  { id: 'party', t: 'Party', s: 'Wine, friends, and somewhere to be later.', ids: ['alaya', 'club', 'lads', 'lunch'] },
  { id: 'storm', t: 'Trouble', s: 'Big sea, sharp rocks, wet people.', ids: ['burja', 'neverin', 'mayday', 'rocks'] },
  { id: 'sail', t: 'Under sail', s: 'The whole coast, engine off.', ids: ['open', 'daysail', 'coasthop', 'cans', 'buoy', 'dead'] },
  { id: 'park', t: 'Parking a boat, with an audience', s: 'Half the terrace is watching.', ids: ['bora', 'first', 'finger', 'backout', 'blownoff', 'gap', 'sternto', 'anchor', 'raft', 'ferry', 'pinned'] },
];
const CLUB = { id: 'club', title: 'Straight to Alaya', place: 'Skip the sailing, get in the car' };
// Weather in one tap. Fine tuning stays below it
const SKIES = { calm: ['Postcard', { true: 312, wind: 5, gust: 7, stream: 0 }, 'golden'], breeze: ['Good breeze', { true: 315, wind: 15, gust: 19, stream: 0 }, 'midday'], burja: ['Burja', { true: 50, wind: 36, gust: 55, stream: 0 }, 'burja'], storm: ['Thunderstorm', { true: 245, wind: 34, gust: 48, stream: 0 }, 'storm'], night: ['Starry night', { true: 300, wind: 7, gust: 9, stream: 0 }, 'night'] };
const GARAGE = { boat: 'Boat', sails: 'Sails', mast: 'Mast', foils: 'Foils', crew: 'Crew', waves: 'Sea' };
const HULL = '<svg class="hull" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><g class="flat"><path class="a" d="M0 0H100C99 38 95 72 84 100H0z"/><path class="b" d="M0 0H98.6C97.6 38 93.6 72 82.6 100H0z"/></g><g class="tall"><path class="a" d="M0 9C34 3 68 1 100 0V100H0z"/><path class="b" d="M0 10.4C34 4.4 68 2.4 100 1.4V100H0z"/></g></svg>';

export class UI {
  constructor({ scenarios, boats, best = {}, settings = {}, boat = 'pi702', crew = 'party', kit = null }) {
    this.sc = scenarios; this.boats = boats; this.best = best; this.set = { ...USUAL, ...settings }; this.boat = boats[boat] ? boat : 'pi702'; this.crew = crew; this.kit = kitOf(kit); this.on = {}; this.view = ''; this.page = ''; this.trail = []; this.tab = TABS[0]; this.bay = 'boat'; this.wx = null; this.time = null; this.from = null; this.inset = { left: 0, right: 0, top: 0, bottom: 0 };
    const known = SHELVES.flatMap(q => q.ids), rest = scenarios.filter(s => !known.includes(s.id)).map(s => s.id); this.shelves = SHELVES.map((q, i) => ({ ...q, ids: [...q.ids, ...(i === SHELVES.length - 1 ? rest : [])].filter(id => id === 'club' || scenarios.some(s => s.id === id)) })); this.items = this.shelves.flatMap(q => q.ids).filter(id => id !== 'club').map(id => ({ id, s: scenarios.find(s => s.id === id) }));
    const root = this.root = $('ui') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ui' })); root.innerHTML = `<section id="play" hidden aria-label="On the water"></section><section id="menu" class="blue" hidden>${HULL}<div id="page"></div></section><div id="toast" class="panel" role="status" aria-live="polite" hidden></div><section id="done" class="dlg" role="dialog" aria-modal="true" aria-labelledby="done-h" hidden></section>`;
    this.play = new Play($('play'), this); this.replayChart = null; this.sel = this.items[0].id;
    // the ring around a button is for those who use keys
    addEventListener('keydown', e => { this.keyed = true; this.key(e); }, true); addEventListener('pointerdown', () => { this.keyed = false; }, true);
    $('page').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) this.go(b.dataset.go); else if (e.target.closest('[data-back]')) this.back(); });
    const re = () => { cancelAnimationFrame(this._rs); this._rs = requestAnimationFrame(() => this.layout()); }; addEventListener('resize', re); new ResizeObserver(re).observe(root); const th = () => { this.play.theme(); if (this.replayChart) { this.replayChart.pal = isDark() ? NIGHT : DAY; this.replay(this.rp ?? 1); } }; matchMedia('(prefers-color-scheme: dark)').addEventListener('change', th); new MutationObserver(th).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); document.fonts?.ready?.then(() => this.play.theme());
  }
  viewport() { return this.inset; } // how much of each edge the page covers, for centring the camera
  get covers() { return this.view === 'menu' && this.page === 'trips'; } // nothing of the sea to see: no need to draw it

  // ---- which page is showing. show('menu') is the title, show('menu', 'trips') the adventures, show('menu', id) one of them
  show(view, arg) {
    this.view = view; const p = $('play'), m = $('menu'); hide($('done'), true); p.inert = false; clearTimeout(this.rt); cancelAnimationFrame(this.ra); hide(m, view !== 'menu'); hide(p, view !== 'play'); document.documentElement.dataset.view = view;
    if (view === 'menu') { const trip = this.items.some(q => q.id === arg); this.trail = trip ? ['home', 'trips'] : arg === 'trips' ? ['home'] : []; if (trip) this.choose(arg); this.shown = JSON.stringify(this.title()); this.open(trip ? 'ready' : arg === 'trips' ? 'trips' : 'home'); this.scene(); } else { this.page = ''; delete document.documentElement.dataset.scene; if (view === 'play' && arg) { this.play.begin(arg); this.settings(this.set); document.activeElement?.blur?.(); } }
    this.layout();
  }
  go(name) { this.trail.push(this.page); this.open(name); if (name !== 'settings') this.scene(); }
  back() { if (this.page === 'pause') return this.on.pause?.(false); const p = this.trail.pop(); if (!p) return; const was = this.page; this.open(p, was); if (was !== 'settings') this.scene(); }
  open(name, from = '') {
    this.page = name; const m = $('menu'), P = $('page'), D = document.documentElement.dataset; if (this.covers) D.scene = 'hidden'; else delete D.scene; m.dataset.page = name; P.innerHTML = this['page_' + name](); P.scrollTop = 0; this['on_' + name]?.(P); const h = P.querySelector('h1'); m.setAttribute('aria-labelledby', h ? h.id ||= 'page-h' : ''); this.layout();
    const f = from && P.querySelector(`[data-go="${from}"]`) || from === 'ready' && P.querySelector(`[data-trip="${this.sel}"]`) || P.querySelector('[data-first]') || P.querySelector('button'); if (this.keyed) f?.focus({ preventScroll: true }); if (from === 'ready') f?.scrollIntoView({ block: 'center' });
  }
  // the picture behind the page
  scene() { if (this.view !== 'menu') return; if (this.covers) return; const t = this.page === 'ready' || this.trail.includes('ready') ? { ...this.outfit(), id: this.sel } : this.title(), k = JSON.stringify(t); if (k === this.shown) return; this.shown = k; this.on.select?.(t.id, t); }
  outfit() { return { boat: this.boat, crew: this.crew, kit: this.kit, wind: this.windOut(), time: this.time, from: this.from }; }
  // behind the title she sails past Piran, in the light of whatever time it is where you are
  title() { const h = new Date().getHours(); return { id: 'open', from: 'title', boat: this.boat, crew: this.crew, kit: this.kit, wind: null, time: h >= 6 && h < 10 ? 'morning' : h >= 10 && h < 16 ? 'midday' : h >= 16 && h < 21 ? 'golden' : 'dusk' }; }
  layout() {
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight, z = { left: 0, right: 0, top: 0, bottom: 0 }; this.play.resize(W, H);
    if (!$('menu').hidden) { const r = $('menu').firstElementChild.getBoundingClientRect(); if (W > H) z.left = Math.min(W * 0.62, r.width * 0.9); else z.bottom = Math.min(H * 0.6, r.height * 0.92); }
    else if (!$('done').hidden) { if (W > 980 && H > 600) z.right = $('done').firstElementChild.offsetWidth + 24; this.replay(this.rp ?? 1); } else if (this.play.compact && H >= 520) { z.top = 90; z.bottom = 190; } this.inset = z;
  }
  // arrows walk between the buttons, Escape goes back
  key(e) {
    if ($('menu').hidden) return; const c = e.code, a = document.activeElement; if (c === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.back(); return; } const L = [...$('page').querySelectorAll('button,input,summary')].filter(q => q.offsetParent && !q.disabled);
    if (c === 'Tab') { e.stopImmediatePropagation(); const i = L.indexOf(a); if (!e.shiftKey && i === L.length - 1 || e.shiftKey && i <= 0) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0]?.focus(); } return; }
    const d = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[c]; if (!d) { if (!e.metaKey && !e.ctrlKey) e.stopImmediatePropagation(); return; } if (a?.matches?.('input[type=range]') && d[0] || a?.matches?.('input[type=radio]')) { e.stopImmediatePropagation(); return; } e.preventDefault(); e.stopImmediatePropagation();
    if (!L.includes(a)) return void (L.find(q => q.matches('[data-first]')) || L[0])?.focus(); const r = a.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; let best = null, bd = 1e9; for (const q of L) { if (q === a) continue; const s = q.getBoundingClientRect(), dx = s.x + s.width / 2 - x, dy = s.y + s.height / 2 - y, along = dx * d[0] + dy * d[1], off = Math.abs(d[0] ? dy : dx); if (along < 6 || d[0] && off > Math.max(r.height, s.height) * 0.6) continue; const k = along + off * (d[0] ? 3 : 0.6); if (k < bd) { bd = k; best = q; } } best?.focus();
  }
  head(t, x = '') { return `<header class="top"><button data-back class="bk" type="button" aria-label="Back">${ICON.back}</button><h1>${t}</h1>${x}</header>`; }
  tabs(L, cur, name) { return `<div class="tabs" role="group" aria-label="${name}">${Object.entries(L).map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`; }
  chips(name, L, cur, title = '') { return `<fieldset class="chips"><legend>${title}</legend>${L.map(([v, t]) => `<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}"${v === cur ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</fieldset>`; }

  // ---- title
  page_home() { return `<h1 id="title">Blue Balls</h1><p class="sub">Hell yeah simulator</p><nav aria-label="Main menu"><button id="m-free" class="go" data-first type="button">Just sail</button><button data-go="trips" type="button">Adventures<small>${this.count()}</small></button><button data-go="garage" type="button">Boat and crew</button>${this.on.showcase ? '<button id="m-show" type="button">Showcase</button>' : ''}<button data-go="settings" type="button">Settings</button></nav>`; }
  on_home() { $('m-free').onclick = () => this.on.free ? this.on.free() : this.on.start?.({ id: 'open', boat: this.boat, crew: this.crew, kit: this.kit, wind: null, time: null, from: 'bay', demo: false }); if ($('m-show')) $('m-show').onclick = () => this.on.showcase(); }
  count() { const L = this.items.filter(q => !q.s.free); return `${L.reduce((a, q) => a + (this.best[q.id]?.stars || 0), 0)}<i>${STAR(true)}</i>of ${L.length * 3}`; }

  // ---- adventures
  page_trips() { return this.head('Adventures', `<p class="cnt">${this.count()}</p>`) + this.shelves.map(q => `<section class="shelf" id="sh-${q.id}"><h2>${q.t}</h2><p>${q.s}</p><div>${q.ids.map(id => { const s = id === 'club' ? CLUB : this.items.find(i => i.id === id).s, r = this.best[id]; return `<button class="trip" type="button" data-trip="${id}"><img src="img/trips/${id}.webp" alt="" width="560" height="315" loading="lazy" decoding="async"><span><b>${esc(s.title)}</b><small>${esc(s.place)}</small></span>${r ? stars(r.stars) : ''}</button>`; }).join('')}</div></section>`).join(''); }
  on_trips(P) { P.querySelectorAll('[data-trip]').forEach(b => { b.onclick = () => { const id = b.dataset.trip; if (id === 'club') return this.on.night?.(true, this.crew); this.choose(id); this.go('ready'); }; b.firstElementChild.onerror = e => e.target.remove(); }); }
  choose(id) { if (id === this.sel && this.page === 'ready') return; this.sel = id; this.wx = null; this.time = null; const s = this.cur; this.from = s.starts ? Object.keys(s.starts)[0] : null; }
  get cur() { return this.items.find(q => q.id === this.sel).s; }

  // ---- one adventure, ready to go
  weather() { const s = this.cur, w = s.wind; return this.wx || { true: trueOf(s), wind: w.wind, gust: w.gust ?? Math.round(w.wind * 1.25), stream: s.stream || 0 }; }
  windOut() { if (!this.wx) return null; const w = this.wx, s = this.cur; return { true: deg(w.true), from: deg(w.true - rotOf(s, this.from)), wind: w.wind, gust: Math.max(w.wind, w.gust), ...(s.stream || s.free ? { stream: w.stream } : {}) }; }
  page_ready() {
    const s = this.cur, r = this.best[s.id];
    return `${this.head(esc(s.title))}<div class="body"><p class="pl">${esc(s.place)}</p>${r ? `<p class="rec">${stars(r.stars)}<span>Best ${clock(r.time)}</span></p>` : ''}<p class="ab">${esc(s.brief)}</p><p class="goal">${esc(s.goal)}</p>
${s.starts ? this.chips('from', Object.entries(s.starts), this.from, 'Start from') : ''}${s.crew ? '' : this.chips('crew', [['party', 'The whole party'], ['lads', 'Only dudes']], this.crew, 'On board')}
<button class="line" data-go="garage" type="button">${ICON.wrench}<span>${esc(boatName(this.boats[this.boat]))}<small>${esc(this.fitted())}</small></span></button>
${this.chips('sky', [['usual', 'As it comes'], ...Object.entries(SKIES).map(([k, v]) => [k, v[0]])], this.sky || (this.wx || this.time ? '' : 'usual'), 'Weather')}<p id="wx-t" class="st"></p>
<details id="wx"><summary>Set the wind yourself</summary><div class="sl"><label for="w-dir">Wind from</label><input id="w-dir" type="range" min="0" max="355" step="5"><output id="o-dir" for="w-dir"></output><label for="w-kn">Strength</label><input id="w-kn" type="range" min="0" max="50" step="1"><output id="o-kn" for="w-kn"></output><label for="w-gust">Gusts</label><input id="w-gust" type="range" min="0" max="80" step="1"><output id="o-gust" for="w-gust"></output>${s.stream || s.free ? '<label for="w-stream">Current</label><input id="w-stream" type="range" min="0" max="3" step="0.1"><output id="o-stream" for="w-stream"></output>' : ''}</div>${this.chips('time', ['morning', 'midday', 'golden', 'overcast', 'burja', 'rain', 'storm', 'dusk', 'night'].map(t => [t, TIME[t]]), this.time || s.time, 'Sky')}</details>
${s.how?.length ? `<details><summary>How to pull it off</summary><ol>${s.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol></details>` : ''}</div>
<div class="go-row"><button id="go" class="go" data-first type="button">Cast off</button>${s.night ? '<button id="to-night" type="button">Straight to Alaya</button>' : ''}${s.free || s.social ? '' : '<button id="demo" type="button">Let the skipper show you</button>'}</div>`;
  }
  on_ready(P) {
    const s = this.cur, I = id => $(id); I('go').onclick = () => this.start(false); if (I('to-night')) I('to-night').onclick = () => this.on.night?.(true, this.crew); if (I('demo')) I('demo').onclick = () => this.start(true); const all = (n, f) => P.querySelectorAll(`[name=${n}]`).forEach(e => { e.onchange = () => f(e.value); });
    all('crew', v => { this.crew = v; this.scene(); }); all('from', v => { this.from = v; this.scene(); }); all('time', v => { this.time = v === s.time ? null : v; this.own(P); }); all('sky', v => { const q = SKIES[v]; this.sky = v; this.wx = q ? { ...q[1] } : null; this.time = q && q[2] !== s.time ? q[2] : null; this.wxSet(P); this.scene(); });
    const sl = { 'w-dir': 'true', 'w-kn': 'wind', 'w-gust': 'gust', 'w-stream': 'stream' }; for (const id in sl) { const e = I(id); if (!e) continue; e.oninput = () => { const n = { ...this.weather() }, old = n.wind; n[sl[id]] = +e.value; if (sl[id] === 'wind') n.gust = Math.round(old > 1 ? n.gust * n.wind / old : n.wind * 1.25); n.gust = Math.max(n.wind, n.gust); this.wx = n; I('w-gust').value = n.gust; this.sky = ''; this.wxText(); }; e.onchange = () => this.own(P); } this.wxSet(P);
  }
  own(P) { this.sky = ''; P.querySelectorAll('[name=sky]').forEach(e => { e.checked = e.value === 'usual' && !this.wx && !this.time; }); this.wxText(); this.scene(); }
  wxSet(P) { const w = this.weather(); for (const [id, k] of [['w-dir', 'true'], ['w-kn', 'wind'], ['w-gust', 'gust'], ['w-stream', 'stream']]) if ($(id)) $(id).value = Math.round(w[k] * 10) / 10; P.querySelectorAll('[name=time]').forEach(e => { e.checked = e.value === (this.time || this.cur.time); }); this.wxText(); }
  wxText() { const s = this.cur, w = this.weather(); put($('wx-t'), `${w.wind < 1 ? 'Calm' : `${point(w.true)} ${Math.round(w.wind)} knots${w.gust > w.wind + 1 ? `, gusts ${Math.round(w.gust)}` : ''}`}${w.stream ? `, current ${w.stream.toFixed(1)}` : ''}. ${TIME[this.time || s.time] || ''}.${(this.wx || this.time) && !s.free ? ' Stars count only in the weather as it comes.' : ''}`); put($('o-dir'), `${three(w.true)}° ${point(w.true)}`); put($('o-kn'), `${Math.round(w.wind)} kn`); put($('o-gust'), `${Math.round(w.gust)} kn`); if ($('o-stream')) put($('o-stream'), `${(+w.stream).toFixed(1)} kn`); }
  start(demo) { this.on.start?.({ id: this.sel, ...this.outfit(), wind: demo ? null : this.windOut(), time: demo ? null : this.time, demo }); }

  // ---- boat and crew: what is bolted onto her and who is on her. The boat beside the page changes with every choice
  fitted() { const k = this.kit, L = [this.boat === 'pi702' && [k.sails !== 'day' && SAILS[k.sails].name, k.cloth !== 'white' && CLOTHS[k.cloth], k.mast !== 'usual' && MASTS[k.mast].name.split(',')[0] + ' mast', k.foils !== 'none' && FOILS[k.foils].name], k.waves !== 'wind' && WAVES[k.waves].name, k.people && `${k.people} people`].flat().filter(Boolean); return L.length ? L.join(', ').replace(/ mast mast/, ' mast') : 'As she comes'; }
  get aboard() { return (this.trail.includes('ready') && this.cur.crew) || this.crew; }
  get people() { return this.kit.people || usual(this.aboard); }
  page_garage() {
    const bb = this.boat === 'pi702', T = bb ? GARAGE : { boat: 'Boat', crew: 'Crew', waves: 'Sea' }; if (!T[this.bay]) this.bay = 'boat'; const b = this.bay, k = this.kit, opt = (n, v, cur, t, note, pic = '') => `<label class="pickline"><input type="radio" name="${n}" id="${n}-${v}" value="${v}"${v === cur ? ' checked' : ''}>${pic}<span><b>${esc(t)}</b><small>${esc(note)}</small></span></label>`, set = (n, S) => Object.entries(S).map(([v, q]) => opt('k-' + n, v, k[n], q.name, q.note)).join('');
    const B = Object.values(this.boats), top = Math.max(...B.map(q => q.loa)), plan = q => { const u = 58 / top, o = hullOutline({ ...q, rudOver: 0 }, 10).map(([x, y]) => `${(2 + (q.loa / 2 + x) * u).toFixed(1)},${(13 + y * u * 1.1).toFixed(1)}`).join(' '); return `<svg viewBox="0 0 64 26" width="74" height="30" aria-hidden="true"><polygon points="${o}" fill="${q.hull}" stroke="#fff" stroke-width="1"/></svg>`; };
    const body = { boat: () => B.map(q => opt('boat', q.id, this.boat, boatName(q), q.blurb, plan(q))).join(''), sails: () => set('sails', SAILS) + this.chips('k-cloth', Object.entries(CLOTHS), k.cloth, 'Colours'), mast: () => set('mast', MASTS), foils: () => set('foils', FOILS), waves: () => set('waves', WAVES), crew: () => opt('crew', 'party', this.crew, 'The whole party', 'Everybody came, and they brought wine.') + opt('crew', 'lads', this.crew, 'Only dudes', 'Miha was in charge of the invitations.') + `<div class="opt"><label for="k-people">How many people<small id="kn-people"></small></label><span class="dial"><input id="k-people" type="range" min="${LEAST}" max="${MOST}" step="1"><output id="o-people" for="k-people"></output></span></div>` }[b]();
    return `${this.head('Boat and crew')}${this.tabs(T, b, 'What to change')}<div class="body" id="bay-${b}">${body}</div><div class="go-row"><dl id="k-facts"></dl><button id="k-plain" type="button">Back to normal</button></div>`;
  }
  on_garage(P) {
    P.querySelectorAll('[data-tab]').forEach(e => { e.onclick = () => { this.bay = e.dataset.tab; this.open('garage'); P.querySelector(`[data-tab=${this.bay}]`).focus(); }; }); const all = (n, f) => P.querySelectorAll(`[name=${n}]`).forEach(e => { e.onchange = () => { f(e.value); this.shopText(); this.scene(); }; });
    all('boat', v => { this.boat = v; this.open('garage'); $('boat-' + v).focus(); }); all('crew', v => { this.crew = v; this.count8(); }); for (const n of ['sails', 'cloth', 'mast', 'foils', 'waves']) all('k-' + n, v => { this.kit = { ...this.kit, [n]: v }; });
    const p = $('k-people'); if (p) { p.oninput = () => { this.kit = { ...this.kit, people: +p.value === usual(this.aboard) ? 0 : +p.value }; this.shopText(); }; p.onchange = () => this.scene(); this.count8(); } $('k-plain').onclick = () => { this.kit = { ...PLAIN }; this.boat = 'pi702'; this.open('garage'); this.scene(); }; this.shopText();
  }
  count8() { const p = $('k-people'); if (p) p.value = this.people; }
  shopText() {
    this.on.outfit?.({ boat: this.boat, crew: this.crew, kit: this.kit }); const k = this.kit, n = this.people, b = fitOut(this.boats[this.boat], k), up = liftOff(b) / 0.514444, row = (a, v) => `<div><dt>${a}</dt><dd>${v}</dd></div>`, over = Math.max(0, n - 8) * 75; if ($('k-people')) { const p = $('k-people'); p.style.setProperty('--p', (n - LEAST) / (MOST - LEAST) * 100 + '%'); put($('o-people'), String(n)); put($('kn-people'), n > 16 ? 'Everybody somebody knows. In a gust, some of them will be swimming.' : n > 12 ? 'Standing room only. Keep her upright.' : n > 9 ? 'Cosy. She sits lower and leans sooner.' : n === LEAST ? 'Just enough hands to sail her.' : 'Plenty of room.'); }
    $('k-facts').innerHTML = (b.area ? row('Sails', `${Math.round(b.area.main + b.area.jib)} m²`) + row('Mast', `${b.rig.len.toFixed(1)} m`) : row('Length', `${b.loa.toFixed(1)} m`)) + row('Weight', `${((b.mass + over) / 1000).toFixed(1)} t`) + (b.foil ? row('Flies from', `${Math.round(up * Math.sqrt((b.mass + over) / b.mass))} kn`) : ''); hide($('k-plain'), !tuned(k) && k.cloth === 'white' && this.boat === 'pi702');
  }

  // ---- settings, from the title and from the pause
  page_settings() { return this.head('Settings') + this.tabs(Object.fromEntries(TABS.map(t => [t, t])), this.tab, 'Settings') + `<div class="body">${this.tab === 'Picture' && document.fullscreenEnabled && !DEV.phone ? `<div class="opt"><span>Full screen</span><button id="o-full" type="button">${document.fullscreenElement ? 'Leave' : 'Fill the screen'}</button></div>` : ''}${settingsHtml(this.tab)}</div>`; }
  on_settings(P) {
    P.querySelectorAll('[data-tab]').forEach(e => { e.onclick = () => { this.tab = e.dataset.tab; this.open('settings'); P.querySelector(`[data-tab="${this.tab}"]`).focus(); }; }); wire(P, this.tab, this.set, (k, v) => this.option(k, v)); const f = $('o-forget'), u = $('o-full');
    if (u) u.onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).then(() => put(u, document.fullscreenElement ? 'Leave' : 'Fill the screen'), () => {}); };
    if (f) f.onclick = () => { if (!f.dataset.sure) { f.dataset.sure = '1'; f.textContent = 'Really? Tap again'; return; } for (const k in this.best) delete this.best[k]; this.on.forget?.(); f.textContent = 'Gone'; f.disabled = true; };
  }

  // ---- pause
  paused(v) { const m = $('menu'); if (!v) { hide(m, true); this.page = ''; $('play').inert = false; delete document.documentElement.dataset.paused; document.activeElement?.blur?.(); return this.layout(); } if (this.view !== 'play') return; $('play').inert = true; document.documentElement.dataset.paused = '1'; this.trail = []; hide(m, false); this.open('pause'); }
  page_pause() { const s = this.play.R.sc; return `<h1>Paused</h1><p class="sub">${esc(s.title)}</p><nav aria-label="Paused"><button id="p-go" class="go" data-first type="button">Carry on</button>${this.play.demo ? '<button id="p-take" type="button">Take the helm yourself</button>' : ''}<button id="p-again" type="button">Start again</button><button data-go="settings" type="button">Settings</button><button id="p-keys" type="button">Controls</button><button id="p-menu" type="button">Main menu</button></nav>${s.free ? '' : `<p class="goal">${esc(s.goal)}</p>`}`; }
  on_pause() { const on = (id, f) => { const e = $(id); if (e) e.onclick = f; }; on('p-go', () => this.on.pause?.(false)); on('p-take', () => { this.on.pause?.(false); this.on.takeOver?.(); }); on('p-again', () => this.on.restart?.()); on('p-keys', () => { this.tab = 'Controls'; this.go('settings'); }); on('p-menu', () => this.on.menu?.()); }

  // ---- on the water
  frame(dt, o) { if (this.view === 'play') this.play.frame(dt, o); }
  say(line) { if (line) this.play.say(line); }
  toast(t) { const e = $('toast'); put(e, t); hide(e, !t); clearTimeout(this.tt); this.tt = setTimeout(() => hide(e, true), 1800 + (t || '').length * 45); }
  // the graphics are gone: say so, and offer the one thing that always helps
  lost() { if ($('lost')) return; const e = document.createElement('div'); e.id = 'lost'; e.className = 'dlg'; e.setAttribute('role', 'alertdialog'); e.setAttribute('aria-label', 'Graphics stopped'); e.innerHTML = '<div class="card blue"><h2>The picture went away</h2><p>Your phone or computer took the graphics away from the game. Reload it and carry on.</p><button class="go" type="button">Reload the game</button></div>'; e.querySelector('button').onclick = () => location.reload(); this.root.append(e); }
  option(k, v) { this.set[k] = v; this.on.option?.(k, v); this.settings(this.set); }
  settings(s) { Object.assign(this.set, s); const b = $('b-sound'); if (b) { b.setAttribute('aria-pressed', String(!!this.set.sound)); if (b._on !== !!this.set.sound) { b._on = !!this.set.sound; b.innerHTML = this.set.sound ? ICON.sound : ICON.mute; } } }

  dialog(id, html, focus) { const d = $(id); d.innerHTML = html; hide(d, false); $('play').inert = true; d.scrollTop = 0; $(focus)?.focus({ preventScroll: true }); if (!d._k) { d._k = true; d.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...d.querySelectorAll('button,input,select,summary,a[href]')].filter(q => q.offsetParent), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }); } }
  done({ score, best, old, record, round, demo, say, custom }) {
    const s = round.sc, R = this.dR = round, soft = score.maxImpact, touch = soft < 0.03 ? 'none' : `${(soft / 0.514444).toFixed(1)} kn${score.hull ? ', on the hull' : ', on the fenders'}`, title = demo ? 'That is how it goes' : round.lost ? round.lost.title : s.titles ? s.titles[score.stars] || s.titles[1] : ['She needs the yard', 'Alongside, with scars', 'Safely in', 'Not a mark on her'][score.stars], over = Math.min(1, score.time / (score.par * 1.6)), last = this.items[this.items.length - 1].id === s.id || !this.items.some(q => q.id === s.id);
    const row = (a, b, c = '') => `<div${c}><dt>${a}</dt><dd>${b}</dd></div>`; this.view = 'done'; hide($('play'), true); this.play.input?.fast(1); this.dialog('done', `<div class="card blue"><div class="top"><h2 id="done-h">${title}</h2>${stars(score.stars)}${say?.text ? `<p class="qt">${say.who ? `<b>${esc(say.who)}</b> ` : ''}${esc(say.text)}</p>` : ''}</div><canvas id="rp" role="img" aria-label="Your track on the chart"></canvas><div class="rp"><button id="rp-go" class="ic" type="button" aria-label="Replay the track">${ICON.play}</button><input id="rp-t" type="range" min="0" max="1000" value="1000" aria-label="Position in the replay"><output id="rp-o"></output></div>
<dl class="res"><div class="tm"><dt>Time</dt><dd>${clock(score.time)}<span class="st"> par ${clock(score.par)}</span></dd><i class="bar"><i style="--k:${over.toFixed(3)}"></i><u style="left:${(100 / 1.6).toFixed(1)}%"></u></i></div>${row('Hardest touch', touch)}${row('Repair bill', `€${score.bill.toLocaleString('en')}`)}${R.sim.engineOk ? row('Gear changes', score.shifts) : row('Top speed', `${(score.maxSog / 0.514444).toFixed(1)} kn`)}${best && !demo ? row('Your best', `${clock(best.time)}${record ? ', just now' : ''}`) : ''}</dl>${custom && !demo ? '<p class="st">The boat, the weather or the light was changed, so this one is not on the record.</p>' : ''}
<div class="go-row">${s.night ? `<button id="d-night" class="go" type="button">Everybody to Alaya</button>` : ''}${demo ? '<button id="d-try" class="go" type="button">Your turn</button>' : last || score.stars < 2 ? '<button id="d-again" class="go" type="button">Try again</button>' : '<button id="d-next" class="go" type="button">Next one</button><button id="d-again" type="button">Try again</button>'}<button id="d-menu" type="button">Adventures</button></div></div>`, demo ? 'd-try' : last || score.stars < 2 ? 'd-again' : 'd-next');
    const on = (id, f) => { const e = $(id); if (e) e.onclick = f; }; on('d-night', () => this.on.night?.(false)); on('d-try', () => this.on.start?.({ id: s.id, boat: this.boat, wind: null, time: null, from: this.from, demo: false })); on('d-again', () => this.on.restart?.()); on('d-next', () => this.nextUp()); on('d-menu', () => { this.on.menu?.('trips'); }); if (best && !demo) this.best[s.id] = best; this.replayChart = new Chart($('rp')); on('rp-go', () => this.roll()); $('rp-t').oninput = e => { cancelAnimationFrame(this.ra); this.replay(e.target.value / 1000); };
    this.rp = 1; this.layout(); if (!reduce.matches) this.rt = setTimeout(() => this.roll(), 600);
  }
  nextUp() { const i = this.items.findIndex(q => q.id === this.dR.sc.id), q = this.items[(i + 1) % this.items.length]; this.sel = q.id; this.wx = null; this.time = null; this.from = null; if (q.s.free) return this.on.menu?.('trips'); this.on.start?.({ id: q.id, boat: this.boat, wind: null, time: null, from: null, demo: false }); }
  roll() { cancelAnimationFrame(this.ra); const t0 = performance.now(), T = clamp(this.dR.time * 90, 3500, 9000), go = t => { const k = Math.min(1, (t - t0) / T); if ($('done').hidden) return; this.replay(Math.max(0.001, k)); if (k < 1) this.ra = requestAnimationFrame(go); }; this.ra = requestAnimationFrame(go); }
  replay(k) { if (!this.replayChart || !this.dR || $('done').hidden) return; this.rp = k; this.replayChart.replay(this.dR, k); $('rp-t').value = Math.round(k * 1000); put($('rp-o'), clock(this.dR.time * k)); }
}
