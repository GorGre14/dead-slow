// The brands on board: Havana Club with cola, and Laško. Real sizes, in metres; the labels are painted here, no pictures are loaded.
//
//   DRINKS[kind](G)     builds 'rum', 'havana', 'beer', 'can', 'cup' (plastic, with whatever is left) or 'olives' (a jar and a spoon) into the group G and returns { top, r, grip } for held() in party-fx.js. +y is up, the front of a label looks to -z
//   bottleOf(kind)      'rum', 'cola' or 'beer' to stand about
//   G.userData.level(v) how full the glass of Havana and cola is, 0 .. 1
//   coolbox(k)          a black foam box full of ice, k = 0 .. 2 for what sticks out of it;  cushion(), cloth(deck, x, y)   for the captain's afternoon on the foredeck
//   pourStream()        what runs from a bottle:  set(from, to) in world coordinates, or set(null)
import * as THREE from 'three';
import { Builder, std, canvasTex } from './kit.js';

const V2 = p => new THREE.Vector2(...p), lathe = (pts, mat, n = 28) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(V2), n), mat); m.castShadow = false; return m; };
const band = (r0, r1, y0, y1, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 32, 1, true), mat); m.position.y = (y0 + y1) / 2; m.castShadow = false; return m; };
const text = (x, s, u, v, font, c, w) => { x.font = font; x.fillStyle = c; x.fillText(s, u, v, w); };

// The goldhorn, Zlatorog: head and neck with two long ridged horns sweeping back. (0, 0) between the horns, about s high
function goldhorn(x, u, v, s, c) {
  x.save(); x.translate(u, v); x.scale(s / 100, s / 100); x.fillStyle = x.strokeStyle = c; x.lineCap = 'round';
  for (const [dx, k] of [[0, 1], [11, 0.92]]) { x.beginPath(); x.moveTo(-12 + dx, 2); x.bezierCurveTo(-14 + dx, -46 * k, 22 + dx, -66 * k, 56 + dx, -34 * k); x.bezierCurveTo(26 + dx, -48 * k, 4 + dx, -32 * k, 0 + dx, 2); x.closePath(); x.fill(); }
  x.beginPath(); x.moveTo(-14, 0); x.bezierCurveTo(-30, 6, -46, 26, -52, 38); x.bezierCurveTo(-50, 47, -38, 48, -30, 44); x.lineTo(-22, 41); x.bezierCurveTo(-22, 58, -30, 78, -40, 96); x.lineTo(38, 96); x.bezierCurveTo(34, 62, 26, 24, 10, 2); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-34, 47); x.lineTo(-31, 64); x.lineTo(-24, 46); x.fill(); x.beginPath(); x.ellipse(20, 10, 13, 5, 0.35, 0, 7); x.fill(); x.restore();
}
// La Giraldilla, the weather vane of Havana: a woman with a staff
function giraldilla(x, u, v, s, c) {
  x.save(); x.translate(u, v); x.scale(s / 100, s / 100); x.fillStyle = x.strokeStyle = c; x.beginPath(); x.arc(0, -36, 7, 0, 7); x.fill(); x.beginPath(); x.moveTo(-8, -28); x.lineTo(8, -28); x.lineTo(7, -8); x.lineTo(19, 40); x.lineTo(-17, 40); x.lineTo(-7, -8); x.closePath(); x.fill();
  x.lineWidth = 4; x.beginPath(); x.moveTo(26, -48); x.lineTo(22, 42); x.moveTo(17, -36); x.lineTo(35, -35); x.moveTo(7, -25); x.lineTo(24, -10); x.moveTo(-7, -25); x.lineTo(-20, -8); x.lineTo(-8, 0); x.stroke(); x.beginPath(); x.moveTo(-9, -43); x.lineTo(-5, -50); x.lineTo(0, -45); x.lineTo(5, -50); x.lineTo(9, -43); x.fill(); x.restore();
}
const peaks = (x, w, y, h, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, y); for (const [a, b] of [[0.0, 0.3], [0.08, 0.55], [0.14, 0.35], [0.25, 0.75], [0.31, 0.6], [0.4, 0.95], [0.46, 0.7], [0.5, 1], [0.57, 0.62], [0.66, 0.85], [0.74, 0.45], [0.83, 0.7], [0.92, 0.35], [1, 0.3]]) x.lineTo(a * w, y - b * h); x.lineTo(w, y); x.closePath(); x.fill(); };

