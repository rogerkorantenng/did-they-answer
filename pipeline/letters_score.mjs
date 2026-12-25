// Scores the site's readings and the one-letter test against two readers. docs/ordinary-letters-test.md
// Usage: node pipeline/letters_score.mjs SET   ->  data/ordinary-letters/SET-result.json
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parts } from '../server/parts.js';
import { splitLetter } from '../server/reader.js';
import { overlapOrder } from './letters_words.mjs';
const set = process.argv[2], here = new URL('../data/ordinary-letters/', import.meta.url), read = (f) => readFileSync(new URL(f, here), 'utf8');
const items = JSON.parse(read(`${set}.json`));
// Where the words are not published, the file gives how many sentences there are and the order the word rule puts them in.
const size = new Map(items.map((x) => {
  if (!x.question) return [x.id, { q: x.wordOrder, s: Array(x.answerSentences).fill(null), order: (i) => x.wordOrder[i] }];
  const q = parts(x.question), s = splitLetter(x.answer).flat();
  return [x.id, { q, s, order: (i) => overlapOrder(q[i], s) }];
}));

function reader(f) {
  const out = new Map(), bad = [];
  for (const line of read(f).split('\n').filter((l) => l.trim())) {
    const m = line.match(/^\s*([LM]\d+)\s*\|\s*Q?(\d+)\s*\|\s*(ASK|BACK)\s*\|\s*([YPN-])\s*\|\s*(NONE|[\d,\s[\]]+)\s*$/i), at = m && size.get(m[1]);
    const n = !m || /NONE/i.test(m[5]) ? [] : m[5].match(/\d+/g).map(Number);
    if (!at || +m[2] > at.q.length || n.some((k) => k < 1 || k > at.s.length) || (m[3].toUpperCase() === 'ASK') === (m[4] === '-') || (/[YP]/i.test(m[4])) !== n.length > 0) { bad.push(line); continue; }
    out.set(`${m[1]} ${m[2]}`, { ask: m[3].toUpperCase() === 'ASK', code: m[4].toUpperCase(), n });
  }
  const missing = [...size].flatMap(([id, x]) => x.q.map((_, i) => `${id} ${i + 1}`)).filter((k) => !out.has(k));
  if (bad.length || missing.length) throw new Error(`${f}: unreadable ${JSON.stringify(bad)}, missing ${missing}`);
  return out;
}
const A = reader(`key/${set}-reader-a.txt`), B = reader(`key/${set}-reader-b.txt`);
const site = new Map(read(`site/${set}.jsonl`).split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.id, r]));
const wilson = (k, n) => { if (!n) return null; const z = 1.96, p = k / n, d = 1 + z * z / n, m = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [(m - h) / d, (m + h) / d].map((v) => Math.round(v * 1000) / 1000); };
const rate = (k, n) => ({ k, n, rate: n ? Math.round(k / n * 1000) / 1000 : null, interval: wilson(k, n) });

const asks = [], readerSplit = { ask: 0, dealt: 0, pieces: 0 };
for (const [id, x] of size) x.q.forEach((q, i) => {
  const a = A.get(`${id} ${i + 1}`), b = B.get(`${id} ${i + 1}`); readerSplit.pieces++;
  if (a.ask !== b.ask) readerSplit.ask++;
  if (!a.ask || !b.ask) return;
  const mine = site.get(id)?.asks.find((k) => k.q === i + 1), picked = mine?.sentences ?? [], either = [...new Set([...a.n, ...b.n])], both = a.n.filter((n) => b.n.includes(n));
  const kind = a.code !== 'N' && b.code !== 'N' ? 'responded' : a.code === 'N' && b.code === 'N' ? 'left out' : 'split';
  if (kind === 'split') readerSplit.dealt++;
  asks.push({ id, q: i + 1, kind, codes: a.code + b.code, seen: !!mine, picked, either, both, hit: picked.some((n) => either.includes(n)), strict: picked.some((n) => both.includes(n)), rule: x.order(i).slice(0, Math.max(1, picked.length)).some((n) => either.includes(n)) });
});
const R = asks.filter((a) => a.kind === 'responded'), N = asks.filter((a) => a.kind === 'left out'), marked = R.flatMap((a) => a.picked.map((n) => a.either.includes(n)));
const chance = R.reduce((t, a) => { const total = size.get(a.id).s.length, k = Math.max(1, a.picked.length); let miss = 1; for (let i = 0; i < k; i++) miss *= Math.max(0, total - a.either.length - i) / (total - i); return t + 1 - miss; }, 0);
const letters = [...size.keys()].map((id) => { const all = [A, B].map((K) => [...K].filter(([k, v]) => k.startsWith(`${id} `) && v.ask).every(([, v]) => v.code === 'Y')); return { id, kind: all[0] && all[1] ? 'answers fully' : !all[0] && !all[1] ? 'falls short' : 'readers split' }; });
const full = letters.filter((l) => l.kind === 'answers fully').map((l) => l.id), short = letters.filter((l) => l.kind === 'falls short').map((l) => l.id);
const against = (flag) => ({ catch: rate(short.filter(flag).length, short.length), falseAlarm: rate(full.filter(flag).length, full.length) });

