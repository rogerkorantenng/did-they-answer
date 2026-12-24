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
      <p class="yl-lead">Paste a question you put to a council, landlord, school or company, and the letter you got back. Claude Haiku will point to the sentences that respond to it.</p>

      <div class="yl-try">
        <p id="yl-try">Nothing to hand? Read a real petition and the Government’s reply:</p>
        <div role="group" aria-labelledby="yl-try">
          {saved.examples.map((e) => <button key={e.id} type="button" class="btn-quiet" disabled={reading} onClick={() => fill(e)}>{e.label}</button>)}
        </div>
      </div>

      <form onSubmit={submit} noValidate>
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
      </form>

      <div class="yl-plain">
        <p><strong>Where your letter goes.</strong> Your question and letter are sent to Anthropic’s Claude to be read. We do not store them.</p>
        <p><strong>How far to trust it.</strong> This is untested outside UK petitions. Claude can miss an answer, or point to a sentence that is not one, so read the letter yourself before you act on it.</p>
      </div>
    </div>
  );
}

function verdict({ score, answers }: Reading, example: boolean): [string, string, boolean] {
  if (score <= 30 || !answers.length) return ['We could not find an answer in this letter.', 'It may still be there: read it yourself.', false];
  const where = answers.length > 1 ? 'The highlighted sentences are the ones Claude picked.' : 'The highlighted sentence is the one Claude picked.';
  if (score < 70) return ['Claude Haiku read this as responding in part.', `The letter responds in part, or leaves you to guess. ${where}`, true];
  return [`Claude Haiku read this as responding to ${example ? 'the petition' : 'your question'}.`, where, true];
}

function Answer({ reading, question, example, back, fresh }: Result & { back: () => void; fresh: () => void }) {
  const [title, detail, found] = verdict(reading, !!example);
  const [on, setOn] = useState(found);
  const heading = useRef<HTMLHeadingElement>(null);
  const picked = reading.answers.length;
  const nth = picked > 1 ? 'sentences' : 'sentence';

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);

  return (
    <div class="yl">
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p class="yl-lead">{detail}</p>

      <div class="yl-result">
        <section class="yl-asked" aria-label="What you asked for">
          <h2>{example ? 'What the petition asked for' : 'What you asked for'}</h2>
          <p>{question}</p>
        </section>

        <section class="yl-reply" aria-label="The letter you got back">
          {picked > 0 && (
            <label class="yl-switch">
              <input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.currentTarget.checked)} />
              <span>{found ? `Highlight the ${nth} Claude picked` : `Highlight the ${nth} that came closest`}</span>
            </label>
          )}
          <div class="sheet yl-sheet">
            {reading.paragraphs.map((p) => (
              <p key={p[0].n}>
                {p.map((s) => [on && reading.answers.includes(s.n) ? <mark key={s.n}><span class="yl-heard">Highlighted: </span>{s.t}</mark> : <span key={s.n}>{s.t}</span>, ' '])}
              </p>
            ))}
          </div>
          <p class="yl-disagree"><strong>Read it differently?</strong> You may be right. Claude saw only these words, and you know what you meant.{picked > 0 && on && ' Turn the highlighter off and read the letter without it.'}</p>
          <p class="yl-hint">
            {example && <>This is the {example.reply} of two government replies to <a href={example.url}>this petition</a>. </>}
            {reading.source === 'saved' && 'Claude Haiku read it earlier and we saved what it said. '}
            {!example && 'This is untested outside UK petitions. We have not stored your letter.'}
          </p>
        </section>
      </div>

      <div class="yl-send">
        <button type="button" class="btn" onClick={fresh}>Read another letter</button>
        <button type="button" class="btn-quiet" onClick={back}>Change this one</button>
      </div>
    </div>
  );
}
