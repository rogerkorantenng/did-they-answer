import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import saved from '../data/saved-readings.json';
import './your-letter.css';

type Sentence = { n: number; t: string };
type Reading = { paragraphs: Sentence[][]; answers: number[]; score: number; source: 'live' | 'saved' };
type Field = 'question' | 'letter';
type Problem = { field?: Field; message: string };
type Result = { reading: Reading; question: string; example?: Example };
type Example = (typeof saved.examples)[number];

const LIMITS: Record<Field, [number, number]> = { question: [10, 600], letter: [60, 12000] };
const count = (n: number) => n.toLocaleString('en-GB');

function check(field: Field, text: string): Problem | null {
  const size = text.trim().length;
  const [min, max] = LIMITS[field];
  const what = field === 'question' ? 'question' : 'letter';
  if (!size) return { field, message: field === 'question' ? 'Write what you asked for.' : 'Paste the letter they sent you.' };
  if (size < min) return { field, message: field === 'question' ? `Write a little more about what you asked for: at least ${min} characters.` : `Paste more of the letter: at least ${min} characters.` };
  if (size > max) return { field, message: `The ${what} is ${count(size)} characters long. Cut it to ${count(max)} or fewer.` };
  return null;
}

async function ask(question: string, letter: string, signal: AbortSignal): Promise<Reading> {
  let answer: Response;
  try {
    answer = await fetch('/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, letter }), signal });
  } catch {
    throw new Error('The letter did not get through. Check your connection, then try again.');
  }
  const body = await answer.json().catch(() => null);
  if (answer.ok && Array.isArray(body?.paragraphs)) return body;
  throw new Error(typeof body?.message === 'string' ? body.message : 'Something went wrong on our side. Your text is still here. Please try again.');
}

export default function YourLetter() {
  const [question, setQuestion] = useState('');
  const [letter, setLetter] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => { fetch('/api/read').then((r) => r.json()).then((x) => setLive(x.live !== false), () => setLive(true)); }, []);
  const waiting = useRef<AbortController | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const came = useRef(false);
  const told = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (problem && !problem.field) told.current?.scrollIntoView({ block: 'center' }); }, [problem]);
  const boxes = { question: useRef<HTMLTextAreaElement>(null), letter: useRef<HTMLTextAreaElement>(null) };

  useEffect(() => () => waiting.current?.abort(), []);
  useLayoutEffect(() => { // back from a result: start again at the top of the form
    if (!result && came.current) top.current?.focus();
    came.current = !!result;
  }, [result]);

  function fill(e: Example) {
    setQuestion(e.question);
    setLetter(e.letter);
    run(e.question, e.letter);
  }

  function edit(field: Field, text: string) {
    (field === 'question' ? setQuestion : setLetter)(text);
    if (!problem?.field || problem.field === field) setProblem(null);
  }

  function submit(e: Event) {
    e.preventDefault();
    run(question, letter);
  }

  async function run(question: string, letter: string) {
    if (reading) return;
    const wrong = check('question', question) ?? check('letter', letter);
    setProblem(wrong);
    if (wrong) return boxes[wrong.field!].current?.focus();
    const control = new AbortController();
    waiting.current = control;
    setReading(true);
    try {
      const found = await ask(question, letter, control.signal);
      if (control.signal.aborted) return;
      const example = saved.examples.find((x) => x.question === question && x.letter === letter);
      setResult({ reading: found, question: question.trim(), example });
    } catch (err) {
      if (!control.signal.aborted) setProblem({ message: (err as Error).message });
    } finally {
      if (!control.signal.aborted) setReading(false);
    }
  }

  function stop() {
    waiting.current?.abort();
    setReading(false);
    boxes.letter.current?.focus();
  }

  if (result) return <Answer {...result} back={() => setResult(null)} fresh={() => { setQuestion(''); setLetter(''); setResult(null); }} />;

  const box = (field: Field, label: string, hint: string, value: string, rows: number) => (
    <div class={`yl-field yl-${field}`}>
      <label for={`yl-${field}`}>{label}</label>
      <p id={`yl-${field}-hint`} class="yl-hint">{hint}</p>
      <textarea id={`yl-${field}`} ref={boxes[field]} rows={rows} value={value} readOnly={reading} spellcheck={false}
        aria-describedby={`yl-${field}-hint${problem?.field === field ? ' yl-problem' : ''}`} aria-invalid={problem?.field === field}
        onInput={(e) => edit(field, e.currentTarget.value)} />
      {problem?.field === field && <p id="yl-problem" class="yl-problem" role="alert">{problem.message}</p>}
    </div>
  );

  return (
    <div class="yl">
      <h1 ref={top} tabIndex={-1}>Did your letter answer you?</h1>
      <p class="yl-lead">Paste a question you put to a council, landlord, school or company, and the letter you got back. Claude Haiku will underline the sentences closest to an answer. You decide if they are one, and leave with a reply to send.</p>
      {live === false && <p class="yl-off" role="status">New letters are not being read right now. The three examples below still work.</p>}

      <div class="yl-try">
        <p id="yl-try">{live === false ? 'Read a real petition and the Government’s reply:' : 'Nothing to hand? Read a real petition and the Government’s reply:'}</p>
        <div role="group" aria-labelledby="yl-try">
          {saved.examples.map((e) => <button key={e.id} type="button" class="btn-quiet" disabled={reading} onClick={() => fill(e)}>{e.label}</button>)}
        </div>
      </div>

      {live !== false && <form onSubmit={submit} noValidate>
        <div class="yl-pair">
          {box('question', 'What did you ask for?', 'In your own words, or copied from what you sent.', question, 7)}
          {box('letter', 'What did they write back?', 'The whole letter, with any summary at the top. Take out names and addresses first.', letter, 14)}
        </div>
        <div class="yl-send">
          <button type="submit" class="btn" aria-disabled={reading}>{reading ? 'Reading the letter…' : 'Find the answer'}</button>
          {reading && <button type="button" class="link" onClick={stop}>Stop</button>}
          <p role="status" class="yl-status">{reading && 'Claude Haiku is reading the letter. This can take up to a minute.'}</p>
        </div>
        {problem && !problem.field && <p ref={told} class="yl-problem" role="alert">{problem.message}</p>}
      </form>}
      {live === false && problem && <p ref={told} class="yl-problem" role="alert">{problem.message}</p>}

      <div class="yl-plain">
        <p><strong>Where your letter goes.</strong> Your question and letter are sent to Anthropic’s Claude to be read. We do not store them.</p>
        <p><strong>Who decides.</strong> Claude shows you the sentences, you decide. We tested it on the Government’s replies to UK petitions.</p>
      </div>
    </div>
  );
}

