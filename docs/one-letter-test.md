# One-letter test

Started 24 December 2026, 17:25 GMT. This part was written before any letter was read for it.

**Question.** Given one request and one letter, with no hint that anything is wrong, how often does Claude Haiku 5.5 pass a letter that MPs sent back, and how often does it fault one they let stand?

**Why.** Someone with a letter from a council has one letter, not two. The pair test does not measure that.

**New task.** Haiku splits the request into its parts. For each part it names the sentence that settles it, or says none does. Code turns that into "answered" or "not fully answered".

**Compared with.** The earlier task: one score from 0 to 100 for the whole letter (`pipeline/prompt-single.txt`, unchanged), with its cut-off chosen on the design set. Both read exactly the same text.

**Letters.** The whole letter as published: summary line, then body. The notice about a second reply, the department's sign-off and web addresses are removed from all.
- *Sent back:* the first replies in `data/pairs.json`.
- *Let stand:* first replies that carry no notice of a second one, settled before 15 October 2026, drawn at random from petitions not used in any earlier test.
- *Second replies:* reported apart. MPs let them stand, but only after a rewrite.

**Design set.** 50 sent back and 50 let stand. It holds every sent-back letter already looked at while building the site. The prompt and the rule that turns parts into a verdict may be changed freely on this set.

**Test set.** The other 103 sent back, 103 let stand, and the 103 second replies of the same petitions. Not opened until the prompt and rule are frozen in git. Read once.

**Pass mark.** On the test set, with *catch* = share of sent-back letters called not fully answered, and *false alarm* = share of let-stand letters called not fully answered:
1. catch minus false alarm is higher for the new task than for the whole-letter score, and the 95% interval for that difference (2,000 resamples of letters) is above zero;
2. catch is at least 50% and false alarm at most 25%.

If either fails, the site does not present the new task as better, and the numbers are published anyway.

**What the MPs' decision proves.** A letter was sent back because the committee wanted a more direct answer. It does not show that nothing was answered: some of these letters answer part of the request, and the AI may be right to say so. A letter that was let stand is not proof of a good answer either: MPs may not have asked. So neither rate can reach perfect, and both are rates of disagreement with MPs.
