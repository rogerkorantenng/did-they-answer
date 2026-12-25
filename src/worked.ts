import { parts } from '../server/parts.js';
import type { Example } from './Envelopes';

/** The worked letter of the first screen, cut the way the server cuts it. Short and plain, so full stops are enough; tests/letters.test.js compares the two. */
export function splitLetter(e: Pick<Example, 'question' | 'letter' | 'reading'>) {
  let n = 0;
  return { question: parts(e.question)[e.reading.asks[0].q - 1], paragraphs: e.letter.split(/\n\n+/).map((p) => p.split(/(?<=\.)\s+(?=[A-Z])/).map((t) => ({ n: ++n, t }))) };
}
