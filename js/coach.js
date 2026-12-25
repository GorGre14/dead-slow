// What is said on board. Toni watches the real numbers and speaks up when something matters; when nothing does, there is time for the view and for each other.
// Order: danger, then what to do next, then praise, then the sights, then the joke. One line at a time, with air between them, and never the same line twice in a visit.
import { BANTER, BLUE } from './banter.js'; import { CREW } from './cast.js';
const POSTS = ['iris', 'vida', 'fair', 'dark'], T = 'Toni', KN = 1.94384;
export const LINES = {
  intro: {
    first: 'Fenders out on port. We come in like we have all day.', finger: 'Second slot on the left. The breeze will push the bow down, so aim a little high.', backout: 'Lines off, then straight astern with some conviction.', blownoff: 'The wind wants us off that pier. Bow line first, and quickly.',
    gap: 'A boat length and a half. We have fitted into less.', sternto: 'Stern to the quay, half of Piran watching. No pressure.', anchor: 'The hook goes down well out. Drop it early, not late.', raft: 'They are having dinner over there. Let us not join them through the hull.',
    ferry: 'Point her into the stream and let the water do the work.', pinned: 'Wind on the beam, boats at both ends. The spring line is our friend.', lunch: 'Sand is what we want under the anchor. Then lunch.', buoy: 'No engine today. The wind is the brake.', dead: 'The outboard has stopped talking to me. We sail her in.',
    daysail: 'Nice breeze, nothing in the diary. Lines off when you are ready.', cans: 'Three marks, one lap. Do not hit any of them.', coasthop: 'Next stop Piran. The burja is behind us and so is my reputation.', bora: 'Cold wind, short gusts. If it looks wrong, we go round again.', open: 'Where to, skipper? The whole coast is open.', free: 'You point, we do the rest. Somebody pass the wine.',
    lads: 'Look at us. Five handsome men and one empty guest list.',
    any: 'Everybody ready? Then we go.',
  },
  end: {
    three: [[T, 'That is how you do it. Nobody on the quay even looked up.'], [T, 'Soft as a pillow. I will tell people I was steering.'], ['iris', 'Clean. The lines were on before Toni finished his sentence.'], [T, 'Not a sound. I am almost disappointed.']],
    two: [[T, 'She is where she should be. The rest is polish.'], [T, 'Good enough for the logbook. Not for the harbour bar.'], ['vida', 'We are here, and we are dry. I call that a win.']],
    bill: [[T, 'She floats. The bill can wait until tomorrow.'], [T, 'A little paint. I know a man. He knows us too.'], ['fair', 'That noise was expensive.']],
    bad: [[T, 'We do not speak about this one.'], ['dark', 'I have seen worse. Same boat, same skipper.']], demo: [[T, 'You see? Slow is quick. Your turn.']],
  },
  // danger: may be said again after a while
  fast: ['Too much way on. Neutral, now.', 'Slower. We are docking, not boarding.', 'Take the speed off her, a burst astern.', 'She carries her way. Out of gear earlier.'], fastNear: ['Astern! Good and firm.', 'Full astern, we are too hot!'], close: ['Watch the side, we are getting close.', 'Mind the hull. There is something solid right there.'],
  hull: ['That was the hull. Fenders do not help up there.', 'Ouch. That one goes on the list.', 'That was us. Everybody all right?', 'I felt that one in my wallet.'], bump: ['The fender took it. Gently now.', 'That is what fenders are for. Once.'], shoal: ['Depth is going. Turn back to deeper water.', 'Getting thin under the keel. Out, please.'], aground: ['We are touching bottom. Slow astern, the way we came in.'],
  part: ['Line gone! Hands clear.', 'She snapped it. Less throttle on a tight line.'], missed: ['Missed the cleat. Bring her closer and we try again.', 'Short by a metre. Again.'], irons: ['She is stuck head to wind. Back the jib and wait for the bow to fall off.', 'No way on, no steering. Let the bow fall off first.'], heel: ['She is lying on her ear. Ease the main.', 'Too much sail in this gust. Sheets out a little.'],
  gust: ['Gust coming, see the dark patch on the water.', 'Here comes a gust. Give it room.', 'Hold on to your hats, gust from the windward side.'], lee: ['We are drifting down on them. Use the engine, do not wait.'],
  // help
  short: ['She has stopped short. A touch ahead, then neutral.', 'A little more. Click ahead, click out.'], reach: { bow: ['We can reach the cleat. Bow line.', 'Bow line will reach now.'], stern: ['We can reach. Stern line.', 'Stern line is close enough now.'], mid: ['Midship line would hold her nicely.'], bspring: ['Bow spring will reach.'], sspring: ['Stern spring will reach.'], sternP: ['Port stern line, now.'], sternS: ['Starboard stern line, now.'], lazy: ['The lazy line is right there. Pick it up.'], buoy: ['Buoy in reach! Hook it.'] },
  firstOn: ['She is on. Now the other end.', 'One on. She cannot run away any more.', 'Good throw. Next one.'], allOn: ['All fast. Take up the slack and we are done.', 'Lines are on. Nice and snug now.'], gearOff: ['Lines are on. Neutral, please.'], still: ['Good speed. Hold that.', 'Lovely. Just like that.', 'Easy does it. She is listening.'], slew: ['Midships, before she swings too far.'], stern: ['Look behind you now and then. I do.', 'Going astern she wants a moment before she steers.'], walk: ['The engine sits on port, so she pulls to one side astern. Do not fight it, plan for it.'],
  sailUp: ['Main is up. Now the jib.', 'Sails are drawing. Engine off, please, I want to hear this.', 'There. That silence is what I pay the mooring for.'], sailOn: ['Now she is a sailing boat.'], tack: ['Ready about? Helm over, and mind your heads.', 'Through the wind she goes.'], gybe: ['Boom coming over! Heads down.'],
  hookDown: ['Anchor on the bottom. Back away slowly and let the chain run.', 'She is down. Now give her chain, plenty of it.'], hookRun: ['More chain. It is not the weight, it is the length.'], hookSet: ['She holds. Take a bearing on the shore and see if it stays.'], hookUp: ['Anchor is up. Somebody wash the mud off, not over the rest of us.'],
  step: ['That is one more done.', 'Next one.', 'Tick. On we go.', 'Good. What is next on the list?'], mark: ['Round it with room to spare. Marks do not move over.'],
  // sights: [name, x, z, radius in metres, lines]
  sights: [
    ['punta', -6768, 531, 520, [[T, 'Punta light. Round it with respect, it is shallow off the rocks.'], ['vida', 'The church on the point is St Clement, right next to the light.']]], ['stgeorge', -6341, 615, 900, [['iris', 'St George up there. The tower is a small copy of the one in Venice.'], [T, 'From that bell tower they can count our fenders.']]],
    ['cliffs', -3000, -350, 900, [['vida', 'Those cliffs are eighty metres of sandstone and marl, laid down like a cake.'], ['dark', 'Do not go close. The cliff drops pieces when it feels like it.']]], ['moon', -3200, -640, 700, [['iris', 'Moon Bay. No road, no bar, no Toni stories. Perfect.'], ['fair', 'You can only get down there on foot or by boat.']]],
    ['izolalight', 471, -732, 450, [[T, 'Izola light. Tuna boats used to queue here.'], ['fair', 'Izola means island. It was one, until they filled in the gap.']]], ['maurus', 681, -569, 600, [['vida', 'St Maurus on the hill. You can find home by it from anywhere in the bay.']]],
    ['koper', 6262, -1474, 1100, [['dark', 'Koper was an island too. Nobody on this coast could sit still.'], ['iris', 'You can climb that tower in Koper. The view goes to the Alps.']]], ['cranes', 6900, -2500, 1300, [['fair', 'The port. Half the cars in the Alps came through here.'], [T, 'Big ships have right of way here. Mostly because they are big.']]],
  ],
  // talk when all is quiet, sailing or at anchor
  chat: [
    [['iris', 'Is it always this quiet out here?'], [T, 'Only when nobody asks me about the boat.']], [['fair', 'Who has the sun cream?'], ['vida', 'You are wearing it. All of it.']], [['vida', 'Swim stop?'], [T, 'When the anchor is down and I have looked at it twice.']], [['dark', 'I could steer for a while.'], [T, 'You could. You will not.']],
    [['iris', 'The wind comes round to the northwest in the afternoon, right?'], [T, 'Maestral. Like clockwork, if the clock had moods.']], [['fair', 'What is for lunch?'], ['dark', 'Whatever you brought.'], ['fair', 'Then we are fasting.']], [['vida', 'Look, a gull is following us.'], [T, 'He has seen me cook.']], [['iris', 'On a clear morning you can see the snow on the Alps from here.'], ['dark', 'And it is still too hot for a shirt.']],
  ],
  // the running joke is always on Toni: he named her, and he says it is about the fenders
  joke: [
    [[T, 'For the record, she is named after the fenders.'], ['iris', 'Nobody asked, Toni.']], [['dark', 'The harbour office asked how to spell the name again.'], [T, 'Two round blue fenders. It is descriptive.'], ['vida', 'It is a diary.']], [[T, 'I had a date last night.'], ['fair', 'With whom?'], [T, 'With the bilge pump.']],
    [['vida', 'So how did the dinner go, Toni?'], [T, 'She loved the boat.'], ['vida', 'And you?'], [T, 'She loved the boat.']], [['iris', 'Most people name a boat after a woman.'], [T, 'I needed one who stays.'], ['dark', 'Hence the fenders.']], [[T, 'A lady on the quay waved at me this morning.'], ['vida', 'She was waving you off her mooring line.']],
    [['fair', 'Why two fenders, Toni?'], [T, 'One would look sad.'], ['iris', 'One would look honest.']], [[T, 'Tonight I have a feeling.'], ['dark', 'That is the coffee.']], [['iris', 'Your profile says captain.'], [T, 'I am a captain.'], ['iris', 'It says it four times.']], [[T, 'I bought her flowers once. She was allergic.'], ['vida', 'To flowers?'], [T, 'She said to boats.']],
  ],
  relax: [[T, 'Look at that. Nobody is working. I must be a good captain.'], ['vida', 'If anyone needs me, please do not.'], ['dark', 'This is the part they never show in sailing school.'], ['iris', 'Five more minutes. Then five more.']],
};
LINES.chat.push(...BANTER.chat); LINES.joke.push(...BANTER.joke);
const said = new Set(), pick = L => { const f = L.filter(l => !said.has(typeof l === 'string' ? l : l[1])); return f.length ? f[Math.floor(Math.random() * f.length)] : null; };

