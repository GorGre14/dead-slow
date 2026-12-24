// What the game is running on. DEV.phone: an iPhone, iPad or Android touch device; ?phone=1 or ?phone=0 on the address says so by hand.
const q = /[?&]phone=([01])/.exec(globalThis.location?.search || ''), n = globalThis.navigator || {};
export const DEV = { phone: q ? q[1] === '1' : /iPhone|iPad|iPod|Android/.test(n.userAgent || '') || /Mac/.test(n.platform || '') && n.maxTouchPoints > 1 };
