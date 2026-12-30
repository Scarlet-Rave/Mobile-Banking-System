// The banking rules. Nothing here touches the page, so every rule can be tested.
// Money is kept in sen (whole numbers), and a balance is always worked out from the entries, never stored.
export const MAX_AMOUNT = 9_999_999;      // RM99,999.99 in one go
export const MAX_LIMIT = 1_000_000;       // RM10,000.00 a day
export const MAX_ACCOUNTS = 6;
export const TINTS = ['#83c9ff', '#9de9cf', '#ffd3e0', '#e3dcff', '#ffe9a8', '#c9efff'];

export class BankError extends Error {}
const stop = words => { throw new BankError(words); };

export const money = sen => `${sen < 0 ? '-' : ''}RM${(Math.abs(sen) / 100).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const signed = sen => (sen > 0 ? '+' : '') + money(sen);

/** "RM1,250.50" becomes 125050. Anything that isn't a clear amount becomes null. */
export function readMoney(text) {
  const s = String(text).trim().replace(/^rm\s*/i, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s)) return null;
  const [ringgit, sen = ''] = s.replace(/,/g, '').split('.');
  const total = Number(ringgit) * 100 + Number(sen.padEnd(2, '0'));
  return Number.isSafeInteger(total) ? total : null;
}

const two = n => String(n).padStart(2, '0');
export const dayKey = when => { const d = new Date(when); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
export const keyDate = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = keyDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
export const isDay = key => /^\d{4}-\d{2}-\d{2}$/.test(key) && dayKey(keyDate(key)) === key;

export const account = (state, id) => state.accounts.find(a => a.id === id);
/** What an entry did to one account: positive for money in, negative for money out. */
export const effect = (entry, id) => (entry.to === id ? entry.amount : 0) - (entry.from === id ? entry.amount : 0);
export const balance = (state, id) => state.entries.reduce((sum, e) => sum + effect(e, id), 0);
export const entriesOf = (state, id) => state.entries.filter(e => e.from === id || e.to === id);
export const balanceAfter = (state, id, entryId) => { let sum = 0; for (const e of state.entries) { sum += effect(e, id); if (e.id === entryId) break; } return sum; };
export const spentOn = (state, id, key) => state.entries.reduce((sum, e) => sum + (e.from === id && dayKey(e.at) === key ? e.amount : 0), 0);
export const leftToday = (state, id, now) => Math.max(0, account(state, id).limit - spentOn(state, id, dayKey(now)));
export const reference = entry => `MB-${String(entry.id).padStart(6, '0')}`;

/** Why this move can't happen, or an empty string when it can. */
export function problem(state, { type, from, to, amount }, now) {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Enter an amount';
  if (amount > MAX_AMOUNT) return `The most you can move at once is ${money(MAX_AMOUNT)}`;
  if (type !== 'deposit' && !account(state, from)) return 'Choose an account';
  if (type !== 'withdraw' && !account(state, to)) return 'Choose who to send to';
  if (type === 'transfer' && from === to) return 'Choose a different account to send to';
  if (type === 'deposit') return '';
  if (amount > balance(state, from)) return 'That is more than you have';
  const left = leftToday(state, from, now);
  return amount > left ? (left ? `Your daily limit leaves ${money(left)} for today` : 'You have reached your daily limit') : '';
}

/** Adds one entry and returns a new state. The old state is never changed, so a refused move leaves no trace. */
export function move(state, { type, from = null, to = null, amount, note = '' }, now = new Date()) {
  if (!['transfer', 'deposit', 'withdraw'].includes(type)) stop('Unknown kind of transaction');
  const why = problem(state, { type, from, to, amount }, now);
  if (why) stop(why);
  const last = state.entries.at(-1);
  const at = new Date(Math.max(+now, last ? +new Date(last.at) : 0)).toISOString(); // stays in order even if the clock is turned back
  const entry = { id: state.nextEntry, at, type, from: type === 'deposit' ? null : from, to: type === 'withdraw' ? null : to, amount, note: note.trim().slice(0, 40) };
  return { ...state, nextEntry: state.nextEntry + 1, entries: [...state.entries, entry] };
}

export function openAccount(state, { name, first, limit = 100_000 }, now = new Date()) {
  const clean = String(name).trim().replace(/\s+/g, ' ');
  if (state.accounts.length >= MAX_ACCOUNTS) stop(`This demonstration can hold ${MAX_ACCOUNTS} accounts`);
  if (!clean) stop('Enter a name');
  if (clean.length > 16) stop('Use 16 letters or fewer');
  if (state.accounts.some(a => a.name.toLowerCase() === clean.toLowerCase())) stop('That name is already used. Choose another one');
  if (first === null || first < 1000 || first > 1_000_000) stop('Enter a first deposit from RM10 to RM10,000');
  const id = `a${state.nextAccount}`, last = state.entries.at(-1);
  const at = new Date(Math.max(+now, last ? +new Date(last.at) : 0)).toISOString();
  return { ...state, nextAccount: state.nextAccount + 1, nextEntry: state.nextEntry + 1, me: id,
    accounts: [...state.accounts, { id, name: clean, tint: TINTS[state.accounts.length % TINTS.length], limit }],
    entries: [...state.entries, { id: state.nextEntry, at, type: 'open', from: null, to: id, amount: first, note: '' }] };
}

export function setLimit(state, id, limit) {
  if (limit === null) stop('Enter an amount, for example 500');
  if (limit > MAX_LIMIT) stop(`The highest limit is ${money(MAX_LIMIT)}`);
  return { ...state, accounts: state.accounts.map(a => a.id === id ? { ...a, limit } : a) };
}

export const firstDay = (state, id) => dayKey(entriesOf(state, id)[0].at);

/** One item for every day from start to end: the closing balance and that day's entries. */
export function days(state, id, start, end) {
  const mine = entriesOf(state, id), list = [];
  let sum = 0, i = 0;
  while (i < mine.length && dayKey(mine[i].at) < start) sum += effect(mine[i++], id);
  for (let key = start; key <= end; key = addDays(key, 1)) {
    const entries = [];
    while (i < mine.length && dayKey(mine[i].at) === key) { sum += effect(mine[i], id); entries.push(mine[i++]); }
    list.push({ key, balance: sum, entries });
  }
  return list;
}

export function rangeProblem(start, end, first, today) {
  if (!isDay(start) || !isDay(end)) return 'Enter both dates';
  if (start > end) return 'The first date must come before the second';
  if (end > today) return 'The second date is in the future';
  if (end < first) return 'The account was not open yet on those dates';
  return '';
}

/** Checks saved data before it is used: every entry must make sense and no balance may ever drop below zero. */
export function isValid(s) {
  try {
    if (s.v !== 1 || !Array.isArray(s.accounts) || !s.accounts.length || s.accounts.length > MAX_ACCOUNTS || !Array.isArray(s.entries) || !account(s, s.me)) return false;
    if (!s.accounts.every(a => typeof a.id === 'string' && typeof a.name === 'string' && a.name && /^#[0-9a-f]{6}$/i.test(a.tint) && Number.isSafeInteger(a.limit) && a.limit >= 0)) return false;
    const sums = new Map(s.accounts.map(a => [a.id, 0])), opened = new Set();
    let id = 0, at = -Infinity;
    for (const e of s.entries) {
      const time = +new Date(e.at), needsFrom = e.type === 'transfer' || e.type === 'withdraw', needsTo = e.type !== 'withdraw';
      if (!['open', 'transfer', 'deposit', 'withdraw'].includes(e.type) || !(e.id > id) || !(time >= at) || !Number.isSafeInteger(e.amount) || e.amount <= 0 || typeof e.note !== 'string') return false;
      if (needsFrom !== sums.has(e.from) || needsTo !== sums.has(e.to) || e.from === e.to) return false;
      if (e.type === 'open') opened.add(e.to);
      if (needsFrom) sums.set(e.from, sums.get(e.from) - e.amount);
      if (needsTo) sums.set(e.to, sums.get(e.to) + e.amount);
      if (needsFrom && sums.get(e.from) < 0) return false;
      id = e.id; at = time;
    }
    return opened.size === s.accounts.length && s.nextEntry > id && s.accounts.every(a => Number(a.id.slice(1)) < s.nextAccount);
  } catch { return false; }
}
