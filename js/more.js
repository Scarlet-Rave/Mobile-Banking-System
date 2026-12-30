// Accounts, the daily limit, and the page about the project.
import { MAX_ACCOUNTS, account, balance, dayKey, leftToday, money, openAccount, readMoney, setLimit, spentOn } from './rules.js';
import { store, save, reset } from './store.js';
import { $, page, esc, face, icons, kite, openDialog, closeDialog, toast } from './ui.js';

export function accounts() {
  const s = store.state;
  page.innerHTML = `<div class="choose">${kite('kite')}<h1 tabindex="-1">Whose account?</h1><div class="people">${s.accounts.map(a => `<button data-act="use" data-id="${a.id}" ${a.id === s.me ? 'aria-current="true"' : ''}>${face(a, 'big')}<span>${esc(a.name)}</span><small>${money(balance(s, a.id))}</small></button>`).join('')}${s.accounts.length < MAX_ACCOUNTS ? `<button data-act="newAccount"><span class="face big add">${icons.plus}</span><span>New account</span></button>` : ''}</div><p>These are sample accounts, so there are no passwords. Send money from one, then open the other to see it arrive.</p></div>`;
}
export function more() {
  const s = store.state, me = account(s, s.me), now = new Date(), spent = spentOn(s, s.me, dayKey(now)), part = me.limit ? Math.min(100, spent / me.limit * 100) : 100;
  page.innerHTML = `<div class="plain"><h1>More</h1>
    <section><h2>Daily limit</h2><p class="left" id="left">${money(leftToday(s, s.me, now))} left today</p><div class="bar" role="img" aria-label="${money(spent)} of ${money(me.limit)} used today"><i style="width:${part}%"></i></div><p class="quiet">Sending and withdrawing count towards ${esc(me.name)}'s limit. It starts again at midnight.</p>
      <form id="limit" class="inline" novalidate><label>Limit for one day (RM)<input name="limit" inputmode="decimal" autocomplete="off" value="${(me.limit / 100).toFixed(2)}"></label><button class="b go">Save limit</button><p class="msg" role="alert"></p></form></section>
    <section><h2>About this project</h2><p>Improved version, built in 2026. The original was an Undergraduate group project completed in November 2023.</p><details><summary>What changed</summary><p>It was a C++ program that ran in a text window. You could register, log in, see your balance, deposit, withdraw and read your history between two dates.</p><p>This version adds transfers, receipts, daily limits and the balance line. It also closes three gaps: passwords were saved as plain text, a second question about your username could open someone else's account, and negative amounts were accepted.</p></details><details><summary>Is this real money?</summary><p>No. This is a demonstration with invented people and invented money. It is not a bank, and nothing you do here leaves your browser. Please don't enter real personal, bank or card details.</p></details></section>
    <section><h2>Start again</h2><p>Puts back the four sample accounts and removes your own changes.</p><button class="b" data-act="askReset">Reset sample data</button></section></div>`;
  $('#limit').onsubmit = e => {
    e.preventDefault(); const input = e.target.elements.limit;
    try { save(setLimit(store.state, store.state.me, readMoney(input.value))); } catch (err) { $('.msg', e.target).textContent = err.message; input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    more(); $('#limit button').focus(); toast('Daily limit saved');
  };
}
export const actions = go => ({
  use(id) { save({ ...store.state, me: id }); go('#/'); },
  newAccount() {
    openDialog(`<h2 id="dialogTitle">New account</h2><form id="fresh" novalidate><label>Name<input name="name" maxlength="16" autocomplete="off" placeholder="An invented name"></label><label>First deposit (RM)<input name="first" inputmode="decimal" autocomplete="off" value="100.00"></label><p class="quiet">Pretend money, from RM10 to RM10,000. You don't need a password.</p><p class="msg" role="alert"></p><button class="b go wide">Open account</button></form>`);
    $('#fresh').onsubmit = e => {
      e.preventDefault(); const f = e.target.elements; let next;
      try { next = openAccount(store.state, { name: f.name.value, first: readMoney(f.first.value) }); } catch (err) { $('.msg', e.target).textContent = err.message; f[/deposit/.test(err.message) ? 'first' : 'name'].focus(); return; }
      save(next); closeDialog(); go('#/'); toast(`Welcome, ${account(next, next.me).name}`);
    };
    $('#fresh [name=name]').focus();
  },
  askReset() { openDialog(`<h2 id="dialogTitle">Reset sample data?</h2><p>Your own accounts and transactions will be removed. This can't be undone.</p><div class="row"><button class="b go" data-act="doReset">Reset</button><button class="b" data-act="close">Keep my changes</button></div>`); },
  doReset() { reset(); closeDialog(); go('#/'); toast('The sample accounts are back'); },
});