export class Coach {
  constructor(round) { this.R = round; this.t = 0; this.wait = 0; this.queue = []; this.cool = {}; this.scan = 0; this.quiet = 0; this.calm = 0; this.n = 0; this.last = {}; this.flags = {}; this.ev = []; this.seen = new Set(); }
  // A line belongs to somebody of the crew by id (CREW in people.js), and only the captain is called by name on screen. ids = { post: id } of those on board (company.ids).
  // What somebody who stayed ashore would say comes from whoever has their post; a guest's line is left out. called() adds by, the post of whoever opens their mouth
  post(n) { const P = this.ids; if (n === T) return 'tony'; return P ? Object.keys(P).find(k => P[k] === n) || (P[n] && POSTS.includes(n) ? n : null) : CREW[n] ? n : null; }
  called(l) { if (l && !l.by) { l.by = this.post(l.who); if (CREW[l.who]) l.who = ''; } return l; }
  aboard(l) { return !CREW[l[0]] || this.mixed || !!this.post(l[0]); }
  pool(k) { return this.lads && BLUE[k].some(c => !said.has(c[0][1])) ? BLUE[k] : LINES[k].filter(c => c.every(l => this.aboard(l))); }
  intro() { const l = LINES.intro[this.R.sc.id] || LINES.intro.any; this.wait = 7; return { who: T, text: l, tone: 'calm' }; }
  end(score) { const E = LINES.end, L = this.R.sc.social ? BLUE.end : score.stars >= 3 ? E.three : score.stars === 0 || score.bill > 700 ? E.bad : score.bill > 60 ? E.bill : E.two, l = pick(L) || L[0]; said.add(l[1]); this.queue = []; return { who: l[0], text: l[1], tone: score.stars === 0 ? 'bad' : 'calm', keep: true }; }
  // one line of kind k, unless it was said lately; hot lines may repeat after a while
  say(k, L, o = {}) {
    if ((this.cool[k] || 0) > this.t) return null; let l = pick(L); if (!l && o.hot) l = L[Math.floor(Math.random() * L.length)]; if (!l) return null; const who = Array.isArray(l) ? l[0] : o.who || T, text = Array.isArray(l) ? l[1] : l; said.add(text); this.cool[k] = this.t + (o.cool ?? 25); this.wait = o.hot ? 4.5 : 6.5; this.quiet = 0; this.n++; return { who, text, tone: o.tone || 'calm' };
  }
  // somebody else (party.js) has something to say: next, unless there is danger
  cue(L) { if (this.cued && this.t - this.cueT < 2.5) return; L = L.filter(l => this.aboard(l)); if (!L.length) return; const l = pick(L) || L[Math.floor(Math.random() * L.length)]; said.add(l[1]); this.cued = l; this.cueT = this.t; }
  talk(kind, L) { const f = L.filter(c => !said.has(c[0][1])); if (!f.length) return null; const c = f[Math.floor(Math.random() * f.length)]; for (const l of c) said.add(l[1]); this.queue = c.slice(1); this.wait = 3.4; this.quiet = 0; this.cool[kind] = this.t + (kind === 'joke' ? 95 : 55); this.kind = kind; return { who: c[0][0], text: c[0][1], tone: 'calm' }; }