const GREEN = '#0b6a37', DEEP = '#064524', GOLD = '#d9ae4e', CREAM = '#f7f3e6', RED = '#c8102e';
function lasko(w, h, can) { // green all round, the goldhorn over the Alps, the name across the front
  return canvasTex(w, h, x => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, can ? '#0f5232' : GREEN); g.addColorStop(1, can ? '#04331b' : DEEP); x.fillStyle = g; x.fillRect(0, 0, w, h); x.textAlign = 'center'; peaks(x, w, h * 0.5, h * 0.2, '#2b8a55'); x.fillStyle = GREEN; x.fillRect(0, h * 0.5, w, h * 0.06); for (const y of [0.03, 0.94]) { x.fillStyle = GOLD; x.fillRect(0, h * y, w, h * 0.018); x.fillStyle = CREAM; x.fillRect(0, h * (y + 0.026), w, h * 0.006); }
    if (can) { // the can: dark green, the gold emblem, the name in white script, a red and a white band at the foot
      x.fillStyle = '#0c4429'; x.fillRect(0, h * 0.5, w, h * 0.06); x.fillStyle = CREAM; x.fillRect(0, h * 0.885, w, h * 0.022); x.fillStyle = RED; x.fillRect(0, h * 0.907, w, h * 0.05); x.fillStyle = CREAM; x.fillRect(0, h * 0.957, w, h * 0.012);
      for (const u of [0, w / 2, w]) { const k = Math.min(h / 512, w / 1100); goldhorn(x, u, h * 0.24, 128 * k, GOLD); x.save(); x.translate(u, h * 0.58); x.rotate(-0.1); x.lineWidth = 10 * k; x.lineJoin = 'round'; x.strokeStyle = '#04331b'; x.font = `italic 700 ${150 * k}px "Brush Script MT", "Segoe Script", "Snell Roundhand", Georgia, serif`; x.strokeText('Laško', 0, 0, 430 * k); x.fillStyle = CREAM; x.fillText('Laško', 0, 0, 430 * k); x.restore(); text(x, 'ZLATOROG', u, h * 0.725, `700 ${50 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`, GOLD, 360 * k); text(x, 'PIVO · OD 1825', u, h * 0.81, `600 ${30 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`, CREAM); }
      for (const u of [0.25, 0.75]) text(x, '0,5 l   4,9 % vol', u * w, h * 0.81, `600 ${h * 0.045}px "Barlow Condensed", "Arial Narrow", sans-serif`, CREAM); return;
    }
    for (const c of [0.5, 0]) for (const o of c ? [0] : [0, 1]) { const u = (c + o) * w, k = Math.min(h / 512, w / 1100); goldhorn(x, u - 4 * k, h * 0.45 - 113 * k * (h > w / 2 ? 1.25 : 1), 118 * k * (h > w / 2 ? 1.25 : 1), GOLD); x.fillStyle = CREAM; x.fillRect(u - 206 * k, h * 0.475, 412 * k, h * 0.205); x.strokeStyle = GOLD; x.lineWidth = 6 * k; x.strokeRect(u - 206 * k, h * 0.475, 412 * k, h * 0.205); text(x, 'LAŠKO', u, h * 0.652, `800 ${112 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`, GREEN, 370 * k); text(x, 'ZLATOROG', u, h * 0.785, `700 ${52 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`, GOLD, 360 * k); text(x, 'PIVO · OD 1825', u, h * 0.87, `600 ${30 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`, CREAM); }
    for (const u of [0.25, 0.75]) text(x, '0,5 l', u * w, h * 0.87, `600 ${h * 0.05}px "Barlow Condensed", "Arial Narrow", sans-serif`, CREAM);
  });
}
const havana = () => canvasTex(1024, 420, (x, w, h) => { // paper with a red edge, the red seal between the two words
  x.fillStyle = CREAM; x.fillRect(0, 0, w, h); x.fillStyle = RED; x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14); x.fillStyle = GOLD; x.fillRect(0, 18, w, 4); x.fillRect(0, h - 22, w, 4); x.textAlign = 'center'; const u = w / 2, f = 'Georgia, "Times New Roman", serif';
  text(x, 'EL RON DE CUBA', u, 62, `700 30px ${f}`, '#3a2414'); x.fillStyle = RED; x.beginPath(); x.arc(u, 160, 62, 0, 7); x.fill(); x.strokeStyle = GOLD; x.lineWidth = 4; x.beginPath(); x.arc(u, 160, 55, 0, 7); x.stroke(); giraldilla(x, u - 2, 163, 84, CREAM);
  text(x, 'Havana', u - 126, 178, `italic 700 50px ${f}`, '#1d1410', 122); text(x, 'Club', u + 118, 178, `italic 700 50px ${f}`, '#1d1410', 110); text(x, 'AÑEJO 3 AÑOS', u, 298, `700 46px ${f}`, RED, 340); text(x, 'FUNDADA EN 1878 · LA HABANA', u, 350, `600 22px ${f}`, '#3a2414', 330); for (const q of [0.24, 0.76]) text(x, 'HECHO EN CUBA', q * w, 210, `600 19px ${f}`, '#3a2414', 110);
});
const cola = () => canvasTex(512, 160, (x, w, h) => { x.fillStyle = '#d3121f'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; for (const u of [0.25, 0.75]) text(x, 'Cola', u * w, h * 0.72, 'italic 700 104px Georgia, serif', '#fff'); x.fillStyle = '#fff'; x.fillRect(0, h * 0.86, w, 5); });

