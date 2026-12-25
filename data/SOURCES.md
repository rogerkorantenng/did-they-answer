# Sources

**Petitions, replies, summary lines and signature counts:** petition.parliament.uk, fetched 24 December 2026. The site states: "All content is available under the Open Government Licence v3.0, except where otherwise stated."

Contains public sector information licensed under the Open Government Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/

**What we changed.** From every reply we took off the summary line, the notice about the second reply, the department sign-off and web addresses. The words that remain are untouched, including spelling slips. We do not keep petition creators' names or MPs' names from the signature data. Some replies themselves name public figures; those are left as written.

| File | What it is | Made by |
|---|---|---|
| `pairs.json` | 153 petitions with both replies, sentence by sentence, and which words are new | `pipeline/build_pairs.py` |
| `skipped.json` | 8 petitions left out, with the reason. Three more (302855, 554316 and 575833) were missing from our first download and were found after the test, so they are not among the 153 | same |
| `summary-lines-removed.json` | summary lines taken off first replies | same |
| `haiku-output/pairs*.txt` | what Claude Haiku 5.5 wrote for each batch, untouched | Haiku helpers in Claude Code |
| `pair-key.json` | which letter was which | `pipeline/make_batches.py` |
| `readings.json`, `pair-test.json` | the readings and every score on the site | `pipeline/score.py` |
| `single-scores.json` | an earlier test: Haiku's score for each letter read alone | `pipeline/single_scores.py` |
| `one-letter/`, `one-letter-test.json` | the one-letter test: which letter was which, everything Haiku wrote on the design and test letters, and the scores | `pipeline/one_letter_build.py`, Haiku helpers in Claude Code, `pipeline/one_letter_result.py` |
| `patterns.json` | how many first and second replies contain some common wording | `pipeline/patterns.py` |
| `sentence-check.json` | 30 chosen sentences, each judged by a second Claude model | Claude Opus 5.6, on the sample drawn by seed 30 |
| `../public/data/seats.json` | the five most signed of these petitions in each constituency | `pipeline/constituencies.py` |

**Fonts, pictures and surfaces:** `CREDITS.md`.

**Ordinary public letters:** 40 questions and answers published by Brighton & Hove City Council, Bury Council, the Scottish Parliament and the Senedd, fetched 25 December 2026. Names of councillors, members and private people are replaced with a description in square brackets, and contact details are taken out; the count for each letter is in the file. Nothing else is changed. The words are published for the 20 from Brighton & Hove and the Scottish Parliament. For the other 20 there is a link, the sentence counts and a fingerprint of the text. Terms for each body: `ordinary-letters/sources.json` and `CREDITS.md`.

| File in `ordinary-letters/` | What it is | Made by |
|---|---|---|
| `set1.json`, `sources.json`, `collecting-log.md` | the letters (20 with their words, 20 without) and their links, the terms, and everything skipped | a collecting helper (Claude Opus 5.6) following the rule in `docs/ordinary-letters-test.md` |
| `key/set1-reader-a.txt`, `-b.txt` | the answer key | two Claude Opus 5.6 readers |
| `key/set1-reader-c.txt` | a third reading, added after the results | Claude Sonnet 5.6 |
| `site/` | what Claude Haiku 5.5 returned through the site's own server, and refused tries | `pipeline/letters_run.mjs` |
| `one-letter-parts/`, `one-letter-whole/` | what Claude Haiku 5.5 wrote for the one-letter test; 5001 is L01. For the 20 letters without words, its name for each part is taken out | Haiku helpers in Claude Code |
| `set1-result.json` | every score, which the script can count again from these files | `pipeline/letters_score.mjs` |
| `rerun-result.json`, `site/rerun.jsonl` | the same 40 letters read again with the later prompt, and the scores | Claude Haiku 5.5, `pipeline/letters_score.mjs` |

`saved-readings.json` holds the three letters the site opens in one press, built by `pipeline/ready_letters.mjs`.

**Joined questions:** the 20 questions, letters and key in `joined-questions/set.json` were written by an AI (Claude Opus 5.6) for the test in `docs/joined-questions-test.md`. They are invented. `joined-questions/result.json` is what Claude Haiku 5.5 returned and how it scored (`pipeline/joined_run.mjs`).
