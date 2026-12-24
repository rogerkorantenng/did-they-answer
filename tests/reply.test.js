import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { writeBack } from '../src/reply.ts';

const { examples } = JSON.parse(readFileSync(new URL('../data/saved-readings.json', import.meta.url), 'utf8'));
const FIXED = writeBack('Q', []).split('\n').filter(Boolean);

test('the reply quotes the question and every picked sentence, word for word', () => {
  const picked = ['We are looking at it.', 'More detail will follow.'];
  const text = writeBack('Will you mend the lift?', picked);
  assert.ok(text.includes('“Will you mend the lift?”'));
  for (const t of picked) assert.ok(text.includes(`“${t}”`));
});
test('one, several or no sentences each read properly', () => {
  assert.match(writeBack('Will you?', ['Maybe.']), /This is the part of your letter that comes closest/);
  assert.match(writeBack('Will you?', ['Maybe.', 'Later.']), /These are the parts of your letter that come closest/);
  assert.match(writeBack('Will you?', []), /could not find an answer to this in your letter\. Please/);
});
test('a long question is cut only between sentences, and never to nothing', () => {
  const s = 'Please mend the lift in our block before the winter. ';
  const quoted = writeBack(s.repeat(11).trim(), []).match(/“(.*)”/s)[1];
  assert.ok(quoted.length <= 220 && quoted.endsWith('winter.'));
  const money = `${'x'.repeat(200)} costs £1.5 million a year to run. Who pays?`;
  assert.ok(writeBack(money, []).includes('£1.5 million a year to run.”'));
  const one = 'mend it '.repeat(74).trim();
  assert.ok(writeBack(one, []).includes(one));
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
    assert.ok(e.question.replace(/\s+/g, ' ').startsWith(lines.find((l) => l.startsWith('“')).slice(1, -1)));
  }
});
