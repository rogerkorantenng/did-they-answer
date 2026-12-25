# Ordinary letters test

Written 25 December 2026, 01:20 GMT, before anyone on this project had read any of the letters below.

**Question.** The pair test and the one-letter test use petition replies. Does Claude Haiku 5.5 find the right sentences in ordinary written answers from councils and other public bodies, one letter at a time?

**Letters.** Questions put to UK public bodies with the body's own published written answer. A helper collects them by a fixed rule: from each document, in printed order, every question of 25 to 600 characters whose answer is 300 to 9,000 characters of prose, at most 14 from one body, at least 4 bodies. The helper does not judge the answers. Names and contact details are taken out. The first 40 are set 1. Further letters, from other documents, are set 2 and stay unread unless something is changed after set 1.

**What Claude is given.** Exactly what the site gives it: the question cut into numbered sentences, the letter cut into numbered sentences, and the prompt in `server/reader.js` as frozen in git before the run. Each letter is sent once through the site's own server route. A call is repeated only if it fails to return a reading, and that is recorded.

**Added after collecting, before any reader or Haiku saw a letter.** Set 1 is 40 letters: 10 answers from Brighton & Hove City Council to its councillors, 10 from Bury Council to members of the public, 10 from the Scottish Government to members of the Scottish Parliament and 10 from the Welsh Government to members of the Senedd. The helper capped each body at 10 so that four bodies fill 40. So 30 of the 40 questions were asked by elected members. Sources and terms: `data/ordinary-letters/sources.json`; every item skipped and why: `data/ordinary-letters/collecting-log.md`.

**What is published.** The words of the 20 letters from Brighton & Hove and the Scottish Government are here in full. For the 20 from Bury Council and the Welsh Government this repository has the link, the number of sentences, the sentence numbers everyone gave, and the scores, without the words, because their terms are narrower. `pipeline/letters_score.mjs` still counts every figure below again. For those 20 it takes the number of sentences and the word rule's order from `set1.json`, where `pipeline/letters_public.mjs` put them, and it says so. Haiku's own names for the parts of those 20 requests are left out too.

## The answer key

Two readers, separately, get the question and the letter with numbered sentences, and `pipeline/key-readers.txt`. They do not see what the site picked, each other's answers, this file or the code. They are AI: Claude Opus 5.6. For each sentence of the question they say whether it asks for something, whether the letter answers it (yes, partly or no), and which sentences respond to it. Their files are committed before Haiku reads a letter.

- An *ask* counts where both readers say that sentence of the question asks for something.
- An ask is *responded to* when both readers say yes or partly, and *left out* when both say no. Where they split on that, it is counted apart.
- The *right sentences* for an ask are those that either reader named. A stricter count uses only those that both named.
- A letter *answers fully* when both readers say yes for every ask, and *falls short* when both readers find at least one ask that is not a yes. The rest are counted apart.

## Pass marks

**1. The sentences, which is what the site shows.** Over the asks that are responded to:
- found: Claude marks at least one right sentence for the ask in at least 80%;
- precise: at least 60% of all the sentences Claude marks for those asks are right ones;
- better than no AI: found is higher than for a rule that takes, for each ask, the same number of sentences, choosing those that share most words with the question.

**2. The asks left out.** For asks that are left out, how often Claude marks nothing; and for asks that are responded to, how often it wrongly marks nothing. Reported without a pass mark, since there may be few.

**3. The one-letter test as already written** (`docs/one-letter-test.md`), on these letters. Same two prompts, same cut-offs, same way of reading: a fresh Haiku per batch and method. *Catch* is the share of letters that fall short called not fully answered, *false alarm* the share of letters that answer fully called the same. Limits as before: catch at least 50%, false alarm at most 25%. The key here is the two readers, not MPs. Whatever comes out, the site gives no verdict on a visitor's letter.

**Interruption, noted before anything was scored.** The first run stopped after L12, because the site lets one visitor have 12 letters read in ten minutes. The refused tries never reached Claude; they are in `data/ordinary-letters/site/set1-errors.txt`. L01 to L12 were kept as they were and L13 to L40 were read with the same server code, prompt and model, each counted as a new visitor.

Every result is published here, misses included. If the prompt or the code is changed because of set 1, set 1 is spent and the next figure comes from set 2, with a key made the same way.

