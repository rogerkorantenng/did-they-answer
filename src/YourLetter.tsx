import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { compose, firstMarks, options, quotes, type Ask, type Read } from './reply';
import { Envelopes, examples, type Example } from './Envelopes';
import { open } from './route';
import { calm, Note } from './ui';
import './your-letter.css';

type Reading = Read & { score: number; source: 'live' | 'saved' };
type Field = 'question' | 'letter';
type Problem = { field?: Field; message: string };
type Result = { reading: Reading; question: string; example?: Example; said: 'yes' | 'no' | null; marks: number[]; text: string; edited: boolean; toReply?: boolean };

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

// Kept only while the page is open, so that Back and Forward lose nothing.
const kept: { question: string; letter: string; result: Result | null; start?: Example; toReply?: boolean } = { question: '', letter: '', result: null };
/** From the first screen: go to this page with a ready letter read, "No" chosen and the finished reply in view. */
export function openReply(e: Example) { kept.start = e; kept.toReply = true; open('/your-letter'); }
const onResult = () => (history.state?.letterRead ? kept.result : null);

export default function YourLetter() {
  const [question, setQuestion] = useState(kept.question);
  const [letter, setLetter] = useState(kept.letter);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<Result | null>(onResult);
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => { fetch('/api/read').then((r) => r.json()).then((x) => setLive(x.live !== false), () => setLive(true)); }, []);
  useEffect(() => { kept.question = question; kept.letter = letter; }, [question, letter]);
  useEffect(() => {
    if (history.state?.letterRead && !kept.result) history.replaceState(null, ''); // after a reload
    const f = () => setResult(onResult());
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);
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

  useEffect(() => { const e = kept.start; kept.start = undefined; if (e) fill(e); }, []);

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
      const example = examples.find((x) => x.question === question && x.letter === letter);
      kept.result = { reading: found, question: question.trim(), example, said: kept.toReply ? 'no' : null, ...firstReply(question, found), edited: false, toReply: kept.toReply };
      kept.toReply = false;
      if (!history.state?.letterRead) history.pushState({ letterRead: true }, '');
      setResult(kept.result);
    } catch (err) {
      kept.toReply = false;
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

  if (result) return <Answer result={result} canChange={live !== false} back={() => history.back()} fresh={() => { setQuestion(''); setLetter(''); kept.result = null; history.back(); }} />;

  const box = (field: Field, label: string, hint: string, value: string, rows: number) => (
    <div class={`paper yl-field yl-${field}`}>
      <label for={`yl-${field}`}>{label}</label>
      <p id={`yl-${field}-hint`} class="yl-hint">{hint}</p>
      <div class="yl-write">
        <textarea id={`yl-${field}`} ref={boxes[field]} rows={rows} value={value} readOnly={reading} spellcheck={false}
          aria-describedby={`yl-${field}-hint${problem?.field === field ? ' yl-problem' : ''}`} aria-invalid={problem?.field === field}
          onInput={(e) => edit(field, e.currentTarget.value)} />
        {reading && field === 'letter' && <i class="yl-sweep" aria-hidden="true" />}
      </div>
      {problem?.field === field && <p id="yl-problem" class="yl-problem" role="alert">{problem.message}</p>}
    </div>
  );

  return (
    <div class={`yl yl-start${live === false ? ' yl-closed' : ''}`}>
      <div class="yl-head">
        <h1 ref={top} tabIndex={-1}>Did your letter answer you?</h1>
        <p class="yl-lead">Claude Haiku will underline the sentences closest to an answer. You decide, and leave with a reply to send.</p>
        {live === false && <p class="yl-off" role="status">New letters are not being read right now. The three examples below still work.</p>}
      </div>

      <div class="yl-try">
        <p id="yl-try">{live === false ? 'Open a real letter:' : 'Nothing to hand? Open a real letter:'}</p>
        <div role="group" aria-labelledby="yl-try">
          <Envelopes open={fill} busy={reading} opened={letter} />
        </div>
      </div>

      {live !== false && <form onSubmit={submit} noValidate>
        {box('question', 'What did you ask for?', 'In your own words, or copied from what you sent.', question, 3)}
        {box('letter', 'What did they write back?', 'The whole letter, with any summary at the top. Take out names and addresses first.', letter, 9)}
        {problem && !problem.field && <p ref={told} class="paper yl-problem yl-told" role="alert">{problem.message}</p>}
        <div class="yl-bar">
          <button type="submit" class="btn" aria-disabled={reading}>{reading ? 'Reading the letter…' : 'Find the answer'}</button>
          {reading && <button type="button" class="btn-quiet" onClick={stop}>Stop</button>}
          <p role="status" class="yl-status">{reading && 'Claude Haiku is reading the letter. This usually takes a few seconds.'}</p>
        </div>
      </form>}
      {live === false && problem && <p ref={told} class="paper yl-problem yl-told" role="alert">{problem.message}</p>}

      <div class="yl-about">
        <Note label="About your letter" title="About your letter">
          <p>Paste a question you put to a council, landlord, school or company, and the letter you got back. Claude Haiku will underline the sentences closest to an answer. You decide if they are one, and leave with a reply to send.</p>
          <p><strong>Where your letter goes.</strong> Your question and letter are sent to Anthropic’s Claude to be read. We do not store them.</p>
          <p><strong>Who decides.</strong> Claude shows you the sentences, you decide. A marked sentence is the closest one in the letter, and the closest one may still not be an answer.</p>
          <p><strong>How we tried it.</strong> We gave it 40 published answers it had never seen, from two councils and the Scottish and Welsh governments. Two AI readers had already marked the sentences that respond to each question. Of the 40 things asked that got a full or partial answer, Claude marked a right sentence for all 40. Choosing by shared words alone gets 33.</p>
        </Note>
      </div>
    </div>
  );
}

