# Pair test

Written 24 December 2026, before any pair file was read by a model.

**Question.** Shown both replies to one petition in random order, can Claude Haiku 5.5 tell which one MPs sent back?

**Truth.** The Petitions Committee's own notice on each petition page: "The Petitions Committee requested a response which more directly addressed the request of the petition."

**Pairs.** Every pair in `data/pairs.json`. Left out, with reasons, in `data/skipped.json`. The page's one-line summary, the notice, the department sign-off and web addresses are removed from both replies in the same way.

**Reading.** `pipeline/prompt-pair.txt`, frozen, no pilot. Fresh Haiku helpers each read one batch once. A choice is forced, so there are no ties. Malformed or missing lines are reported and count as wrong.

**Compared with.** Always choosing the shorter reply as the one sent back; choosing the reply containing fewer of the petition title's words; a coin.

**Reported whatever happens.**
1. Right out of all pairs, with a 95% interval.
2. The same for the shorter-reply rule, and an exact test on the pairs where the two disagree.
3. Right out of the pairs where the second reply is not longer, where the shorter-reply rule scores nothing.
4. Results before and after the July 2024 election.

5. A length-balanced set (added 24 December before any reading was scored): every pair whose second reply is not longer, each matched with the pair whose second reply is longer by the most similar ratio. The shorter-reply rule scores half on it by design.

**Pass rule, also added before any reading was scored (half the batches had been read by then, none opened against the key). If the reading does not clearly beat the shorter-reply rule** (difference on all pairs with p under 0.05, and a lower interval bound above one half on the balanced set), the site makes no claim that the model is a good judge.

**Second test: the sentence.** On 30 pairs drawn by seed 30, is the "best sentence" the model picked in the second reply new (checked by code) and an answer to the request (judged by reading; who read it is under Results)?

**What the site shows.** The choices from this test, because it is the same task the visitor gets. How Haiku does with one letter at a time is in `docs/one-letter-test.md`.

**Known weakness.** Haiku may have seen some of these pages in training. Pairs from late 2026 are the least likely to have been seen, but there are few of them.

## Results

- All 153 pairs: Haiku right in 143 (93%, 95% interval 88 to 96). Always choosing the shorter reply: 119.5 (78%, 71 to 84). Where only one of the two was right, it was Haiku 28 times and the rule 5 (p = 0.0001).
- Length-balanced set of 70: Haiku 64, the rule 36.5.
- Second reply not longer, 35 pairs: Haiku 30, the rule 1.5.
- First answered before the July 2024 election 105 of 114, after it 38 of 39. All 13 pairs from 2026 were right.
- Fewer of the title's words: 114.
- The pass rule was met.
- **The sentence.** All 30 were new in the second reply. 23 answered the request, 6 did so in part and 1 did not. The reading was done by Claude Opus 5.6 and not by a person, so this is a check by a second model.
- **What the task tells the model.** Haiku knew that one of the two replies had been sent back. Judging one reply with no such hint is a different task, and its results are separate.
- MPs may have had reasons beyond the text. A reply they did not send back is not proof that it answered.
