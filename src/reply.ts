/** Whole sentences from the start of the question, up to about 220 characters. */
function gist(question: string) {
  const all = question.replace(/\s+/g, ' ').trim();
  if (all.length <= 220) return all;
  let out = '';
  for (const s of all.split(/(?<=[.!?])\s+/)) { if (out && `${out} ${s}`.length > 220) break; out += (out && ' ') + s; }
  return out;
}

/** Built from the visitor's own question and the letter's own words. No AI writes any of it. */
export function writeBack(question: string, picked: string[]) {
  const closest = !picked.length ? 'I could not find an answer to this in your letter.'
    : `${picked.length > 1 ? 'These are the parts of your letter that come' : 'This is the part of your letter that comes'} closest to an answer:\n\n${picked.map((t) => `“${t}”`).join('\n\n')}\n\nI still cannot tell what will happen.`;
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n“${gist(question)}”\n\n${closest} Please could you tell me:\n\n1. Will this be done: yes, no, or not decided yet?\n2. If the answer is no, what is the reason?\n3. If it is not decided, who decides, and when?\n\nThank you,\n[Your name]`;
}
