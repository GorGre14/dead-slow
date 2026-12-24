// What the game is running on. Phones and tablets get their own drawing sizes and lighter figures; everything else is drawn in full.
// Add ?phone=1 (or ?phone=0) to the address to try either on any machine.
const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('phone'), n = typeof navigator === 'undefined' ? {} : navigator;
const touch = /iPhone|iPad|iPod|Android/.test(n.userAgent || '') || n.platform === 'MacIntel' && n.maxTouchPoints > 1; // an iPad says it is a Mac
export const DEV = { phone: q === null ? touch : q !== '0' };
