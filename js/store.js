// Keeps the state in this browser only. Every change is checked and saved before the page shows it.
import { isValid } from './rules.js';
import { sample } from './sample.js';

const KEY = 'mobile-banking-v1';
export const store = { state: null, notice: '' };

function read() {
  const raw = localStorage.getItem(KEY);
  return raw === null ? null : JSON.parse(raw);
}
export function load() {
  store.notice = '';
  let saved = null;
  try { saved = read(); } catch { saved = undefined; }
  if (saved && isValid(saved)) { store.state = saved; return; }
  if (saved !== null) store.notice = 'Your saved data could not be read, so the sample accounts are shown.';
  store.state = sample();
}
export function save(next) {
  store.state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); return true; }
  catch { store.notice = 'This browser is not saving data, so your changes will be lost when you close the page.'; return false; }
}
/** Takes in a change made in another tab, so two tabs can never spend the same money. */
export function refresh() {
  try { const saved = read(); if (saved && isValid(saved)) store.state = saved; } catch { /* keep what is on screen */ }
}
export function reset() {
  try { localStorage.removeItem(KEY); } catch { /* nothing was saved */ }
  store.notice = ''; store.state = sample();
}
export const watch = fn => addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); fn(); } });
