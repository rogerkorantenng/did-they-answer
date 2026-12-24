/** The reply a visitor leaves with. Built from their own question, the letter's own words and the
 *  parts they marked as unanswered. No AI writes any of it, and only the visitor marks a part. */
const flat = (t: string) => t.replace(/\s+/g, ' ').trim();
const END = /(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z\d])/;
const SHORT = /(^|[\s(])(Mr|Mrs|Ms|Dr|No|St|vs|e\.g|i\.e|approx|Rt|Hon|Lt|Prof|Sir|\d{1,2}|[A-Za-z])\.$/;

/** The question in pieces a visitor can mark: its sentences, word for word. */
export function parts(question: string): string[] {
  const out: string[] = [];
  for (const line of question.split(/\n+/).map(flat).filter(Boolean)) {
    let open = false; // the piece before ended in "Dr." or "1.", so this one belongs to it
    for (const s of line.split(END)) {
      if (open) out[out.length - 1] += ` ${s}`; else out.push(s);
      open = SHORT.test(s);
    }
  }
  return out.filter((p) => /[\p{L}\d]/u.test(p));
}

const quote = (t: string) => `“${flat(t)}”`;
const list = (all: string[]) => all.map(quote).join('\n\n');

export function writeBack(question: string, picked: string[], unanswered: string[] = []): string {
  const every = unanswered.length >= parts(question).length;
  const named = unanswered.length > 0 && !every;
  const many = named && unanswered.length > 1;
  const closest = picked.length ? `The closest your letter comes to an answer is this:\n\n${list(picked)}` : 'I could not find an answer to this in your letter.';
  const missing = named ? `\n\nI cannot find anything in it that deals with ${many ? 'these parts' : 'this part'} of my question:\n\n${list(unanswered)}`
    : picked.length ? '\n\nI do not think that answers my question.' : '';
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n${quote(question)}\n\n${closest}${missing}\n\nPlease answer ${many ? 'each of them' : 'it'} with one of these:\n\n1. Yes, and when it will happen.\n2. No, and why not.\n3. Not decided yet, with the date when it will be and who decides.\n\nThank you,\n[Your name]`;
}

/** Each quoted passage of a reply, and whether it is still word for word in the question or the letter.
 *  A quoted passage is a paragraph that opens and closes with curly quote marks. */
export function quotes(reply: string, question: string, letter: string): { text: string; exact: boolean }[] {
  const from = [flat(question), flat(letter)];
  return reply.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.startsWith('“') && p.endsWith('”') && p.length > 2)
    .map((p) => flat(p.slice(1, -1))).map((text) => ({ text, exact: from.some((f) => f.includes(text)) }));
}