  step(dt, ev = []) {
    this.t += dt; this.wait -= dt; this.quiet += dt; for (const e of ev) this.ev.push(e); this.scan -= dt; if (this.scan > 0) return null; this.scan = 0.2; const q = this.look(); this.ev.length = 0; const hot = this.danger(q); if (hot) { this.queue = []; this.cued = null; return hot; }
    if (this.cued) { const l = this.cued; this.cued = null; this.queue = []; this.wait = Math.max(this.wait, 3.4); this.quiet = 0; return { who: l[0], text: l[1], tone: 'calm' }; }
    if (this.wait > 0) return null; if (this.queue.length) { if (q.busy) { this.queue = []; return null; } const l = this.queue.shift(); this.wait = this.queue.length ? 3.2 : 8; return { who: l[0], text: l[1], tone: 'calm', fun: !this.queue.length && (this.kind === 'joke' || this.kind === 'chat') }; }
    return this.help(q) || this.pastime(q);
  }
  // the state of things, in plain terms
  look() {
    const R = this.R, sim = R.sim, s = sim.s, g = R.goal.g, tg = g.type === 'course' ? R.goal.target : g, L = R.b.loa, q = { v: sim.sog * KN, u: s.u * KN, gear: s.gear, sails: Math.max(s.main, s.jib), lines: sim.lines.length, need: g.lines ? g.lines.length : 0, L };
    q.d = tg && tg.x != null ? Math.hypot(tg.x - s.x, tg.z - s.z) : 1e9; q.berth = g.type === 'berth'; q.near = sim.near.length > 0; q.sailing = q.sails > 0.5 && s.gear === 0; q.awa = Math.abs(s.awa) * 57.3;
    const N = this.ev.map(e => [e.t || e.type, e]); q.e = k => N.find(x => x[0] === k)?.[1]; q.hull = q.e('hull'); q.fender = q.e('fender'); if (q.hull || q.fender && q.fender.v > 0.15) this.bumpT = this.t;
    // how fast the gap to the nearest solid thing closes, sampled along the outline
    q.gap = 1e9; if (q.near && sim.outline) { for (let i = 0; i < sim.outline.length; i += 2) { const o = sim.outline[i], p = sim.toWorld(o[0], o[1]); for (const b of sim.near) { if (b.kind === 'raft' || !b.pts) continue; const dd = this.gapTo(p, b.pts); if (dd < q.gap) q.gap = dd; } } } const dg = this.gap0 < 900 && q.gap < 900 ? (this.gap0 - q.gap) / 0.2 : 0; this.gap0 = q.gap; this.close = (this.close || 0) * 0.6 + dg * 0.4; q.closing = this.close * KN;
    q.busy = q.near && !q.lines && q.v > 0.3 || !!R.crew.job || s.gear !== 0 && q.near; q.relaxed = !q.near && !R.crew.job && (q.sailing || sim.anchor?.set && s.gear === 0 || q.lines && s.gear === 0) && q.v < 9; this.calm = q.relaxed ? this.calm + 0.2 : 0; return q;
  }
  gapTo(p, P) { let m = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], x = b[0] - a[0], z = b[1] - a[1], l = x * x + z * z || 1, t = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / l)), d = Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - z * t); if (d < m) m = d; } return m; }

  danger(q) {
    if (this.R.sc.easy) return null;
    const R = this.R, sim = R.sim, s = sim.s, W = { hot: true, tone: 'warn' }; if (this.wait > 0 && this.lastHot > this.t - 4.5) return null; const go = l => { if (l) this.lastHot = this.t; return l; };
    if (q.hull && q.hull.v > 0.08) return go(this.say('hull', LINES.hull, { ...W, cool: 9 })); if (q.e('part')) return go(this.say('part', LINES.part, { ...W, cool: 6 })); if (q.e('aground')) return go(this.say('aground', LINES.aground, { ...W, cool: 20 }));
    if (sim.shoal || sim.depth != null && sim.depth < R.b.draft + 0.45 && q.v > 0.4 && !q.lines) return go(this.say('shoal', LINES.shoal, { ...W, cool: 25 }));
    const stop = q.closing > 0 ? (q.closing / KN) ** 2 / (2 * 0.16) : 0; if (q.gap < 40 && q.closing > 1.2 && q.gap < stop * 1.25 + 0.6) return go(this.say(q.gap < stop * 0.7 && s.gear >= 0 ? 'fastNear' : 'fast', q.gap < stop * 0.7 && s.gear >= 0 ? LINES.fastNear : LINES.fast, { ...W, cool: 11 }));
    if (q.berth && !q.sailing && q.d < q.L * 2.2 && q.v > 2.3) return go(this.say('fast', LINES.fast, { ...W, cool: 11 })); if (q.gap < 1.1 && q.closing > 0.25 && q.d > q.L * 0.8 && !q.lines) return go(this.say('close', LINES.close, { ...W, cool: 16 }));
    if (q.sailing && Math.abs(s.roll) > 0.44) return go(this.say('heel', LINES.heel, { ...W, cool: 35 })); if (q.sailing && q.awa < 30 && q.v < 0.6 && R.goal.g.type === 'course' && this.t > 20) { this.ironT = (this.ironT || 0) + 0.2; if (this.ironT > 4) return go(this.say('irons', LINES.irons, { ...W, tone: 'calm', cool: 40 })); } else this.ironT = 0; return null;
  }
  help(q) {
    if (this.R.sc.easy) return null; // free mode is not a lesson
    const R = this.R, sim = R.sim, s = sim.s, crew = R.crew, F = this.flags, g = R.goal.g, once = (k, L, o) => F[k] ? null : (l => { if (l) F[k] = 1; return l; })(this.say(k, L, o)); let l = null;
    if (q.e('missed') || F.miss) { F.miss = 0; if (l = this.say('missed', LINES.missed, { hot: true, cool: 8 })) return l; } if (q.fender && q.fender.v > 0.22 && (l = this.say('bump', LINES.bump, { cool: 30 }))) return l;
    if (q.e('anchorset') && (l = this.say('hookDown', LINES.hookDown, { cool: 30 }))) return l; if (q.e('anchorup') && (l = this.say('hookUp', LINES.hookUp))) return l; const a = sim.anchor; if (a && a.set && a.mode === 'free' && g.type === 'anchor' && a.scope < g.scope && s.gear <= 0 && (l = this.say('hookRun', LINES.hookRun, { cool: 60 }))) return l; if (a && a.set && a.mode !== 'free' && a.tension > R.b.mass * 0.3 && a.drag < 6 && (l = once('hookSet', LINES.hookSet))) return l;
    const w0 = R.env.mean, w = R.env.at ? 0 : 0, gu = s.aws && this.last.aws ? s.aws - this.last.aws : 0; this.last.aws = this.last.aws ? this.last.aws * 0.93 + s.aws * 0.07 : s.aws; if (w0 > 5.5 && gu > Math.max(1.6, w0 * 0.28) + w && !q.lines && (l = this.say('gust', LINES.gust, { cool: 45 }))) return l;
    const n = g.lines ? g.lines.filter(x => (Array.isArray(x) ? x : [x]).some(id => crew.line(id))).length : 0; if (g.lines) { if (n > (F.on || 0)) { F.on = n; if (l = n >= g.lines.length ? this.say('allOn', LINES.allOn) : this.say('firstOn', LINES.firstOn)) return l; } if (n && n >= g.lines.length && s.gear !== 0 && (l = this.say('gearOff', LINES.gearOff, { cool: 30 }))) return l;
      if (!crew.job && q.v < 1.7 && q.d < q.L) for (const x of g.lines) { const ids = Array.isArray(x) ? x : [x]; if (ids.some(id => crew.line(id))) continue; const id = ids.find(id => crew.cand[id]); if (id && LINES.reach[id] && (l = this.say('reach' + id, LINES.reach[id], { cool: 14 }))) return l; } }
    if (g.type === 'buoy' && crew.cand.buoy && !crew.job && q.v < 1.4 && (l = this.say('reachbuoy', LINES.reach.buoy, { hot: true, cool: 12 }))) return l;
    if (q.berth && q.d < q.L * 1.6 && q.d > q.L * 0.35 && q.v < 0.25 && s.gear === 0 && !q.lines && !q.sailing && (l = this.say('short', LINES.short, { cool: 30 }))) return l; const e = q.e('step'); if (e) { if (R.goal.target && (l = this.say('step', LINES.step, { cool: 20 }))) return l; }
    if (s.gear < 0 && q.u < -0.8 && (l = once('astern', R.b.outboard ? LINES.walk : LINES.stern))) return l; if (Math.abs(s.r) > 0.22 && q.near && !q.lines && Math.abs(s.rudder) > 0.45 && (l = this.say('slew', LINES.slew, { cool: 60 }))) return l; if (q.berth && q.d < q.L * 3.5 && q.d > q.L && q.v > 0.7 && q.v < 1.5 && q.closing < 1.4 && !q.sailing && (l = once('still', LINES.still))) return l;
    if (R.sc.far || R.sc.sail) { if (s.main > 0.95 && s.jib < 0.1 && !F.up && this.last.main < 0.95 && (F.up = 1) && (l = this.say('sailUp', LINES.sailUp.slice(0, 1)))) return l; if (s.main > 0.95 && s.jib > 0.95 && s.gear !== 0 && (l = once('drawing', LINES.sailUp.slice(1, 2)))) return l; if (q.sailing && q.v > 1.5 && this.t > 25 && (l = once('sailing', [...LINES.sailOn, LINES.sailUp[2]]))) return l;
      if (this.last.side && s.side !== this.last.side && q.sailing && q.v > 1.4) { this.last.side = s.side; if (l = q.awa < 80 ? this.say('tack', LINES.tack.slice(1), { cool: 80 }) : this.say('gybe', LINES.gybe, { cool: 80 })) return l; } this.last.side = s.side; } this.last.main = s.main; return null;
  }
  pastime(q) { // nothing is going on: what we pass, who says what, and now and then the joke
    if (q.busy || this.R.done) return null; const cruise = !q.near && this.R.sc.far; if (!q.relaxed && !cruise) return null; if (this.quiet < 9) return null; const w = this.R.H.frame.world(this.R.sim.s.x, this.R.sim.s.z);
    for (const [k, x, z, r, L] of LINES.sights) if (Math.hypot(w[0] - x, w[1] - z) < r) for (const [i, l] of L.entries()) if (!this.seen.has(k + i) && !said.has(l[1])) { if ((this.cool[k] || 0) > this.t) continue; this.seen.add(k + i); this.cool[k] = this.t + 90; return this.say('sight', [l], { cool: 20 }); }
    if (this.quiet < 17 || this.calm < 14 && !cruise) return null; if (q.relaxed && this.calm > 16 && !this.flags.rel) { this.flags.rel = 1; const l = this.say('relax', LINES.relax); if (l) return l; } if ((this.jokes || 0) * 5 <= this.n) { const l = (this.cool.joke || 0) > this.t ? null : this.talk('joke', this.pool('joke')); if (l) { this.jokes = (this.jokes || 0) + 1; return l; } } return (this.cool.chat || 0) > this.t ? null : this.talk('chat', this.pool('chat'));
  }
}
