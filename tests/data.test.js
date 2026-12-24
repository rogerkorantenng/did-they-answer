import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { canFold, letterOn, other, stretches, words } from '../src/data.ts';

const dir = new URL('../public/data/pairs/', import.meta.url);
const pairs = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')));

test('stretches join back into the sentence', () => {
  for (const p of pairs) for (const s of [...p.first, ...p.second].flat()) assert.equal(stretches(s).map((x) => x.t).join(''), s.t);
});
test('showing only what differs gives no better clue than whole length', () => {
  const guess = (own) => pairs.filter(canFold).reduce((n, p) => n + (words(p.first, own) < words(p.second, own)) + 0.5 * (words(p.first, own) === words(p.second, own)), 0);
  assert.ok(guess(true) - guess(false) <= 2, `${guess(true)} against ${guess(false)}`);
});
test('wording counts match the letters', () => {
  const counted = JSON.parse(readFileSync(new URL('../data/patterns.json', import.meta.url), 'utf8'));
  assert.equal(counted.pairs, pairs.length);
  const plans = /\bno (?:current |present |further |immediate )?(?:plans?|intention)|\bwill not\b|\bwon't\b/i;
  const n = (w) => pairs.filter((p) => plans.test(p[w].flat().map((s) => s.t).join(' ').replaceAll('’', "'"))).length;
  assert.ok(n('first') <= counted.refusal.first && n('second') <= counted.refusal.second);
});
test('the letter on the sent-back side is the first reply', () => {
  for (const p of pairs) { assert.equal(letterOn(p, p.sentBack), p.first); assert.equal(letterOn(p, other(p.sentBack)), p.second); }
});
test('folding always leaves something to read in both letters', () => {
  for (const p of pairs.filter(canFold)) for (const l of [p.first, p.second]) assert.ok(words(l, true) >= 25);
});
