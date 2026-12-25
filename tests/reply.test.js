import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { options, parts, passages, quotes, writeBack } from '../src/reply.ts';
import { drafts } from '../pipeline/reply_drafts.mjs';

const { examples } = JSON.parse(readFileSync(new URL('../data/saved-readings.json', import.meta.url), 'utf8'));
const FIXED = writeBack('Q', []).split('\n').filter(Boolean);

test('the reply quotes the question and every picked sentence, word for word', () => {
  const picked = ['We are looking at it.', 'More detail will follow.'];
  const text = writeBack('Will you mend the lift?', picked);
  assert.ok(text.includes('“Will you mend the lift?”'));
  for (const t of picked) assert.ok(text.includes(`“${t}”`));
});
test('a part is named only when the visitor marks it', () => {
  const q = 'Will you mend the lift? When will it be done? Who pays?', [one, two] = parts(q);
  assert.deepEqual(parts(q), ['Will you mend the lift?', 'When will it be done?', 'Who pays?']);
  assert.doesNotMatch(writeBack(q, ['Maybe.']), /part of my question/);
  assert.match(writeBack(q, ['Maybe.'], [two]), /plain answer to this part of my question:\n\n“When will it be done\?”\n\nPlease answer it with/);
  assert.match(writeBack(q, [], [one, two]), /could not find an answer.*\n\n.*plain answer to these parts[^]*Please answer each of them/);
  assert.doesNotMatch(writeBack(q, ['Maybe.'], parts(q)), /part of my question/); // all of it: no need to repeat the question
});
test('parts are the question word for word, and short forms do not split them', () => {
  assert.deepEqual(parts('Has Dr. Smith seen it? It cost £1.5m. 1. Mend it. 2. Tell me when.'), ['Has Dr. Smith seen it?', 'It cost £1.5m.', '1. Mend it.', '2. Tell me when.']);
  assert.deepEqual(parts('mend the lift'), ['mend the lift']); assert.deepEqual(parts('First line\nSecond line'), ['First line', 'Second line']);
});
test('a sentence that leans on the one before brings it along; loose colons and bullets go', () => {
  const p = [[{ n: 1, t: 'We fund lifts.' }, { n: 2, t: 'This includes yours.' }, { n: 3, t: 'Bye.' }], [{ n: 4, t: '• See the list here:.' }]];
  assert.deepEqual(passages(p, [2, 4]), ['We fund lifts. This includes yours.', 'See the list here']);
  assert.deepEqual(passages(p, [1, 3]), ['We fund lifts.', 'Bye.']); assert.deepEqual(passages(p, []), []);
});
test('a changed quote is noticed', () => {
  const text = writeBack('Will you mend it?', ['We are looking at it.']), check = (t) => quotes(t, 'Will you mend it?', 'Hello. We are  looking\nat it. Bye.').map((q) => q.exact);
  assert.deepEqual(check(text), [true, true]); assert.deepEqual(check(text.replace('are looking', 'are not looking')), [true, false]);
});
test('every quote is exact for all 153 letters sent back, whichever parts are marked', () => {
  const all = drafts(); assert.equal(all.length, 153);
  for (const d of all) for (const marks of [[], d.parts, ...d.parts.map((p) => [p]), d.parts.slice(0, 2)]) {
    const found = quotes(writeBack(d.question, d.picked, marks), d.question, d.letter);
    assert.equal(found.length, 1 + d.picked.length + (marks.length < d.parts.length ? marks.length : 0), String(d.id));
    assert.ok(found.every((q) => q.exact), `${d.id}: ${found.filter((q) => !q.exact).map((q) => q.text)}`);
    assert.equal(d.parts.join(' '), d.question.replace(/\s+/g, ' ').trim(), String(d.id));
  }
});
test('the whole question is quoted, so a request at the end is never lost', () => {
  const long = `${'The boiler has been broken since March. '.repeat(13)}Will you replace it by 5.30 p.m. on Friday?`;
  assert.ok(long.length > 500 && writeBack(long, []).includes(`“${long}”`));
});
test('line breaks and quote marks in the question do not break the letter', () => {
  const text = writeBack('Will you\n\nmend the "old" lift?', []);
  assert.ok(text.includes('“Will you mend the "old" lift?”'));
});
test('nothing is added beyond the visitor’s words, the letter’s words and our fixed lines', () => {
  for (const e of examples) {
    const lines = writeBack(e.question, []).split('\n').filter(Boolean);
    assert.equal(lines.length, FIXED.length);
    assert.deepEqual(lines.filter((l) => !l.startsWith('“')), FIXED.filter((l) => !l.startsWith('“')));
    assert.equal(lines.find((l) => l.startsWith('“')).slice(1, -1), e.question.replace(/\s+/g, ' ').trim());
  }
});
test('the reply asks for a yes, a no or a date only where that fits the question', () => {
  const [yes, no] = options(['Will you mend the lift?']);
  assert.match(yes, /^Yes, and when/); assert.match(no, /^No, and why/);
  for (const q of ['When will it be mended?', 'How much did it cost?', 'What are you doing about the noise?']) assert.match(options([q])[0], /^The answer itself/, q);
  assert.notDeepEqual(options(['Will you mend it?', 'How much will it cost?']), options(['Will you mend it?']));
  for (const list of [['Will you mend it?'], ['When?'], ['Will you mend it?', 'When?']]) assert.ok(options(list).some((o) => /date/.test(o)));
});
