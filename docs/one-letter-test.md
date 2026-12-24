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

## Added before freezing, 17:36 GMT

Three drafts of the prompt were tried on the design set. This section was written after seeing drafts 1 and 2 there, before scoring draft 3, and before any test letter was read for this test.

**Design set, drafts 1 and 2.**

| Method | Catch | False alarm |
|---|---|---|
| Parts, draft 1 | 88% | 36% |
| Parts, draft 2 | 54% | 12% |
| Whole-letter score below 56 | 50% | 12% |
| Whole-letter score below 85 | 84% | 36% |
| Letter shorter than 310 words, no AI | 18% | 20% |

At the same false-alarm rate, parts and whole letter are about level here. With 50 letters on each side these gaps cannot be told apart.

**Choosing the draft.** A false alarm tells someone to complain about a letter that did answer, so it matters more than a miss. Draft 2 is kept unless draft 3 has a false alarm of at most 16% and a catch at least 6 points higher.

**Fixed cut-offs.** The whole-letter cut-off is the one that catches most on the design set without more false alarms than the chosen parts draft. The length rule's cut-off is 310 words, the best on the design set with false alarms of at most 20%. Neither is changed after this.

**Earlier contact with the test letters.** The cut-offs above use design letters only. But the sent-back and second letters in the test set had been scored once before by the whole-letter task, in an earlier test over all 153 petitions, and that result was known: 64 of the 153 sent-back letters scored 70 or more. They were also in the pair test. The new prompt was written without looking at individual test letters. All of them are read again here.

**The split** is by petition: no petition is in both sets.

**Extra comparison.** On the test set we also read the whole-letter score at the cut-off that gives the same false-alarm rate as the parts task there, so that where each draws its line does not decide the result.

**What each result means.**
- *Limits met (catch at least 50%, false alarm at most 25%), and both comparisons with the whole-letter score have a 95% interval above zero:* this becomes the main claim for Your letter.
- *Limits met, but not clearly better:* the site may use the parts task, because it says which part was not answered. Both error rates are shown beside it, with no claim that it is better.
- *Limits missed:* Your letter only points to sentences and gives no verdict.

## Frozen

Draft 3 on the design set: catch 14%, false alarm 2% (or 74% and 36% when an implied answer also counts as no answer). By the rule above, **draft 2 is kept**.

- Prompt: `pipeline/prompt-parts.txt`. Whole-letter prompt: `pipeline/prompt-single.txt`.
- Parts rule: a letter is called "not fully answered" when its main part, the first one, is coded H or N.
- Whole-letter rule: score below 56; a letter for which no sentence is named counts as 0.
- Length rule: fewer than 310 words.
- Each batch file is read by a fresh Haiku with the prompt and nothing else, once per method. The second replies sit in batches of their own, so their rates are a side note and not part of the pass mark. A batch is read again only if lines are missing or unreadable, and that is recorded here.

**Added after the freeze, before any test answer was written:** a second rule with no AI, for comparison only. It faults a letter with none of the plain refusal wordings in `pipeline/patterns.py`. On the design set: catch 88%, false alarm 60%. It is not part of the pass mark.

## Result

Read and scored once on the test set. All 309 letters were read by both methods, no line was unreadable and nothing was read twice.

| Method | Sent back by MPs: faulted | Let stand: faulted | Second replies: faulted |
|---|---|---|---|
| Parts of the request | 50 of 103 (49%, 39 to 58) | 17 of 103 (17%, 11 to 25) | 13 of 103 |
| Whole-letter score below 56 | 56 of 103 (54%, 45 to 64) | 16 of 103 (16%, 10 to 24) | 11 of 103 |
| Fewer than 310 words, no AI | 23 of 103 (22%) | 26 of 103 (25%) | 13 of 103 |
| No refusal wording, no AI | 93 of 103 (90%) | 58 of 103 (56%) | 49 of 103 |

- **Limits missed.** Catch was 49% against a limit of 50%. False alarms were inside theirs.
- **Not better than the whole-letter score.** The gap between the two rates was 7 points smaller (interval 18 smaller to 4 larger). At the same false-alarm rate it caught 6 points fewer (18 fewer to 5 more).
- **So, as decided beforehand:** Your letter points to sentences and gives no verdict on whether the letter answered.

The whole-letter score, which was there for comparison, came out inside both limits. We had not planned to rely on it, so this is reported and not used as a pass.

Either way, about half of the letters MPs sent back look answered to Claude Haiku when it reads them alone.
