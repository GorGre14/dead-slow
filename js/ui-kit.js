// Small helpers shared by the menu and the instruments
export const $ = (id, root = document) => root.getElementById ? root.getElementById(id) : root.querySelector('#' + id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const PT = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const deg = d => ((d % 360) + 360) % 360, point = d => PT[Math.round(deg(d) / 22.5) % 16], three = d => String(Math.round(deg(d)) % 360).padStart(3, '0');
export const clock = t => { t = Math.max(0, Math.round(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const far = m => m < 995 ? `${m < 20 ? Math.max(0, m).toFixed(0) : Math.round(m / 5) * 5} m` : `${(m / 1852).toFixed(m < 1852 ? 2 : 1)} M`;
// Write to the page only when something changed
export const put = (el, s) => { if (el && el._t !== s) { el._t = s; el.textContent = s; } };
export const cls = (el, n, on) => { on = !!on; const k = '_c' + n; if (el && el[k] !== on) { el[k] = on; el.classList.toggle(n, on); } };
export const css = (el, k, v) => { const q = '_s' + k; if (el && el[q] !== v) { el[q] = v; el.style.setProperty(k, v); } };
export const attr = (el, k, v) => { const q = '_a' + k; if (el && el[q] !== v) { el[q] = v; el.setAttribute(k, v); } };
export const hide = (el, on) => { on = !!on; if (el && el._h !== on) { el._h = on; el.hidden = on; } };
const S = (d, o = '') => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${o}>${d}</svg>`;
export const ICON = {
  wrench: S('<path d="M14.5 6.5a4 4 0 0 1 5.3-3.2l-2.6 2.6 1 2 2 1 2.5-2.6a4 4 0 0 1-5.7 4.9L8.5 19.7a2 2 0 0 1-2.9-2.9L14.3 8.5a4 4 0 0 1 .2-2z"/>'),
  eye: S('<path d="M2 12s3.7-6.5 10-6.5S22 12 22 12s-3.7 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), gauge: S('<path d="M4 17a8.5 8.5 0 1 1 16 0M12 14l4-5"/><circle cx="12" cy="14" r="1.6"/>'),
  camera: S('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/>'), sound: S('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'), mute: S('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>'),
  pause: S('<path d="M8 5v14M16 5v14" stroke-width="3"/>'), play: S('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'), restart: S('<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4.5h4.5"/>'), fast: S('<path d="M4 6v12l8-6zM12 6v12l8-6z" fill="currentColor"/>'), back: S('<path d="M14.5 5 8 12l6.5 7"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'), minus: S('<path d="M5 12h14"/>'), left: S('<path d="M19 12H5M11 5l-7 7 7 7"/>'), right: S('<path d="M5 12h14M13 5l7 7-7 7"/>'), tick: S('<path d="M5 12.5 10 17.5 19.5 7"/>', 'class="tick"'), down: S('<path d="M5 9l7 7 7-7"/>'),
};
export const STAR = on => `<svg viewBox="0 0 24 24" class="star${on ? ' on' : ''}" aria-hidden="true"><path d="M12 2.6l2.9 6.2 6.7.8-5 4.6 1.4 6.7L12 17.5l-6 3.4 1.4-6.7-5-4.6 6.7-.8z"/></svg>`;
export const stars = (n, max = 3) => `<span class="stars" role="img" aria-label="${n} of ${max} stars">${Array.from({ length: max }, (_, i) => STAR(i < n)).join('')}</span>`;
export const boatName = b => b.id === 'pi702' ? 'Blue Balls' : b.name;
export const TIME = { morning: 'Morning', midday: 'Midday', golden: 'Late afternoon', dusk: 'Dusk', overcast: 'Overcast', burja: 'Clear, burja', rain: 'Rain', storm: 'Thunderstorm', night: 'Night', dawn: 'Dawn' };
