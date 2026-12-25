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
const FACT = new RegExp(`^(?:[^a-z]*(?:and|so|also|but|then|if so|if not)?,?\\s*)${WH}\\b|\\b(?:and|or|but|confirm|tell (?:me|us)|explain|say|state|advise|clarify|know|set out|outline)[, ]+(?:\\w+[, ]+)?${WH}\\b|\\bhow (?:many|much|long|often)\\b|\\b(?:tell|give|send) (?:me|us) (?:the|your|a|an)\\b`, 'i');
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

/** A piece of the question as a quotation: without the "and" that joined it to the one before. */
const piece = (t: string) => flat(t).replace(/^(?:and|or|also|plus|as well as)[, ]+/i, '').replace(/[,;:]$/, '').replace(/,? (?:and|or)$/i, '');

/** picked: what the letter says about the open parts. answered: parts left unticked that the letter does answer; they are thanked for, not asked again. */
export function writeBack(question: string, picked: string[], unanswered: string[] = [], answered: string[] = [], all = parts(question)): string {
  const every = unanswered.length >= all.length;
  const named = unanswered.length > 0 && !every;
  const many = named && unanswered.length > 1;
  const thanks = named && answered.length ? `Thank you for answering ${answered.length > 1 ? 'these parts' : 'this part'} of it:\n\n${list(answered.map(piece))}\n\n` : '';
  const rest = thanks ? 'the rest' : 'an answer';
  const closest = picked.length ? `${thanks ? 'On the rest, the closest your letter comes to an answer' : 'The closest your letter comes to an answer'} is this:\n\n${list(picked)}` : `I could not find ${thanks ? 'an answer to the rest' : `${rest} to this`} in your letter.`;
  const missing = `\n\nI still need a plain answer to ${named ? `${many ? 'these parts' : 'this part'} of my question:\n\n${list(unanswered.map(piece))}\n\n` : 'my question. '}`;
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n${quote(question)}\n\n${thanks}${closest}${missing}Please answer ${many ? 'each of them' : 'it'} with one of these:\n\n${options(unanswered.length ? unanswered : all).map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\nThank you,\n[Your name]`;
}

export type Ask = { q: number; sentences: number[]; state?: 'answered' | 'partly' | 'not_found' }; // one thing asked: its place among the pieces, the letter's sentences for it, and Claude's suggestion
export type Read = { paragraphs: Sentence[][]; pieces: string[]; asks: Ask[]; answers: number[] };

/** The marks a "no" starts from. Where Claude made suggestions: all it did not suggest as answered, or the one thing asked if there is only one.
 *  Without suggestions: what it found nothing for, or else everything asked. The visitor changes them. */
export function firstMarks(r: Read): number[] {
  const open = r.asks.some((a) => a.state) ? r.asks.filter((a) => a.state !== 'answered') : r.asks.filter((a) => !a.sentences.length);
  const start = open.length ? open : r.asks.some((a) => a.state) && r.asks.length > 1 ? [] : r.asks;
  return start.map((a) => a.q - 1);
}
export function compose(question: string, r: Read, marks: number[]): string {
  const on = (a: Ask) => marks.includes(a.q - 1), done = r.asks.filter((a) => a.state && a.sentences.length && !on(a));
  // Sentences about a part that was answered are not quoted as falling short.
  const near = done.length ? r.asks.filter(on).flatMap((a) => a.sentences) : r.answers;
  return writeBack(question, passages(r.paragraphs, near), marks.map((i) => r.pieces[i]), done.map((a) => r.pieces[a.q - 1]), r.pieces);
}

/** Each quoted passage of a reply, and whether it is still word for word in the question or the letter.
 *  A quoted passage is a paragraph that opens and closes with curly quote marks. */
export function quotes(reply: string, question: string, letter: string): { text: string; exact: boolean }[] {
  const from = [flat(question), flat(letter)];
  return reply.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.startsWith('“') && p.endsWith('”') && p.length > 2)
    .map((p) => flat(p.slice(1, -1))).map((text) => ({ text, exact: from.some((f) => f.includes(text)) }));
}
