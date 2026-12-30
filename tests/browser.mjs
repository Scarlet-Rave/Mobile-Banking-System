// Drives the real app in an installed browser. Usage: npm run test:browser   (CHANNEL=msedge to use Edge, BASE=https://... for a live site)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const CHANNEL = process.env.CHANNEL || 'chrome', PORT = CHANNEL === 'chrome' ? 4751 : 4752; // separate, so two browsers can be tested at once
const URL_ = process.env.BASE || `http://127.0.0.1:${PORT}/`, OUT = `test-output/${CHANNEL}`;
mkdirSync(OUT, { recursive: true });
const server = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT } }); await new Promise(r => server.stdout.once('data', r));
const browser = await chromium.launch({ channel: CHANNEL }), failures = [], started = Date.now(), KEY = 'mobile-banking-v1';

async function open({ w = 1440, h = 900, hash = '#/', at = '2026-12-30T12:00:00', touch = false, init, context, motion = 'reduce' } = {}) {
  const c = context ?? await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: motion }); c.setDefaultTimeout(6000);
  const p = await c.newPage(); p.on('pageerror', e => failures.push(`page error: ${e.message}`)); p.on('console', m => ['error', 'warning'].includes(m.type()) && failures.push(`console: ${m.text()}`));
  if (motion === 'reduce') await p.clock.setFixedTime(new Date(at)); if (init) await p.addInitScript(init);
  await p.goto(URL_ + hash); await p.waitForSelector('body.ready'); await p.evaluate(() => document.fonts.ready); return p;
}
const T = (p, s) => p.locator(s).first().innerText(), focus = p => p.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.id || document.activeElement.name);
const go = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForFunction(n => document.body.dataset.page === n, hash.slice(2) || 'send'); };
const type = async (p, digits) => { for (const d of digits) await p.click(`[data-key="${d}"]`); };
async function slide(p, part = 1) { const k = await p.locator('#knob').boundingBox(), s = await p.locator('#slide').boundingBox(), y = k.y + k.height / 2, x = k.x + k.width / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + (s.width - k.width) * part, y, { steps: 6 }); await p.mouse.up(); }
const as = async (p, name) => { await go(p, '#/accounts'); await p.locator('.people button', { hasText: name }).click(); await p.waitForFunction(() => document.body.dataset.page === 'send'); };
const total = p => T(p, '#total');

