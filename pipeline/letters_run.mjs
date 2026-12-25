// Sends each letter once through the site's own server and keeps what came back. Letters already read are skipped.
// Usage: node --env-file=KEY_FILE pipeline/letters_run.mjs SET
// The site allows one visitor 12 readings in ten minutes. Here each letter counts as a new visitor.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createHandler } from '../server/reader.js';
import { createApp } from '../server/serve.js';
const set = process.argv[2], here = new URL('../data/ordinary-letters/', import.meta.url);
const items = JSON.parse(readFileSync(new URL(`${set}.json`, here), 'utf8')), folder = new URL('site/', here), file = new URL(`${set}.jsonl`, folder), errors = new URL(`${set}-errors.txt`, folder);
mkdirSync(folder, { recursive: true });
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
let handler;
const server = createApp({ handler: (request) => handler(request) });
await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
const address = `http://127.0.0.1:${server.address().port}/api/read`;
for (const x of items) {
  if (done.has(x.id)) continue;
  if (!x.question) throw new Error(`${x.id} is published without its words, so it cannot be read again from here.`);
  handler = createHandler();
  for (let go = 1; go <= 3; go++) {
    const began = Date.now(), r = await fetch(address, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: x.question, letter: x.answer }) });
    const j = await r.json(), ms = Date.now() - began;
    if (r.ok && j.source === 'live') { appendFileSync(file, `${JSON.stringify({ id: x.id, asks: j.asks, score: j.score, ms })}\n`); break; }
    appendFileSync(errors, `${x.id} try ${go}: ${r.status} ${j.error ?? j.source}\n`); await new Promise((d) => setTimeout(d, 3000));
  }
}
server.close();
console.log('done');
