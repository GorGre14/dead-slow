// What you steer by: churches, bell towers, town walls, the old lights, the port of Koper and the big hotels of Portorož.
// Every place has a file of its own with SKIP, SPECIAL and build(); this one only puts them together.
import * as piran from './place-piran.js';
import * as strunjan from './place-strunjan.js';
import * as izola from './place-izola.js';
import * as koper from './place-koper.js';
import * as portoroz from './place-portoroz.js';
import { port } from './port.js';

const PLACES = { piran, strunjan, izola, koper, portoroz }, all = k => Object.values(PLACES).flatMap(p => p[k] || []);
export const SKIP = all('SKIP'), SPECIAL = all('SPECIAL'), GROVES = all('GROVES');
export function landmarks(M, R, lights) { for (const k in PLACES) PLACES[k].build(M(k), R, lights, (n, far = 420) => M(k + ' ' + n, far)); // the last one: sheets for small things, shown only within far metres
  port(M('port'), R); portoroz.alaya(M('alaya')); }
