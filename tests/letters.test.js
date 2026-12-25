import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parts } from '../server/parts.js';
import { splitLetter } from '../server/reader.js';

const at = (f) => new URL(`../data/ordinary-letters/${f}`, import.meta.url), items = JSON.parse(readFileSync(at('set1.json'), 'utf8'));

test('twenty test letters are published in full and twenty without their words', () => {
  const full = items.filter((x) => x.question && x.answer), without = items.filter((x) => !x.question && !x.answer);
  assert.deepEqual([items.length, full.length, without.length], [40, 20, 20]);
  for (const x of without) {
    assert.match(x.body, /^(Bury Council|Welsh Government)/); assert.match(x.url, /^https:/);
    assert.equal(x.wordOrder.length, x.questionSentences);
    for (const order of x.wordOrder) assert.equal(new Set(order).size, x.answerSentences);
  }
  for (const x of full) assert.ok(parts(x.question).length > 0 && splitLetter(x.answer).flat().length > 2);
});

test('the scores of the ordinary letters test can be counted again from the public files', () => {
  const before = readFileSync(at('set1-result.json'), 'utf8');
  const said = execFileSync(process.execPath, [new URL('../pipeline/letters_score.mjs', import.meta.url).pathname, 'set1'], { encoding: 'utf8' });
  assert.equal(readFileSync(at('set1-result.json'), 'utf8'), before);
  assert.match(said, /For 20 of the 40 letters the words are not published/);
  const { sentences, oneLetter } = JSON.parse(before);
  assert.deepEqual([sentences.found.k, sentences.found.n, sentences.precise.k, sentences.precise.n, sentences.wordOverlapRule.k], [40, 40, 75, 82, 33]);
  assert.deepEqual([oneLetter.parts.catch.k, oneLetter.parts.falseAlarm.k, oneLetter.wholeScoreBelow56.catch.k, oneLetter.wholeScoreBelow56.falseAlarm.k], [15, 2, 10, 0]);
});

test('the joined questions result counts again from its own rows, and the worked letter is cut as the server cuts it', async () => {
  const at = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8')), { totals, rows } = at('joined-questions/result.json'), set = at('joined-questions/set.json');
  assert.deepEqual([totals.cutsRight, totals.askedAgain, totals.answeredAsks, totals.leftOut, totals.openAsks], [20, 0, 26, 0, 14]);
  assert.deepEqual([rows.filter((r) => r.cutRight).length, rows.flatMap((r) => r.askedAgain).length, rows.flatMap((r) => r.leftOut).length], [20, 0, 0]);
  rows.forEach((r, i) => assert.equal(r.pieces.join(' '), set[i].question.replace(/\s+/g, ' ').trim(), r.id));
  const again = at('ordinary-letters/rerun-result.json').sentences; assert.deepEqual([again.found.k, again.found.n, again.precise.k, again.precise.n], [40, 40, 78, 94]);
  const { splitLetter: page } = await import('../src/worked.ts'), { splitLetter } = await import('../server/reader.js'), e = at('saved-readings.json').examples.find((x) => x.id === 'L08');
  assert.deepEqual(page(e).paragraphs, splitLetter(e.letter));
});
