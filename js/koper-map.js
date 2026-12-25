// The streets of Koper as numbers: roads, palms, trees, car parks, parasols. World metres, no graphics here.
// Read off the satellite map by hand, to within a few metres.
import { ground, houses, inside, mainland } from './geo.js';

// centre lines and widths of the roads you see from the water
export const ROADS = [
  { w: 7, pts: [[5847, -1563], [5829, -1540], [5829, -1503], [5846, -1481], [5868, -1458], [5880, -1430], [5884, -1396], [5885, -1354], [5903, -1315], [5936, -1281], [5990, -1228], [6040, -1178], [6086, -1132]] }, // Ukmarjev trg, Pristaniška, on past the market
  { w: 8, pts: [[5847, -1563], [5862, -1582], [5900, -1594], [5946, -1606], [6029, -1628], [6105, -1652], [6219, -1660], [6311, -1657], [6394, -1626]] }, // Kopališko nabrežje under the old town
  { w: 9, pts: [[6030, -1182], [5978, -1130], [5925, -1080], [5848, -1000], [5760, -905]] }, // Piranska
];
let H = null; const D = Math.PI / 180;
const free = (x, z, m = 2) => { H ||= houses().filter(h => h[0] > 5480 && h[0] < 6460 && h[1] > -1720 && h[1] < -840); return !H.some(h => { const c = Math.cos(h[4]), s = Math.sin(h[4]), u = (x - h[0]) * c + (z - h[1]) * s, v = (z - h[1]) * c - (x - h[0]) * s; return Math.abs(u) < h[2] / 2 + m && Math.abs(v) < h[3] / 2 + m; }); };
const onRoad = (x, z, m = 1.5) => ROADS.some(({ w, pts }) => pts.some((a, i) => { if (!i) return false; const b = pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < w / 2 + m; }));
// points every `step` metres along a line, `off` metres to its right
export function along(pts, step, off = 0) { const o = []; let k = 0; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l; for (; k < l; k += step) o.push([ax + ux * k - uz * off, az + uz * k + ux * off]); k -= l; } return o; }
const ok = p => mainland.at(p[0], p[1]).d > 3 && free(p[0], p[1]) && !onRoad(p[0], p[1]);

// date palms on both sides of the harbour road
export const PALMS = () => [...along(ROADS[0].pts.slice(3, 10), 13, 7.5), ...along(ROADS[0].pts.slice(5, 11), 17, -8)].filter(ok).map(p => [...p, ground(p[0], p[1])]);
// trees [x, z, kind]: 0 stone pine, 1 oak, 2 cypress
const BELVEDER = along(ROADS[1].pts, 10, 13).map((p, i) => [...p, i % 5 === 2 ? 0 : 1]), BELVEDER2 = along(ROADS[1].pts, 13, 23).map(p => [...p, 1]);
export const TREES = [
  ...BELVEDER, ...BELVEDER2, // the green slope under the old town
  ...along([[5806, -1262], [5562, -1012]], 13, -14).map(p => [...p, 1]), // the row along the Semedela promenade
  ...along([[5862, -1290], [5896, -1262]], 8).flatMap(p => [[p[0], p[1], 1], [p[0] - 9, p[1] + 9, 1], [p[0] - 18, p[1] + 18, 1]]), // the grove between marina and market
  ...[[5857, -1520], [5866, -1514], [5858, -1508], [5868, -1503], [5860, -1498], [5870, -1493]].map(p => [...p, 1]), // the cafe trees on Ukmarjev trg
  ...[[5851, -1590], [5857, -1597], [5866, -1594], [5872, -1601], [5925, -1626], [5934, -1632], [5943, -1624], [5930, -1640]].map(p => [...p, 0]), // the big pines behind the beach
  ...along([[5968, -1652], [5990, -1642]], 3.4).map(p => [...p, 2]), // the cypress hedge by the boatyard
].filter(ok);
// car parks: [x, z, length, depth, degrees, share of empty bays]
export const PARKING = [[5748, -1574, 72, 28, -27, 0.2], [5764, -1130, 140, 122, -45, 0.55]];
// cafe parasols [x, z]
export const CAFES = [[5924, -1436], [5929, -1436], [5924, -1430], [5929, -1430], [5893, -1404], [5892, -1398], [5891, -1392]];
// the harbour square, the road and the car park are bare: no trees there but the ones named above
export const bare = (x, z) => x > 5806 && x < 5906 && z > -1484 && z < -1292 || x > 5880 && x < 5948 && z > -1475 && z < -1400 || x > 5716 && x < 5862 && z > -1606 && z < -1484 || x > 5740 && x < 5960 && z > -1240 && z < -1040 && Math.abs(x + z - 4685) < 78 && x - z < 7112 && x - z > 6890;
// the edge of the old town
const TOWN = [[5872, -1560], [5960, -1580], [6030, -1598], [6220, -1628], [6390, -1590], [6560, -1560], [6640, -1480], [6640, -1240], [6400, -1110], [6200, -1095], [6090, -1130], [5990, -1228], [5905, -1310], [5880, -1400], [5872, -1480]];
const oldTown = (x, z) => x < 5840 || x > 6680 || z < -1660 || z > -1060 ? -99 : inside(TOWN, x, z), S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// 0..1 how much of the ground is stone. n: noise from 0 to 1, high where a garden lies behind its wall; the square behind the Taverna has none
export const stone = (x, z, n) => 0.9 * S(-6, 8, oldTown(x, z)) * Math.max(S(0.74, 0.62, n), S(62, 44, Math.hypot(x - 5916, z + 1440)));
