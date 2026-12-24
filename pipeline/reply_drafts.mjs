// Write the reply for every petition whose first letter MPs sent back, with no editing, for docs/reply-test.md.
// Usage: node pipeline/reply_drafts.mjs OUT_DIR
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parts, passages, quotes, writeBack } from '../src/reply.ts';
import { splitLetter } from '../server/reader.js';

const DATA = fileURLToPath(new URL('../data/', import.meta.url)), json = (f) => JSON.parse(readFileSync(join(DATA, f), 'utf8'));
/** What Haiku underlined in each sent-back letter when it read that letter alone. */
export function drafts() {
  const pairs = new Map(json('pairs.json').map((p) => [p.id, p])), key = json('one-letter/key.json'), out = [];
  for (const dir of ['design-whole', 'test-whole']) for (const f of readdirSync(join(DATA, 'one-letter', dir)).sort())
    for (const line of readFileSync(join(DATA, 'one-letter', dir, f), 'utf8').split('\n')) {
      const m = line.match(/^\s*(\d{4})\s*\|\s*\d{1,3}\s*\|\s*(.*?)\s*$/), k = m && key[m[1]];
      if (!k || k.kind !== 'sent back') continue;
      const p = pairs.get(k.id), rows = [...splitLetter(p.firstSummary ?? ''), ...p.first];
      let n = 0; const letter = rows.map((r) => r.map((s) => ({ n: ++n, t: s.t }))), all = letter.flat().map((s) => s.t);
      if (all.length !== k.sentences) throw new Error(`${p.id}: ${all.length} sentences, Haiku saw ${k.sentences}`);
      const picked = passages(letter, (m[2].match(/\d+/g) ?? []).map(Number));
      const question = [p.request + (/[.?!]$/.test(p.request) ? '' : '.'), p.background].filter(Boolean).join(' '), asked = parts(question);
      out.push({ id: p.id, question, parts: asked, picked, letter: all.join(' '), reply: writeBack(question, picked, [asked[0]]) });
    }
  return out.sort((a, b) => a.id - b.id);
}
if (process.argv[2]) {
  const all = drafts(), size = 39; mkdirSync(process.argv[2], { recursive: true });
  for (let i = 0; i < all.length; i += size)
    writeFileSync(join(process.argv[2], `replies${i / size}.txt`), all.slice(i, i + size).map((d) => `=== ${d.id} ===\n${d.reply}\n`).join('\n'));
  const exact = all.filter((d) => quotes(d.reply, d.question, d.letter).every((q) => q.exact)).length;
  console.log(`${all.length} replies, every quote exact in ${exact}, no sentence underlined in ${all.filter((d) => !d.picked.length).length}, one-part questions ${all.filter((d) => d.parts.length < 2).length}`);
}
