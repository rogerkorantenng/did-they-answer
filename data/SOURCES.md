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

**Fonts:** Sofia Sans, Sofia Sans Extra Condensed and Gelasio, SIL Open Font License 1.1.
