/** The question in pieces a visitor can mark: its sentences, word for word.
 *  The page and the server cut it with this same code, so piece 2 is piece 2 on both sides. */
const END = /(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z\d])/;
const SHORT = /(^|[\s(])(Mr|Mrs|Ms|Dr|No|St|vs|e\.g|i\.e|approx|Rt|Hon|Lt|Prof|Sir|\d{1,2}|[A-Za-z])\.$/;

/** @param {string} question @returns {string[]} */
export function parts(question) {
  /** @type {string[]} */
  const out = [];
  for (const line of question.split(/\n+/).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
    let open = false; // the piece before ended in "Dr." or "1.", so this one belongs to it
    for (const s of line.split(END)) {
      if (open) out[out.length - 1] += ` ${s}`; else out.push(s);
      open = SHORT.test(s);
    }
  }
  return out.filter((p) => /[\p{L}\d]/u.test(p));
}

/** Cuts one sentence where its second, third... ask begins. `asks` are the words Claude copied out for each ask.
 *  Every one must be found word for word, in order and without overlap; if not, the sentence stays whole (null).
 *  The pieces together are the sentence, so none of the question is dropped: words between two asks go with the later one.
 *  @param {string} sentence @param {string[]} asks @returns {string[] | null} */
export function cut(sentence, asks) {
  const same = (/** @type {string} */ t) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').toLowerCase();
  const all = same(sentence), starts = [];
  let end = 0;
  for (const a of asks) {
    const words = same(a.replace(/\s+/g, ' ').trim());
    let at = words && all.length === sentence.length ? all.indexOf(words, end) : -1;
    while (at >= 0 && (/[\p{L}\d]/u.test(all[at - 1] ?? '') || /[\p{L}\d]/u.test(all[at + words.length] ?? '') && /[\p{L}\d]$/u.test(words))) at = all.indexOf(words, at + 1); // whole words only
    if (at < 0) return null;
    starts.push(starts.length ? end : 0);
    end = at + words.length;
  }
  const out = starts.map((s, i) => sentence.slice(s, starts[i + 1]).trim());
  // a comma or question mark left at the front belongs to the piece before it
  for (let i = 1; i < out.length; i++) { const m = /^[,;:.?!)”’]+\s*/.exec(out[i]); if (m) { out[i - 1] += m[0].trim(); out[i] = out[i].slice(m[0].length); } }
  return out.every((p) => /[\p{L}\d]/u.test(p)) ? out : null;
}
