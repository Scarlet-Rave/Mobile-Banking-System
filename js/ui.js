// Small helpers shared by the pages.
import { account, effect, keyDate, money, dayKey, addDays } from './rules.js';
import { store } from './store.js';

export const $ = (s, el = document) => el.querySelector(s);
export const page = $('#page');
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const face = (a, cls = '') => `<span class="face ${cls}" style="--tint:${a.tint}" aria-hidden="true">${esc([...a.name][0].toUpperCase())}</span>`;
const ico = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const icons = {
  send: ico('M20 4 11 13M20 4l-6 16-3-7-7-3z'), cash: ico('M3 7h18v10H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5M6.500 12h.01M17.500 12h.01'),
  history: ico('M3 17h5v-5h5V8h4v3h4'), more: ico('M5 12h.01M12 12h.01M19 12h.01').replace('ico', 'ico dots'), del: ico('M9 5h11v14H9l-6-7zM12 9.500l5 5m0-5-5 5'), close: ico('M6 6l12 12M18 6 6 18'), plus: ico('M12 5v14M5 12h14'),
};
export const kite = cls => `<svg class="${cls}" viewBox="16 6 40 40" aria-hidden="true"><path fill="#fff" d="M52 9 47.500 33 32 25z"/><path fill="#d8edff" d="M52 9 32 25l-10-3z"/><path fill="#9de9cf" d="M32 25l15.500 8L28 43z"/><path fill="#6fcfb1" d="M32 25 22 22l6 21z"/></svg>`;

export const shortDay = key => keyDate(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const longDay = key => keyDate(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export function dayName(key) {
  const today = dayKey(new Date());
  return key === today ? 'Today' : key === addDays(today, -1) ? 'Yesterday' : keyDate(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
export const clock = at => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** The entry in words, from the point of view of one account. */
export function title(e, id) {
  const name = other => esc(account(store.state, other).name);
  if (e.type === 'open') return 'Account opened';
  if (e.type === 'deposit') return 'Cash deposit';
  if (e.type === 'withdraw') return 'Cash withdrawal';
  return effect(e, id) < 0 ? `Sent to ${name(e.to)}` : `From ${name(e.from)}`;
}

/** Counts from one amount to another. The final amount is always written exactly. */
export function roll(el, from, to) {
  if (still() || from === to) { el.textContent = money(to); return; }
  const start = performance.now();
  (function step(t) {
    if (!el.isConnected) return;
    const k = Math.min(1, Math.max(0, (t - start) / 700));
    el.textContent = money(k === 1 ? to : Math.round(from + (to - from) * (1 - (1 - k) ** 4)));
    if (k < 1) requestAnimationFrame(step);
  })(start);
}

let timer;
export function toast(words) {
  const t = $('#toast'); t.textContent = words; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4500);
}
export function openDialog(html) {
  const d = $('#dialog');
  d.innerHTML = `<button class="x" data-act="close" aria-label="Close">${icons.close}</button>${html}`;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
export const closeDialog = () => $('#dialog').close();
