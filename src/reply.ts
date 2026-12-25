/** The reply a visitor leaves with. Built from their own question, the letter's own words and the
 *  parts they leave marked as open. No AI writes any of it, and the visitor has the last word on every mark. */
import { parts } from '../server/parts.js';

const flat = (t: string) => t.replace(/\s+/g, ' ').trim();
export { parts };

type Sentence = { n: number; t: string };
/** Openings that lean on the sentence before: quoted alone they would point at nothing. */
const LEANS = /^["“‘(]?(this|these|that|those|it|its|they|their|such|however|therefore|consequently|finally|as such|also|in addition|additionally|furthermore|moreover|more broadly|in other|following this|given this|for this|once we|as mentioned|as a result|instead|similarly|but|and|so)\b/i;
/** Leave out a bullet at the start, and a colon at the end that led to a list or link. What is left is still word for word. */
export const trim = (t: string) => {
  const s = flat(t).replace(/^[•·▪◦*–-]\s*/, '').replace(/[\s:;,]*[:;,][\s.]*$/, '');
  return s.endsWith('”') && !s.includes('“') ? s.slice(0, -1) : s;
};

/** The picked sentences as passages to quote. One that leans on the sentence before it brings that one too. */
export function passages(paragraphs: Sentence[][], picked: number[]): string[] {
  const out: string[] = [];
  for (const p of paragraphs) {
    const take = p.map((s) => picked.includes(s.n));
    for (let i = p.length - 1; i > 0; i--) if (take[i] && LEANS.test(p[i].t)) take[i - 1] = true;
    for (let i = 0; i < p.length; i++) {
      if (!take[i]) continue;
      let run = p[i].t;
      while (take[i + 1]) run += ` ${p[++i].t}`;
      out.push(trim(run));
    }
  }
  return out;
}

const WH = '(?:how|what|when|where|which|who|whom|whose|why)', AUX = '(?:will|would|can|could|is|are|was|were|do|does|did|has|have|had|should|shall|may|might|must)';
const FACT = new RegExp(`^(?:[^a-z]*(?:and|so|also|but|then|if so|if not)?,?\\s*)${WH}\\b|\\b(?:and|or|but|confirm|tell (?:me|us)|explain|say|state|advise|clarify|know|set out|outline)[, ]+(?:\\w+[, ]+)?${WH}\\b|\\bhow (?:many|much|long|often)\\b`, 'i');
const YES_NO = new RegExp(`(?:^|[,;:]\\s*|\\b(?:and|or|so|but|then) )(?:please )?${AUX}\\s+(?!(?:you |the \\w+ |\\w+ )?(?:please )?(?:confirm|tell|explain|say|state|advise|clarify|set out|outline))`, 'i');
/** What to ask for: a yes, a no or a date, or the fact itself when the question wants a fact. */
export function options(open: string[]): string[] {
  const wants = (p: string) => (p.includes('?') || /^(please |can you |could you )?(explain|tell|confirm|say|state|provide|advise)\b/i.test(p)) && FACT.test(p);
  const fact = open.some(wants), yes = !fact || open.some((p) => !wants(p) || YES_NO.test(p));
  if (!fact) return ['Yes, and when it will happen.', 'No, and why not.', 'Not decided yet, with the date when it will be and who decides.'];
  if (!yes) return ['The answer itself, with the figure, date or reason I asked for.', 'You do not know, and who can tell me.', 'Not decided yet, with the date when it will be and who decides.'];
  return ['Yes, and when it will happen, or no, and why not.', 'Where I asked for a fact, the fact itself.', 'Not decided yet, with the date when it will be and who decides.'];
}

const quote = (t: string) => `“${flat(t)}”`;
const list = (all: string[]) => all.map(quote).join('\n\n');

export function writeBack(question: string, picked: string[], unanswered: string[] = []): string {
  const every = unanswered.length >= parts(question).length;
  const named = unanswered.length > 0 && !every;
  const many = named && unanswered.length > 1;
  const closest = picked.length ? `The closest your letter comes to an answer is this:\n\n${list(picked)}` : 'I could not find an answer to this in your letter.';
  const missing = `\n\nI still need a plain answer to ${named ? `${many ? 'these parts' : 'this part'} of my question:\n\n${list(unanswered)}\n\n` : 'my question. '}`;
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n${quote(question)}\n\n${closest}${missing}Please answer ${many ? 'each of them' : 'it'} with one of these:\n\n${options(unanswered.length ? unanswered : parts(question)).map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\nThank you,\n[Your name]`;
}

/** Each quoted passage of a reply, and whether it is still word for word in the question or the letter.
 *  A quoted passage is a paragraph that opens and closes with curly quote marks. */
export function quotes(reply: string, question: string, letter: string): { text: string; exact: boolean }[] {
  const from = [flat(question), flat(letter)];
  return reply.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.startsWith('“') && p.endsWith('”') && p.length > 2)
    .map((p) => flat(p.slice(1, -1))).map((text) => ({ text, exact: from.some((f) => f.includes(text)) }));
}