function firstReply(question: string, r: Reading) { const marks = firstMarks(r); return { marks, text: compose(question, r, marks) }; }
const SUGGEST = { answered: 'Claude suggests: looks answered', partly: 'Claude suggests: partly answered', not_found: 'Claude suggests: not answered' };

type Stroke = { x: number; y: number; w: number; h: number };
/** Where the picked sentences lie on the sheet, line by line, so that the highlighter can be drawn over them. */
function useStrokes(sheet: { current: HTMLDivElement | null }, on: boolean) {
  const [strokes, setStrokes] = useState<Stroke[][]>([]);
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el) return;
    const measure = () => {
      const o = el.getBoundingClientRect();
      setStrokes([...el.querySelectorAll('.yl-picked')].map((s) => {
        const words = document.createRange(), lines: Stroke[] = [];
        words.selectNode(s.lastChild!);
        for (const b of words.getClientRects()) {
          const last = lines[lines.length - 1], y = b.top - o.top, x = b.left - o.left;
          if (last && Math.abs(last.y - y) < 4) last.w = x + b.width - last.x;
          else if (b.width > 1) lines.push({ x, y, w: b.width, h: b.height });
        }
        return lines;
      }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    document.fonts?.ready.then(measure);
    return () => watch.disconnect();
  }, [on]);
  return strokes;
}

