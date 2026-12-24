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

**Second test: the sentence.** On 30 pairs drawn by seed 30, is the "best sentence" the model picked in the second reply new (checked by code) and an answer to the request (read by hand)?

**What the site shows.** The choices from this test, because it is the same task the visitor gets. The earlier test, where Haiku scored each reply alone without knowing a partner existed, is reported beside it.

**Known weakness.** Haiku may have seen some of these pages in training. Pairs from late 2026 are the least likely to have been seen, but there are few of them.
