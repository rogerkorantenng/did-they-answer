import { useEffect, useRef, useState } from 'preact/hooks';
import patterns from '../data/patterns.json';
import { canFold, find, getPair, letterOn, num, other, stretches, words, type Index, type Letter, type Pair, type Sentence, type Side } from './data';
import { go } from './route';

type Tally = { seen: number; you: number; ai: number; shorter: number };
// Kept only while the page is open.
let tally: Tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
const guesses = new Map<number, Side>();
let place = 0;

const day = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const SIDES: Side[] = ['A', 'B'];
const LESSON_AT = 2; // after the third petition, and again at the end

export function Play({ index, only }: { index: Index; only?: number }) {
  const [at, setAt] = useState(place);
  const id = only ?? index.round[at];
  const [pair, setPair] = useState<Pair | null>(null);
  const [failed, setFailed] = useState(false);
  const [guess, setGuess] = useState<Side | null>(null);
  const [first, setFirst] = useState<Side | null>(null); // the visitor's choice before hearing the AI's
  const verdict = useRef<HTMLDivElement>(null);
  const doubt = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const fetchPair = () => {
    setFailed(false); setPair(null);
    let live = true;
    getPair(id).then((p) => { if (live) { setPair(p); setGuess(only === undefined ? guesses.get(id) ?? null : null); setFirst(null); } }, () => live && setFailed(true));
    return () => { live = false; };
  };
  useEffect(fetchPair, [id]);
  // after Next, focus goes to the new petition as soon as it is there, however slow the connection
  useEffect(() => { if (pair?.id === id && moved.current) { moved.current = false; top.current?.focus({ preventScroll: true }); } }, [pair, id]);
  useEffect(() => { if (pair && only) document.title = `${pair.request} | Did they answer?`; }, [pair, only]);

  if (failed) return <p class="note">This petition did not load. <button class="link" onClick={fetchPair}>Try again</button></p>;
  if (!pair || pair.id !== id) return <p class="note" role="status">Opening the letters…</p>;

  const show = (box: { current: HTMLElement | null }) => requestAnimationFrame(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  // The AI speaks up only when it disagrees. Then the visitor may switch.
  const choose = (s: Side) => {
    if (pair.reading && pair.reading.pick !== s) { setFirst(s); show(doubt); } else settle(s);
  };
  const settle = (s: Side) => {
    const listed = index.pairs.find((p) => p.id === id)!;
    if (only === undefined) guesses.set(id, s); // a petition opened from a link stays out of the round and its score
    if (only === undefined) tally = { seen: tally.seen + 1, you: tally.you + +(s === pair.sentBack), ai: tally.ai + +listed.right, shorter: tally.shorter + listed.shorter };
    setGuess(s); show(verdict);
  };
  const next = () => {
    moved.current = true; place = at + 1; setAt(place); scrollTo(0, 0);
  };

  const again = () => {
    index.round.forEach((i) => guesses.delete(i));
    tally = { seen: 0, you: 0, ai: 0, shorter: 0 };
    moved.current = true; place = 0; setGuess(null); setFirst(null); setAt(0); scrollTo(0, 0);
  };

  const last = only !== undefined || at >= index.round.length - 1;
  return (
    <article class="play">
      <section class="envelope">
        <div class="window">
          <p>{num(pair.signatures)} people asked the UK Government to</p>
          <h1 ref={top} tabIndex={-1}>{pair.request}</h1>
          {pair.background && <details><summary>Why they asked</summary><p>{pair.background}</p></details>}
        </div>
      </section>

      {guess ? <Verdict pair={pair} guess={guess} first={first} box={verdict} />
        : first ? <Doubt pair={pair} first={first} settle={settle} box={doubt} />
        : <div class="ask">{at === 0 && only === undefined && <p>You may have had one of these from a council, a landlord or a school: a long, polite letter that never says yes or no. Claude spotted the one MPs sent back in {index.test.all.ai} of {index.test.all.pairs} petitions. Can you?</p>}<p>The Government wrote back twice, because MPs sent the first letter back and asked for one that dealt <q>more directly</q> with the request. <strong>Which letter did they send back?</strong></p></div>}

      <div class={`desk${guess ? ' told' : ''}`}>
        {SIDES.map((s) => <Sheet key={`${id}${s}`} pair={pair} side={s} told={!!guess} />)}
      </div>

      {!guess ? !first
        && <div class="bar"><span id="q">Which one was sent back?</span><div role="group" aria-labelledby="q">{SIDES.map((s) => <button key={s} class="btn" onClick={() => choose(s)}>{s} was sent back</button>)}</div></div>
        : <div class="after">
            {only === undefined && tally.seen > 0 && <p>So far: you {tally.you} of {tally.seen}, the AI {tally.ai} of {tally.seen}. Always choosing the shorter letter would have got {tally.shorter}.</p>}
            <p>Over all {index.test.all.pairs} petitions, the AI matched the MPs in {index.test.all.ai} and always choosing the shorter letter in about {Math.round(index.test.all.shorter)}.{id === index.shownMiss && only === undefined && ' We added this one to the round because the AI got it wrong.'}</p>
            {only === undefined && (at === LESSON_AT || last) && <Lesson />}
            {last
              ? <p>{only === undefined && 'That is the whole opening round. '}<a class="btn-quiet" href="/find" onClick={go}>Find another petition</a> <a class="btn-quiet" href="/record" onClick={go}>See the AI’s full record</a>{only === undefined && <> <button class="btn-quiet" onClick={again}>Play the round again</button></>}</p>
              : <button class="btn" onClick={next}>Next petition</button>}
          </div>}
    </article>
  );
}

function Doubt({ pair, first, settle, box }: { pair: Pair; first: Side; settle: (s: Side) => void; box: { current: HTMLDivElement | null } }) {
  const r = pair.reading!, best = r.best.length ? find(letterOn(pair, first), r.best[0]) : undefined;
  return (
    <section class="doubt" ref={box} tabIndex={-1}>
      <h2>Claude disagrees with you</h2>
      <p>You say MPs sent back letter {first}. Claude Haiku says letter {r.pick}, and it is {r.sure} out of 100 sure. {best ? <>It thinks this sentence in letter {first} is an answer:</> : `It found no single sentence in letter ${first} to show for it.`}</p>
      {best && <blockquote>{best.t}</blockquote>}
      <p>Claude is not always right. What do you say now?</p>
      <p class="pick"><button class="btn" onClick={() => settle(first)}>Stay with {first}</button> <button class="btn" onClick={() => settle(r.pick)}>Switch to {r.pick}</button></p>
    </section>
  );
}

function Lesson() {
  const p = patterns, rows: [string, { first: number; second: number }][] = [
    ['“recognises”, “understands” or similar', p.understands], ['“committed to” or “commitment”', p.committed],
    ['a sum in millions or billions', p.money], ['wording such as “will not” or “no plans”', p.refusal],
  ];
  return (
    <section class="lesson">
      <h2>What the letters MPs sent back left out</h2>
      <p>We counted some common wording in all {p.pairs} petitions. Sympathy, promises and spending are about as common in both letters. “Will not” and “no plans” are not.</p>
      <table>
        <thead><tr><th scope="col">Letters that contain</th><th scope="col">Sent back</th><th scope="col">Second reply</th></tr></thead>
        <tbody>{rows.map(([t, n]) => <tr key={t}><th scope="row">{t}</th><td data-l="Sent back">{n.first}</td><td data-l="Second reply">{n.second}</td></tr>)}</tbody>
      </table>
      <p>So when a letter reaches you, look for the sentence that says what will or will not happen. If it is not there, ask again.</p>
      <p><a class="btn" href="/your-letter" onClick={go}>Bring your own letter</a></p>
    </section>
  );
}

function Verdict({ pair, guess, first, box }: { pair: Pair; guess: Side; first: Side | null; box: { current: HTMLDivElement | null } }) {
  const r = pair.reading;
  const back = pair.sentBack, second = other(back);
  const right = guess === back, aiRight = r?.pick === back;
  const best = r?.best.length ? find(letterOn(pair, other(r.pick)), r.best[0]) : undefined;
  const key = pair.key && find(pair.second, pair.key.n);
  return (
    <section class="verdict" ref={box} tabIndex={-1} aria-live="polite">
      <span class="returned" aria-hidden="true"><span>Letter {back}</span><span>sent back</span></span>
      <h2>{right ? `Yes. MPs sent back letter ${back}.` : `MPs sent back letter ${back}, not letter ${guess}.`}</h2>
      {first && <p class="turn">{first === guess ? (right ? 'You were right to stay. Claude was wrong.' : 'You stayed, and Claude was right.') : (right ? 'You were right to switch.' : 'You were right the first time. Claude was wrong.')}</p>}
      {!key && (pair.secondSummary
        ? <figure class="slip"><p>The summary line above letter {second}, the second reply, says:</p><blockquote>{pair.secondSummary}</blockquote><figcaption>The petition page prints this above the letter. Neither you nor the AI saw it before choosing. No single new sentence stood out in this letter, so we show the summary instead.</figcaption></figure>
        : <p class="slip">We have no single new sentence from letter {second} to show you.</p>)}
      {key && <figure class="slip">
        <p>Letter {second}, the second reply, says:</p>
        <blockquote>{stretches(key).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t))}</blockquote>
        <figcaption>Letter {back} does not have the marked words. {pair.key!.by === 'ai' ? 'Claude Haiku chose this sentence as the best answer.' : 'Our code found this sentence by its deciding words, because the AI picked the wrong letter.'} Does it answer the request? You can disagree.</figcaption>
      </figure>}
      <div class="said">
        <p>The petition page says: <q>The Petitions Committee requested a response which more directly addressed the request of the petition.</q> The first reply is dated {day(pair.firstReply)}; letter {second} followed on {day(pair.secondReply)}. <a href={pair.url}>See the petition page</a></p>
        {r && <p>Claude Haiku read the same two letters in the same order, knowing one had been sent back but not which. It picked letter {r.pick}, {r.sure} out of 100 sure. {aiRight ? 'That matches the MPs.' : 'That does not match the MPs.'}{' '}
          {!best ? `It found no sentence in letter ${other(r.pick)} that gives an answer the other lacks.` : !aiRight && <>It chose this from letter {back} as the best answer: <q>{best.t}</q></>}</p>}
        <p>{pair.second.flat().some((s) => s.new.length) ? <>In letter {second} below, all the <mark>marked words</mark> are new or reworded.</> : `We found no new wording in letter ${second}, beyond small changes.`}</p>
      </div>
    </section>
  );
}

