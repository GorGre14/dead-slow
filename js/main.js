// Dead Slow: joins physics, scenery, crew, sound and controls into one game.
import * as THREE from 'three';
import { initMats, AIR, canvasTex, slim } from './kit.js';
import { BOATS } from './boats.js';
import { Round, DT } from './game.js';
import { kitOf, looks, tuned } from './workshop.js';
import { SCENARIOS } from './scenarios.js';
import { Pilot } from './pilot.js';
import { ground, openness, mainland, isles } from './geo.js';
import { Sky } from './sky.js';
import { Water } from './water.js';
import { Weather } from './weather.js';
import { Post } from './post.js';
import { Land } from './land.js';
import { Town } from './town.js';
import { Ships } from './ships.js';
import { Life } from './life.js';
import { Basin } from './world.js';
import { PI702 } from './pi702.js';
import { Yacht } from './yachts.js';
import { Company } from './company.js';
import { Sos } from './sos.js';
import { Coach } from './coach.js';
import { Aids } from './fx.js';
import { Cams } from './cams.js';
import { Pov } from './pov.js';
import { Revel } from './revel.js';
import { Spray } from './spray.js';
import { Deep, bedAt } from './deep.js';
import { Swimmer } from './swimmer.js';
import { Sound } from './audio.js';
import { Senses } from './senses.js';
import { Stage } from './hearing.js';
import { Tunes } from './tunes.js';
import { UI } from './ui.js';
import { Hands } from './hands.js';
import { Input } from './input.js';
import { Touch } from './touch.js';
import { Showcase } from './showcase.js';
import { Free } from './free.js';
import { freeSail } from './mate.js';
import { preload } from './human.js';
import { DEV } from './device.js';
import { USUAL } from './settings.js';

const $ = id => document.getElementById(id), wait = () => new Promise(r => { let n = 0; const go = () => n++ ? 0 : r(); requestAnimationFrame(go); setTimeout(go, 60); });
const KEY = 'deadslow.v1', store = (() => { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private window */ } return { best: d.best || {}, settings: { ...USUAL, ...d.settings }, boat: d.boat || 'pi702', crew: d.crew || 'party', kit: kitOf(d.kit), last: d.last || null, save() { try { localStorage.setItem(KEY, JSON.stringify({ best: this.best, settings: this.settings, boat: this.boat, crew: this.crew, kit: this.kit, last: this.last })); } catch { /* nothing to keep it in */ } } }; })();
const TIERS = DEV.phone ? [{ pr: 2, mirror: 0.35, shadow: 2048, msaa: 4 }, { pr: 1.75, mirror: 0.35, shadow: 2048, msaa: 4 }, { pr: 1.5, mirror: 0.35, shadow: 2048, msaa: 4 }, { pr: 1.25, mirror: 0.35, shadow: 1024, msaa: 4 }, { pr: 1, mirror: 0.35, shadow: 1024, msaa: 4 }] : [{ pr: 2, mirror: 0.6, shadow: 4096, msaa: 4 }, { pr: 1.5, mirror: 0.5, shadow: 2048, msaa: 4 }, { pr: 1.25, mirror: 0.4, shadow: 2048, msaa: 4 }, { pr: 1, mirror: 0.35, shadow: 1024, msaa: 2 }, { pr: 0.8, mirror: 0.25, shadow: 1024, msaa: 0 }];
const START = () => DEV.phone || Math.min(innerWidth, innerHeight) < 620 ? 2 : 1; // where automatic quality begins; govern() takes it from there
const REST = 40; // so many frames after nothing moves any more, a paused game stops drawing
const calm = matchMedia('(prefers-reduced-motion: reduce)');

