// Added after the results: the site's marks against a third reader, a different Claude model. docs/ordinary-letters-test.md
// Usage: node pipeline/letters_third_reader.mjs SET
import { readFileSync } from 'node:fs';
const set = process.argv[2], read = (f) => readFileSync(new URL(`../data/ordinary-letters/${f}`, import.meta.url), 'utf8').trim().split('\n');
const key = (r) => new Map(read(`key/${set}-reader-${r}.txt`).map((l) => l.split('|').map((c) => c.trim())).map(([id, q, kind, code, n]) => [`${id} ${q.replace('Q', '')}`, { kind, code, n: /\d/.test(n) ? n.split(',').map(Number) : [] }]));
const [A, C] = [key('a'), key('c')], site = new Map(read(`site/${set}.jsonl`).map((l) => JSON.parse(l)).flatMap((r) => r.asks.map((a) => [`${r.id} ${a.q}`, a.sentences])));
let responded = 0, found = 0, marked = 0, right = 0, left = 0, nothing = 0; const misses = [];
for (const [k, c] of C) {
  if (c.kind !== 'ASK') continue;
  const picked = site.get(k) ?? [];
  if (c.code === 'N') { left++; if (!picked.length) nothing++; continue; }
  responded++; marked += picked.length; right += picked.filter((n) => c.n.includes(n)).length;
  if (picked.some((n) => c.n.includes(n))) found++; else misses.push(k);
}
const rows = [...A.keys()], same = (f) => rows.filter((k) => f(A.get(k)) === f(C.get(k))).length;
console.log({ lines: rows.length, sameAsk: same((x) => x.kind), sameCode: same((x) => x.kind + x.code), responded, found, marked, right, leftOut: left, nothingMarked: nothing, misses });
