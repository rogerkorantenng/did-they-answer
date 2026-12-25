// Makes the public copy of a set. Where a body's terms do not clearly allow any re-use, the words are left out:
// the link, the counts, a fingerprint and the order the word rule gives the sentences are kept, so the scores still add up.
// Usage: node pipeline/letters_public.mjs SET FULL_DIR     (FULL_DIR holds the full files and is not in this repository)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parts } from '../server/parts.js';
import { fingerprint, splitLetter } from '../server/reader.js';
import { overlapOrder } from './letters_words.mjs';
const [set, full] = process.argv.slice(2), here = new URL('../data/ordinary-letters/', import.meta.url);
const WITHHELD = ['Bury Council', 'Welsh Government (answers published by the Senedd)'];
const items = JSON.parse(readFileSync(`${full}/${set}.json`, 'utf8')), code = (id) => String((id[0] === 'L' ? 5000 : 6000) + +id.slice(1)), hidden = new Set();
const out = items.map((x) => {
  if (!WITHHELD.includes(x.body)) return x;
  hidden.add(code(x.id));
  const { question, answer, ...rest } = x, asked = parts(question), sentences = splitLetter(answer).flat();
  return { ...rest, text: 'not published here, follow the link', questionSentences: asked.length, answerSentences: sentences.length, sha256: fingerprint(question, answer), wordOrder: asked.map((q) => overlapOrder(q, sentences)) };
});
mkdirSync(new URL('one-letter-parts/', here), { recursive: true });
writeFileSync(new URL(`${set}.json`, here), `${JSON.stringify(out, null, 1)}\n`);
// Haiku named each part of a request in its own words. Those follow the letter's wording, so they go too.
for (const i of [0, 1]) {
  const f = `one-letter-parts/${set}-${i}.txt`;
  writeFileSync(new URL(f, here), readFileSync(`${full}/${f}`, 'utf8').split('\n').map((l) => { const c = l.split('|'); if (hidden.has(c[0])) c[2] = '(words not published)'; return c.join('|'); }).join('\n'));
}
console.log(`${items.length - hidden.size} with their words, ${hidden.size} without`);
