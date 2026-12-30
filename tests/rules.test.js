import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/rules.js';
import { sample } from '../js/sample.js';

const now = new Date(2026, 11, 30, 12), fresh = () => sample(now), S = 'a1', D = 'a2';
const total = s => s.accounts.reduce((n, a) => n + R.balance(s, a.id), 0);
const no = (fn, words) => assert.throws(fn, e => e instanceof R.BankError && words.test(e.message));

test('money is read exactly', () => {
  for (const [t, v] of [['50', 5000], ['RM1,250.50', 125050], ['rm 0.05', 5], ['19.9', 1990], ['0', 0], ['1.10', 110]]) assert.equal(R.readMoney(t), v, t);
  for (const t of ['', '-5', '1.234', 'abc', '1e3', '1,2', '5.', '.5', '99999999999999999999', '12 34']) assert.equal(R.readMoney(t), null, t);
});
test('money is written with RM and two decimals', () => { assert.equal(R.money(248050), 'RM2,480.50'); assert.equal(R.money(-4500), '-RM45.00'); assert.equal(R.signed(6000), '+RM60.00'); assert.equal(R.signed(0), 'RM0.00'); });
test('the sample data is valid and Sofia has the expected balance', () => { const s = fresh(); assert.ok(R.isValid(s)); assert.equal(R.balance(s, S), 229050); });
test('the sample data is valid on awkward dates', () => { for (const d of [new Date(2028, 1, 29, 0, 1), new Date(2026, 2, 29, 3), new Date(2027, 0, 1, 23, 59)]) assert.ok(R.isValid(sample(d))); });
test('a transfer moves the exact amount and keeps the total', () => {
  const a = fresh(), b = R.move(a, { type: 'transfer', from: S, to: D, amount: 5001, note: '  Lunch ' }, now);
  assert.equal(R.balance(b, S), R.balance(a, S) - 5001); assert.equal(R.balance(b, D), R.balance(a, D) + 5001); assert.equal(total(b), total(a)); assert.equal(b.entries.at(-1).note, 'Lunch'); assert.ok(R.isValid(b));
});
test('a refused move changes nothing', () => { const a = fresh(), copy = structuredClone(a); no(() => R.move(a, { type: 'withdraw', from: S, amount: 9_000_000 }, now), /more than you have/); assert.deepEqual(a, copy); });
test('deposits and withdrawals change one account', () => {
  let s = fresh(); const t = total(s); s = R.move(s, { type: 'deposit', to: S, amount: 10000 }, now); assert.equal(total(s), t + 10000); s = R.move(s, { type: 'withdraw', from: S, amount: 2500 }, now); assert.equal(total(s), t + 7500); assert.equal(R.balance(s, S), 229050 + 7500);
});
test('negative, zero, part-sen and huge amounts are refused', () => {
  for (const type of ['transfer', 'deposit', 'withdraw']) { for (const amount of [-5000, 0, 10.5, NaN, Infinity, '50']) no(() => R.move(fresh(), { type, from: S, to: D, amount }, now), /Enter an amount/); no(() => R.move(fresh(), { type, from: S, to: D, amount: R.MAX_AMOUNT + 1 }, now), /most you can move/); }
});
test('you cannot send to yourself, to nobody, or from a missing account', () => { no(() => R.move(fresh(), { type: 'transfer', from: S, to: S, amount: 100 }, now), /different account/); no(() => R.move(fresh(), { type: 'transfer', from: S, to: 'zz', amount: 100 }, now), /who to send/); no(() => R.move(fresh(), { type: 'transfer', from: 'zz', to: S, amount: 100 }, now), /Choose an account/); no(() => R.move(fresh(), { type: 'magic', to: S, amount: 1 }, now), /Unknown/); });
test('the whole balance can be spent, but not one sen more', () => {
  let s = R.setLimit(fresh(), S, R.MAX_LIMIT); no(() => R.move(s, { type: 'withdraw', from: S, amount: 229051 }, now), /more than you have/); s = R.move(s, { type: 'withdraw', from: S, amount: 229050 }, now); assert.equal(R.balance(s, S), 0); assert.ok(R.isValid(s));
});
test('the daily limit counts sending and withdrawing, not deposits', () => {
  let s = R.setLimit(fresh(), S, 10000); s = R.move(s, { type: 'transfer', from: S, to: D, amount: 6000 }, now); s = R.move(s, { type: 'deposit', to: S, amount: 50000 }, now); assert.equal(R.leftToday(s, S, now), 4000);
  no(() => R.move(s, { type: 'withdraw', from: S, amount: 4001 }, now), /leaves RM40\.00 for today/); s = R.move(s, { type: 'withdraw', from: S, amount: 4000 }, now); no(() => R.move(s, { type: 'withdraw', from: S, amount: 1 }, now), /reached your daily limit/);
});
test('the daily limit starts again at midnight', () => {
  const late = new Date(2026, 11, 30, 23, 59), next = new Date(2026, 11, 31, 0, 0); let s = R.move(R.setLimit(fresh(), S, 5000), { type: 'withdraw', from: S, amount: 5000 }, late); assert.equal(R.leftToday(s, S, late), 0); assert.equal(R.leftToday(s, S, next), 5000);
});
test('lowering the limit below what was spent leaves nothing, not a negative', () => { let s = R.move(fresh(), { type: 'withdraw', from: S, amount: 20000 }, now); s = R.setLimit(s, S, 10000); assert.equal(R.leftToday(s, S, now), 0); });
test('limits are checked', () => { no(() => R.setLimit(fresh(), S, null), /Enter an amount/); no(() => R.setLimit(fresh(), S, R.MAX_LIMIT + 1), /highest limit/); assert.equal(R.account(R.setLimit(fresh(), S, 0), S).limit, 0); });
test('a new account is opened with its first deposit', () => { const s = R.openAccount(fresh(), { name: '  Aina   Lee ', first: 5000 }, now); assert.equal(s.me, 'a5'); assert.equal(R.account(s, 'a5').name, 'Aina Lee'); assert.equal(R.balance(s, 'a5'), 5000); assert.ok(R.isValid(s)); });
test('bad new accounts are refused', () => {
  for (const [name, first, w] of [['', 5000, /name/], ['sofia', 5000, /already used/], ['x'.repeat(17), 5000, /16 letters/], ['Aina', null, /first deposit/], ['Aina', 999, /first deposit/], ['Aina', 1_000_001, /first deposit/]]) no(() => R.openAccount(fresh(), { name, first }, now), w);
  let s = fresh(); for (const name of ['A', 'B']) s = R.openAccount(s, { name, first: 1000 }, now); no(() => R.openAccount(s, { name: 'C', first: 1000 }, now), /can hold 6/);
});
test('the balance line matches the entries on every day', () => {
  const s = fresh(), today = R.dayKey(now), first = R.firstDay(s, S), list = R.days(s, S, first, today); assert.equal(list.length, 91); assert.equal(list.at(-1).balance, R.balance(s, S)); assert.equal(list.flatMap(d => d.entries).length, R.entriesOf(s, S).length); assert.deepEqual(R.days(s, S, R.addDays(today, -29), today), list.slice(-30));
  for (const d of list) if (d.entries.length) assert.equal(d.balance, R.balanceAfter(s, S, d.entries.at(-1).id));
});
test('date ranges are checked', () => { const c = (a, b) => R.rangeProblem(a, b, '2026-10-01', '2026-12-30'); assert.equal(c('2026-11-01', '2026-11-30'), ''); assert.match(c('', '2026-11-30'), /both/); assert.match(c('2026-02-30', '2026-11-30'), /both/); assert.match(c('2026-12-01', '2026-11-30'), /before/); assert.match(c('2026-12-01', '2026-12-31'), /future/); assert.match(c('2026-01-01', '2026-02-01'), /not open/); });
test('days are counted correctly across months and leap years', () => { assert.equal(R.addDays('2028-02-28', 1), '2028-02-29'); assert.equal(R.addDays('2026-12-31', 1), '2027-01-01'); });
test('entries stay in order when the clock is turned back', () => { let s = R.move(fresh(), { type: 'deposit', to: S, amount: 100 }, now); s = R.move(s, { type: 'deposit', to: S, amount: 100 }, new Date(2020, 0, 1)); assert.ok(R.isValid(s)); });
test('damaged saved data is recognised', () => {
  const bad = f => { const s = structuredClone(fresh()); f(s); return R.isValid(s); };
  assert.equal(R.isValid(null), false); assert.equal(R.isValid({}), false); for (const f of [s => s.v = 2, s => s.me = 'zz', s => s.entries[4].amount = -1, s => s.entries[4].amount = 9e7, s => s.entries[5].to = 'zz', s => s.entries[5].type = 'gift', s => s.entries.reverse(), s => s.accounts[0].tint = 'red"', s => s.accounts = [], s => s.nextEntry = 3, s => s.entries.shift()]) assert.equal(bad(f), false, String(f));
});
test('two thousand random moves never lose money or go below zero', () => {
  let s = fresh(), seed = 7, outside = total(s); const r = n => (seed = seed * 48271 % 2147483647) % n;
  for (let i = 0; i < 2000; i++) { const type = ['transfer', 'deposit', 'withdraw'][r(3)], from = 'a' + (1 + r(4)), to = 'a' + (1 + r(4)), amount = 1 + r(60000), at = new Date(+now + i * 36e5); try { s = R.move(s, { type, from, to, amount }, at); if (type === 'deposit') outside += amount; if (type === 'withdraw') outside -= amount; } catch (e) { assert.ok(e instanceof R.BankError); } }
  assert.equal(total(s), outside); assert.ok(R.isValid(s)); assert.ok(s.entries.length > 500);
});
