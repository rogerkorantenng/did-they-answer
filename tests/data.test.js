import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { blocks, canFold, letterOn, other, stretches } from '../src/data.ts';

const dir = new URL('../public/data/pairs/', import.meta.url);
const pairs = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));

test('stretches join back into the sentence', () => {
  for (const p of pairs) for (const s of [...p.first, ...p.second].flat()) assert.equal(stretches(s).map((x) => x.t).join(''), s.t);
});
test('blocks keep every paragraph in order', () => {
  for (const p of pairs) for (const l of [p.first, p.second]) assert.deepEqual(blocks(l).flatMap((b) => b.paras), l);
});
test('the letter on the sent-back side is the first reply', () => {
  for (const p of pairs) { assert.equal(letterOn(p, p.sentBack), p.first); assert.equal(letterOn(p, other(p.sentBack)), p.second); }
});
test('folding always leaves something to read in both letters', () => {
  for (const p of pairs.filter(canFold)) for (const l of [p.first, p.second]) assert.ok(blocks(l).some((b) => !b.shared));
});