const oneLetter = {}, code = (id) => String((id[0] === 'L' ? 5000 : 6000) + +id.slice(1));
const lines = (dir) => readdirSync(new URL(dir, here)).filter((f) => f.startsWith(set)).sort().flatMap((f) => read(`${dir}${f}`).split('\n')).filter((l) => l.trim()).map((l) => l.split('|').map((c) => c.trim()));
if (existsSync(new URL('one-letter-parts/', here))) {
  const first = new Map(lines('one-letter-parts/').filter((l) => l[1] === '1').map((l) => [l[0], l[3].toUpperCase()])), whole = new Map(lines('one-letter-whole/').map((l) => [l[0], /NONE/i.test(l[2]) ? 0 : +l[1]]));
  const missing = [...size.keys()].filter((id) => !first.has(code(id)) || !whole.has(code(id))); if (missing.length) throw new Error(`one-letter test: missing ${missing}`);
  oneLetter.parts = against((id) => 'HN'.includes(first.get(code(id)))); oneLetter.wholeScoreBelow56 = against((id) => whole.get(code(id)) < 56);
}
const times = [...site.values()].map((r) => r.ms).sort((x, y) => x - y);
const result = {
  set, letters: size.size, read: site.size, bodies: Object.fromEntries([...new Set(items.map((x) => x.body))].map((b) => [b, items.filter((x) => x.body === b).length])),
  readers: { questionSentences: readerSplit.pieces, splitOnWhetherItAsks: readerSplit.ask, asksBothSaw: asks.length, splitOnWhetherItIsDealtWith: readerSplit.dealt },
  sentences: { found: rate(R.filter((a) => a.hit).length, R.length), foundNamedByBoth: rate(R.filter((a) => a.strict).length, R.filter((a) => a.both.length).length), precise: rate(marked.filter(Boolean).length, marked.length), wordOverlapRule: rate(R.filter((a) => a.rule).length, R.length), chance: Math.round(chance / R.length * 1000) / 1000, asksNotSeen: R.filter((a) => !a.seen).length },
  leftOut: { nothingMarked: rate(N.filter((a) => !a.picked.length).length, N.length), nothingMarkedThoughResponded: rate(R.filter((a) => !a.picked.length).length, R.length) },
  lettersByKey: { full: full.length, short: short.length, split: letters.length - full.length - short.length }, siteScoreBelow56: against((id) => (site.get(id)?.score ?? 0) < 56), oneLetter,
  milliseconds: { median: times[times.length >> 1], slowest: times.at(-1) },
  misses: R.filter((a) => !a.hit).map(({ id, q, picked, either }) => ({ id, q, picked, readers: either })),
};
result.passed = { found: result.sentences.found.rate >= .8, precise: result.sentences.precise.rate >= .6, betterThanNoAI: result.sentences.found.k > result.sentences.wordOverlapRule.k };
writeFileSync(new URL(`${set}-result.json`, here), `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify(result, null, 1));
const without = items.filter((x) => !x.question).length;
if (without) console.log(`Every figure above was counted again from the files here. For ${without} of the ${items.length} letters the words are not published, so three things are taken from the file and cannot be worked out again without following the links: how many sentences the question has, how many the letter has, and the order the word rule gives the sentences.`);
