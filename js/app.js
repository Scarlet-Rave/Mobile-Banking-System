// Starts the app, switches between the pages and handles every button.
import { account, reference, BankError } from './rules.js';
import { store, load, watch } from './store.js';
import { $, page, esc, face, icons, openDialog, closeDialog } from './ui.js';
import * as send from './send.js';
import * as cash from './cash.js';
import * as history from './history.js';
import * as moreJs from './more.js';

const pages = {
  '#/': ['send', 'Send', send.render, icons.send], '#/cash': ['cash', 'Cash', cash.render, icons.cash], '#/history': ['history', 'History', history.render, icons.history], '#/more': ['more', 'More', moreJs.more, icons.more], '#/accounts': ['accounts', 'Accounts', moreJs.accounts],
};
let shown = '', again = null; // again: a past transfer to fill in on the Send page

function show() {
  const hash = pages[location.hash] ? location.hash : '#/', [name, label, render] = pages[hash], s = store.state, me = account(s, s.me);
  document.body.dataset.page = name; document.title = `${label} · Mobile Banking`;
  $('#nav').innerHTML = Object.entries(pages).slice(0, 4).map(([h, [, l, , i]]) => `<a href="${h}" ${h === hash ? 'aria-current="page"' : ''}>${i}<span>${l}</span></a>`).join('');
  $('#me').innerHTML = `${face(me)}<span>${esc(me.name)}</span>`; $('#me').setAttribute('aria-label', `${me.name}. Change account`);
  if (again) { send.prefill(again); again = null; }
  notice(); render();
  if (shown && shown !== hash) { scrollTo(0, 0); page.focus({ preventScroll: true }); }
  shown = hash;
}
function notice() { const n = $('#notice'); n.hidden = !store.notice; n.textContent = store.notice; }
function go(hash) { send.clear(); cash.clear(); history.clear(); if (location.hash === hash || (hash === '#/' && !location.hash)) show(); else location.hash = hash; }

const actions = {
  ...send.actions, ...cash.actions, ...history.actions, ...moreJs.actions(go),
  close: closeDialog, print: () => print(),
  receipt(id) { const r = history.receipt(Number(id)); openDialog(r.html(reference(r.entry), r.entry.type === 'transfer' && r.entry.from === store.state.me)); },
  again(id) { const e = store.state.entries.find(x => x.id === Number(id)); closeDialog(); again = e; go('#/'); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'), k = e.target.closest('[data-key]');
  if (b) actions[b.dataset.act](b.dataset.id);
  if (k) (document.body.dataset.page === 'cash' ? cash : send).key(k.dataset.key);
});
document.addEventListener('keydown', e => {
  const on = document.body.dataset.page;
  if (!['send', 'cash'].includes(on) || $('#dialog').open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return;
  const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'del' : '';
  if (k) { e.preventDefault(); (on === 'cash' ? cash : send).key(k); }
});
$('#dialog').addEventListener('click', e => { if (e.target === e.currentTarget) closeDialog(); });
$('#skip').onclick = () => page.focus();
addEventListener('hashchange', () => { send.clear(); cash.clear(); if ($('#dialog').open) closeDialog(); show(); });
addEventListener('bank:changed', notice);

try { load(); show(); watch(() => { if ($('#dialog').open) closeDialog(); show(); }); document.body.classList.add('ready'); }
catch (err) { page.innerHTML = `<div class="plain"><h1>Something went wrong</h1><p>${err instanceof BankError ? esc(err.message) : 'The app could not start.'} Reload the page to try again.</p></div>`; throw err; }
