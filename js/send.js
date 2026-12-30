// The home page: choose a person, enter an amount, slide to send.
import { account, balance, effect, entriesOf, money, move, problem, signed } from './rules.js';
import { store, save, refresh } from './store.js';
import { $, page, esc, face, kite, roll, title, still } from './ui.js';
import { amountHtml, padHtml, press, showAmount } from './amount.js';

const blank = () => ({ to: null, amount: 0, note: '', noting: false, done: null });
let draft = blank(), armed = 0;
export const clear = () => { draft = blank(); };
export const prefill = e => { draft = { ...blank(), to: e.to, amount: e.amount, note: e.note, noting: !!e.note }; };

const others = () => store.state.accounts.filter(a => a.id !== store.state.me);
const latest = () => entriesOf(store.state, store.state.me).slice(-3).reverse().map(e => `<li><button data-act="receipt" data-id="${e.id}"><span>${title(e, store.state.me)}</span><span>${signed(effect(e, store.state.me))}</span></button></li>`).join('');

export function render() {
  const s = store.state, me = account(s, s.me);
  if (!others().some(a => a.id === draft.to)) draft.to = others()[0].id;
  page.innerHTML = `<div class="split"><section class="sky" aria-label="Your balance">${kite('kite')}
    <div class="have"><p>${esc(me.name)}, you have</p><p class="total" id="total">${money(balance(s, s.me))}</p><ul class="latest" id="latest" aria-label="Latest transactions">${latest()}</ul></div></section>
    <section class="work" id="work"></section></div>`;
  form();
}

function form() {
  const w = $('#work');
  if (draft.done) {
    const e = draft.done, name = esc(account(store.state, e.to).name);
    w.innerHTML = `<div class="done">${face(account(store.state, e.to), 'big')}<h1 tabindex="-1">${money(e.amount)} sent to ${name}</h1><p>You can see it in ${name}'s account too.</p><div class="row"><button class="b go" data-act="sendMore">Send more</button><button class="b" data-act="receipt" data-id="${e.id}">View receipt</button></div></div>`;
    return;
  }
  w.innerHTML = `<h1 class="sr">Send money</h1><div class="who" role="radiogroup" aria-label="Send to">${others().map(a => `<button role="radio" data-to="${a.id}">${face(a)}<span>${esc(a.name)}</span></button>`).join('')}</div>
    <div class="sum">${amountHtml}<div id="noteBox"></div></div>${padHtml}
    <div class="slide" id="slide"><i></i><span id="slideText" role="status"></span><button id="knob">${kite('')}</button></div>`;
  note(); update(); slider();
}
function note() {
  $('#noteBox').innerHTML = draft.noting ? `<input id="noteInput" maxlength="40" placeholder="What is it for?" aria-label="Note" autocomplete="off" value="${esc(draft.note)}">` : `<button class="link" data-act="addNote">Add a note</button>`;
}
const why = () => problem(store.state, { type: 'transfer', from: store.state.me, to: draft.to, amount: draft.amount }, new Date());
function update() {
  armed = 0; showAmount($('#amount'), draft.amount);
  for (const b of page.querySelectorAll('[data-to]')) { const on = b.dataset.to === draft.to; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
  const p = why(), name = account(store.state, draft.to).name;
  $('#slide').classList.toggle('bad', !!p && draft.amount > 0); $('#slide').classList.toggle('ready', !p);
  $('#slideText').textContent = p || `Slide to send to ${name}`;
  $('#knob').setAttribute('aria-label', p || `Send ${money(draft.amount)} to ${name}`); $('#knob').setAttribute('aria-disabled', !!p);
}

function send() {
  refresh();
  if (why()) { update(); return; }
  const from = balance(store.state, store.state.me);
  const next = move(store.state, { type: 'transfer', from: store.state.me, to: draft.to, amount: draft.amount, note: draft.note });
  save(next); draft = { ...blank(), to: draft.to, done: next.entries.at(-1) };
  $('#latest').innerHTML = latest(); roll($('#total'), from, balance(next, next.me));
  if (!still()) { const k = $('.kite'); k.classList.add('fly'); k.addEventListener('animationend', () => k.classList.remove('fly'), { once: true }); }
  form(); $('.done h1').focus({ preventScroll: true });
  dispatchEvent(new Event('bank:changed'));
}

function slider() {
  const box = $('#slide'), knob = $('#knob'), fill = $('i', box); let start = null, moved = 0;
  const end = () => box.clientWidth - box.clientHeight;
  const place = x => { knob.style.transform = `translateX(${x}px)`; fill.style.width = `${box.clientHeight + x}px`; };
  const home = () => { box.classList.add('back'); place(0); };
  knob.onpointerdown = e => { if (e.button) return; start = e.clientX; moved = 0; box.classList.remove('back'); knob.setPointerCapture(e.pointerId); };
  knob.onpointermove = e => { if (start === null) return; moved = Math.max(0, Math.min(end(), e.clientX - start)); if (!why()) place(moved); };
  knob.onpointerup = () => { if (start === null) return; start = null; if (moved > end() * .85 && !why()) send(); else home(); };
  knob.onpointercancel = () => { start = null; moved = 0; home(); };
  // Without dragging: Enter or Space sends at once, and a tap asks for a second tap.
  knob.onclick = e => {
    if (moved > 6) return;
    if (why()) return;
    if (e.detail === 0 || armed) { send(); return; }
    const mine = armed = Date.now(); $('#slideText').textContent = `Tap again to send ${money(draft.amount)}`;
    setTimeout(() => { if (armed === mine && knob.isConnected) update(); }, 4000);
  };
}

export const key = k => { if (draft.done || !$('#amount')) return; draft.amount = press(draft.amount, k); update(); };
export const actions = {
  addNote() { draft.noting = true; note(); $('#noteInput').focus(); },
  sendMore() { const to = draft.to; draft = { ...blank(), to }; form(); $('[data-to][aria-checked=true]').focus(); },
};
page.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) { draft.to = b.dataset.to; update(); } });
page.addEventListener('input', e => { if (e.target.id === 'noteInput') draft.note = e.target.value; });
page.addEventListener('keydown', e => {
  const b = e.target.closest('[data-to]'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!b || !step) return;
  e.preventDefault(); const all = [...page.querySelectorAll('[data-to]')], n = all[(all.indexOf(b) + step + all.length) % all.length]; draft.to = n.dataset.to; update(); n.focus();
});
