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
