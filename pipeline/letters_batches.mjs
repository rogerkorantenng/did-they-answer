// Writes data/ordinary-letters/SET.json as the numbered text files that readers and Haiku get.
// Usage: node pipeline/letters_batches.mjs SET OUT_DIR
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parts } from '../server/parts.js';
import { splitLetter } from '../server/reader.js';
const [set, out] = process.argv.slice(2);
const items = JSON.parse(readFileSync(new URL(`../data/ordinary-letters/${set}.json`, import.meta.url), 'utf8'));
if (items.some((x) => !x.question)) throw new Error('Some letters in this set are published without their words. This script needs the full file.');
mkdirSync(out, { recursive: true });
const letter = (x) => splitLetter(x.answer).map((p) => p.map((s) => `[${s.n}] ${s.t}`).join('\n')).join('\n\n');
// for the two readers who make the key: both parts numbered
writeFileSync(`${out}/for-readers.txt`, items.map((x) => `=== ITEM ${x.id}\nQUESTION\n${parts(x.question).map((t, i) => `Q${i + 1} ${t}`).join('\n')}\nANSWER\n${letter(x)}\n`).join('\n'));
// for the one-letter test as already written: four-digit numbers, 20 to a batch
const code = (x) => String((x.id[0] === 'L' ? 5000 : 6000) + +x.id.slice(1)), size = 20;
for (let i = 0; i * size < items.length; i++) writeFileSync(`${out}/one-letter-${i}.txt`, items.slice(i * size, (i + 1) * size).map((x) => `=== ITEM ${code(x)} ===\nREQUEST: ${x.question.replace(/\s+/g, ' ')}\nBACKGROUND: (none given)\n\nLETTER\n${letter(x)}\n`).join('\n'));
console.log(items.length, 'letters');
