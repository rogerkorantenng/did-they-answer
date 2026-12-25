// Builds data/saved-readings.json, the three letters the site opens in one press. No calls: every reading was already made.
import { readFileSync, writeFileSync } from 'node:fs';
import { fingerprint } from '../server/reader.js';
const here = new URL('../data/', import.meta.url), read = (f) => readFileSync(new URL(f, here), 'utf8');
const set = JSON.parse(read('ordinary-letters/set1.json')), site = new Map(read('ordinary-letters/site/set1.jsonl').trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, r]));
// L08 is read with the prompt that suggests a state. None of its sentences is cut, so its pieces are its sentences.
const again = new Map(read('ordinary-letters/site/rerun.jsonl').trim().split('\n').map((l) => JSON.parse(l)).map((r) => [r.id, { ...r, asks: r.asks.map(({ q, sentences, states }) => ({ q, sentences, state: states[0] })) }]));
const council = (id, label) => {
  const x = set.find((i) => i.id === id), { asks, score } = (id === 'L08' ? again : site).get(id);
  return { id, url: x.url, kind: 'council', body: 'Brighton & Hove City Council', label, question: x.question, letter: x.answer, sha256: fingerprint(x.question, x.answer), reading: { asks, score } };
};
const rescues = JSON.parse(read('saved-readings.json')).examples.find((e) => e.id === 718660);
rescues.reading = JSON.parse(read('haiku-output/letter-718660.txt'));
writeFileSync(new URL('saved-readings.json', here), `${JSON.stringify({
  model: 'Claude Haiku 5.5',
  how: 'Every reading is what Claude Haiku 5.5 returned through the Claude API and server/reader.js. The two council letters are L05 and L08 of data/ordinary-letters/set1.json, with the readings of the two test runs on 25 December 2026. The rescue petition has the reading shown in the demo video, made with the prompt of tag v0.4, kept in data/haiku-output/letter-718660.txt; that prompt gave one list of sentences, set here beside the one request. Its letter is the whole second reply, opening summary included, with web addresses and the department sign-off removed. Council text: Brighton & Hove City Council, Open Government Licence v3.0, names taken out. Petition text: petition.parliament.uk, Open Government Licence v3.0.',
  examples: [council('L05', 'Loud music until 2am'), council('L08', 'Partners for the bins'), rescues],
}, null, 1)}\n`);