let MAT = null; const mats = () => MAT ||= {
  clear: std({ color: '#eef6f8', roughness: 0.05, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), rum: std({ color: '#ecd487', roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), brown: std({ color: '#4a2408', roughness: 0.08, transparent: true, opacity: 0.9, side: THREE.DoubleSide, envMapIntensity: 1.5 }),
  mix: std({ color: '#2e0f04', emissive: '#160602', roughness: 0.35, side: THREE.DoubleSide, envMapIntensity: 0.35 }), thin: std({ color: '#cfe0e4', roughness: 0.06, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.8 }), dark: std({ color: '#1b0a05', roughness: 0.12, envMapIntensity: 1.3 }), ice: std({ color: '#f4fbff', roughness: 0.08, transparent: true, opacity: 0.5, envMapIntensity: 1.8 }), alu: std({ color: '#c9ccd0', roughness: 0.28, metalness: 0.9 }),
  plastic: std({ color: '#f6f8f8', roughness: 0.3, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }), olives: std({ map: canvasTex(512, 116, (x, w, h) => { x.fillStyle = '#20301a'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; text(x, 'OLIVE', w / 2, h * 0.68, '800 62px "Barlow Condensed", "Arial Narrow", sans-serif', '#f3ecd0'); }), roughness: 0.6 }),
  lasko: std({ map: lasko(1024, 448), roughness: 0.55 }), canTex: std({ map: lasko(1024, 720, true), roughness: 0.3, metalness: 0.35 }), havana: std({ map: havana(), roughness: 0.7 }), cola: std({ map: cola(), roughness: 0.4 }),
};

function rum(G, open = true) { // 0.7 l, 30 cm, straight shoulders and a long neck
  const M = mats(); G.add(lathe([[0.001, -0.1], [0.0355, -0.099], [0.037, -0.094], [0.037, 0.075], [0.033, 0.092], [0.019, 0.108], [0.0145, 0.122], [0.0135, 0.188], [0.0155, 0.19], [0.0155, 0.202]], M.clear), lathe([[0.001, -0.095], [0.0345, -0.093], [0.0345, 0.04], [0.0005, 0.0405]], M.rum), band(0.0374, 0.0374, -0.082, 0.014, M.havana)); const B = new Builder(); B.bar('matte', RED, [0, 0.126, 0], [0, 0.138, 0], 0.0152, 0.015, 18); if (!open) B.bar('gloss', '#f3efe4', [0, 0.178, 0], [0, 0.206, 0], 0.0162, 0.0162, 18); G.add(B.mesh()); return { top: 0.202, r: 0.013, grip: { how: 'round', r: 0.0145, y: 0.155 } };
}
function beer(G, open = true) { // the half litre in brown glass, 26.5 cm
  const M = mats(); G.add(lathe([[0.001, -0.105], [0.031, -0.104], [0.033, -0.099], [0.033, 0.03], [0.0305, 0.05], [0.0195, 0.082], [0.0148, 0.105], [0.0128, 0.146], [0.0145, 0.148], [0.0145, 0.157], [0.0125, 0.16]], M.brown), band(0.0334, 0.0334, -0.078, 0.013, M.lasko)); const B = new Builder(); B.bar('matte', GREEN, [0, 0.092, 0], [0, 0.118, 0], 0.0176, 0.0146, 18); B.bar('matte', GOLD, [0, 0.0895, 0], [0, 0.0925, 0], 0.0183, 0.0177, 18); if (!open) B.bar('gloss', GOLD, [0, 0.152, 0], [0, 0.162, 0], 0.0158, 0.0145, 18); G.add(B.mesh()); return { top: 0.16, r: 0.0125, grip: { how: 'round', r: 0.0335, y: -0.02 } };
}
function can(G) { // half a litre, 66 by 168 mm
  const M = mats(), B = new Builder(); G.add(band(0.033, 0.033, -0.076, 0.071, M.canTex), lathe([[0.001, -0.08], [0.023, -0.081], [0.0255, -0.084], [0.028, -0.082], [0.033, -0.076]], M.alu), lathe([[0.033, 0.071], [0.0275, 0.082], [0.0272, 0.084], [0.0258, 0.084], [0.025, 0.08], [0.001, 0.08]], M.alu)); B.disc('matte', '#15100c', [0, 0.0802, -0.013], [0, 0.0805, -0.013], 0.0085, 14); B.box('steel', '#b9bdc2', 0, 0.0818, 0.006, 0.013, 0.0012, 0.022); G.add(B.mesh()); return { top: 0.084, r: 0.026, grip: { how: 'round', r: 0.0335, y: -0.034 } };
}
function mixed(G) { // a tall glass, ice up to the rim, a wedge of lime and a straw
  const M = mats(), y0 = -0.064, y1 = 0.052, R = y => 0.0275 + 0.0045 * (y + 0.07) / 0.14, body = new THREE.Group(); body.add(lathe([[0.001, 0], [R(y0) - 0.002, 0.0005], [R(y1) - 0.002, y1 - y0], [0.0005, y1 - y0 + 0.0004]], M.mix)); body.position.y = y0; G.add(body); const ice = [[0.009, 0.05, 0.008, 0.4], [-0.011, 0.052, 0.004, 1.1], [0.001, 0.048, -0.012, 2.0]].map(([x, y, z, a]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.017, 0.016, 0.017), M.ice); m.position.set(x, y, z); m.rotation.set(a, a * 1.7, a * 0.6); m.castShadow = false; G.add(m); return [m, y - y1]; });
  const B = new Builder(); B.bar('gloss', '#141414', [0.008, -0.03, 0.008], [0.017, 0.125, 0.016], 0.0028, 0.0028, 8); const Y = 0.074, X = -0.031; B.disc('matte', '#3f8f2a', [X, Y, -0.0022], [X, Y, 0.0022], 0.0195, 20); for (const s of [-1, 1]) { B.disc('matte', '#e9f3c4', [X, Y, s * 0.0022], [X, Y, s * 0.0026], 0.0172, 20); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * Math.PI; B.disc('gloss', '#a9d15a', [X + Math.cos(a) * 0.0102, Y + Math.sin(a) * 0.0102, s * 0.0026], [X + Math.cos(a) * 0.0102, Y + Math.sin(a) * 0.0102, s * 0.0029], 0.0043, 8); } } G.add(B.mesh(), lathe([[0.001, -0.07], [0.0275, -0.0695], [0.032, 0.07], [0.0308, 0.0705], [0.0264, -0.06], [0.001, -0.0605]], M.thin));
  G.userData.level = v => { v = Math.min(1, Math.max(0.02, v)); body.scale.y = v; for (const [m, d] of ice) m.position.y = Math.max(y0 + 0.012, y0 + (y1 - y0) * v + d + (1 - v) * 0.006); }; return { top: 0.07, r: 0.032, grip: { how: 'round', r: 0.0298, y: -0.03 } };
}
function cup(G) { // the usual plastic cup
  const M = mats(), B = new Builder(); G.add(lathe([[0.001, -0.052], [0.0245, -0.051], [0.0355, 0.05], [0.0368, 0.052], [0.0355, 0.054], [0.0345, 0.05], [0.0235, -0.049]], M.plastic), lathe([[0.001, -0.048], [0.0238, -0.047], [0.0312, 0.02], [0.0005, 0.0204]], M.mix)); return { top: 0.054, r: 0.035, grip: { how: 'round', r: 0.0292, y: -0.014 } };
}
function olives(G) { // the big jar, half eaten
  const M = mats(), B = new Builder(); let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, r = 0.026 * Math.sqrt(rnd()), y = -0.056 + rnd() * 0.082, u = [Math.cos(a) * r, y, Math.sin(a) * r], v = rnd() * 6.283; B.cap('gloss', ['#6f7a24', '#7f8a2c', '#5d6a1f'][i % 3], u, [u[0] + 0.007 * Math.cos(v), y + 0.003, u[2] + 0.007 * Math.sin(v)], 0.0075, 8); }
  B.bar('steel', '#cfd3d6', [0.006, 0.01, 0.004], [0.03, 0.125, 0.016], 0.0022, 0.0028, 8); G.add(B.mesh(), lathe([[0.001, -0.068], [0.034, -0.067], [0.0375, -0.06], [0.0375, 0.036], [0.031, 0.05], [0.031, 0.066], [0.0325, 0.068], [0.0305, 0.069]], M.clear), band(0.0379, 0.0379, -0.04, 0.012, M.olives)); return { top: 0.068, r: 0.031, grip: { how: 'round', r: 0.0382, y: -0.03 } };
}
// ---- the picnic: foam boxes from the market, packed with ice
export function coolbox(k = 0) {
  const G = new THREE.Group(), B = new Builder(), C = '#1d1e20', W = 0.35, H = 0.36, t = 0.032, e = (W - t) / 2; B.box('matte', C, 0, 0.02, 0, W, 0.04, W); for (const s of [-1, 1]) { B.box('matte', C, s * e, H / 2, 0, t, H, W); B.box('matte', C, 0, H / 2, s * e, W - 2 * t, H, t); }
  let q = 11 + k * 97; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, n = 130, ice = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.022, 0.026), std({ color: '#eef7fb', roughness: 0.16, envMapIntensity: 1.3 }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set((rnd() - 0.5) * 0.27, H - 0.075 + rnd() * 0.03, (rnd() - 0.5) * 0.27); o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); o.updateMatrix(); ice.setMatrixAt(i, o.matrix); } B.box('matte', '#dfeaf0', 0, H - 0.1, 0, W - 2 * t, 0.05, W - 2 * t); ice.receiveShadow = true; G.add(B.mesh(), ice);
  const S = [['beer', 'beer', 'cola', 'beer', 'can', 'can'], ['can', 'can', 'can', 'beer', 'can', 'cola'], ['cola', 'rum', 'beer', 'can', 'cola', 'beer']][k % 3]; S.forEach((kind, i) => { const b = kind === 'can' ? new THREE.Group() : bottleOf(kind); if (kind === 'can') can(b); const x = (i % 3 - 1) * 0.088 + (rnd() - 0.5) * 0.02, z = (i < 3 ? -1 : 1) * 0.066 + (rnd() - 0.5) * 0.02; b.position.set(x, H - (kind === 'can' ? 0.05 : 0.09), z); b.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); G.add(b); }); return G;
}
export function cushion() { const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = v => Math.sign(v) * Math.pow(Math.abs(v), 0.55); p.setXYZ(i, f(x) * 0.26, y * 0.085 * (1 - 0.35 * Math.max(Math.abs(x), Math.abs(z))), f(z) * 0.2); } g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ color: '#1fa9a0', roughness: 0.92 })); m.castShadow = m.receiveShadow = true; return m; }
export function cloth(deck, x, y) { // a big blue sheet thrown on the deck; follows it, with folds
  const n = 34, g = new THREE.PlaneGeometry(1, 1, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), X = x + v * 1.7 + 0.05 * Math.sin(u * 7), e = Math.max(0.08, deck.edge(X) - 0.06), Y = Math.min(e, Math.max(-e, y + u * 0.95 + 0.06 * Math.sin(v * 6 + 1))); p.setXYZ(i, Y, deck.surf(X, Y) + 0.012 + 0.011 * (1 + Math.sin(u * 21 + 3.5 * Math.sin(v * 5))) * (0.5 + 0.5 * Math.sin(v * 9 + u * 4)), -X); } g.computeVertexNormals(); const m = new THREE.Mesh(g, std({ color: '#0f62c4', roughness: 0.9, side: THREE.DoubleSide })); m.receiveShadow = true; return m;
}
export const DRINKS = { rum, havana: mixed, beer, can, cup, olives };
export function bottleOf(kind) {
  const G = new THREE.Group(); if (kind === 'rum') rum(G, false); else if (kind === 'beer') beer(G, false); else { const M = mats(), B = new Builder(); G.add(lathe([[0.001, -0.12], [0.034, -0.118], [0.04, -0.105], [0.04, 0.02], [0.037, 0.034], [0.041, 0.05], [0.034, 0.105], [0.015, 0.15], [0.0135, 0.165]], M.dark), band(0.0406, 0.0406, -0.05, 0.012, M.cola)); B.bar('gloss', '#d3121f', [0, 0.163, 0], [0, 0.182, 0], 0.0152, 0.0152, 16); G.add(B.mesh()); } return G;
}
export function pourStream() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.002, 1, 8, 1, true), mats().rum), Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(); m.visible = false; m.castShadow = false; m.set = (a, b) => { m.visible = !!a; if (!a) return; d.copy(a).sub(b); m.scale.set(1, d.length(), 1); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize()); }; return m;
}