## Results, set 1

Scored 25 December 2026 (parts 1 and 2 at 01:44 GMT, part 3 at 01:57) by `pipeline/letters_score.mjs`; every figure is in `data/ordinary-letters/set1-result.json`. Nothing in the prompt or the reading code was changed because of set 1, so no set 2 was collected. All readers were AI.

40 letters, 74 sentences of question. Both readers said the same 46 of those ask for something: 40 were responded to and 6 were left out.

**1. The sentences. All three marks passed.**

| | Result | 95% interval | Mark |
|---|---|---|---|
| Found: at least one right sentence marked | 40 of 40 | 91 to 100% | 80% |
| The same, counting only sentences both readers named | 40 of 40 | 91 to 100% | none set |
| Precise: marked sentences that are right | 75 of 82 (91%) | 83 to 96% | 60% |
| No AI: sentences that share most words with the question | 33 of 40 (83%) | 68 to 91% | found must be higher |

Marking the same number of sentences at random would find one 69% of the time. The letters are short, 3 to 19 sentences with a middle value of about 5, so finding a right sentence here is easier than in a long letter.

**2. The asks left out.** Of the 6 asks that both readers said the letter leaves out, Claude marked nothing for 1 and pointed to a sentence for 5. It never marked nothing for an ask that was responded to. So a marked sentence is the closest one in the letter, which is not the same as an answer. That is why the site asks the visitor to decide.

**3. The one-letter test.** By the key, 17 letters answer fully and 23 fall short.

| Method | Falls short: faulted | Answers fully: faulted | Limits (at least 50%, at most 25%) |
|---|---|---|---|
| Parts of the request | 15 of 23 (65%, 45 to 81) | 2 of 17 (12%, 3 to 34) | met |
| Whole-letter score below 56 | 10 of 23 (43%, 26 to 63) | 0 of 17 (0%, 0 to 18) | catch missed |

On the petitions the parts method missed its limit by a point and the whole-letter score met both. Here it is the other way round. With numbers this small neither can be called settled, and as decided beforehand the site gives no verdict on a visitor's letter.

Not planned, and so not a pass: the site's own reading also returns a score, which visitors never see. With the same cut-off of 56 it faults 20 of 23 and 3 of 17.

**Speed.** Half the letters were read in 2.4 seconds or less; the slowest took 4.5.

**How far to trust the key.** The two readers worked in separate sessions and opened only the instructions and the letters, but they are the same model. They agreed on every code, and 68 of their 74 lines are identical, so together they are closer to one opinion than two.

**Added after seeing the results: a third reader from a different model,** Claude Sonnet 5.6, with the same instructions and no sight of anything else. It gave the same code as the first two on 67 of 74 lines. Against its key alone Claude Haiku found a right sentence for 42 of 42 asks, and 75 of the 86 sentences it marked were right. It called 4 asks left out; Haiku marked nothing for 1 of them. Key: `data/ordinary-letters/key/set1-reader-c.txt`; count: `pipeline/letters_third_reader.mjs`.

## Read again after the prompt changed

**Added 25 December 2026.** The prompt now also cuts a sentence that asks several things, and suggests a state for each thing asked (`docs/joined-questions-test.md`). The same 40 letters were read again with it, once, and scored by the same script against the same two readers. Pieces of one sentence are counted together, as that sentence.

| | First run | Read again |
|---|---|---|
| Asks where a right sentence was marked | 40 of 40 | 40 of 40 |
| Marked sentences that a reader also named | 75 of 82 (91%) | 78 of 94 (83%) |
| Asks left out of the letter where nothing was marked | 1 of 6 | 1 of 6 |
| Median time | 2.4 s | 3.0 s |

More sentences are marked now, and a smaller share of them are ones a reader named.

**The suggestions, beside the readers.** Both readers agreed on all 46 asks. Of the 24 they called partly answered or not answered, Claude suggested "answered" for the whole of none, and for a piece of 3. Of the 22 they called answered, it suggested "answered" for the whole of 12, for a piece of 6, and for none of it in 4. So on real letters a first reply can ask again for something the readers thought was answered; the visitor can untick it. No pass mark was set for this beforehand.

Figures: `data/ordinary-letters/rerun-result.json`, readings: `data/ordinary-letters/site/rerun.jsonl`.
