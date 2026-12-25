// Sends each pair of data/joined-questions/set.json once through the site's own reader, builds the reply a plain "No" gives, and scores both.
// Usage: node --env-file=KEY_FILE pipeline/joined_run.mjs [SET_FILE OUT_FILE]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHandler } from '../server/reader.js';
import { compose, firstMarks } from '../src/reply.ts';
const here = new URL('../data/joined-questions/', import.meta.url), [, , from = new URL('set.json', here), to = new URL('result.json', here)] = process.argv;
if (existsSync(to)) throw new Error('This set has been run already.');
const set = JSON.parse(readFileSync(from, 'utf8')), flat = (t) => t.replace(/\s+/g, ' ').trim(), rows = [];
for (const x of set) {
  const began = Date.now(), r = await createHandler()(new Request('http://localhost/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: x.question, letter: x.letter }) })), j = await r.json();
  if (!r.ok) { rows.push({ id: x.id, kind: x.kind, error: j.error }); continue; }
  const cores = x.asks.map((a) => ({ ...a, core: flat(a.core) })), marks = firstMarks(j), one = j.asks.length === 1;
  const holds = (a) => cores.filter((c) => j.pieces[a.q - 1].includes(c.core));
  const open = j.asks.filter((a) => (one ? a.state !== 'answered' : marks.includes(a.q - 1)));
  const cutRight = j.pieces.join(' ') === flat(x.question) && j.asks.length === cores.length && j.asks.every((a) => holds(a).length === 1);
  const inOpen = (c) => open.some((a) => holds(a).includes(c));
  rows.push({ id: x.id, kind: x.kind, ms: Date.now() - began, cutRight, askedAgain: cores.filter((c) => c.state === 'answered' && inOpen(c)).map((c) => c.core), leftOut: cores.filter((c) => c.state !== 'answered' && !inOpen(c)).map((c) => c.core),
    pieces: j.pieces, asks: j.asks, reply: marks.length ? compose(x.question, j, marks) : null });
}
const read = rows.filter((r) => !r.error), keyed = set.flatMap((x) => x.asks), sum = (k) => read.reduce((n, r) => n + r[k].length, 0), by = (kind) => { const l = rows.filter((r) => r.kind === kind); return `${l.filter((r) => r.cutRight).length} of ${l.length}`; };
const totals = { questions: set.length, notRead: rows.length - read.length, cutsRight: read.filter((r) => r.cutRight).length, cutsRightByKind: { joined: by('joined'), single: by('single'), answered: by('answered') },
  answeredAsks: keyed.filter((a) => a.state === 'answered').length, askedAgain: sum('askedAgain'), openAsks: keyed.filter((a) => a.state !== 'answered').length, leftOut: sum('leftOut') };
writeFileSync(to, `${JSON.stringify({ texts: 'Questions, letters and key written by an AI (Claude)', model: 'Claude Haiku 5.5', totals, rows }, null, 1)}\n`);
console.log(JSON.stringify(totals, null, 1));
