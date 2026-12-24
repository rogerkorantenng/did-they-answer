/** Built from the visitor's own question and the letter's own words. No AI writes any of it. */
export function writeBack(question: string, picked: string[]) {
  const closest = !picked.length ? 'I could not find an answer to this in your letter.'
    : `${picked.length > 1 ? 'These are the parts of your letter that come' : 'This is the part of your letter that comes'} closest to an answer:\n\n${picked.map((t) => `“${t}”`).join('\n\n')}`;
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n“${question.replace(/\s+/g, ' ').trim()}”\n\n${closest}${picked.length ? '\n\n' : ' '}Please could you tell me plainly:\n\n1. Will this be done: yes, no, or not decided yet?\n2. If the answer is no, what is the reason?\n3. If it is not decided, who decides, and when?\n\nThank you,\n[Your name]`;
}