/** Whole sentences from the start of the question, up to about 220 characters. */
function gist(question: string) {
  const all = question.replace(/\s+/g, ' ').trim();
  if (all.length <= 220) return all;
  let out = '';
  for (const s of all.match(/[^.!?]+[.!?]*\s*/g) ?? [all]) { if (out && (out + s).length > 220) break; out += s; }
  return out.trim();
}

/** Built from the visitor's own question and the letter's own words. No AI writes any of it. */
export function writeBack(question: string, picked: string[]) {
  const closest = !picked.length ? 'I could not find an answer to this in your letter.'
    : `${picked.length > 1 ? 'These are the parts of your letter that come' : 'This is the part of your letter that comes'} closest to an answer:\n\n${picked.map((t) => `“${t}”`).join('\n\n')}\n\nI still cannot tell what will happen.`;
  return `Hello,\n\nThank you for your letter. I asked you this:\n\n“${gist(question)}”\n\n${closest} Please could you tell me:\n\n1. Will this be done: yes, no, or not decided yet?\n2. If the answer is no, what is the reason?\n3. If it is not decided, who decides, and when?\n\nThank you,\n[Your name]`;
}

function Answer({ reading, question, example, back, fresh }: Result & { back: () => void; fresh: () => void }) {
  const picked = reading.paragraphs.flat().filter((s) => reading.answers.includes(s.n)).map((s) => s.t);
  const [on, setOn] = useState(true);
  const [said, setSaid] = useState<'yes' | 'no' | null>(null);
  const [text, setText] = useState(() => writeBack(question, picked));
  const [copied, setCopied] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const end = useRef<HTMLHeadingElement>(null);
  const draft = useRef<HTMLTextAreaElement>(null);
  const many = picked.length > 1;

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  useEffect(() => { if (said) { end.current?.focus({ preventScroll: true }); end.current?.scrollIntoView({ block: 'start' }); } }, [said]);

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied('Copied. Paste it into an email or a letter.'); }
    catch { draft.current?.select(); setCopied('Your browser would not copy it. The text is selected, so copy it yourself.'); }
  }

  return (
    <div class="yl">
      <h1 ref={heading} tabIndex={-1}>{!picked.length ? 'We could not find an answer in this letter' : many ? 'Do these sentences answer the question?' : 'Does this sentence answer the question?'}</h1>
      <p class="yl-lead">{!picked.length ? 'Claude Haiku found no sentence that responds to what was asked. One may still be there, so read the letter yourself.' : `Claude Haiku underlined the ${many ? `${picked.length} sentences` : 'sentence'} closest to an answer. You decide whether ${many ? 'they answer' : 'it answers'}.`}</p>

      <div class="yl-result">
        <section class="yl-asked" aria-label="What you asked for">
          <h2>{example ? 'What the petition asked for' : 'What you asked for'}</h2>
          <p>{question}</p>
        </section>

        <section class="yl-reply" aria-label="The letter you got back">
          {picked.length > 0 && (
            <label class="yl-switch">
              <input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.currentTarget.checked)} />
              <span>Underline what Claude picked</span>
            </label>
          )}
          <div class="sheet yl-sheet">
            {reading.paragraphs.map((p) => (
              <p key={p[0].n}>
                {p.map((s) => [on && reading.answers.includes(s.n) ? <span key={s.n} class="yl-picked"><span class="yl-heard">Underlined: </span>{s.t}</span> : <span key={s.n}>{s.t}</span>, ' '])}
              </p>
            ))}
          </div>
          <p class="yl-hint">
            {example && <>This is the {example.reply} of two government replies to <a href={example.url}>this petition</a>. </>}
            {reading.source === 'saved' && 'Claude Haiku read it earlier and we saved what it picked. '}
            {!example && 'We have not stored your letter.'}
          </p>

          <div class="yl-decide" role="group" aria-labelledby="yl-decide">
            <h2 id="yl-decide">Did they answer?</h2>
            <button type="button" class="btn" aria-pressed={said === 'yes'} onClick={() => setSaid('yes')}>Yes, they did</button>
            <button type="button" class="btn" aria-pressed={said === 'no'} onClick={() => setSaid('no')}>No, write back</button>
          </div>

          {said === 'yes' && <div class="yl-end"><h2 ref={end} tabIndex={-1}>Then you have your answer</h2><p>Keep the letter{picked.length > 0 && ' and the sentence that settles it'}. You may need to show it to someone later.</p></div>}
          {said === 'no' && (
            <div class="yl-end yl-post">
              <h2 ref={end} tabIndex={-1}><label for="yl-draft">Your reply, ready to send</label></h2>
              <p id="yl-draft-hint">It quotes {example ? 'the petition' : 'your question'} and their own words, then asks for a plain answer. Change anything you like.</p>
              <textarea id="yl-draft" ref={draft} aria-describedby="yl-draft-hint" rows={22} value={text} onInput={(e) => { setText(e.currentTarget.value); setCopied(''); }} />
              <div class="yl-send">
                <button type="button" class="btn" onClick={copy}>Copy the reply</button>
                <a class="btn-quiet" href={`mailto:?subject=${encodeURIComponent('Your letter did not answer my question')}&body=${encodeURIComponent(text)}`}>Open it in email</a>
                <p role="status" class="yl-status">{copied}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <div class="yl-send">
        <button type="button" class="btn-quiet" onClick={fresh}>Read another letter</button>
        <button type="button" class="btn-quiet" onClick={back}>Change this one</button>
      </div>
    </div>
  );
}
