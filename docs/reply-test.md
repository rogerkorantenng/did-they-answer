# Reply test

Rule written on 24 December 2026, before any of these replies was read.

**Question.** When a letter did not answer, does the reply this site writes read correctly before anyone edits it?

**Letters.** All 153 first replies that MPs sent back. The question is the petition's request followed by its background, as in the site's examples. The quoted sentences are the ones Claude Haiku underlined when it read that letter alone (`data/one-letter/`). In place of a visitor, the marked part is always the first one, the request itself. `pipeline/reply_drafts.mjs` writes the replies.

**Checked by code, on every reply and every choice of marks.** Each quoted passage is word for word in the question or in the letter.

**Checked by reading.** Two fresh Claude helpers each read all 153 replies with this rule and nothing else. A reply reads correctly only if all five hold:
1. Every quote starts and ends in a sensible place: no half sentence, no lost list item, no stray heading.
2. Our own lines fit the quotes around them: singular and plural, "it" and "this" point at the right thing.
3. The marked part makes sense by itself as something a person asked for.
4. Someone at the office would know what to answer.
5. Nothing contradicts itself. If the quoted sentence plainly answers the marked part, saying that nothing deals with it is wrong, and the reply fails.

A reply passes only when both readers pass it. The first count is reported whatever it is. If the wording is then changed, the later count is reported beside the first one, and said to be after changes.

## First count

Every quote was exact in all 153, for every choice of marks. **Both readers passed 90 of 153 (59%).** One passed 93, the other 112. Their lines are in `data/reply-test/`.

- 36 failed with at least one reader on point 5. The reply said "I cannot find anything in it that deals with this part" straight after quoting a sentence that did deal with it, such as one saying who decides.
- 35 failed with at least one reader on point 1. A quoted sentence began with "This includes" or "However" and leaned on the one before it, or it ended at a colon where a list or link had been.
- None failed on points 2, 3 or 4.

## Second count, after changes made because of the first

1. "I cannot find anything in it that deals with this part" became "I still need a plain answer to this part of my question".
2. A sentence that leans on the one before it is quoted together with it, and a bullet or a trailing colon is left out. What is quoted is still word for word.

Two new readers used the same rule on the same 153 petitions. **Both passed 117 of 153 (76%).** One passed 118, the other 121. Because the wording was changed after seeing the first count on these letters, this shows what the changes fixed; it is not a fresh test.

- 32 failed with at least one reader on point 5. In these the letter does say something plain, such as who decides, so the reply should not have been asking about the first part. In the test that part is always marked; on the site the visitor chooses.
- 5 failed with at least one reader on point 1. One petition's own text breaks off, and a few letters have a link title stuck in a sentence.
- None failed on points 2, 3 or 4.