function Answer({ result, canChange, back, fresh }: { result: Result; canChange: boolean; back: () => void; fresh: () => void }) {
  const { reading, question, example } = result;
  const picked = reading.paragraphs.flat().filter((s) => reading.answers.includes(s.n)).map((s) => s.t);
  const [on, setOn] = useState(true);
  const [said, setSaid] = useState(result.said);
  const [text, setText] = useState(result.text);
  const say = (x: 'yes' | 'no') => { result.said = x; setSaid(x); }; // written at once, so Back cannot lose it
  const asked = reading.pieces, suggested = reading.asks.some((a) => a.state);
  const [marks, setMarks] = useState(result.marks);
  const [edited, setEdited] = useState(result.edited);
  const ready = marks.length > 0 || edited; // with nothing left open there is nothing to ask for
  const order = new Map(reading.answers.map((n, i) => [n, i + 1])), missed = reading.asks.filter((a) => !a.sentences.length).length;
  const hint = (i: number) => { const a: Ask | undefined = reading.asks.find((x) => x.q === i + 1); return a?.state && <small>{a.sentences.length ? SUGGEST[a.state] : 'Claude found nothing about this'}</small>; };
  const goTo = (n: number) => sheet.current?.querySelector(`[data-n="${n}"]`)?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  const checked = quotes(text, question, reading.paragraphs.flat().map((s) => s.t).join(' ')), changed = checked.filter((q) => !q.exact);
  const [copied, setCopied] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const end = useRef<HTMLHeadingElement>(null);
  const draft = useRef<HTMLTextAreaElement>(null);
  const many = picked.length > 1;

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  const reply = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!said) return;
    const to = result.toReply ? reply.current ?? end.current : end.current;
    result.toReply = false;
    to?.focus({ preventScroll: true }); to?.scrollIntoView({ block: 'start' });
  }, [said]);
  // Where the card with the questions is cut short by the window, one button shows all of it.
  const card = useRef<HTMLElement>(null), [cut, setCut] = useState(false), [all, setAll] = useState(false);
  useLayoutEffect(() => {
    const el = card.current!, look = () => setCut(el.scrollHeight - (el.querySelector<HTMLElement>('.yl-all')?.offsetHeight ?? 0) > el.clientHeight + 8);
    look(); const watch = new ResizeObserver(look); watch.observe(el); return () => watch.disconnect();
  }, [said]);

  const write = (t: string, own: boolean) => { result.text = t; result.edited = own; setText(t); setEdited(own); setCopied(''); };
  const fromMarks = (m: number[]) => write(compose(question, reading, m), false);
  // The visitor marks what went unanswered. Their own edits are never overwritten without asking.
  function mark(i: number) {
    const m = marks.includes(i) ? marks.filter((x) => x !== i) : [...marks, i].sort((a, b) => a - b);
    result.marks = m; setMarks(m); setCopied('');
    if (!edited) fromMarks(m);
  }

  async function copy() {
    try { await navigator.clipboard.writeText(text); setCopied('Copied. Paste it into an email or a letter.'); }
    catch { draft.current?.select(); setCopied('Your browser would not copy it. The text is selected, so copy it yourself.'); }
  }

  const sheet = useRef<HTMLDivElement>(null);
  const strokes = useStrokes(sheet, on);
  let line = 0;

  return (
    <div class={`yl yl-result${all ? ' yl-whole' : ''}${said ? ` yl-said-${said}` : ''}`}>
      <div class="yl-head">
        <h1 ref={heading} tabIndex={-1}>{!picked.length ? 'We could not find an answer in this letter' : many ? 'Do these sentences answer the question?' : 'Does this sentence answer the question?'}</h1>
        <p class="yl-lead">{!picked.length ? 'Claude Haiku found no sentence that responds to what was asked. One may still be there, so read the letter yourself.' : `Claude Haiku underlined the ${many ? `${picked.length} sentences` : 'sentence'} closest to an answer. ${missed ? `It found nothing for ${missed} of the ${reading.asks.length} things ${example ? '' : 'you '}asked. ` : ''}You decide whether ${many ? 'they answer' : 'it answers'}.`}</p>
        <section ref={card} class="paper yl-asked" aria-label="What was asked, and what they said">
          <h2>{!example ? 'What you asked' : example.kind === 'petition' ? 'What the petition asked' : 'What was asked'}, and what they said</h2>
          {asked.map((p, i) => {
            const ask = reading.asks.find((a) => a.q === i + 1);
            if (!ask) return <p key={i} class="yl-back">{p}</p>;
            const state = said === 'yes' ? 'done' : said === 'no' && marks.includes(i) ? 'open' : said === 'no' && suggested ? 'done' : '';
            return <div key={i} class={`yl-row ${state}`}>
              <p class="yl-q">{p}{state && <b>{state === 'open' ? 'Still open' : 'Answered'}</b>}</p>
              {ask.sentences.map((n) => <button key={n} type="button" class="yl-near" onClick={() => goTo(n)}><i aria-hidden="true">{order.get(n)}</i><span>{reading.paragraphs.flat().find((s) => s.n === n)!.t}</span></button>)}
              {!ask.sentences.length && <p class="yl-none">Claude found nothing about this in the letter.</p>}
              {ask.state && ask.sentences.length > 0 && said !== 'yes' && <p class="yl-suggest">{SUGGEST[ask.state]}</p>}
            </div>;
          })}
          {cut && !all && <button type="button" class="yl-all" onClick={() => setAll(true)}>{reading.asks.length > 1 ? `Show all ${reading.asks.length} questions` : 'Show all of it'}</button>}
        </section>
        {picked.length > 0 && (
          <label class="yl-switch">
            <input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.currentTarget.checked)} />
            <span>Underline what Claude picked</span>
          </label>
        )}
      </div>

      <section class="paper yl-reply" aria-label="The letter you got back">
        <div class="sheet" ref={sheet}>
          {reading.paragraphs.map((p) => (
            <p key={p[0].n}>
              {p.map((s) => [on && reading.answers.includes(s.n) ? <span key={s.n} data-n={s.n} class="yl-picked"><span class="yl-heard">Underlined: </span>{s.t}</span> : <span key={s.n} data-n={s.n}>{s.t}</span>, ' '])}
            </p>
          ))}
          {strokes.map((lines, i) => lines.length > 0 && [
            // Two that start on one line stand side by side in the margin.
            <b key={`n${i}`} class="yl-n" aria-hidden="true" style={{ top: `${lines[0].y}px`, height: `${lines[0].h}px`, '--back': strokes.slice(i + 1).filter((l) => l[0] && Math.abs(l[0].y - lines[0].y) < 4).length, '--at': line }}>{i + 1}</b>,
            ...lines.map((l, j) => <i key={`${i}.${j}`} class="yl-stroke" style={{ left: `${l.x}px`, top: `${l.y}px`, width: `${l.w}px`, height: `${l.h}px`, '--at': line++ }} />),
          ])}
        </div>
        <p class="yl-hint">
          {example && <>{example.kind === 'petition' ? <>This is the second of two government replies to <a href={example.url}>this petition</a>. </> : <>A real question and answer, <a href={example.url}>published by {example.body}</a>. </>}</>}
          {reading.source === 'saved' && 'Claude Haiku read it earlier and we saved what it picked. '}
          {!example && 'We have not stored your letter.'}
        </p>
      </section>

      <div class="yl-side">
        <div class="yl-decide" role="group" aria-labelledby="yl-decide">
          <h2 id="yl-decide">Did they answer?</h2>
          <button type="button" class="btn" aria-pressed={said === 'yes'} onClick={() => say('yes')}>Yes, they did</button>
          <button type="button" class="btn" aria-pressed={said === 'no'} onClick={() => say('no')}>No, write back</button>
        </div>
        <div class="yl-more">
          <button type="button" class="quiet" onClick={fresh}>Read another letter</button>
          {canChange && <button type="button" class="quiet" onClick={back}>Change this one</button>}
        </div>
      </div>

      {said === 'yes' && <div class="paper yl-end yl-kept"><h2 ref={end} tabIndex={-1}>Then you have your answer</h2><p>Keep the letter{picked.length > 0 && ` and the ${many ? 'sentences' : 'sentence'} that settle${many ? '' : 's'} it`}. You may need to show it to someone later.</p>{picked.map((p, i) => <blockquote key={i}>{p}</blockquote>)}</div>}
      {said === 'no' && <>
        {asked.length > 1 && <div class="paper yl-end yl-ask">
          <h2 ref={end} tabIndex={-1}>Which part is still unanswered?</h2>
          <fieldset class="yl-parts">
            <legend>{suggested && marks.length < reading.asks.length ? 'We left out what Claude suggests they answered. It can be wrong, so change any tick, and the reply below changes with it.' : missed > 0 && marks.length === missed ? 'We ticked what Claude found nothing for. Change any tick, and the reply below changes with it.' : 'Untick anything they did answer. The reply below changes with every tick.'}</legend>
            {asked.map((p, i) => <label key={i}><input type="checkbox" checked={marks.includes(i)} onChange={() => mark(i)} /> <span>{p}{hint(i)}</span></label>)}
          </fieldset>
          {!ready && <p role="status" class="yl-hint yl-tick">Tick at least one part to get a reply.</p>}
        </div>}
        {ready && <div class="paper yl-end yl-post">
          <h2 ref={(h) => { reply.current = h; if (asked.length < 2) end.current = h; }} tabIndex={-1}><label for="yl-draft">Your reply, ready to send</label></h2>
          <p id="yl-draft-hint" class="yl-hint">It quotes {!example ? 'your question' : example.kind === 'petition' ? 'the petition' : 'the question'} and their own words, then asks for {options(marks.map((i) => asked[i]))[0].startsWith('Yes, and when it will happen.') ? 'a yes, a no or a date' : 'the answer itself or a date'}. Change anything you like.</p>
          <textarea id="yl-draft" ref={draft} aria-describedby="yl-draft-hint" rows={22} value={text} onInput={(e) => write(e.currentTarget.value, true)} />
          {edited && <p class="yl-redo"><button type="button" class="link" onClick={() => fromMarks(marks)}>Write it again from my marks</button> This replaces your changes.</p>}
          <p class={`yl-exact${changed.length ? ' yl-inexact' : ''}`} role="status">{changed.length ? <>This quote is no longer word for word: “{changed[0].text}”</> : checked.length > 0 && (checked.length > 1 ? `All ${checked.length} quotes match the question and the letter, word for word.` : 'The quote matches the question, word for word.')}</p>
          <div class="yl-foot">
            <p role="status" class="yl-status">{copied}</p>
            <button type="button" class="btn" onClick={copy}>Copy the reply</button>
            <a class="btn-quiet" href={`mailto:?subject=${encodeURIComponent('Your letter did not answer my question')}&body=${encodeURIComponent(text)}`}>Open it in email</a>
          </div>
        </div>}
      </>}
    </div>
  );
}
