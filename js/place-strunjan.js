// Strunjan: the white cross over Moon Bay, the village.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { S } from './town-kit.js';
import { Site, smallTower } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-3314, -14, 4]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [];

export function build(M, R, L) {
  { const c = new Site(M, -3215, -259, 0), w = '#f4f2ec'; c.box(0, 0, 2.2, 2.2, -2, 0.9, '#cfc9bb', S.STONE, { g: 0 }).box(0, 0, 0.6, 0.6, 0.9, 10.5, w, S.PAINT).box(0, 0, 4.6, 0.6, 7.2, 7.9, w, S.PAINT); } // the white cross over Moon Bay, which sailors steer by
  smallTower(M, -3314, -14, 4, 19, 10, '#e0d6c2');
}
