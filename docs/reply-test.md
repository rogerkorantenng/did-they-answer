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