function Sheet({ pair, side, told }: { pair: Pair; side: Side; told: boolean }) {
  const [open, setOpen] = useState(false);
  const letter = letterOn(pair, side);
  const back = told && side === pair.sentBack;
  const point = told && pair.reading && side === other(pair.reading.pick) ? pair.reading.best[0] : undefined;
  const folded = canFold(pair), both = words(letter) - words(letter, true);
  const summary = side === pair.sentBack ? pair.firstSummary : pair.secondSummary;
  return (
    <section class={`sheet letter${back ? ' back' : ''}`} aria-label={`Letter ${side}`}>
      <header>
        <h2>Letter {side}</h2>
        {told && <p>{back ? 'The first reply' : 'The second reply'}</p>}
        {back && <span class="returned"><span>Sent back</span><span>by MPs</span></span>}
      </header>
      {folded && <p class="fold">{open ? 'This is the whole letter.' : `Only what the other letter does not say. ${both} words are the same in both.`} <button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show only what differs' : 'Show the whole letter'}</button></p>}
      <Paras letter={letter} own={folded && !open} marks={told && !back} point={point} />
      {pair.department && <p class="from">{pair.department}</p>}
      {told && summary && <details class="summary"><summary>Open the summary line we took off this letter</summary><p>{summary}</p><p class="small">The petition page prints this above the letter. Neither you nor the AI saw it, and it can hold the answer.</p></details>}
    </section>
  );
}

function Paras({ letter, own, marks, point }: { letter: Letter; own: boolean; marks: boolean; point?: number }) {
  return <>{letter.filter((p) => !own || p.some((s) => !s.same || s.n === point)).map((p) => <p key={p[0].n}>{p.map((s, i) => {
    const hidden = (x: Sentence) => own && x.same && x.n !== point;
    if (hidden(s)) return i && hidden(p[i - 1]) ? null : <span key={s.n} class="gap" aria-hidden="true">[…] </span>;
    const text = marks ? stretches(s).map((x, i) => (x.fresh ? <mark key={i}>{x.t}</mark> : x.t)) : s.t;
    return s.n === point ? <span key={s.n}><span class="point">{text}</span><small class="by"> Claude Haiku pointed here. </small></span> : <span key={s.n}>{text} </span>;
  })}</p>)}</>;
}
