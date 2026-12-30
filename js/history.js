// The balance line. Move along it to see any day, with every transaction listed below.
import { account, addDays, balance, dayKey, days, effect, firstDay, money, rangeProblem, signed, balanceAfter } from './rules.js';
import { store } from './store.js';
import { $, page, esc, title, dayName, longDay, shortDay, clock } from './ui.js';

const view = { range: 30, from: '', to: '', show: 'all', count: 6 };
let list = [], at = 0;
export const clear = () => { Object.assign(view, { range: 30, from: '', to: '', show: 'all', count: 6 }); };

function dates() {
  const s = store.state, today = dayKey(new Date()), first = firstDay(s, s.me);
  if (view.range !== 'own') { const from = addDays(today, 1 - view.range); return { from: from < first ? first : from, to: today, first, today }; }
  return { from: view.from < first ? first : view.from, to: view.to, first, today };
}
const row = (e, withDay) => { const me = store.state.me; return `<li><button data-act="receipt" data-id="${e.id}"><span>${title(e, me)}<small>${withDay ? `${dayName(dayKey(e.at))}, ` : ''}${clock(e.at)}${e.note ? `. ${esc(e.note)}` : ''}</small></span><strong class="${effect(e, me) > 0 ? 'plus' : ''}">${signed(effect(e, me))}</strong></button></li>`; };