class Game {
  async boot() {
    const people = preload(), step = async s => { const e = $('loading-step'); if (e) e.textContent = s; await wait(); }, canvas = this.canvas = $('scene');
    const lettering = Promise.race([Promise.all(['600 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '700 40px Archivo', 'italic 400 20px "Libre Caslon Text"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]); /* the coast needs no letters, so it is built while they arrive */ await step('Rigging the renderer');
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = /[?&]check/.test(location.search); initMats();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; /* done once a frame in tick */ this.sky = new Sky(r, this.scene, { size: DEV.phone ? 512 : store.settings.quality === 'auto' ? Math.min(innerWidth, innerHeight) < 620 ? 512 : 1024 : store.settings.quality > 2 ? 512 : 1024 }); this.water = new Water(r, this.scene, {}); this.weather = new Weather(this.scene, { still: calm.matches }); this.deep = new Deep(this.scene); this.post = new Post(r); this.cams = new Cams(canvas); this.sound = new Sound(); this.senses = new Senses(); this.stage = new Stage(this); this.tunes = new Tunes(this.sound);
    await step('Surveying the coast from Koper to Piran'); this.land = new Land(); this.scene.add(this.land.group);
    await step('Putting 9,560 roofs on'); this.town = new Town(); this.scene.add(this.town.group);
    await step('Mooring the big ships'); await lettering; this.ships = new Ships(); this.life = new Life(); this.life.crew(this.ships); this.scene.add(this.ships.group, this.life.group); slim(this.land.group); slim(this.town.group); mainland.trim(); isles.trim();
    await step('Waking the crew'); await Promise.race([people, new Promise(r => setTimeout(r, 12000))]); this.models = {}; this.input = new Input(canvas); this.hands = new Hands(this); this.pov = this.cams.pov = this.input.pov = new Pov(canvas, this.cams, $('app')); this.swimmer = new Swimmer(this); this.calm = calm.matches; this.pov.listen('step', e => { const p = this.pov.me?.g.getWorldPosition(new THREE.Vector3()); if (p) this.sound.foot([p.x, this.pov.eye.y - 1.55, p.z], e); });
    const ui = this.ui = new UI({ scenarios: SCENARIOS, boats: BOATS, best: store.best, settings: store.settings, boat: store.boat, crew: store.crew, kit: store.kit });
    ui.on = { select: (id, o) => this.preview(id, o), start: o => this.start(o), restart: () => this.start(this.opts), menu: p => this.menu(p), outfit: o => { Object.assign(store, o); store.save(); }, forget: () => store.save(), next: () => this.next(), pause: v => this.pause(v), camera: n => { n ? this.cams.set(n) : this.cams.next(); }, option: (k, v) => this.option(k, v), takeOver: () => this.takeOver(), crew: n => this.act(n), night: (d, c) => this.goNight(d, c), showcase: () => this.goShow(), free: () => this.goFree() };
    addEventListener('resize', () => this.size()); new ResizeObserver(() => this.size()).observe(canvas.parentElement || canvas);
    document.addEventListener('visibilitychange', () => { this.quiet = 0; if (document.hidden && !this.paused) this.night ? this.night.pause(true) : this.pause(true); this.sound.hush(document.hidden || this.paused); });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.sound.stop(); ui.lost(); }); // iOS does this to pages in the background. What was made at the start is gone, so only a reload brings it back
    this.touch = new Touch(this); this.free = new Free(this); for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, () => { const set = store.settings; if (!set.sound || this.paused) return; if (this.mode !== 'menu') this.sound.wake(); else if (set.menuMusic && t !== 'touchend') { if (!this.sound.c || !this.sound.on) this.sound.start(); this.sound.wake(); } }, { capture: true, passive: true });
    addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && (this.mode === 'menu' || this.paused || b.closest('#page, .dlg'))) this.sound.mix.button(b); }, { capture: true, passive: true });
    this.tier = store.settings.quality === 'auto' ? START() : store.settings.quality; this.quality(); this.mode = 'menu'; this.acc = 0; this.last = performance.now(); this.slow = 0; this.seen = 0; this.ft = 16; this.quiet = 0;
    this.prefs();
    await step('Filling the harbour'); this.build(ui.title()); try { r.setRenderTarget(this.post.main); await r.compileAsync(this.scene, this.cams.cam); } catch { /* compiles on first use */ }
    ui.show('menu'); this.tick(performance.now()); r.setAnimationLoop(t => { if ((this.mode === 'menu' || this.quiet > REST) && t - this.last < 29) return; this.tick(t); }); /* behind the menu 30 pictures a second are plenty */ const l = $('loading'); if (l) { l.classList.add('gone'); setTimeout(() => l.remove(), 700); }
  }

  // ---- rounds
  fit(boat, b) { const m = boat === 'pi702' ? new PI702(b) : new Yacht(b); m.group.traverse(o => { if (o.isMesh && o.layers.mask === 1) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius < 0.3) o.layers.set(1); if (g.boundingSphere.radius < 0.12) o.castShadow = false; } }); /* small fittings are not worth a place in the mirror */ m.still = [...m.body.children]; this.water.lid(b, m.body); m.lights = this.navLights(b); m.body.add(m.lights); return m; }
  // One model per boat. The workshop's latest Blue Balls takes the place of the one before
  modelOf(boat, b) { const key = boat === 'pi702' ? looks(b.kit) : '', old = this.models[boat]; if (old && old.key === key) return old; if (old) old.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) if (m.map) { m.map.dispose(); m.dispose(); } } }); const m = this.models[boat] = this.fit(boat, b); m.key = key; return m; }
  // red to port, green to starboard, white astern, lit after dark
  navLights(b) { const g = new THREE.Group(), t = this.glowTex ||= canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 1, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.14, 'rgba(255,255,255,.75)'); q.addColorStop(0.35, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), k = Math.sqrt(b.loa / 8); for (const [c, x, y, z] of [['#ff3a2c', -0.16, b.freeBow + 0.26, -b.loa / 2 + 0.55], ['#2cff8a', 0.16, b.freeBow + 0.26, -b.loa / 2 + 0.55], ['#fff2d8', 0, b.freeStern + 0.5, b.loa / 2 - 0.12]]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x * k, y, z); s.scale.setScalar(0.4 * k); g.add(s); } g.visible = false; return g; }
  build({ id, sc: made = null, boat, wind = null, time = null, from = null, crew = store.crew, kit = store.kit }) {
    const sc = this.sc = made || SCENARIOS.find(s => s.id === id) || SCENARIOS[0]; boat = BOATS[boat] ? boat : 'pi702'; const w = wind && { from: wind.from, wind: wind.wind, gust: wind.gust, ...(wind.stream != null ? { stream: wind.stream } : {}) };
    for (const k of ['sos', 'aids', 'company', 'basin', 'spray']) { if (this[k]) { if (this[k].group) this.scene.remove(this[k].group); this[k].dispose?.(); this[k] = null; } } if (this.model) this.scene.remove(this.model.group);
    const R = this.round = new Round(sc, { boat, wind: w, from, kit, t0: 20 + (wind ? 0 : 0) }), H = R.H, m = this.model = this.modelOf(boat, R.b); this.boat = boat; this.custom = !!wind || !!time || tuned(R.b.kit);
    this.sky.set(time || sc.time, H.frame.rot); this.land.place(H.frame); this.town.place(H.frame); this.land.fleet(H); this.land.time(this.sky); this.town.time(this.sky); for (const q of [this.ships, this.life]) { q.place(H.frame, H); q.time(this.sky); } this.ships.join(H); m.lights.visible = !!this.sky.t.night; this.basin = new Basin(H); this.scene.add(this.basin.group, m.group);
    const W = this.water; W.setSky(this.sky); W.setBoat(R.b, m.body); W.setFrame(); W.setWind(R.env); W.clear(); R.day = time || sc.time; R.sim.sea = R.env.sea || W; this.weather.set(this.sky, R.env); this.company = new Company(R, m, crew); if (this.company.group && !this.company.group.parent) m.group.add(this.company.group); this.aids = new Aids(R, m); this.scene.add(this.aids.group, this.company.sea); if (DEV.phone) this.trim(m.group); this.spray = new Spray(R.sim); this.scene.add(this.spray.group); this.coach = new Coach(R);
    const P = this.party = this.company.party; P.coach = this.coach; this.coach.lads = P.lads; this.coach.ids = this.company.ids; P.water = W; P.height = (x, z) => W.height(x, z, R.env.t); P.lit = this.sky.t.night ? 0.3 : 1; P.menu = this.mode !== 'play'; if (P.menu) P.toggle(true, true); // the chart table looks out on a party
    this.sos = new Sos(R, this.company, m, this.scene, P.height); this.sos.player = (id, v) => this.pov.on && this.pov.id === id && this.swimmer.fall(v);
    this.glide = from === 'title'; this.pilot = null; this.ghostT = 0; this.ghost = null; this.acc = 0; this.doneT = 0; this.ended = false; this.cams.begin(R); this.pov.round(this); this.hands.begin(R, m); this.swimmer.round(); this.deep.dim = 0; this.free.begin(); this.senses.begin(); (this.revel ||= new Revel(this)).begin(); this.fresh = 3;
  }
  // A phone leaves what is smaller than a person's head out of its little mirror, and what is smaller than a cup out of the shadows
  trim(group) { const b = new THREE.Sphere(), box = new THREE.Box3(); group.traverse(o => { const p = o.isMesh && !o.isSkinnedMesh && o.layers.mask === 1 && o.geometry.attributes.position; if (!p || p.usage !== THREE.StaticDrawUsage || !p.array) return; const r = o.geometry.boundingSphere?.radius ?? box.setFromBufferAttribute(p).getBoundingSphere(b).radius; if (r < 0.4) o.layers.set(1); if (r < 0.12) o.castShadow = false; }); }
  preview(id, o = {}) { if (this.mode !== 'menu') return; clearTimeout(this.pv); this.pv = setTimeout(() => { if (this.mode === 'menu') this.build({ id, boat: o.boat || store.boat, time: o.time, wind: o.wind, from: o.from, crew: o.crew, kit: o.kit }); }, this.round ? 90 : 0); }
  start(o) {
    clearTimeout(this.pv); this.endNight(); this.opts = o; store.boat = o.boat || store.boat; store.crew = o.crew || store.crew; if (o.kit) store.kit = kitOf(o.kit); if (!o.sc) store.last = o.id; store.save(); this.mode = 'play'; this.build({ ...o, boat: o.demo ? 'pi702' : o.boat, kit: o.demo ? null : store.kit }); if (o.demo) this.pilot = new Pilot(this.round); this.paused = false; this.sound.hush(false); if (store.settings.sound) this.sound.start();
    this.input.enabled = !o.demo; this.input.attach(this.round, (n, v) => this.act(n, v)); if (!o.demo && this.view !== store.settings.view) { this.view = store.settings.view; this.cams.set(this.view === 'eyes' ? 'eyes' : 'chase'); } this.ui.show('play', { round: this.round, demo: !!o.demo, model: this.model }); const line = o.quiet ? null : this.coach.called(this.coach.intro()); if (line) { this.ui.say(line); this.company.talk(line.by); this.stage.say(line); }
  }
  // free mode: Blue Balls, whoever is aboard, no task and nothing to set up. place and sky: see mate.js; at keeps her where she is
  goFree(place, sky, at) { const usual = store.boat, sc = freeSail(place, sky, at); this.start({ id: sc.id, sc, boat: 'pi702', quiet: !!place }); store.boat = usual; store.save(); }
  // ---- the night after the sail: the drive to Alaya and the club, in js/night/. It borrows the scene, the camera and the sound until end()
  async goNight(direct = false, crew = null) {
    if (this.busy) return; this.busy = true; clearTimeout(this.pv); const { Night } = await import('./night/night.js').catch(() => ({})); if (!Night) { this.busy = false; return this.ui.toast('The night did not arrive. Check the connection and try again.'); }
    const buzz = this.party && !this.night && !direct ? 0.5 + 0.25 * (this.party.mood || 0) : 0.55; this.endNight(); this.mode = 'night'; this.paused = false; this.pilot = null; this.input.enabled = false; this.sound.hush(false); if (store.settings.sound) this.sound.start(); this.ui.show('night'); this.ui.toast('Everybody into the car'); await wait();
    if (direct || this.sc.id !== 'alaya') { store.last = 'alaya'; store.crew = crew || store.crew; store.save(); this.build({ id: 'alaya', boat: this.boat, time: 'night' }); const g = this.round.goal.g, t = g.steps?.[g.steps.length - 1] || g, s = this.round.sim.s; if (t.x != null) { s.x = t.x; s.z = t.z; s.h = (t.h ?? 90) * Math.PI / 180; } } else this.daylight('night');
    for (const k in this.company.people) this.company.people[k].g.visible = false; this.company.sea.visible = false; this.night = new Night(this, { party: { buzz } }); this.fresh = 3; this.busy = false;
  }
  daylight(name) { const F = this.round.H.frame; this.sky.set(name, F.rot); for (const q of [this.land, this.town, this.ships, this.life]) q.time(this.sky); this.water.setSky(this.sky); this.weather.set(this.sky, this.round.env); this.model.lights.visible = !!this.sky.t.night; this.fresh = 3; }
  again() { this.goNight(true); }
  endNight() { this.night?.end(); this.night = null; }
  // ---- the showcase: no instruments, only the coast and the boat, js/showcase.js
  goShow() { if (this.busy || this.mode !== 'menu') return; clearTimeout(this.pv); this.mode = 'show'; this.paused = false; this.pilot = null; this.input.enabled = false; this.cams.set('chase'); this.sound.hush(false); if (store.settings.sound) this.sound.start(); this.ui.show('showcase'); (this.show ||= new Showcase(this, $('app'))).begin(); }
  menu(page) { if (this.mode === 'show') this.show.end(); this.endNight(); this.mode = 'menu'; this.view = null; this.paused = false; this.input.enabled = false; this.sound.hush(false); this.build(this.ui.title()); this.ui.show('menu', page); } // page: 'trips', the id of an adventure, or nothing for the title
  next() { const i = SCENARIOS.findIndex(s => s.id === this.sc.id); this.start({ id: SCENARIOS[(i + 1) % SCENARIOS.length].id, boat: store.boat }); }
  pause(v = !this.paused) { if (this.mode !== 'play') return; this.paused = v; if (v) { this.pov.unlock(); this.tunes.score.rest(); } this.input.enabled = !v && !this.pilot; this.sound.hush(v); this.ui.paused(v); }
  takeOver() { this.pilot = null; this.opts = { ...this.opts, demo: false }; this.custom = true; this.input.enabled = true; this.input.attach(this.round, (n, v) => this.act(n, v)); this.ui.show('play', { round: this.round, demo: false, model: this.model, keep: true }); this.ui.toast('She is yours'); }
  act(n, v) { if (this.night) return; ({ camera: () => { const m = v ? (this.cams.set(v), v) : this.cams.next(); this.ui.toast({ chase: 'Chase camera', eyes: 'Your own eyes', helm: 'At the helm', above: 'From above', mast: 'Masthead' }[m]); }, eyes: () => this.act('camera', this.cams.mode === 'eyes' ? 'chase' : 'eyes'), glasses: () => { const S = this.senses; if (S.on) this.ui.toast(S.swap() ? 'Sunglasses on' : 'Sunglasses off'); }, pause: () => this.pause(), restart: () => this.free.mate?.stuck ? this.free.off() : this.start(this.opts), vectors: () => this.option('vectors', !store.settings.vectors), ghost: () => this.option('ghost', !store.settings.ghost), music: () => this.party.toggle(), jump: () => this.pov.on ? this.swimmer.jump() : this.party.jump(), aboard: () => this.swimmer.wet ? this.swimmer.call() : this.party.back(), travel: () => this.free.open(), cheers: () => this.revel.on ? this.revel.toastWith() : this.party.cheers(), drink: () => this.revel.drink(), other: () => this.revel.other(), smoke: () => this.revel.smoke(), vape: () => this.revel.vape(), dance: () => this.revel.dance(), sos: () => this.sos.call() }[n] || (() => {}))(); }
  option(k, v) { this.quiet = 0; store.settings[k] = v; store.save(); if (k === 'quality') { this.tier = v === 'auto' ? START() : v; this.gov = null; this.quality(); } if (k === 'sound') v ? this.sound.start() : this.sound.stop(); this.prefs(); this.ui.settings?.(store.settings); }

  // what the settings do, apart from those that are looked up when they are needed
  prefs() { const s = store.settings, S = this.sound; S.vol = 0.08 * s.volume; if (S.on) S.hush(!!S.quiet); this.tunes.gain = s.music / 8; this.cams.steady = !s.shake; this.cams.feel = this.pov.sens = 0.4 + s.look * 0.12; this.pov.upside = s.invert; document.documentElement.dataset.hud = s.hud; }

  // ---- drawing size and quality
  quality() { const q = TIERS[this.tier]; this.water.mirrorScale = q.mirror; const s = this.sky.sun.shadow; if (s.mapSize.x !== q.shadow) { s.mapSize.set(q.shadow, q.shadow); s.map?.dispose(); s.map = null; } this.size(true); this.slow = 0; }
  size() { this.quiet = 0; const q = TIERS[this.tier], e = this.canvas.parentElement || this.canvas, w = Math.max(1, e.clientWidth), h = Math.max(1, e.clientHeight), pr = Math.min(devicePixelRatio || 1, q.pr) * (q.pr < 1 ? 1 : 1), k = q.pr < 1 ? q.pr : pr; this.w = w; this.h = h; this.pw = Math.max(2, Math.round(w * k)); this.ph = Math.max(2, Math.round(h * k)); this.r.setSize(this.pw, this.ph, false); this.post.size(this.pw, this.ph, q.msaa); }
  // half: only every other picture was drawn, so a good time proves nothing
  govern(ms, half = false) { if (store.settings.quality !== 'auto' || document.hidden || this.fresh > 0) return; if (DEV.phone) return this.pace(ms, half); this.ft += (ms - this.ft) * 0.05; this.slow = this.ft > 22 ? this.slow + ms : Math.max(0, this.slow - ms * 2); if (this.slow > 2500 && this.tier < TIERS.length - 1) { this.tier++; this.quality(); this.ft = 16; this.fresh = 30; } }
  // The same for phones, which slow down when they get warm and then recover, and which draw 30 pictures a second by themselves when saving
  // the battery. So: judge two seconds at a time, step down when it is slow, undo that if it did not help, and try a step up after a quiet while.
  pace(ms, half) {
    const g = this.gov ||= { t: 0, n: 0, beat: 17, good: 0, top: 0, hold: 20, from: null }, go = tier => { this.tier = tier; this.quality(); this.fresh = 3; }; this.ft += (ms - this.ft) * 0.05; g.t += ms; g.n++; if (g.t < 2000) return; const f = g.t / g.n; g.t = g.n = 0;
    if (f < g.beat * 0.75) g.beat = Math.max(8, f); // the display has gone back to full speed
    if (f > g.beat * 1.22) {
      g.good = 0; if (g.from && this.tier === TIERS.length - 1 && g.from.tier < this.tier && f > g.from.f * 0.94 && f > 31 && f < 36) { g.beat = f; const t = g.from.tier; g.from = null; return go(t); } // all the way down and still exactly 30: that is the phone's choice, not the picture's weight
      g.from ||= { tier: this.tier, f }; if (g.rose) { g.top = this.tier + 1; g.hold = Math.min(240, g.hold * 2); g.rose = false; } if (this.tier < TIERS.length - 1) go(this.tier + 1); return;
    }
    g.from = null; g.good = half ? 0 : g.good + 2; if (g.good >= 8) g.rose = false; if (g.good >= g.hold) { g.good = 0; if (this.tier > (g.hold > 100 ? g.top : 0)) { g.rose = true; go(this.tier - 1); } }
  }

  // ---- every frame
  tick(now) {
    if (this.lost) return; const ms = now - this.last; this.last = now; let dt = ms / 1000; if (!(dt > 0)) dt = 1 / 60; if (dt > 0.1) dt = 1 / 60; else if (this.mode === 'menu') this.govern(ms / 2, true); else if (this.quiet <= REST) this.govern(ms); if (this.fresh > 0) { this.fresh--; this.quiet = 0; }
    const R = this.round, sim = R.sim, s = sim.s, play = this.mode === 'play', show = this.mode === 'show' ? this.show : null, live = play || !!show, run = live && !this.paused, fast = run && play && !R.done ? this.input.state?.fast || 1 : 1, ev = this.ev || (this.ev = []); ev.length = 0;
    if (run) { if (show) show.steer(dt); else if (!this.pilot) this.input.step(dt); this.acc = Math.min(this.acc + dt * fast, 0.1 * fast); while (this.acc >= DT) { this.acc -= DT; if (this.pilot && !R.done) this.pilot.step(); R.step(); } if (sim.events.length) { ev.push(...sim.events); sim.events.length = 0; } } else if (!live) { for (let i = 0; i < Math.round(dt * 120); i++) R.env.step(DT); if (this.glide && this.mode === 'menu') { s.x += Math.sin(s.h) * s.u * dt; s.z -= Math.cos(s.h) * s.u * dt; } }
    const t = R.env.t, W = this.water, m = this.model, wdt = this.paused ? 0 : dt; AIR.uTime.value = t; if (wdt) W.ride(sim); this.pov.sync(play);
    m.group.position.set(s.x, W.h, s.z); m.group.rotation.set(0, -s.h, 0); m.body.rotation.set(W.pt, 0, -(s.roll + W.rl), 'YXZ'); const C0 = this.cams; if (wdt) { m.update(sim, dt, t); { const q = this.cams.pos, c = this.sos.focus || [s.x, s.z], dn = Math.hypot(q.x - c[0], q.y - 1.5, q.z - c[1]), lim = this.tier < 2 && !DEV.phone ? 19 : 12; this.nearCrew = dn < lim + (this.nearCrew ? 2 : 0); this.company.detail(this.nearCrew, this.cams.pos); } this.pov.events(ev); if (!this.night) { if (this.pov.on && sim.wreck.lost) this.act('camera', 'chase'); /* the rescue boat picks up people, not cameras */ this.sos.update(dt, t, ev); this.company.eye = this.cams.pos; this.company.update(dt, t, ev); this.hands.update(dt, t, ev); this.pov.after(dt); this.hands.fit(); } const q = this.cams.pos; if (!this.night) this.tunes.frame(dt, this.party, { quiet: this.mode === 'menu' ? !store.settings.menuMusic : !live || this.paused, dist: this.mode === 'menu' ? 26 : this.stage.on ? 8 : Math.hypot(q.x - s.x, q.y - 1.5, q.z - s.z), stage: this.stage, scene: this.stage.scene() }); if (this.party.hot) { this.party.hot = false; if (play) this.ui.toast('Hell yeah!'); } } for (const e of ev) { this.stage.event(e); if ((e.t || e.type) === 'hull') this.cams.bump(e.v || 0.2); else if (e.t === 'slam' || e.t === 'gybe' || e.t === 'touchdown' || e.t === 'crash' || e.t === 'pound') this.cams.bump(e.v * 0.6); else if (e.t === 'mast' || e.t === 'keel') this.cams.bump(1); else if (e.t === 'capsize' || e.t === 'sinking') { if (C0.mode !== 'above') C0.set('chase'); } }
    const C = this.cams, cam = C.cam, v = this.ui.viewport?.(); if (v) Object.assign(C.inset, v); C.frame(this.w, this.h, dt); if (show) show.frame(dt, { model: m, sim, water: W, floor: (x, z) => this.under(x, z), reduced: calm.matches }); else C.update(dt, { model: m, sim, water: W, floor: (x, z) => this.under(x, z), menu: !play, reduced: calm.matches, focus: this.sos.focus }); if (this.night) this.night.frame(wdt, cam); cam.updateMatrixWorld();
    if (wdt) { const T = this.sky.t; this.spray.group.layers.mask = this.deep.under > 0.5 ? 0 : 2; this.spray.update(wdt, ev, { light: Math.max(0.12, T.sunI * 0.19 * Math.max(AIR.uSunDir.value.y + 0.15, 0.1) + 0.24 - (T.night || 0) * 0.12), px: this.ph / 2 / Math.tan(cam.fov * Math.PI / 360) }); }
    this.deep.update(wdt, t, { cam, water: W, sky: this.sky, bottom: (x, z) => bedAt(R.H, x, z), flow: R.env.streamAt(cam.position.x, cam.position.z), px: this.ph, on: this.pov.on && cam.position.y < W.height(cam.position.x, cam.position.z, t) + 1.4 });
    this.weather.dry = this.deep.under > 0.5; this.weather.update(wdt, t, { cam, water: W, sound: this.sound, height: this.ph });
    this.senses.bare = !!this.swimmer.phase; this.senses.update(wdt, { ev, on: play && (this.pov.on || C.mode === 'helm'), cam, sky: this.sky, env: R.env, sim, spray: this.spray, weather: this.weather, party: this.party, pov: this.pov, deep: this.deep, sound: this.sound, reduced: calm.matches }); this.stage.frame(dt);
    if (run) for (const e of ev) if (e.t === 'takeoff' && !(this.flown > t - 30 && this.flown <= t)) { this.flown = t; this.ui.toast('She is flying!'); }
    const up = R.env.rise; if (run && up) { const n = t > up.t0 + 1 ? 2 : t > up.t0 - 16 ? 1 : 0; if (n > (up.said || 0)) { up.said = n; this.ui.toast(n === 2 ? 'Burja! Sails down, hold on' : 'White line on the water to the north-east. Here it comes'); } }
    if (run && play) this.judge(dt, ev); const set = store.settings; if (run && play && set.ghost && !this.pilot && !R.done && !sim.wreck.lost && Math.abs(s.main + s.jib) < 0.3) { this.ghostT -= dt; if (this.ghostT <= 0) { this.ghostT = 0.2; this.ghost = sim.predict(9, 0.06, 0.75); } } else if (!set.ghost || R.done || this.pilot || sim.wreck.lost) this.ghost = null;
    { const sea = (x, z) => W.height(x, z, t), me = live ? s : null; for (const o of this.ships.update(t, wdt, cam, me, sea)) this.stage.event({ t: 'horn', v: o.L, d: o.dist, x: o.x, z: o.z }); for (const e of this.life.update(t, wdt, cam, me, sea, this.sky.sun)) this.stage.event({ ...e, d: this.life.far(e) }); }
    this.land.update(t, wdt, R.env, cam); this.town.nightOut = this.life.nightOut = this.mode === 'night'; this.town.update(t, wdt, cam); this.basin.update(t, W, cam, this.sky.sun); this.aids.update(wdt, t, { vectors: set.vectors && play, ghost: play ? this.ghost : null, hands: id => this.hands.hand(id) || this.company.hand?.(id), wind: s.aws || 0, far: !!this.sc.far, clean: !play || set.clean || this.pov.on, cam });
    this.sound.frame(dt, sim, { paused: this.paused || !live, helm: C.mode === 'helm' || C.mode === 'eyes', open: openness(s.x, s.z), sea: W.sea, rain: this.sky.t.rain || 0, mower: this.life.mower(), where: this.stage.where, surf: this.stage.near, night: !!this.sky.t.night, near: live ? this.stage.around(dt) : null });
    this.sound.sink(dt, this.pov.on ? this.deep.under : 0, this.swimmer.wet ? this.swimmer.vel.length() : 0, this.swimmer.breath, this.paused || !play);
    if (play) this.ui.frame(dt, { round: R, party: this.party, sos: this.sos, input: this.input, cam: C.mode, heading: ((s.h * 57.29578 + R.H.frame.rot) % 360 + 360) % 360, project: (x, y, z) => this.project(x, y, z), ghost: this.ghost, pilot: this.pilot, fps: 1000 / this.ft });
    this.touch.frame(dt); this.free.frame(dt);
    if (this.idle(cam)) { this.cpu = performance.now() - now; return; }
    const r = this.r; r.info.reset(); { const f = this.night?.focus, c = show?.sun; c ? this.sky.follow(...c) : f ? this.sky.follow(f.x, f.z, 26) : this.sky.follow(s.x, s.z, C.mode === 'above' ? 60 : C.mode === 'eyes' ? 26 : 45); } if (wdt) W.step(sim, dt, R.env); W.frame(t, R.env); this.scene.updateMatrixWorld(); this.halve(cam); r.setRenderTarget(this.post.main); r.render(this.scene, cam); /* which clears it, after the shadows */ this.post.finish(this.sky.t.exp, 1, this.senses.on ? this.senses : null); this.cpu = performance.now() - now;
  }
  // Is the picture that is up still good? It is while the game is paused and the camera has come to rest, and nobody sees it while a page covers it
  idle(cam) {
    if (document.documentElement.dataset.scene === 'hidden') { this.quiet = 0; return true; } if (!this.paused) { this.quiet = 0; return false; }
    const v = this.shot ||= new Float64Array(32), a = cam.matrixWorld.elements, b = cam.projectionMatrix.elements; let d = 0; for (let i = 0; i < 16; i++) { d = Math.max(d, Math.abs(a[i] - v[i]), Math.abs(b[i] - v[i + 16])); v[i] = a[i]; v[i + 16] = b[i]; }
    this.quiet = d > 1e-4 ? 0 : this.quiet + 1; return this.quiet > REST;
  }
  // what the camera must stay above: the ground, and the decks of the boats next door
  under(x, z) { const H = this.round.H; let y = ground(...H.frame.world(x, z)); for (const b of H.boats) { const dx = x - b.x, dz = z - b.z, S = Math.sin(b.h), C = Math.cos(b.h); if (Math.abs(dx * S - dz * C) < b.loa / 2 + 0.6 && Math.abs(dx * C + dz * S) < b.beam / 2 + 0.6) y = Math.max(y, 1.1 + b.loa * 0.09); } return y; }
  // Mirror and shadows take turns, one per frame, unless the view swings quickly or something just changed
  halve(cam) { const steady = DEV.phone && this.fresh <= 0, c = this.was || (this.was = { q: new THREE.Quaternion(), p: new THREE.Vector3(), n: 0 }), swing = 1 - Math.abs(c.q.dot(cam.quaternion)) > 1e-5 || c.p.distanceToSquared(cam.position) > 0.04, all = this.fresh > 0 || this.pw !== c.w || this.ph !== c.h || this.mode !== c.m || this.cams.mode !== c.v, r = this.r; c.q.copy(cam.quaternion); c.p.copy(cam.position); c.w = this.pw; c.h = this.ph; c.m = this.mode; c.v = this.cams.mode; c.n++;
    this.water.reflect(cam, this.pw, this.ph, !(all || swing && !steady || c.n & 1)); // a phone never draws both in one frame: the mirror remembers where it was taken from
    r.shadowMap.needsUpdate = all || !(c.n & 1); }
  project(x, y, z) { const v = (this._v ||= new THREE.Vector3()); if (typeof x === 'object') v.set(x.x ?? x[0], x.y ?? x[1], x.z ?? x[2]); else v.set(x, y, z); v.applyMatrix4(this.cams.cam.matrixWorldInverse); const behind = v.z > 0; v.applyMatrix4(this.cams.cam.projectionMatrix); return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, behind }; }
  judge(dt, ev) {
    const R = this.round, line = this.coach.called(this.coach.step(dt, ev)); if (line && !this.ended) { this.ui.say(line); this.company.talk(line.by); this.stage.say(line); if (line.fun) this.party.laugh(3); } { const q = !this.ended && this.sos.speak(dt); if (q) { this.coach.called(q); this.coach.wait = Math.max(this.coach.wait, 3.6); this.ui.say(q); this.company.talk(q.by); this.stage.say(q); } } if (!R.done || this.ended) return; this.doneT += dt; if (this.doneT < 1.6) return; this.ended = true; const score = R.score(), id = this.sc.id, old = store.best[id], fair = !this.pilot && !this.custom; let record = false;
    if (fair && (!old || score.stars > old.stars || score.stars === old.stars && score.time < old.time)) { store.best[id] = { stars: score.stars, time: Math.round(score.time * 10) / 10 }; store.save(); record = !!old; } this.sound.finish(score.stars); const say = this.coach.called(R.lost ? { who: R.lost.say[0], text: R.lost.say[1], tone: 'bad', keep: true } : this.coach.end(score)); if (say) this.ui.say(say); this.input.enabled = false; this.ui.done({ score, best: store.best[id], old, record, round: R, demo: !!this.pilot, say, custom: this.custom });
  }
}

const game = new Game(); game.Pilot = Pilot; window.DS = game;
if (!window.dsStopped) game.boot().catch(e => { console.error(e); const s = $('loading-step'); if (s) s.textContent = 'Could not start: ' + String(e?.message || e).replace(/\.$/, '') + '. The game needs WebGL 2; try another browser or reload.'; });
