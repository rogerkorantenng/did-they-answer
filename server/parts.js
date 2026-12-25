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
