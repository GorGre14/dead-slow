// What we are running on. ?phone=1 plays the phone on a computer, ?phone=0 the other way round
const ask = typeof location === 'undefined' ? null : /[?&]phone=([01])/.exec(location.search), nav = typeof navigator === 'undefined' ? {} : navigator, ua = nav.userAgent || '';
const apple = /iPhone|iPad|iPod/.test(ua) || nav.platform === 'MacIntel' && nav.maxTouchPoints > 1; // an iPad says it is a Mac
export const DEV = { phone: ask ? ask[1] === '1' : apple || /Android/.test(ua) && nav.maxTouchPoints > 0, apple };
