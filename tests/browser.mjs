// Drives the built site in Chrome and checks what it shows against data/.
// Usage: node tests/browser.mjs URL   (exits 1 if any check fails)
// Needs Google Chrome, or CHROME=path to another Chromium. SHOTS=folder saves screenshots; DATA=folder reads data/ and public/data/ from another copy of the project; ONLY=round390,record runs some parts.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitLetter } from '../server/reader.js';
import { parts } from '../server/parts.js';

const URL_ = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '');
const SHOTS = process.env.SHOTS;
const DATA = process.env.DATA ?? fileURLToPath(new URL('..', import.meta.url));
const json = (f) => JSON.parse(readFileSync(join(DATA, f)));
const pairs = new Map(json('data/pairs.json').map((p) => [p.id, p]));
const readings = new Map(json('data/readings.json').map((r) => [r.id, r]));
const key = new Map(Object.values(json('data/pair-key.json')).map((k) => [k.id, k.sentBack]));
const test = json('data/pair-test.json');
const index = json('public/data/index.json');
const seats = json('public/data/seats.json');
const saved = json('data/saved-readings.json').examples;

const faults = [];
let checks = 0;
const ok = (yes, where, what) => { checks++; if (!yes) { faults.push(`${where}: ${what}`); console.log(`  FAIL ${where}: ${what}`); } return !!yes; };
const same = (got, want, where, what) => ok(got === want, where, `${what}: page has ${JSON.stringify(got)?.slice(0, 160)}, data has ${JSON.stringify(want)?.slice(0, 160)}`);
const other = (s) => (s === 'A' ? 'B' : 'A');
const day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const letterText = (l) => flat(l.flat().map((s) => s.t).join(' '));
const shorter = (p) => (p.firstWords === p.secondWords ? 0.5 : +(p.firstWords < p.secondWords));

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
async function open(width, height, more = {}) {
  const context = await browser.newContext({ viewport: { width, height }, ...more });
  const page = await context.newPage();
  page.errors = [];
  page.on('console', (m) => m.type() === 'error' && !/\/desk\/scene\/stamp\//.test(m.location().url) && page.errors.push(`${m.text()} ${m.location().url}`)); // the stamp has a plain motion for when its film does not load
  page.on('pageerror', (e) => page.errors.push(String(e)));
  return page;
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const noErrors = (page, where) => { ok(!page.errors.length, where, `console errors: ${page.errors.join(' | ')}`); page.errors.length = 0; };
const noSideways = async (page, where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where, 'the page scrolls sideways');
const settled = (page) => page.waitForSelector('.letter, .alone, .page, .yl, .opening');

/** One letter as shown, without our own small labels. */
const shown = (page, side) => page.evaluate((s) => {
  const el = document.querySelector(`.letter[aria-label="Letter ${s}"]`), text = el.querySelector('.text'), flat = (x) => x.replace(/\s+/g, ' ').trim();
  const seen = [...text.querySelectorAll('[data-n]')].filter((x) => getComputedStyle(x).display !== 'none');
  return {
    text: flat(seen.map((x) => x.textContent).join(' ')), sentences: seen.length,
    folded: +(text.querySelector('.fold button[aria-expanded=false]')?.textContent.match(/^(\d+) more/)?.[1] ?? 0),
    marks: [...el.querySelectorAll('mark')].map((x) => x.textContent), point: [...el.querySelectorAll('.point')].map((x) => flat(x.textContent)),
    returned: !!el.querySelector('.returned'), size: getComputedStyle(text).fontSize,
  };
}, side);
/** Open whatever is folded in both letters, and wait for the page to finish doing so itself. */
async function unfold(page) {
  for (let i = 0; i < 12; i++) {
    const left = await page.$$eval('.fold button[aria-expanded=false]', (l) => { l.forEach((b) => b.click()); return l.length; });
    if (!left && i) return; await page.waitForTimeout(100);
  }
}
const press = (page, side) => page.click(`.choice:text-is("${side} was sent back")`);
const NEXT = 'button:text-is("Next petition"), button:text-is("See what they left out")';
/** Choose, and stay with it if the AI objects. */
async function answer(page) {
  await page.click('.choice >> nth=0'); await page.waitForSelector('.doubt, .verdict');
  if (await page.$('.doubt')) await page.click('.doubt button >> nth=0');
  await page.waitForSelector('.verdict');
}
/** From a ruling to the next petition, past the counts when they come first. */
async function onward(page) {
  await page.click(NEXT);
  if (await page.waitForSelector('.lesson', { timeout: 700 }).catch(() => null)) await page.click('.lesson button:text-is("Next petition")');
}
/** Is this control really there to press: on the page, not covered, big enough? */
const pressable = async (page, selector) => { let is; for (let i = 0; i < 12; i++) { is = await reach(page, selector); if (is === true) break; await page.waitForTimeout(200); } return is; }; // papers may still be moving
const reach = (page, selector) => page.$eval(selector, (b) => {
  b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight + 1 && b.offsetHeight >= 44 && (hit === b || b.contains(hit)) || `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)} of ${innerWidth}x${innerHeight}, on top: ${hit?.className || hit?.tagName}`;
}).catch(() => 'not found');

/** On a loaded pair page: read both letters, choose, and check everything the ruling says. */
async function playOne(page, id, wrong, where) {
  const p = pairs.get(id), k = readings.get(id), r = k.reading, back = key.get(id), second = other(back);
  const on = (s) => (s === back ? p.first : p.second);
  same(await page.textContent('h1'), p.request, where, 'request');
  same(flat(await page.textContent('.prompt .count')), `${p.signatures.toLocaleString('en-GB')} people asked:`, where, 'signatures');
  ok(!(await page.$('.returned, .point, mark, .verdict')), where, 'something gives the answer away before the choice');
  for (const s of 'AB') {
    const v = await shown(page, s);
    ok(v.sentences > 0, where, `letter ${s} is empty`);
    same(v.sentences + v.folded, on(s).flat().length, where, `letter ${s} sentences shown and folded`);
  }
  same((await shown(page, 'A')).size, (await shown(page, 'B')).size, where, 'type size of the two letters');
  const guess = wrong ? second : back;
  await press(page, guess);
  if (r.pick !== guess) { // the AI objects, shows its sentence, and leaves the choice open
    await page.waitForSelector('.doubt');
    const why = flat(await page.textContent('.doubt')), its = r.best.length && on(guess).flat().find((s) => s.n === r.best[0]).t;
    ok(why.includes(`You say letter ${guess}. Claude Haiku says letter ${r.pick}, and it is ${r.sure} out of 100 sure.`), where, 'what the AI says when it disagrees');
    ok(!its || why.includes(flat(its)), where, 'the AI’s sentence when it disagrees');
    ok(!(await page.$('.returned, .point, mark, .verdict')), where, 'the ruling shows before the second choice');
    await page.click(`.doubt button:text-is("Stay with ${guess}")`);
  } else ok(!(await page.$('.doubt')), where, 'the AI objects although it agrees');
  await page.waitForSelector('.verdict');
  const turn = await page.$('.turn') && await page.textContent('.turn'); same(!!turn, r.pick !== guess || r.pick !== back, where, 'line about Claude or staying');
  ok(r.pick === back || /Claude was wrong/.test(turn), where, 'the ruling does not say that Claude was wrong');
  same(flat(await page.textContent('.verdict h2')), wrong ? `MPs sent back letter ${back}, not letter ${second}.` : `Yes. MPs sent back letter ${back}.`, where, 'ruling');
  const said = flat(await page.textContent('.verdict'));
  ok(said.includes(`The first reply is dated ${day(p.firstReply)}; letter ${second} followed on ${day(p.secondReply)}.`), where, 'dates');
  same(await page.getAttribute('.verdict dialog a', 'href'), p.url, where, 'petition link');
  ok(said.includes(`It picked letter ${r.pick}, ${r.sure} out of 100 sure. ${r.pick === back ? 'That matches' : 'That does not match'} the MPs.`), where, 'the AI’s pick and sureness');
  const best = r.best.length ? on(other(r.pick)).flat().find((s) => s.n === r.best[0])?.t : null;
  ok(r.best.length === 0 || best, where, 'best sentence number is not in the letter');
  const k2 = json(`public/data/pairs/${id}.json`).key, keySentence = k2 && p.second.flat().find((x) => x.n === k2.n);
  await unfold(page);
  for (const s of 'AB') {
    const v = await shown(page, s);
    same(v.text, letterText(on(s)), where, `letter ${s} word for word`);
    same(v.returned, s === back, where, `returned mark on letter ${s}`);
    same(v.marks.join('¶'), s === back || !k2 ? '' : keySentence.new.map(([a, b]) => keySentence.t.slice(a, b)).join('¶'), where, `marked words in letter ${s}`);
    same(v.point.join('¶'), best && s === other(r.pick) ? flat(best) : '', where, `underlined sentence in letter ${s}`);
  }
  // the sentence shown beside the ruling
  const slip = await page.$('.slip blockquote');
  ok(slip || !k2, where, 'no key sentence');
  if (!k2) { // no sentence settles it: the summary line stands in, and says so
    same(slip && flat(await slip.textContent()), p.secondSummary && flat(p.secondSummary), where, 'summary line in place of a key sentence');
    ok(p.secondSummary ? /The petition page prints this above the letter/.test(said) : /no single new sentence/.test(said), where, 'the page does not say why there is no key sentence');
  }
  // our own reading of the rule: a marked word is never part of four words in a row that the first letter also has
  const bare = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const first = p.first.flat().flatMap((x) => x.t.split(/\s+/).map(bare)).filter(Boolean), runs = new Set(first.map((_, i) => first.slice(i, i + 4).join(' ')));
  for (const x of p.second.flat()) {
    const w = [...x.t.matchAll(/\S+/g)].filter((m) => bare(m[0])), old = w.map(() => false);
    w.forEach((_, i) => { if (i + 4 <= w.length && runs.has(w.slice(i, i + 4).map((m) => bare(m[0])).join(' '))) old.fill(true, i, i + 4); });
    const bad = w.filter((m, i) => old[i] && x.new.some(([a, b]) => m.index >= a && m.index < b));
    ok(!bad.length, where, `sentence ${x.n}: marked although the first letter has it in a run of four: ${bad.map((m) => m[0]).join(' ')}`);
    // words that are clearly new (whole sentence shares nothing) must be marked
    if (!x.same && w.length > 3 && !old.some(Boolean) && !first.join('').includes(w.map((m) => bare(m[0])).join(''))) ok(x.new.length > 0, where, `sentence ${x.n} shares no run with the first letter but has no marks`);
  }
  if (slip && k2) {
    const s = p.second.flat().find((x) => x.n === k2.n);
    same(flat(await slip.textContent()), flat(s.t), where, 'key sentence');
    same(k2.by === 'ai', k.right && r.best[0] === k2.n, where, 'who chose the key sentence');
    const norm = (t) => ` ${t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
    for (const m of await slip.$$eval('mark', (l) => l.map((x) => x.textContent))) ok(!norm(letterText(p.first)).includes(norm(m)), where, `“${m}” is marked as not in the first letter, but it is there`);
  }
  await noSideways(page, where);
}

async function round(width, height) {
  const where = `round ${width}px`, page = await open(width, height);
  await page.goto(`${URL_}/play`); await settled(page);
  const t = { you: 0, ai: 0, short: 0 }, tally = () => page.textContent('.after');
  for (let i = 0; i < index.round.length; i++) {
    const id = index.round[i], wrong = i % 3 === 1, at = `${where} ${i + 1} (${id})`, last = i === index.round.length - 1;
    await page.waitForFunction((r) => document.querySelector('.prompt:not(.told) h1')?.textContent === r, pairs.get(id).request);
    await shot(page, `${width}-${i + 1}-ask`);
    await playOne(page, id, wrong, at);
    t.you += +!wrong; t.ai += +readings.get(id).right; t.short += shorter(pairs.get(id));
    const said = flat(await tally());
    ok(said.includes(`So far: you ${t.you} of ${i + 1}, the AI ${t.ai} of ${i + 1}`), at, `tally: ${said.slice(0, 130)}`);
    await page.waitForTimeout(2600); await shot(page, `${width}-${i + 1}-ruling`);
    if (i === 2 || last) {
      await page.click('text="See what they left out"'); await page.waitForSelector('.lesson'); await page.waitForTimeout(1500); await shot(page, `${width}-${i + 1}-counts`);
      const c = json('data/patterns.json'), rows = await page.$$eval('.lesson tbody tr', (l) => l.map((r) => [...r.querySelectorAll('td b')].map((x) => x.textContent).join()));
      same(rows.join(' '), [c.refusal, c.understands, c.committed, c.money].map((x) => `${x.first},${x.second}`).join(' '), at, 'the counts');
      same(await page.$$eval('.lesson .big b', (l) => l.map((x) => +x.textContent).join()), `${c.refusal.first},${c.refusal.second}`, at, 'the two large counts');
      await noSideways(page, `${at} counts`);
      for (const b of ['a:text-is("Bring your own letter")', last ? 'button:text-is("Play the round again")' : 'button:text-is("Next petition")']) same(await pressable(page, `.lesson ${b}`), true, at, `counts: ${b}`);
      await page.click(last ? 'text="Play the round again"' : 'text="Next petition"');
    } else await page.click('text="Next petition"');
  }
  await page.waitForSelector('.choice:enabled'); same(await page.textContent('h1'), pairs.get(index.round[0]).request, where, 'petition after starting again');
  await answer(page); ok(/of 1, the AI/.test(await tally()), where, 'score is not reset by starting again');
  same(t.ai, test.openingRound.ai, where, 'AI right in the round');
  same(t.short, test.openingRound.shorter, where, 'shorter letter right in the round');
  noErrors(page, where);
  await page.context().close();
}

/** Every petition at every size: the title fits, both letters use one type size, Claude's note can be read and pressed, and so can the ruling. */
async function sizes() {
  const wide = [[1440, 900], [1920, 1080], [1366, 768], [1280, 720], [1024, 768], [820, 1180], [390, 844], [360, 640]];
  if (process.env.SIZE) wide.splice(0, wide.length, ...wide.filter(([w]) => process.env.SIZE.split(',').includes(String(w))));
  const todo = wide.flatMap((s) => [...pairs.keys()].map((id) => [s, id]));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = todo.pop());) {
      const [[w, h], id] = job, where = `/pair/${id} at ${w}x${h}`, page = await open(w, h, { reducedMotion: 'reduce' });
      try {
        await page.goto(`${URL_}/pair/${id}`); await page.waitForSelector('.choice'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(80);
        const t = await page.evaluate(() => {
          const h = document.querySelector('h1'), r = h.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(h); const b = g.getBoundingClientRect();
          const letters = [...document.querySelectorAll('.letter')].map((l) => l.getBoundingClientRect());
          return { left: b.left, right: b.right, box: r.right, bottom: b.bottom, top: b.top, letter: Math.min(...letters.map((l) => l.top)), under: document.querySelector('header.top').getBoundingClientRect().bottom, size: parseFloat(getComputedStyle(h).fontSize), type: [...document.querySelectorAll('.text')].map((x) => parseFloat(getComputedStyle(x).fontSize)) };
        });
        ok(t.left >= 0 && t.right <= w - 16, where, `the title runs to ${Math.round(t.right)} of ${w}`);
        ok(t.top >= t.under - 1 && t.bottom <= t.letter + 8, where, `the title sits at ${Math.round(t.top)} to ${Math.round(t.bottom)}, under the bar at ${Math.round(t.under)} or over the letters at ${Math.round(t.letter)}`);
        ok(t.size >= 18, where, `the title shrinks to ${t.size}px`);
        ok(t.type[0] === t.type[1], where, `letters in ${t.type.join(' and ')}px`); ok(t.type[0] >= 14, where, `letters in ${t.type[0]}px`);
        for (const s of 'AB') same(await pressable(page, `.choice:text-is("${s} was sent back")`), true, where, `${s} was sent back`);
        const pick = readings.get(id).reading.pick;
        await press(page, other(pick)); await page.waitForSelector('.doubt'); await page.waitForTimeout(250);
        const n = await page.$eval('.doubt', (d) => {
          const r = d.getBoundingClientRect(), q = d.querySelector('blockquote'), p = d.querySelector('.pick').getBoundingClientRect(), qr = q?.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top + scrollY, page: document.documentElement.scrollHeight, bottom: r.bottom + scrollY, cut: d.scrollHeight - d.clientHeight, over: qr ? qr.bottom - p.top : 0, small: Math.min(...[...d.querySelectorAll('p, blockquote, button')].map((x) => parseFloat(getComputedStyle(x).fontSize))) };
        });
        ok(n.left >= -2 && n.right <= w + 2 && n.top >= 0 && n.bottom <= n.page + 2, where, `Claude’s note leaves the page: ${JSON.stringify(n)}`);
        ok(n.cut <= 2 && n.over <= 0, where, `the words of Claude’s note are cut or run over its buttons: ${JSON.stringify(n)}`);
        ok(n.small >= 13, where, `Claude’s note is set in ${n.small}px`);
        for (const b of [`Stay with ${other(pick)}`, `Switch to ${pick}`]) same(await pressable(page, `.doubt button:text-is("${b}")`), true, where, b);
        if (id === 632748) await shot(page, `note-${w}`);
        await page.click(`.doubt button:text-is("Switch to ${pick}")`); await page.waitForSelector('.verdict'); await page.waitForTimeout(400);
        same(await pressable(page, '.after .btn'), true, where, 'the button after the ruling');
        ok(await page.waitForFunction(() => { const x = document.querySelector('.verdict h2'), r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && x.checkVisibility({ opacityProperty: true, visibilityProperty: true }); }, null, { timeout: 4000 }).catch(() => null), where, 'the ruling does not show');
        same(await pressable(page, '.verdict > .quiet'), true, where, 'How do we know?');
        const hit = await page.evaluate(() => { const box = (s) => document.querySelector(s)?.getBoundingClientRect(), a = box('.slip'), b = box('.after .btn'), c = box('.verdict h2'), q = box('.verdict > .quiet'); const over = (x, y) => x && y && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 4 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 4; return [over(a, b) && 'the strip covers the button', over(a, c) && 'the strip covers the ruling', over(q, b) && 'How do we know? lies on the button'].filter(Boolean).join(); });
        ok(!hit, where, hit); if (id === 632748) await shot(page, `ruling-${w}`);
        await noSideways(page, where);
      } catch (e) { ok(false, where, String(e).split('\n')[0]); }
      noErrors(page, where); await page.context().close();
    }
  }));
}

async function everyPair() {
  const todo = [...pairs.keys()];
  await Promise.all(Array.from({ length: 6 }, async () => {
    const page = await open(360, 780, { reducedMotion: 'reduce' });
    for (let id; (id = todo.shift());) {
      const where = `/pair/${id}`;
      try {
        await page.goto(`${URL_}/pair/${id}`); await settled(page);
        await noSideways(page, where);
        await playOne(page, id, id % 2 === 0, where);
      } catch (e) { ok(false, where, String(e).split('\n')[0]); }
      noErrors(page, where);
    }
    await page.context().close();
  }));
}

async function moving() {
  const page = await open(1360, 850), where = 'moving about';
  const h1 = () => page.textContent('h1').catch(() => null);
  await page.goto(`${URL_}/play`); await settled(page);
  for (const [text, path] of [['Find', '/find'], ['AI’s record', '/record'], ['Your letter', '/your-letter'], ['Play', '/play']]) {
    await page.click(`nav a:text-is("${text}")`); await settled(page);
    same(new URL(page.url()).pathname, path, where, `${text} link`);
    same(await page.getAttribute('nav [aria-current]', 'href'), path, where, 'current page mark');
    const before = await h1();
    ok((await page.$$('h1')).length === 1, path, 'should have one h1');
    await noSideways(page, path);
    await page.reload(); await settled(page);
    same(await h1(), before, path, 'heading after reload');
    await shot(page, `page-${text}`.replace(/\W+/g, '-'));
  }
  await page.goBack(); await page.waitForSelector('.yl'); await page.goBack(); await page.waitForSelector('.tally');
  await page.goForward(); await page.waitForSelector('.yl');
  noErrors(page, where);
  await page.goto(`${URL_}/no-such-page`); await settled(page);
  ok(/no page here/i.test(await page.textContent('main')), '/no-such-page', 'no message');
  await page.goto(`${URL_}/pair/999`); await settled(page);
  ok(/do not have a pair/i.test(await page.textContent('main')), '/pair/999', 'an unknown petition is not explained');
  await page.goto(`${URL_}/pair/624406`); await settled(page); ok((await page.title()).includes(pairs.get(624406).request), '/pair/624406', 'the tab does not name the petition');
  await page.context().close();
}

async function findPage() {
  const page = await open(360, 780), where = '/find';
  await page.goto(`${URL_}/find`); await settled(page);
  const rows = (n) => page.$$eval(`.found >> nth=${n} >> li`, (l) => l.map((x) => [x.querySelector('a').getAttribute('href'), x.querySelector('span').textContent]));
  same((await page.$$('.found li')).length, pairs.size, where, 'petitions listed');
  await page.waitForFunction((n) => document.querySelectorAll('#seats option').length === n, Object.keys(seats).length);
  const seat = page.locator('input[list]'), words = page.locator('input[type=search]');
  for (const name of ['Bath', 'Ynys Môn', 'Aberdeen South', 'Islington North', 'Na h-Eileanan an Iar'].filter((n) => seats[n])) {
    await seat.fill(`  ${name.toLowerCase()} `);
    same(JSON.stringify(await rows(0)), JSON.stringify(seats[name].map(([id, n]) => [`/pair/${id}`, `${n.toLocaleString('en-GB')} people here signed`])), where, name);
    await noSideways(page, `${where} ${name}`);
  }
  for (const [typed, has] of [['Manchester', 'Manchester Central'], ['Ely', 'Ely and East Cambridgeshire']]) {
    await seat.fill(typed);
    if (!Object.keys(seats).includes(has)) continue;
    ok(await page.isVisible(`.near button:text-is("${has}"), h2:text-is("Most signed in ${has}")`), where, `"${typed}" does not offer ${has}`);
    if (await page.isVisible(`.near button:text-is("${has}")`)) { await page.click(`.near button:text-is("${has}")`); ok(await page.isVisible(`h2:text-is("Most signed in ${has}")`), where, `choosing ${has} does nothing`); }
  }
  await seat.fill('ynys mon'); ok(await page.isVisible('h2:text-is("Most signed in Ynys Môn")'), where, 'Ynys Mon without the accent is refused');
  for (const odd of ['', ' ', '.', '***', 'a', 'and', '<b>', '东京', 'x'.repeat(3000)]) { await seat.fill(odd); ok(await page.isVisible('h1'), where, `"${odd.slice(0, 9)}" breaks the page`); await noSideways(page, `${where} "${odd.slice(0, 9)}"`); }
  await seat.fill('zzzzqq'); ok(await page.isVisible('text=/No constituency/'), where, 'no message for an unknown constituency');
  await seat.fill('');
  for (const w of ['school', 'NHS', '2026', 'school toilet', '(', '\\', '<img src=x onerror=alert(1)>', 'x'.repeat(3000)]) {
    await words.fill(w);
    const want = index.pairs.filter((p) => w.toLowerCase().split(/\s+/).every((t) => `${p.request} ${p.department ?? ''} ${p.year}`.toLowerCase().includes(t))).length;
    same((await page.$$('.found li')).length, want, where, `matches for "${w.slice(0, 30)}"`);
    if (!want) ok(await page.isVisible('text=Nothing matches'), where, `no message for "${w.slice(0, 30)}"`);
    await noSideways(page, `${where} "${w.slice(0, 30)}"`);
  }
  noErrors(page, where);
  await page.context().close();
}

async function record() {
  const page = await open(1360, 850), where = '/record';
  await page.goto(`${URL_}/record`); await settled(page);
  same(await page.textContent('h1'), `The AI picked the letter MPs sent back in ${test.all.ai} of ${test.all.pairs} petitions`, where, 'heading');
  const pct = (n) => Math.round(n * 100), cell = (k, n, i) => `${k} (${pct(k / n)}%, range ${pct(i[0])} to ${pct(i[1])}%)`;
  const rows = await page.$$eval('tbody tr', (r) => r.map((x) => [...x.children].slice(1).map((c) => c.textContent.trim())));
  ['all', 'lengthBalanced', 'secondNotLonger', 'beforeElection', 'afterElection'].forEach((k, i) => {
    const t = test[k];
    same(rows[i].join('; '), [t.pairs, cell(t.ai, t.pairs, t.aiInterval), cell(t.shorter, t.pairs, t.shorterInterval)].join('; '), where, k);
  });
  const all = [...pairs.values()], right = (p) => readings.get(p.id).right;
  same((await page.$$eval('.tally > div > p', (l) => l.map((x) => +x.textContent.split(', ').pop()))).join(), [
    all.filter((p) => right(p) && shorter(p) === 1), all.filter((p) => right(p) && shorter(p) < 1),
    all.filter((p) => !right(p) && shorter(p) === 1), all.filter((p) => !right(p) && shorter(p) < 1)].map((l) => l.length).join(), where, 'four groups');
  same((await page.$$('.marks i')).length, pairs.size, where, 'marks drawn');
  const body = flat(await page.textContent('main'));
  ok(body.includes(`just one of the two was right in ${test.aiOnlyRight + test.shorterOnlyRight} petitions, and it was the AI in ${test.aiOnlyRight} of them`), where, 'disagreements');
  ok(body.includes(`words from the petition’s title, gets ${test.titleRule}.`), where, 'title rule');
  const judged = (v) => json('data/sentence-check.json').items.filter((x) => x.answers === v).length;
  ok(body.includes(`${judged('yes')} answered the request in full, ${judged('in part')} in part and ${judged('no')} did not`), where, 'the sentence check');
  for (const [low, high] of [[80, 100], [65, 79], [50, 64]]) { const l = all.filter((p) => readings.get(p.id).reading.sure >= low && readings.get(p.id).reading.sure <= high); ok(body.includes(`${l.filter(right).length} of ${l.length} right when it said ${low} to ${high}`), where, `right when ${low} to ${high} sure`); }
  same((await page.$$eval('.misses a', (l) => l.map((a) => +a.getAttribute('href').split('/').pop()))).join(), all.filter((p) => !right(p)).map((p) => p.id).join(), where, 'the misses');
  noErrors(page, where);
  await page.context().close();
}

/** Text whose real colours fall under 4.5:1 (3:1 when large). Text over a picture is left out. */
const faint = (page) => page.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (v) => { c.clearRect(0, 0, 1, 1); c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (v) => { const [r, g, b] = v.slice(0, 3).map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const out = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement;
    if (!n.data.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('noscript,datalist,script,.yl-heard,.skip')) continue;
    const st = getComputedStyle(el), stack = [];
    let picture = false;
    for (let e = el; e; e = e.parentElement) { const b = getComputedStyle(e), k = rgba(b.backgroundColor); if (b.backgroundImage !== 'none') { picture = true; break; } stack.push(k); if (k[3] === 1) break; }
    if (picture) continue;
    const bg = stack.reverse().reduce((a, b) => over(b, a), [255, 255, 255, 1]), fg = over(rgba(st.color), bg);
    const [x, y] = [lum(fg), lum(bg)].sort((a, b) => b - a), ratio = (x + 0.05) / (y + 0.05), size = parseFloat(st.fontSize);
    if (ratio < (size >= 24 || size >= 18.66 && +st.fontWeight >= 700 ? 3 : 4.5)) out.add(`${ratio.toFixed(2)} "${n.data.trim().slice(0, 40)}"`);
  }
  return [...out];
});
const headings = (page) => page.$$eval('h1,h2,h3,h4', (l) => l.filter((x) => x.checkVisibility()).map((x) => +x.tagName[1]));
async function readable(page, where) {
  const f = await faint(page); ok(!f.length, where, `low contrast: ${f.join(', ')}`);
  const h = await headings(page); ok(h[0] === 1 && h.every((x, i) => !i || x <= h[i - 1] + 1), where, `heading order ${h}`);
  const nameless = await page.$$eval('button,a,input,textarea,summary', (l) => l.filter((x) => x.checkVisibility() && !(x.textContent.trim() || x.getAttribute('aria-label') || x.labels?.length)).map((x) => x.outerHTML.slice(0, 80)));
  ok(!nameless.length, where, `controls without a name: ${nameless}`);
}

async function looks() {
  for (const [w, h] of [[1360, 850], [390, 800]]) {
    const page = await open(w, h, { reducedMotion: 'reduce' });
    for (const path of ['/', '/play', '/find', '/record', '/your-letter', '/pair/999']) {
      await page.goto(`${URL_}${path}`); await settled(page); await readable2(page, `${path} ${w}px`, path);
      // text twice the size, as a visitor may set it
      await page.addStyleTag({ content: 'html{font-size:200%}' });
      await noSideways(page, `${path} ${w}px, text at 200%`);
      await shot(page, `zoom-${w}${path.replace(/\W/g, '-')}`);
      if (path === '/play') { await answer(page); await noSideways(page, `ruling ${w}px, text at 200%`); await shot(page, `zoom-${w}-ruling`); }
    }
    await page.goto(`${URL_}/play`); await settled(page); await answer(page); await readable(page, `ruling ${w}px`);
    const moving = await page.evaluate(() => document.getAnimations().length); ok(!moving, `ruling ${w}px`, 'something moves although the visitor asked for less motion');
    await page.context().close();
  }
}
const readable2 = (page, where, path) => (path === '/pair/999' ? faint(page).then((f) => ok(!f.length, where, `low contrast: ${f.join(', ')}`)) : readable(page, where));

async function keyboard() {
  const page = await open(1360, 850), where = 'keyboard';
  await pretendLive(page);
  const at = () => page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e), b = e.getBoundingClientRect(); return { what: `${e.tagName} ${e.textContent.trim().slice(0, 40)}`, ring: [s, getComputedStyle(e, '::after')].some((x) => x.outlineStyle !== 'none' && parseFloat(x.outlineWidth) >= 2), seen: b.bottom > 0 && b.top < innerHeight && b.width > 0 }; });
  const tabTo = async (text, max = 40) => {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab'); const a = await at();
      if (a.what === 'BODY') continue;
      ok(a.ring, where, `no focus ring on ${a.what}`); ok(a.seen, where, `focus is off screen on ${a.what}`);
      if (a.what.endsWith(text)) return true;
    }
    return ok(false, where, `cannot reach "${text}" with Tab`);
  };
  await page.goto(`${URL_}/play`); await settled(page);
  await page.keyboard.press('Tab'); ok((await at()).what.includes('Skip'), where, 'the skip link is not first');
  await page.keyboard.press('Enter'); same(await page.evaluate(() => document.activeElement.id), 'main', where, 'skip link target');
  await tabTo('A was sent back'); await page.keyboard.press('Enter'); await page.waitForSelector('.doubt, .verdict'); await page.waitForTimeout(600);
  if (await page.$('.doubt')) { ok(await page.evaluate(() => document.activeElement.classList.contains('doubt')), where, 'focus does not land on the AI’s objection'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForSelector('.verdict'); await page.waitForTimeout(600); }
  ok(await page.evaluate(() => document.activeElement.classList.contains('verdict')), where, 'focus does not land on the ruling');
  await tabTo('How do we know?'); await page.keyboard.press('Enter'); ok(await page.isVisible('dialog[open]'), where, 'How do we know? does not open'); await page.keyboard.press('Escape'); ok(!(await page.isVisible('dialog[open]')), where, 'Escape does not close the note');
  await page.focus('.after .btn'); await page.keyboard.press('Enter'); await page.waitForSelector('.choice:enabled'); await page.waitForTimeout(300);
  same(await page.evaluate(() => document.activeElement.tagName), 'H1', where, 'focus after Next petition');
  await page.goto(`${URL_}/your-letter`); await settled(page);
  await tabTo(saved[0].label); await page.keyboard.press('Enter');
  await page.waitForSelector('.yl-result'); await page.waitForTimeout(100); same(await page.evaluate(() => document.activeElement.tagName), 'H1', where, 'focus on the result');
  await tabTo('Change this one'); await page.keyboard.press('Enter'); await page.waitForSelector('form');
  same(await page.evaluate(() => document.activeElement.tagName), 'H1', where, 'focus back on the form');
  noErrors(page, where);
  await page.context().close();
}

const pretendLive = (page) => page.route('**/api/read', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { live: true } }) : r.fallback()));

async function yourLetter() {
  const page = await open(390, 800), where = '/your-letter';
  await page.goto(`${URL_}/your-letter`); await settled(page);
  if (!(await (await page.request.get(`${URL_}/api/read`)).json()).live) {
    ok(await page.waitForSelector('.yl-off').catch(() => null), where, 'nothing says that new letters are not read'); ok(!(await page.$('#yl-letter')), where, 'a box to type in although new letters are not read');
  }
  await pretendLive(page);
  await page.goto(`${URL_}/your-letter`); await settled(page);
  const said = () => page.textContent('[role=alert]').catch(() => ''), send = () => page.click('text="Find the answer"');
  await send(); ok(/what you asked/i.test(await said()), where, 'no message when both are empty');
  same(await page.evaluate(() => document.activeElement.id), 'yl-question', where, 'focus on the empty question');
  await page.fill('#yl-question', 'Fix it'); await send(); ok(/at least 10/.test(await said()), where, 'no message for a short question');
  await page.fill('#yl-question', 'Please repair the broken lift in my block SECRETWORD'); await send(); ok(/letter they sent/i.test(await said()), where, 'no message for an empty letter');
  await page.fill('#yl-letter', '   \n '); await send(); ok(/letter they sent/i.test(await said()), where, 'blank space accepted as a letter');
  await page.fill('#yl-letter', 'x '.repeat(9000)); await send(); ok(/12,000/.test(await said()), where, 'no message for a long letter');
  ok(await page.isVisible('[role=alert]'), where, 'the message is hidden'); await noSideways(page, where);
  await page.fill('#yl-letter', 'Dear tenant, thank you for writing about the lift. SECRETWORD We are looking into <b>options</b> & will reply in due course.');
  await send(); await page.waitForFunction(() => document.querySelector('[role=alert], .yl-result'));
  if (await page.$('.yl-result')) console.log('  note: this server has a key, so the no-key message was not tested');
  else { ok(/not being read right now/.test(await said()), where, `new text without a key: ${await said()}`); same(await page.inputValue('#yl-question'), 'Please repair the broken lift in my block SECRETWORD', where, 'text kept after the message'); ok(await page.$eval('[role=alert]', (a) => { const b = a.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), where, 'the no-key message is off screen after pressing the button'); await shot(page, '390-letter-no-key'); page.errors.length = 0; }
  const kept = await page.evaluate(async () => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href, history.state, document.cookie, await caches.keys(), (await indexedDB.databases()).length]));
  ok(!kept.includes('SECRETWORD') && kept.endsWith('[],0]'), where, `something was stored: ${kept}`);
  for (const e of saved) {
    await page.goto(`${URL_}/your-letter`); await settled(page);
    await page.click(`button:text-is("${e.label}")`); await page.waitForTimeout(100);
    if (!(await page.$('.yl-result')) && await page.$('button:text-is("Find the answer"):not([aria-disabled=true])')) await send();
    await page.waitForSelector('.yl-result');
    const said = await page.$$eval('.yl-asked :is(.yl-q, .yl-back)', (l) => l.map((x) => x.textContent)); same(flat(said.join(' ')), flat(e.question), where, `${e.label}: question`);
    const rows = await page.$$eval('.yl-row', (l) => l.map((r) => [...r.querySelectorAll('.yl-near span')].map((x) => x.textContent))); same(rows.length, e.reading.asks.length, where, `${e.label}: things asked`);
    const every = splitLetter(e.letter).flat(); e.reading.asks.forEach((a, i) => same(rows[i].join('|'), a.sentences.map((n) => every[n - 1].t).join('|'), where, `${e.label}: sentences quoted for thing ${i + 1}`));
    const got = flat(await page.$eval('.yl-reply .sheet', (x) => { const c = x.cloneNode(true); c.querySelectorAll('.yl-heard').forEach((y) => y.remove()); return [...c.querySelectorAll('p')].map((p) => p.textContent).join(' '); }));
    same(got, flat(e.letter), where, `${e.label}: letter word for word`);
    const marks = () => page.$$eval('.yl-picked', (l) => l.map((x) => x.lastChild.data));
    const picked = await marks(); same(picked.length, new Set(e.reading.asks.flatMap((a) => a.sentences)).size, where, `${e.label}: sentences underlined`);
    await page.click('.yl-switch'); same((await marks()).length, 0, where, `${e.label}: underline switch`); await page.click('.yl-switch');
    await page.click('text="Yes, they did"'); ok(await page.isVisible('text=Then you have your answer'), where, `${e.label}: nothing after Yes`);
    await page.click('text="No, write back"'); await page.waitForSelector('#yl-draft');
    const ticks = await page.$$eval('.yl-parts input', (l) => l.map((x) => x.checked)), none = e.reading.asks.filter((a) => !a.sentences.length), start = (none.length ? none : e.reading.asks).map((a) => a.q - 1);
    ok(start.length < e.reading.asks.length || !(await page.isVisible('text=/We left out what/')), where, `${e.label}: says something was left out when nothing was`);
    const many = said.length > 1; ok((ticks.length > 0) === many, where, `${e.label}: ticks only where the question has parts`);
    same((await page.$$('.yl-row.open')).length, start.length, where, `${e.label}: parts called still open`);
    if (many) {
      same(ticks.map((x, i) => (x ? i : -1)).filter((i) => i >= 0).join(), start.join(), where, `${e.label}: parts ticked to begin with`);
      for (const b of await page.$$('.yl-parts input')) if (await b.isChecked()) await b.click();
      ok(!(await page.$('#yl-draft')) && await page.isVisible('text=Tick at least one part'), where, `${e.label}: a reply with nothing left open`);
      await page.click(`.yl-parts input >> nth=${e.reading.asks[0].q - 1}`); await page.waitForSelector('#yl-draft');
    }
    const draft = flat(await page.inputValue('#yl-draft'));
    ok(draft.includes(flat(e.question).slice(0, 40)) && (e.reading.asks[0].state ? e.reading.asks[0].sentences.map((n) => every[n - 1].t) : picked).every((t) => draft.includes(flat(t).replace(/^[•*-]\s*|[:;,.\s]+$/g, ''))), where, `${e.label}: the reply does not quote the question and the sentences`);
    let rest = draft; for (const t of picked) rest = rest.replace(flat(t), '');
    ok((await page.getAttribute('.yl-post a', 'href')).startsWith('mailto:?subject='), where, `${e.label}: email link`);
    ok(!/committee|MPs|Claude/.test(rest), where, `${e.label}: the reply says more than it should`);
    const boxes = await page.$$('.yl-parts input'), parts = await page.$$eval('.yl-parts label span', (l) => l.map((x) => x.firstChild.data)), k = e.reading.asks[0].q - 1;
    if (many) same(parts.join(' '), flat(e.question), where, `${e.label}: the parts are the question word for word`);
    const named = await page.inputValue('#yl-draft');
    ok(parts.length < 2 || named.includes(`plain answer to this part of my question:\n\n“${parts[k]}”`), where, `${e.label}: the marked part is not named`);
    ok(/quotes match/.test(await page.textContent('.yl-exact')), where, `${e.label}: the quotes are not checked`);
    if (picked[0]) { await page.fill('#yl-draft', named.replace(picked[0].slice(0, 40), `Never ${picked[0].slice(0, 40)}`)); ok(/no longer word for word: “.*Never /.test(await page.textContent('.yl-exact')), where, `${e.label}: a changed quote is not noticed`); }
    if (many) {
      await boxes[k].click(); ok((await page.inputValue('#yl-draft')).includes('Never ') || !picked[0], where, `${e.label}: marking a part threw away the visitor’s changes`);
      await boxes[k].click();
    }
    await page.click('text="Write it again from my marks"'); same(flat(await page.inputValue('#yl-draft')), draft, where, `${e.label}: written again from the marks`);
    await page.fill('#yl-draft', 'My own words'); await page.click('text="Copy the reply"'); ok(await page.waitForSelector('text=/Copied|select/').catch(() => null), where, `${e.label}: nothing after Copy`);
    await noSideways(page, `${where} ${e.label}`); await readable(page, `${where} ${e.label}`);
    await shot(page, `390-letter-${e.id}`);
  }
  await oneFlow(page);
  await page.click('text="Read another letter"'); same(await page.inputValue('#yl-letter'), '', where, 'Read another letter empties the box');
  noErrors(page, where);
  await page.context().close();
}

/** One thing asked: no ticks. Several: ticked where nothing was found. A made-up letter and reading, for the page only. */
async function oneFlow(page) {
  const letter = 'Dear tenant, thank you for writing. The lift will be mended on 14 January. Yours, the housing team.', where = 'one flow';
  const read = async (question, asks, pieces = parts(question)) => {
    const answers = [...new Set(asks.flatMap((a) => a.sentences))];
    await page.route('**/api/read', (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { live: true } }) : r.fulfill({ json: { paragraphs: splitLetter(letter), pieces, asks, answers, score: 50, source: 'live' } })));
    await page.goto(`${URL_}/your-letter`); await page.fill('#yl-question', question); await page.fill('#yl-letter', letter); await page.click('text="Find the answer"'); await page.waitForSelector('.yl-result');
    await page.click('text="No, write back"'); await page.waitForSelector('#yl-draft'); await page.waitForTimeout(700); return page.inputValue('#yl-draft');
  };
  let draft = await read('When will the lift be mended?', [{ q: 1, sentences: [2] }]);
  ok(!(await page.$('.yl-parts')), where, 'one question still has a tick step'); ok(/still need a plain answer to my question/.test(draft) && /1\. The answer itself/.test(draft), where, 'the reply to a when question');
  ok(await page.$eval('.yl-post h2', (h) => { const b = h.getBoundingClientRect(); return b.top >= 0 && b.bottom < innerHeight; }), where, 'the reply is off screen after No');
  draft = await read('Will you mend the lift? Will you refund us?', [{ q: 1, sentences: [2] }, { q: 2, sentences: [] }]);
  same((await page.$$eval('.yl-parts input', (l) => l.map((x) => x.checked))).join(), 'false,true', where, 'ticks'); ok(/this part of my question:\n\n“Will you refund us\?”/.test(draft) && /1\. Yes, and when it will happen\./.test(draft), where, 'the reply names the open part');
  ok(await page.isVisible('text=Claude found nothing about this in the letter.') && /found nothing for 1 of the 2/.test(await page.textContent('.yl-lead')), where, 'nothing says what was not found'); same(flat(await page.textContent('.yl-row.open .yl-q')), 'Will you refund us?Still open', where, 'open part');
  // One sentence, two things asked: the one Claude suggests was answered is not asked again, and one tap turns that round.
  draft = await read('Will you mend the lift, and will you refund us?', [{ q: 1, sentences: [2], state: 'answered' }, { q: 2, sentences: [], state: 'not_found' }], ['Will you mend the lift,', 'and will you refund us?']);
  same((await page.$$eval('.yl-parts input', (l) => l.map((x) => x.checked))).join(), 'false,true', where, 'ticks from the suggestions'); ok(/Thank you for answering this part of it:\n\n“Will you mend the lift”/.test(draft) && !/mend the lift/.test(draft.split('I still need')[1]), where, 'the reply asks again for what was answered');
  ok(/Claude suggests: looks answered/.test(await page.textContent('.yl-parts label')), where, 'the suggestion is not shown'); await readable(page, where); await noSideways(page, where);
  await page.click('.yl-parts label >> nth=0'); await page.click('.yl-parts label >> nth=1'); ok(/mend the lift/.test((await page.inputValue('#yl-draft')).split('I still need')[1]), where, 'one tap does not turn a suggestion round');
  draft = await read('Will you mend the lift?', [{ q: 1, sentences: [] }]); ok(/could not find an answer/.test(draft) && /could not find an answer/i.test(await page.textContent('h1')), where, 'nothing found');
}

/** The first screen: one real letter already read, one main button, and the game behind a quieter link. */
async function front() {
  const e = saved.find((x) => x.id === 'L08'), letter = splitLetter(e.letter), all = letter.flat(), first = e.reading.asks[0];
  for (const [w, h] of [[1440, 900], [1366, 768], [1024, 768], [820, 1180], [390, 844], [360, 640]]) {
    const page = await open(w, h), where = `front ${w}px`;
    await page.goto(`${URL_}/`); await settled(page); await page.waitForTimeout(300);
    same(flat(await page.textContent('.front-asked p')), parts(e.question)[first.q - 1], where, 'the question on the desk');
    same((await page.$$eval('.front-letter p', (l) => l.map((x) => x.textContent))).map(flat).join('|'), letter.map((p) => p.map((s) => s.t).join(' ')).join('|'), where, 'the letter word for word');
    same((await page.$$eval('.front-letter mark', (l) => l.map((x) => x.textContent))).join('|'), first.sentences.map((n) => all[n - 1].t).join('|'), where, 'the marked sentence is the one Claude picked');
    same((await page.$$('.opening .btn')).length, 1, where, 'main buttons'); ok(await pressable(page, '.opening .btn') === true, where, 'Check my letter cannot be pressed at once');
    const bottom = (s) => page.$eval(s, (x) => x.getBoundingClientRect().bottom); if (h > 700) ok(await bottom('.front-gap b') < h, where, 'the gap is below the first screen'); ok(await bottom('.front-asked') < h, where, 'the question is below the first screen');
    await noSideways(page, where); await readable(page, where); await shot(page, `front-${w}`);
    if (await page.isVisible('button.menu')) {
      await page.click('button.menu'); ok(await pressable(page, 'a.name') === true && await pressable(page, 'button.menu') === true, where, 'the open menu covers the title bar');
      for (const t of ['Play', 'Find', 'AI’s record', 'Your letter']) ok(await pressable(page, `nav a:text-is("${t}")`) === true, where, `${t} cannot be pressed in the menu`);
      await readable(page, `${where} menu`); await noSideways(page, `${where} menu`); await shot(page, `front-${w}-menu`); await page.click('button.menu'); ok(!(await page.isVisible('nav a')), where, 'the menu does not close');
    }
    await page.click('text="See the reply to this letter"'); await page.waitForSelector('.yl-result'); same(new URL(page.url()).pathname, '/your-letter', where, 'address of a ready letter');
    await page.waitForSelector('#yl-draft'); await page.waitForTimeout(700); ok(await page.$eval('.yl-post h2', (x) => { const b = x.getBoundingClientRect(); return b.top >= 0 && b.bottom < innerHeight * .6; }), where, 'the reply is not in view'); same(await page.getAttribute('text="No, write back"', 'aria-pressed'), 'true', where, 'No is chosen');
    if (w > 1151) {
      const inside = () => page.$eval('.yl-asked', (c) => c.scrollHeight <= c.clientHeight + 8 || getComputedStyle(c).overflowY === 'visible'); ok(await inside() || await page.isVisible('.yl-all'), where, 'questions are cut off and nothing says so');
      if (await page.isVisible('.yl-all')) { await page.click('.yl-all'); ok(await inside() && !(await page.$('.yl-all')), where, 'questions still cut off'); await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(100); ok(await page.evaluate(() => document.querySelector('.yl-asked').getBoundingClientRect().bottom <= document.querySelector('.yl-decide').getBoundingClientRect().top), where, 'the card covers the decision'); await noSideways(page, where); await readable(page, where); }
    }
    await nav(page, 'Play'); await page.waitForSelector('.choice');
    await page.click('a.name'); await page.waitForSelector('.opening'); await page.click('.opening .btn'); await page.waitForSelector('.yl-start'); ok(!(await page.$('.yl-result')), where, 'an old reading opens by itself');
    await page.goBack(); await page.waitForSelector('.opening'); await page.click('.front-play'); await page.waitForSelector('.choice'); noErrors(page, where); await page.context().close();
  }
}

/** Back, Forward and links lose nothing, and a petition opened from a link stays out of the round. */
async function goingBack() {
  const page = await open(1360, 850), where = 'going back';
  await page.goto(`${URL_}/pair/${index.round[1]}`); await settled(page); await answer(page);
  ok(!/So far/.test(await page.textContent('.after')), where, 'a single petition shows the round’s score');
  await page.click('nav a:text-is("Play")'); await page.waitForSelector('.choice'); await answer(page);
  ok(/of 1, the AI/.test(await page.textContent('.after')), where, 'a petition opened from a link counts in the round');
  await page.click('text=Next petition'); await page.waitForFunction((r) => document.querySelector('h1')?.textContent === r, pairs.get(index.round[1]).request);
  ok(await page.waitForSelector('.choice:enabled').catch(() => null), where, 'a petition opened from a link is already answered in the round');
  await page.click('nav a:text-is("Your letter")'); await page.waitForSelector('.yl');
  if (await page.waitForSelector('.yl-off', { timeout: 1500 }).catch(() => null)) {
    await page.click(`button:text-is("${saved[0].label}")`); await page.waitForSelector('.yl-result');
    ok(!(await page.$('text="Change this one"')), where, 'offers to change an example when nothing can be typed');
  }
  await pretendLive(page); await page.goto(`${URL_}/find`); await settled(page);
  await page.click('nav a:text-is("Your letter")'); await page.waitForSelector('#yl-letter');
  await page.fill('#yl-question', saved[1].question); await page.fill('#yl-letter', saved[1].letter); await page.click('text="Find the answer"');
  await page.waitForSelector('.yl-result'); await page.click('text="No, write back"'); await page.fill('#yl-draft', 'My edited reply');
  await page.goBack(); await page.waitForSelector('#yl-letter'); same(await page.inputValue('#yl-letter'), saved[1].letter, where, 'letter after Back');
  await page.goForward(); await page.waitForSelector('#yl-draft').catch(() => 0); same(await page.inputValue('#yl-draft').catch(() => null), 'My edited reply', where, 'edited reply after Forward');
  await page.click('nav a:text-is("Find")'); await page.waitForSelector('.found'); await page.goBack(); await page.waitForSelector('#yl-draft').catch(() => 0);
  same(await page.inputValue('#yl-draft').catch(() => null), 'My edited reply', where, 'edited reply after visiting another page');
  await page.reload(); await page.waitForSelector('#yl-letter'); same(await page.inputValue('#yl-letter'), '', where, 'the letter is kept after a reload');
  await page.fill('#yl-question', saved[1].question); await page.fill('#yl-letter', saved[1].letter); await page.click('text="Find the answer"'); await page.waitForSelector('.yl-result');
  await page.click('text="Change this one"'); await page.waitForSelector('#yl-letter'); same(new URL(page.url()).pathname, '/your-letter', where, 'Change this one after a reload');
  noErrors(page, where);
  await page.context().close();
}

/** Go to a page by the menu, which a phone keeps closed. */
const nav = async (page, text) => { if (await page.isVisible('button.menu')) await page.click('button.menu'); await page.click(`nav a:text-is("${text}")`); };

async function failures() {
  const page = await open(390, 800), where = 'failure';
  let block = true;
  await page.route('**/data/index.json', (r) => (block ? r.abort() : r.continue()));
  await page.goto(`${URL_}/play`); await page.waitForSelector('text=did not load'); block = false;
  await page.click('text=try again'); await page.waitForSelector('.letter').catch(() => ok(false, where, 'no recovery when the list fails'));
  await page.route('**/data/pairs/*.json', (r) => (block ? r.abort() : r.continue()));
  block = true; await answer(page); await page.click('text=Next petition'); // the next one is fetched during the ruling
  await page.waitForSelector('text=did not load'); block = false; await page.click('text=Try again'); await page.waitForSelector('.choice:enabled').catch(() => ok(false, where, 'no recovery when a petition fails'));
  same(await page.textContent('h1'), pairs.get(index.round[1]).request, where, 'petition after recovery');
  await page.route('**/data/seats.json', (r) => (block ? r.fulfill({ status: 500 }) : r.continue())); block = true;
  await nav(page, 'Find'); ok(await page.waitForSelector('text=Constituencies did not load').catch(() => null), where, 'no message when constituencies fail');
  ok((await page.$$('.found li')).length === pairs.size, where, 'petitions missing when constituencies fail');
  await page.unroute('**/data/pairs/*.json'); await page.route('**/data/pairs/*.json', async (r) => { await new Promise((d) => setTimeout(d, 1500)); await r.continue(); });
  block = false; await page.goto(`${URL_}/pair/${index.round[0]}`); ok(await page.waitForSelector('text=Opening the letters').catch(() => null), where, 'nothing said while loading'); await page.waitForSelector('.letter');
  const post = (then) => (r) => (r.request().method() === 'GET' ? r.fulfill({ json: { live: true } }) : then(r));
  await page.route('**/api/read', post((r) => r.abort()));
  await page.goto(`${URL_}/your-letter`); await page.fill('#yl-question', 'Please repair the broken lift'); await page.fill('#yl-letter', 'We are sorry about the lift. '.repeat(5)); await page.click('text="Find the answer"');
  ok(await page.waitForSelector('text=did not get through').catch(() => null), where, 'no message when the letter does not get through');
  await page.unroute('**/api/read'); await page.route('**/api/read', post(() => {})); await page.click('text="Find the answer"'); await page.click('text=Stop');
  ok(await page.isVisible('text="Find the answer"'), where, 'Stop does not stop');
  await page.context().close();
}

const started = Date.now();
for (const [name, run] of Object.entries({ round1360: () => round(1360, 850), round390: () => round(390, 800), front, everyPair, sizes, moving, findPage, record, looks, keyboard, yourLetter, goingBack, failures })) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
  console.log(name);
  try { await run(); } catch (e) { ok(false, name, `stopped: ${String(e).split('\n').slice(0, 3).join(' ')}`); }
}
await browser.close();
console.log(`${checks} checks, ${faults.length} failed, ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(faults.length ? 1 : 0);
