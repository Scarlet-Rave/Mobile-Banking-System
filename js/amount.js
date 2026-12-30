// The amount and its number pad, used by the Send page and the Cash page.
import { MAX_AMOUNT, money } from './rules.js';
import { icons } from './ui.js';

export const amountHtml = `<p class="amount" id="amount" aria-live="polite"></p>`;
export const padHtml = `<div class="pad" role="group" aria-label="Number pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map(n => `<button data-key="${n}">${n}</button>`).join('')}<button data-key="del" aria-label="Delete last digit">${icons.del}</button></div>`;

/** The next amount after a key. A key that would go past the maximum is ignored. */
export function press(amount, key) {
  if (key === 'del') return Math.floor(amount / 10);
  const next = Number(String(amount) + key);
  return next <= MAX_AMOUNT ? next : amount;
}
export function showAmount(el, amount) { el.textContent = money(amount); el.classList.toggle('none', !amount); }