export function render() {
  const s = store.state, d = dates(); list = days(s, s.me, d.from, d.to); at = list.length - 1;
  page.innerHTML = `<div class="night"><section class="look"><h1 class="sr">History</h1><div class="now"><p id="day"></p><p class="total" id="total"></p></div>
    <div class="ranges" role="group" aria-label="Period">${[[30, '30 days'], [90, '90 days'], ['own', 'Choose dates']].map(([v, t]) => `<button data-range="${v}" aria-pressed="${view.range === v}">${t}</button>`).join('')}</div>
    <form class="own" id="own" ${view.range === 'own' ? '' : 'hidden'} novalidate><label>From<input type="date" name="from" value="${view.from}" min="${d.first}" max="${d.today}"></label><label>To<input type="date" name="to" value="${view.to}" min="${d.first}" max="${d.today}"></label><button class="b">Show</button><p class="msg" role="alert"></p></form>
    <div class="plot" id="plot"><svg preserveAspectRatio="none" viewBox="0 0 ${list.length} 100" aria-hidden="true"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#9de9cf" stop-opacity=".36"/><stop offset="1" stop-color="#83c9ff" stop-opacity=".03"/></linearGradient></defs><path id="area" fill="url(#fade)"/><path id="line" vector-effect="non-scaling-stroke"/></svg><b></b><u></u><input type="range" id="walk" min="0" max="${list.length - 1}" value="${at}" aria-label="Day"></div>
    <div class="ends" aria-hidden="true"><span>${shortDay(d.from)}</span><span>${d.to === d.today ? 'Today' : shortDay(d.to)}</span></div>
    <ul class="that" id="that"></ul></section>
    <section class="all"><div class="head"><h2>All transactions</h2><div class="ranges" role="group" aria-label="Show">${[['all', 'All'], ['in', 'Money in'], ['out', 'Money out']].map(([v, t]) => `<button data-show="${v}" aria-pressed="${view.show === v}">${t}</button>`).join('')}</div></div><ul id="rows"></ul></section></div>`;
  draw(); pick(at); rows(); wire();
}
const top = () => Math.max(1, ...list.map(d => d.balance));
const y = v => 98 - v / top() * 92;          // the line starts at RM0, so its height is honest
function draw() {
  let path = `M0 ${y(list[0].balance)}`; list.forEach((d, i) => { path += `V${y(d.balance)}H${i + 1}`; });
  $('#line').setAttribute('d', path); $('#area').setAttribute('d', `${path}V100H0Z`);
}
function pick(i) {
  at = Math.max(0, Math.min(list.length - 1, i)); const d = list[at], x = `${(at + .5) / list.length * 100}%`, me = account(store.state, store.state.me);
  $('#day').textContent = d.key === dayKey(new Date()) ? `${me.name}, you have` : `${dayName(d.key)}, you had`; $('#total').textContent = money(d.balance);
  $('#plot u').style.cssText = `left:${x};top:${y(d.balance)}%`; $('#plot b').style.left = x; const w = $('#walk'); w.value = at; w.setAttribute('aria-valuetext', `${longDay(d.key)}, ${money(d.balance)}`);
  const last = d.entries.slice(-2).reverse();
  $('#that').innerHTML = last.length ? last.map(e => row(e)).join('') + (d.entries.length > 2 ? `<li class="quiet">And ${d.entries.length - 2} more in the list below</li>` : '') : `<li class="quiet">${d.key === dayKey(new Date()) ? 'Nothing yet today. Move along the line to look back.' : 'Nothing happened on this day.'}</li>`;
}
function rows() {
  const me = store.state.me, all = list.flatMap(d => d.entries).reverse().filter(e => view.show === 'all' || (effect(e, me) > 0) === (view.show === 'in'));
  $('#rows').innerHTML = all.slice(0, view.count).map(e => row(e, true)).join('') + (all.length > view.count ? `<li><button class="b" data-act="moreRows">Show more</button></li>` : '') || '<li class="quiet">No transactions here. Try a longer period.</li>';
}
function wire() {
  const p = $('#plot'), move = e => { const r = p.getBoundingClientRect(); pick(Math.floor((e.clientX - r.left) / r.width * list.length)); };
  p.onpointermove = e => { if (e.pointerType === 'mouse' || e.buttons) move(e); }; p.onpointerdown = e => { move(e); $('#walk').focus({ preventScroll: true }); };
  $('#walk').oninput = e => pick(Number(e.target.value));
  $('#own').onsubmit = e => {
    e.preventDefault(); const f = e.target, from = f.elements.from.value, to = f.elements.to.value, d = dates(), why = rangeProblem(from, to, d.first, d.today);
    if (why) { $('.msg', f).textContent = why; return; }
    Object.assign(view, { from, to, count: 6 }); render(); $('[data-range=own]').focus();
  };
}
page.addEventListener('click', e => {
  const r = e.target.closest('[data-range]'), s = e.target.closest('[data-show]');
  if (r) {
    const v = r.dataset.range === 'own' ? 'own' : Number(r.dataset.range);
    if (v === 'own') { const d = dates(); Object.assign(view, { from: d.from, to: d.to }); }
    Object.assign(view, { range: v, count: 6 }); render(); $(v === 'own' ? '[name=from]' : `[data-range="${v}"]`).focus();
  }
  if (s) { Object.assign(view, { show: s.dataset.show, count: 6 }); page.querySelectorAll('[data-show]').forEach(b => b.setAttribute('aria-pressed', b === s)); rows(); }
});
export const actions = { moreRows() { const n = view.count; view.count += 10; rows(); $('#rows').children[n]?.querySelector('button').focus(); } };

export function receipt(id) {
  const s = store.state, e = s.entries.find(x => x.id === id), me = s.me, name = x => x ? esc(account(s, x).name) : 'Cash';
  const line = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
  return { entry: e, html: (ref, again) => `<div class="receipt"><p class="kind">${title(e, me)}</p><h2 id="dialogTitle">${money(e.amount)}</h2><dl>${line('Date', longDay(dayKey(e.at)))}${line('Time', clock(e.at))}${line('From', name(e.from))}${line('To', name(e.to))}${e.note ? line('Note', esc(e.note)) : ''}${line('Balance after', money(balanceAfter(s, me, id)))}${line('Reference', ref)}</dl><p class="quiet">Sample receipt. No real money was moved.</p></div><div class="row"><button class="b go" data-act="print">Print</button>${again ? `<button class="b" data-act="again" data-id="${id}">Send again</button>` : ''}</div>` };
}
