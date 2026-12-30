// The cash machine: put pretend cash in, or take it out.
import { account, balance, money, move, problem } from './rules.js';
import { store, save, refresh } from './store.js';
import { $, page, esc, roll } from './ui.js';
import { amountHtml, padHtml, press, showAmount } from './amount.js';

let kind = 'deposit', amount = 0, done = null;
export const clear = () => { amount = 0; done = null; };
const machine = `<svg class="machine" viewBox="0 0 320 250" aria-hidden="true"><defs><clipPath id="slot"><path d="M0 58h320v192H0z"/></clipPath></defs>
  <rect x="20" y="24" width="280" height="68" rx="22" fill="#0f2036"/><rect x="48" y="52" width="224" height="12" rx="6" fill="#050c17"/>
  <g clip-path="url(#slot)"><g class="bill"><rect x="70" y="-52" width="180" height="264" rx="12" fill="#fff"/><rect x="82" y="-40" width="156" height="240" rx="6" fill="none" stroke="#83c9ff" stroke-width="3"/><circle cx="160" cy="138" r="38" fill="#d6eeff"/><text x="160" y="149" text-anchor="middle" font-size="30" font-weight="700" fill="#1c5fbd">RM</text></g></g></svg>`;
const words = () => kind === 'deposit' ? 'Deposit' : 'Withdraw';

export function render() {
  const s = store.state;
  page.innerHTML = `<div class="split"><section class="till" aria-label="Your balance">${machine}<div class="have"><p>${esc(account(s, s.me).name)}, you have</p><p class="total" id="total">${money(balance(s, s.me))}</p></div></section><section class="work" id="work"></section></div>`;
  form();
}
function form() {
  const w = $('#work');
  if (done) {
    w.innerHTML = `<div class="done"><h1 tabindex="-1">${money(done.amount)} ${done.type === 'deposit' ? 'added to your account' : 'taken out'}</h1><p>You now have ${money(balance(store.state, store.state.me))}.</p><div class="row"><button class="b go" data-act="cashMore">Done</button><button class="b" data-act="receipt" data-id="${done.id}">View receipt</button></div></div>`;
    return;
  }
  w.innerHTML = `<h1 class="sr">Cash</h1><div class="seg" role="group" aria-label="What to do"><button data-kind="deposit">Deposit</button><button data-kind="withdraw">Withdraw</button></div>${amountHtml}
    <div class="quick" role="group" aria-label="Common amounts">${[20, 50, 100, 200].map(n => `<button data-quick="${n * 100}">RM${n}</button>`).join('')}</div>${padHtml}<p class="msg" id="msg" role="status"></p><button class="b go wide" id="ok"></button>`;
  $('#ok').onclick = run; update();
}
const why = () => problem(store.state, { type: kind, from: store.state.me, to: store.state.me, amount }, new Date());
function update() {
  showAmount($('#amount'), amount);
  for (const b of page.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === kind);
  $('#msg').textContent = amount ? why() : ''; $('#ok').textContent = amount ? `${words()} ${money(amount)}` : words();
}
function run() {
  refresh(); const p = why();
  if (p) { $('#msg').textContent = p; return; }
  const from = balance(store.state, store.state.me), next = move(store.state, { type: kind, from: store.state.me, to: store.state.me, amount });
  save(next); done = next.entries.at(-1); amount = 0;
  roll($('#total'), from, balance(next, next.me));
  const bill = $('.bill'); bill.classList.remove('in', 'out'); bill.getBoundingClientRect(); bill.classList.add(kind === 'deposit' ? 'in' : 'out');
  form(); $('.done h1').focus({ preventScroll: true }); dispatchEvent(new Event('bank:changed'));
}
export const key = k => { if (done || !$('#ok')) return; amount = press(amount, k); update(); };
export const actions = { cashMore() { clear(); form(); $('[data-kind][aria-pressed=true]').focus(); } };
page.addEventListener('click', e => {
  const k = e.target.closest('[data-kind]'), q = e.target.closest('[data-quick]');
  if (k) { kind = k.dataset.kind; update(); } if (q) { amount = Number(q.dataset.quick); update(); }
});