const flows = {
  async 'send by sliding, and it arrives in the other account'() {
    const p = await open(); assert.equal(await total(p), 'RM2,290.50'); await type(p, ['5', '0', '00']); assert.equal(await T(p, '#amount'), 'RM50.00'); assert.equal(await T(p, '#slideText'), 'Slide to send to Dev');
    await slide(p); assert.equal(await T(p, '.done h1'), 'RM50.00 sent to Dev'); assert.equal(await focus(p), 'RM50.00 sent to Dev'); assert.equal(await total(p), 'RM2,240.50'); assert.match(await T(p, '#latest li'), /Sent to Dev\s*-RM50\.00/);
    await as(p, 'Dev'); assert.match(await T(p, '#latest li'), /From Sofia\s*\+RM50\.00/); await p.reload(); await p.waitForSelector('body.ready'); assert.match(await T(p, '.have'), /^Dev, you have/);
  },
  async 'a short slide does not send'() { const p = await open(); await type(p, ['5', '00']); await slide(p, .5); assert.equal(await p.locator('.done').count(), 0); assert.equal(await total(p), 'RM2,290.50'); assert.equal(await T(p, '#slideText'), 'Slide to send to Dev'); },
  async 'a tap asks for a second tap'() { const p = await open({ w: 390, h: 844, touch: true }); await type(p, ['7', '00']); await p.tap('#knob'); assert.equal(await T(p, '#slideText'), 'Tap again to send RM7.00'); assert.equal(await p.locator('.done').count(), 0); await p.tap('#knob'); assert.equal(await T(p, '.done h1'), 'RM7.00 sent to Dev'); },
  async 'changing the amount cancels the first tap'() { const p = await open(); await type(p, ['7', '00']); await p.click('#knob'); await type(p, ['0']); await p.click('#knob'); assert.equal(await T(p, '#slideText'), 'Tap again to send RM70.00'); assert.equal(await p.locator('.done').count(), 0); },
  async 'send with the keyboard only'() {
    const p = await open(); await p.keyboard.type('1250'); assert.equal(await T(p, '#amount'), 'RM12.50'); await p.keyboard.press('Backspace'); assert.equal(await T(p, '#amount'), 'RM1.25'); await p.focus('[data-to][aria-checked=true]'); await p.keyboard.press('ArrowRight'); assert.match(await focus(p), /Maya/); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); assert.match(await focus(p), /Jun/);
    await p.focus('#knob'); await p.keyboard.press('Enter'); assert.equal(await T(p, '.done h1'), 'RM1.25 sent to Jun'); await p.click('text=Send more'); assert.match(await focus(p), /Jun/); assert.equal(await T(p, '#amount'), 'RM0.00');
  },
  async 'empty, too much and over the limit are explained'() {
    const p = await open(); assert.equal(await T(p, '#slideText'), 'Enter an amount'); await slide(p); assert.equal(await p.locator('.done').count(), 0); await type(p, ['3', '0', '00', '00']); assert.equal(await T(p, '#amount'), 'RM3,000.00'); assert.equal(await T(p, '#slideText'), 'That is more than you have');
    await go(p, '#/cash'); await go(p, '#/'); assert.equal(await T(p, '#amount'), 'RM0.00'); await type(p, ['1', '5', '00', '00']); assert.equal(await T(p, '#slideText'), 'Your daily limit leaves RM1,000.00 for today'); await slide(p); await p.focus('#knob'); await p.keyboard.press('Enter'); assert.equal(await total(p), 'RM2,290.50');
  },
  async 'the amount stops at the maximum'() { const p = await open(); await p.keyboard.type('99999999999'); assert.equal(await T(p, '#amount'), 'RM99,999.99'); },
  async 'note, receipt, send again and print'() {
    const p = await open(); await p.click('text=Add a note'); assert.equal(await focus(p), 'noteInput'); await p.keyboard.type('Tea <b>& 2 cakes'); await type(p, ['9', '00']); assert.equal(await T(p, '#amount'), 'RM9.00'); await slide(p); await p.click('text=View receipt'); const r = await T(p, '.receipt');
    assert.match(r, /Sent to Dev\s+RM9\.00[\s\S]*30 December 2026[\s\S]*12:00[\s\S]*Sofia[\s\S]*Dev[\s\S]*Tea <b>& 2 cakes[\s\S]*RM2,281\.50[\s\S]*MB-000038/); await p.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; }); await p.click('[data-act=print]'); assert.equal(await p.evaluate(() => window.printed), 1);
    await p.emulateMedia({ media: 'print' }); assert.equal(await p.locator('.split').isVisible(), false); assert.ok(await p.locator('.receipt').isVisible()); await p.emulateMedia({ media: 'screen' });
    await p.click('[data-act=again]'); assert.equal(await T(p, '#amount'), 'RM9.00'); assert.equal(await p.inputValue('#noteInput'), 'Tea <b>& 2 cakes'); await p.click('#latest button'); await p.keyboard.press('Escape'); assert.equal(await p.locator('#dialog[open]').count(), 0);
  },
  async 'deposit and withdraw'() {
    const p = await open({ hash: '#/cash' }); await p.click('#ok'); assert.equal(await T(p, '#msg'), 'Enter an amount'); await p.click('text=RM200'); assert.equal(await T(p, '#ok'), 'Deposit RM200.00'); await p.click('#ok'); assert.equal(await T(p, '.done h1'), 'RM200.00 added to your account'); assert.equal(await total(p), 'RM2,490.50'); await p.click('text=Done');
    await p.click('[data-kind=withdraw]'); await p.keyboard.type('5000'); await p.click('#ok'); assert.equal(await T(p, '.done h1'), 'RM50.00 taken out'); assert.equal(await total(p), 'RM2,440.50'); await p.click('text=View receipt'); assert.match(await T(p, '.receipt'), /Cash withdrawal[\s\S]*From\s*Sofia\s*To\s*Cash/); assert.equal(await p.locator('[data-act=again]').count(), 0); await p.click('[data-act=close]');
    await p.click('text=Done'); await p.keyboard.type('9000000'); assert.equal(await T(p, '#msg'), 'That is more than you have'); await p.click('#ok'); assert.equal(await total(p), 'RM2,440.50');
  },
  async 'the balance line, by mouse and by keyboard'() {
    const p = await open({ hash: '#/history' }); assert.equal(await T(p, '#day'), 'Sofia, you have'); assert.equal(await total(p), 'RM2,290.50'); assert.match(await T(p, '#that'), /Nothing yet today/);
    await p.focus('#walk'); await p.keyboard.press('ArrowLeft'); assert.equal(await T(p, '#day'), 'Yesterday, you had'); assert.match(await T(p, '#that'), /Sent to Dev[\s\S]*20:50\. Dinner[\s\S]*-RM45\.00/); await p.keyboard.press('ArrowLeft'); assert.equal(await total(p), 'RM2,335.50');
    const b = await p.locator('#plot').boundingBox(); await p.mouse.move(b.x + 3, b.y + 90); assert.equal(await T(p, '#day'), 'Tuesday 1 December, you had'); assert.match(await T(p, '#that'), /Sent to Dev/); await p.mouse.move(b.x + 3, b.y + b.height + 60); await p.click('#that button'); assert.match(await T(p, '.receipt'), /RM64\.00/);
  },
  async 'periods, own dates and the list'() {
    const p = await open({ hash: '#/history' }), n = () => p.locator('#rows li button:not(.b)').count(); assert.equal(await n(), 6); await p.click('text=Show more'); assert.equal(await n(), 11); assert.equal(await p.locator('#rows .b').count(), 0); await p.click('[data-show=in]'); assert.equal(await n(), 4); assert.ok(!(await T(p, '#rows')).includes('-RM')); await p.click('[data-show=out]'); assert.ok(!(await T(p, '#rows')).includes('+RM'));
    await p.click('[data-range="90"]'); assert.equal(await T(p, '.ends'), '2 Oct\nToday'); await p.click('[data-range=own]'); assert.equal(await p.inputValue('[name=from]'), '2026-10-02'); await p.fill('[name=from]', '2026-12-20'); await p.fill('[name=to]', '2026-12-10'); await p.click('#own .b'); assert.match(await T(p, '#own .msg'), /must come before/); await p.fill('[name=to]', '2027-01-10'); await p.click('#own .b'); assert.match(await T(p, '#own .msg'), /future/); await p.fill('[name=from]', ''); await p.click('#own .b'); assert.match(await T(p, '#own .msg'), /both dates/);
    await p.click('[data-show=all]'); await p.fill('[name=from]', '2026-12-24'); await p.fill('[name=to]', '2026-12-24'); await p.click('#own .b'); assert.match(await T(p, '#rows'), /No transactions here/); assert.equal(await total(p), 'RM2,175.50'); await p.fill('[name=from]', '2026-01-01'); await p.fill('[name=to]', '2026-10-10'); await p.click('#own .b'); assert.match(await T(p, '#rows'), /Account opened/);
  },
  async 'open a new account, with wrong inputs first'() {
    const p = await open({ hash: '#/accounts' }); await p.click('[data-act=newAccount]'); await p.click('#fresh .go'); assert.equal(await T(p, '#fresh .msg'), 'Enter a name'); await p.fill('[name=name]', 'maya'); await p.click('#fresh .go'); assert.match(await T(p, '#fresh .msg'), /already used/); await p.fill('[name=name]', '<i>Lee'); await p.fill('[name=first]', '-50'); await p.click('#fresh .go'); assert.match(await T(p, '#fresh .msg'), /from RM10/); await p.fill('[name=first]', '75.5'); await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.body.dataset.page === 'send'); assert.equal(await T(p, '.have > p'), '<i>Lee, you have'); assert.equal(await total(p), 'RM75.50'); assert.equal(await p.locator('[data-to]').count(), 4); await go(p, '#/history'); assert.equal(await T(p, '#that small'), '12:00'); assert.match(await T(p, '#rows'), /Account opened/);
  },
  async 'the daily limit'() {
    const p = await open({ hash: '#/more' }); await p.fill('[name=limit]', 'lots'); await p.click('#limit .go'); assert.match(await T(p, '#limit .msg'), /for example 500/); await p.fill('[name=limit]', '20000'); await p.click('#limit .go'); assert.match(await T(p, '#limit .msg'), /highest limit/); await p.fill('[name=limit]', '60'); await p.click('#limit .go'); assert.equal(await T(p, '#left'), 'RM60.00 left today');
    await go(p, '#/'); await type(p, ['4', '0', '00']); await slide(p); await p.click('text=Send more'); await type(p, ['2', '1', '00']); assert.equal(await T(p, '#slideText'), 'Your daily limit leaves RM20.00 for today'); await go(p, '#/more'); assert.equal(await T(p, '#left'), 'RM20.00 left today');
  },
  async 'reset asks first'() { const p = await open({ hash: '#/cash' }); await p.click('text=RM100'); await p.click('#ok'); await go(p, '#/more'); await p.click('[data-act=askReset]'); await p.click('text=Keep my changes'); await go(p, '#/'); assert.equal(await total(p), 'RM2,390.50'); await go(p, '#/more'); await p.click('[data-act=askReset]'); await p.click('[data-act=doReset]'); await p.waitForFunction(() => document.body.dataset.page === 'send'); assert.equal(await total(p), 'RM2,290.50'); },
  async 'two tabs cannot spend the same money'() {
    const a = await open(), b = await open({ context: a.context() }); await a.evaluate(k => { const f = localStorage.getItem(k); return f; }, KEY); await go(a, '#/more'); await a.fill('[name=limit]', '10000'); await a.click('#limit .go'); await b.waitForFunction(k => JSON.parse(localStorage.getItem(k)).accounts[0].limit === 1000000, KEY); await go(a, '#/'); for (const p of [a, b]) { await p.keyboard.type('200000'); }
    await slide(a); assert.equal(await total(a), 'RM290.50'); await b.waitForFunction(() => document.querySelector('#total').textContent === 'RM290.50'); assert.equal(await T(b, '#slideText'), 'That is more than you have');
  },
  async 'damaged saved data falls back to the samples'() { const p = await open({ init: `localStorage.setItem('${KEY}', '{"v":1,"broken"')` }); assert.match(await T(p, '#notice'), /could not be read/); assert.equal(await total(p), 'RM2,290.50'); },
  async 'blocked storage is explained'() { const p = await open({ init: `Storage.prototype.setItem = () => { throw new Error('full') }` }); await type(p, ['5', '00']); await slide(p); assert.equal(await T(p, '.done h1'), 'RM5.00 sent to Dev'); assert.match(await T(p, '#notice'), /not saving/); },
  async 'back button, unknown address and page titles'() { const p = await open({ hash: '#/nowhere' }); assert.equal(await p.title(), 'Send · Mobile Banking'); await p.click('nav >> text=History'); await p.click('nav >> text=Cash'); await p.goBack(); await p.waitForFunction(() => document.body.dataset.page === 'history'); assert.equal(await p.title(), 'History · Mobile Banking'); },
  async 'with animation switched on'() { const p = await open({ motion: 'no-preference' }); await type(p, ['5', '0', '00']); await slide(p); await p.waitForTimeout(1000); assert.equal(await total(p), 'RM2,240.50'); await go(p, '#/cash'); await p.click('text=RM100'); await p.click('#ok'); await p.waitForTimeout(1000); assert.equal(await total(p), 'RM2,340.50'); },
};
const sizes = [[320, 640], [390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1440], [600, 500]];
for (const [w, h] of sizes) flows[`fits ${w}x${h}`] = async () => {
  const p = await open({ w, h, touch: w < 900 });
  const check = async name => {
    await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${OUT}/${w}-${name}.png` });
    const bad = await p.evaluate(() => {
      const out = [], seen = e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; };
      if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
      for (const e of document.querySelectorAll('button,a,input:not([type=range]),h1:not(.sr),h2,p,label')) { if (!seen(e) || e.closest('.skip')) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > innerWidth + 1) out.push(`cut off: ${e.textContent.slice(0, 30)}`); if (e.matches('button,a') && (r.height < 35 || r.width < 35)) out.push(`too small: ${e.textContent.slice(0, 20) || e.id} ${r.width | 0}x${r.height | 0}`); }
      const area = document.querySelector('#slide,#ok'); if (area && !document.querySelector('dialog[open]')) { const nav = document.querySelector('nav').getBoundingClientRect(), r = area.getBoundingClientRect(), floor = nav.top > innerHeight / 2 ? nav.top : innerHeight; if (r.bottom > floor + 1 && (innerHeight >= 700 || innerHeight === 390)) out.push('the main button is below the screen'); }
      const top = [...document.querySelectorAll('header a, nav a')].filter(seen), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; for (const a of top) for (const b of document.querySelectorAll('header a, nav a, .who button, .now p, .choose h1, .plain h1, .have p')) if (a !== b && seen(b) && hit(a.getBoundingClientRect(), b.getBoundingClientRect()) && getComputedStyle(a.closest('nav,header')).position !== 'fixed') out.push(`overlap: ${a.textContent} / ${b.textContent.slice(0, 20)}`);
      const k = document.querySelector('.choose .kite'); if (k && seen(k)) for (const b of document.querySelectorAll('.choose h1, .people button')) if (hit(k.getBoundingClientRect(), b.getBoundingClientRect())) out.push(`the kite covers ${b.textContent}`);
      return out;
    });
    assert.deepEqual(bad, [], `${name}: ${bad.join('; ')}`);
  };
  await p.keyboard.type('5000'); await check('send'); await p.click('#latest button', { timeout: 300 }).then(async () => { await check('receipt'); await p.click('[data-act=close]'); }, () => {}); await p.focus('#knob'); await p.keyboard.press('Enter'); await check('sent');
  await go(p, '#/cash'); await p.click('[data-quick="10000"]'); await check('cash'); await go(p, '#/history'); await p.focus('#walk'); await p.keyboard.press('ArrowLeft'); await check('history'); await p.click('[data-range=own]'); await check('dates'); await go(p, '#/more'); await check('more'); await go(p, '#/accounts'); await check('accounts');
};

const only = process.argv[2], jobs = Object.entries(flows).filter(([n]) => !only || n.includes(only)), all = jobs.length; let passed = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) { const [name, run] = jobs.shift(), before = failures.length; try { await run(); passed++; console.log(`✔ ${name}`); } catch (e) { failures.push(name); console.log(`✘ ${name}\n   ${e.message.split('\n').slice(0, 9).join('\n   ')}`); } if (failures.length > before + 1) console.log('   ', failures.slice(before)); } }));
console.log(`${passed} of ${all} passed in ${Math.round((Date.now() - started) / 1000)}s`); if (failures.length) console.log('Problems:', [...new Set(failures)]);
await browser.close(); server.kill(); process.exit(failures.length ? 1 : 0);
